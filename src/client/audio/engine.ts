/**
 * The audio engine: one AudioContext, created on the player's first click or key press
 * (browsers keep sound off until then), with a master bus, an effects bus, a music bus,
 * a shared room reverb and a compressor so pile-ups don't clip. Volumes and mute are
 * saved in localStorage. Nothing here touches game rules.
 */
import { SFX, type SfxId } from './sfx';
import { makeImpulse, makeNoise, Synth } from './synth';

export interface AudioSettings {
  master: number;
  sfx: number;
  music: number;
  muted: boolean;
}

export interface PlayOptions {
  /** Stereo position, -1 (left) to 1 (right). */
  pan?: number;
  /** Extra gain multiplier. */
  gain?: number;
  /** Seconds from now. */
  delay?: number;
}

const KEY = 'delve.audio';
const DEFAULTS: AudioSettings = { master: 0.8, sfx: 0.8, music: 0.5, muted: false };

/** How many copies of one sound may start inside the throttle window. */
const MAX_REPEATS = 3;
const WINDOW_MS = 60;

function loadSettings(): AudioSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const s = JSON.parse(raw) as Partial<AudioSettings>;
    const num = (v: unknown, d: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d);
    return { master: num(s.master, DEFAULTS.master), sfx: num(s.sfx, DEFAULTS.sfx), music: num(s.music, DEFAULTS.music), muted: s.muted === true };
  } catch {
    return { ...DEFAULTS };
  }
}

/** Volume sliders feel linear when the gain is squared. */
const curve = (v: number) => v * v;

export class AudioEngine {
  ctx: AudioContext | null = null;
  settings: AudioSettings = loadSettings();
  private master!: GainNode;
  private sfxBus!: GainNode;
  musicBus!: GainNode;
  /** Send into the shared reverb (music and some effects use it). */
  reverb!: GainNode;
  private noiseBuf!: AudioBuffer;
  private recent = new Map<SfxId, number[]>();
  private readonly unlockListeners: (() => void)[] = [];
  private readonly changeListeners = new Set<() => void>();

  get ready(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  get noise(): AudioBuffer {
    return this.noiseBuf;
  }

  /** Create (or resume) the context. Must run inside a user gesture. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    let ctx: AudioContext;
    try {
      ctx = new Ctor();
    } catch {
      return;
    }
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 10;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    this.master = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.musicBus = ctx.createGain();
    const convolver = ctx.createConvolver();
    convolver.buffer = makeImpulse(ctx);
    this.reverb = ctx.createGain();
    this.reverb.gain.value = 0.35;
    this.reverb.connect(convolver).connect(this.master);
    this.sfxBus.connect(this.master);
    this.musicBus.connect(this.master);
    // Music sits in the same room as the effects, a little wetter.
    const musicSend = ctx.createGain();
    musicSend.gain.value = 0.55;
    this.musicBus.connect(musicSend).connect(this.reverb);
    this.master.connect(comp).connect(ctx.destination);
    this.noiseBuf = makeNoise(ctx);
    this.applyVolumes();
    if (ctx.state === 'suspended') void ctx.resume();
    for (const fn of this.unlockListeners.splice(0)) fn();
  }

  /** Run once the context exists (immediately if it already does). */
  onUnlock(fn: () => void): void {
    if (this.ctx) fn();
    else this.unlockListeners.push(fn);
  }

  /** Settings changed (sliders, mute): listeners refresh their UI. */
  onChange(fn: () => void): () => void {
    this.changeListeners.add(fn);
    return () => this.changeListeners.delete(fn);
  }

  set(patch: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...patch };
    try {
      localStorage.setItem(KEY, JSON.stringify(this.settings));
    } catch {
      // Storage may be unavailable; the settings still apply this session.
    }
    this.applyVolumes();
    for (const fn of this.changeListeners) fn();
  }

  toggleMute(): void {
    this.set({ muted: !this.settings.muted });
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const s = this.settings;
    this.master.gain.setTargetAtTime(s.muted ? 0 : curve(s.master), t, 0.03);
    this.sfxBus.gain.setTargetAtTime(curve(s.sfx), t, 0.03);
    this.musicBus.gain.setTargetAtTime(curve(s.music), t, 0.03);
  }

  /** Play a sound effect now (or after `delay`). Silently does nothing before unlock. */
  play(id: SfxId, opts: PlayOptions = {}): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.settings.muted || this.settings.sfx <= 0) return;
    // Throttle: a chain reaction can fire a dozen identical sounds in one frame.
    const now = performance.now();
    const times = (this.recent.get(id) ?? []).filter((t) => now - t < WINDOW_MS);
    if (times.length >= MAX_REPEATS) return;
    times.push(now);
    this.recent.set(id, times);
    const out = ctx.createGain();
    out.gain.value = (opts.gain ?? 1) * (times.length > 1 ? 0.7 : 1);
    let tail: AudioNode = out;
    if (opts.pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, opts.pan));
      out.connect(p);
      tail = p;
    }
    tail.connect(this.sfxBus);
    const send = ctx.createGain();
    send.gain.value = 0.25;
    tail.connect(send).connect(this.reverb);
    SFX[id](new Synth(ctx, out, ctx.currentTime + 0.005 + (opts.delay ?? 0), this.noiseBuf));
    // Let the nodes go once every voice has stopped.
    window.setTimeout(() => {
      tail.disconnect();
      send.disconnect();
    }, 3000 + (opts.delay ?? 0) * 1000);
  }
}

export const audio = new AudioEngine();

/** Unlock audio on the first gesture; pause it while the tab is hidden. */
export function installAudio(): void {
  const unlock = () => audio.unlock();
  window.addEventListener('pointerdown', unlock, { capture: true });
  window.addEventListener('keydown', unlock, { capture: true });
  document.addEventListener('visibilitychange', () => {
    const ctx = audio.ctx;
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  });
  // Every enabled button clicks.
  document.addEventListener(
    'click',
    (ev) => {
      const target = ev.target as HTMLElement | null;
      const btn = target?.closest?.('button');
      if (btn && !(btn as HTMLButtonElement).disabled && !btn.classList.contains('quiet')) audio.play('click');
    },
    { capture: true },
  );
}
