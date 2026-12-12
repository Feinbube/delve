/**
 * The music player: a lookahead sequencer (a timer wakes every 25 ms and schedules the
 * sixteenths that fall in the next 120 ms on the audio clock) playing the bars that
 * compose.ts writes. Each mood is a track on its own gain; changing mood fades the old
 * track out while the new one fades in. Stings play over the music and duck it.
 */
import { composeBar, composeSting, MOODS, STEPS, stepSeconds, type Instrument, type Mood, type Note, type StingKind } from './compose';
import { audio } from './engine';
import { midiHz, Synth } from './synth';

const LOOKAHEAD = 0.12;
const FADE_IN = 1.2;
const FADE_OUT = 2.0;

/** One voice per instrument, built from the shared synth helpers. */
export function playNote(s: Synth, n: Note, stepSec: number): void {
  const f = midiHz(n.midi);
  const len = Math.max(stepSec, n.len * stepSec);
  const v = n.vel;
  const voices: Record<Instrument, () => void> = {
    bass: () => {
      s.tone({ type: 'sawtooth', f, dur: len * 0.95, gain: 0.16 * v, attack: 0.006, hold: len * 0.4, filter: { type: 'lowpass', f: 250 + 700 * v, f2: 200, q: 3 } });
      s.tone({ type: 'sine', f: f / 2, dur: len * 0.95, gain: 0.12 * v, attack: 0.006, hold: len * 0.5 });
    },
    pad: () => {
      for (const det of [-9, 9]) s.tone({ type: 'sawtooth', f, detune: det, dur: len + 0.8, gain: 0.035 * v, attack: Math.min(0.6, len * 0.4), hold: len * 0.5, filter: { type: 'lowpass', f: 1100, q: 0.5 } });
      s.tone({ type: 'triangle', f, dur: len + 0.8, gain: 0.04 * v, attack: Math.min(0.6, len * 0.4), hold: len * 0.5 });
    },
    choir: () => {
      for (const det of [-12, 0, 12]) s.tone({ type: 'sawtooth', f, detune: det, dur: len + 0.6, gain: 0.03 * v, attack: 0.25, hold: len * 0.6, vibrato: { rate: 5.5, depth: f * 0.008 }, filter: { type: 'bandpass', f: 900, q: 1.2 } });
    },
    arp: () => s.tone({ type: 'square', f, dur: Math.min(0.3, len * 1.5), gain: 0.06 * v, attack: 0.003, filter: { type: 'lowpass', f: 3200, f2: 700 } }),
    pluck: () => {
      s.tone({ type: 'triangle', f, dur: 0.6, gain: 0.12 * v, attack: 0.003 });
      s.tone({ type: 'square', f: f * 2, dur: 0.12, gain: 0.02 * v, attack: 0.002, filter: { type: 'lowpass', f: 2500 } });
    },
    lead: () => {
      s.tone({ type: 'triangle', f, dur: len + 0.15, gain: 0.1 * v, attack: 0.02, hold: len * 0.6, vibrato: { rate: 5, depth: f * 0.006 } });
      s.tone({ type: 'square', f, dur: len + 0.1, gain: 0.025 * v, attack: 0.02, hold: len * 0.5, filter: { type: 'lowpass', f: 1800 } });
    },
    bell: () => {
      s.tone({ type: 'sine', f, dur: 2.2, gain: 0.08 * v, attack: 0.003 });
      s.tone({ type: 'sine', f: f * 2.76, dur: 1.2, gain: 0.025 * v, attack: 0.003 });
      s.tone({ type: 'sine', f: f * 5.4, dur: 0.5, gain: 0.012 * v, attack: 0.003 });
    },
    drone: () => {
      s.tone({ type: 'sawtooth', f, dur: len + 1, gain: 0.05 * v, attack: 1, hold: len * 0.5, filter: { type: 'lowpass', f: 320, q: 2 } });
      s.tone({ type: 'sine', f: f * 1.5, dur: len + 1, gain: 0.03 * v, attack: 1.2, hold: len * 0.5 });
    },
    kick: () => {
      s.tone({ type: 'sine', f: 150, f2: 42, dur: 0.28, gain: 0.55 * v, attack: 0.002 });
      s.noise({ dur: 0.02, gain: 0.08 * v, filter: { type: 'highpass', f: 3000 } });
    },
    snare: () => {
      s.noise({ dur: 0.16, gain: 0.22 * v, filter: { type: 'bandpass', f: 1900, q: 0.8 } });
      s.tone({ type: 'triangle', f: 190, f2: 150, dur: 0.1, gain: 0.15 * v });
    },
    hat: () => s.noise({ dur: 0.045, gain: 0.12 * v, filter: { type: 'highpass', f: 7500 } }),
    tom: () => s.tone({ type: 'sine', f: 210, f2: 85, dur: 0.32, gain: 0.4 * v }),
    crash: () => s.noise({ dur: 1.5, gain: 0.12 * v, attack: 0.002, filter: { type: 'highpass', f: 4200 } }),
  };
  voices[n.inst]();
}

class Track {
  readonly bus: GainNode;
  private step = 0;
  private bar = 0;
  private next: number;
  private notes: Note[] = [];
  stopAt = Infinity;

  constructor(
    private readonly ctx: AudioContext,
    readonly mood: Mood,
    out: AudioNode,
  ) {
    this.bus = ctx.createGain();
    this.bus.gain.value = 0.0001;
    this.bus.connect(out);
    this.next = ctx.currentTime + 0.06;
    this.bus.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.bus.gain.exponentialRampToValueAtTime(1, ctx.currentTime + FADE_IN);
  }

  /** Schedule every sixteenth that starts before `until`. */
  pump(until: number): void {
    const stepSec = stepSeconds(MOODS[this.mood].bpm);
    while (this.next < until && this.next < this.stopAt) {
      if (this.step === 0) this.notes = composeBar(this.mood, this.bar);
      for (const n of this.notes) if (n.step === this.step) playNote(new Synth(this.ctx, this.bus, this.next, audio.noise), n, stepSec);
      this.next += stepSec;
      if (++this.step === STEPS) {
        this.step = 0;
        this.bar++;
      }
    }
  }

  fadeOut(): void {
    const t = this.ctx.currentTime;
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setValueAtTime(Math.max(0.0001, this.bus.gain.value), t);
    this.bus.gain.exponentialRampToValueAtTime(0.0001, t + FADE_OUT);
    this.stopAt = t + FADE_OUT;
  }

  duck(seconds: number): void {
    const t = this.ctx.currentTime;
    if (this.stopAt !== Infinity) return;
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setValueAtTime(Math.max(0.0001, this.bus.gain.value), t);
    this.bus.gain.linearRampToValueAtTime(0.2, t + 0.15);
    this.bus.gain.setValueAtTime(0.2, t + seconds);
    this.bus.gain.linearRampToValueAtTime(1, t + seconds + 1.2);
  }
}

class MusicPlayer {
  private tracks: Track[] = [];
  private wanted: Mood | null = null;
  private timer = 0;

  constructor() {
    audio.onUnlock(() => this.start());
  }

  get mood(): Mood | null {
    return this.wanted;
  }

  /** Ask for a mood (or silence). Safe to call every frame: only a change does anything. */
  setMood(mood: Mood | null): void {
    if (mood === this.wanted) return;
    this.wanted = mood;
    this.apply();
  }

  sting(kind: StingKind): void {
    const ctx = audio.ctx;
    if (!ctx || !audio.ready) return;
    const { bpm, notes } = composeSting(kind);
    const stepSec = stepSeconds(bpm);
    const length = Math.max(...notes.map((n) => n.step + n.len)) * stepSec;
    for (const t of this.tracks) t.duck(length);
    const bus = ctx.createGain();
    bus.gain.value = 1.2;
    bus.connect(audio.musicBus);
    const t0 = ctx.currentTime + 0.05;
    for (const n of notes) playNote(new Synth(ctx, bus, t0 + n.step * stepSec, audio.noise), n, stepSec);
    window.setTimeout(() => bus.disconnect(), (length + 3) * 1000);
  }

  private start(): void {
    if (this.timer) return;
    this.timer = window.setInterval(() => this.tick(), 25);
    this.apply();
  }

  private apply(): void {
    const ctx = audio.ctx;
    if (!ctx) return;
    const current = this.tracks.find((t) => t.stopAt === Infinity);
    if (current?.mood === this.wanted) return;
    current?.fadeOut();
    if (this.wanted) this.tracks.push(new Track(ctx, this.wanted, audio.musicBus));
  }

  private tick(): void {
    const ctx = audio.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const until = ctx.currentTime + LOOKAHEAD;
    for (const t of this.tracks) t.pump(until);
    const done = this.tracks.filter((t) => t.stopAt + 2 < ctx.currentTime);
    for (const t of done) t.bus.disconnect();
    this.tracks = this.tracks.filter((t) => !done.includes(t));
  }
}

export const music = new MusicPlayer();
