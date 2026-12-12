/**
 * A few building blocks for sounds made in code: enveloped oscillators and filtered noise,
 * scheduled at a start time on any AudioContext (live or offline). Sound effects and the
 * music's instruments are both built from these.
 */

export interface FilterSpec {
  type: BiquadFilterType;
  /** Cutoff at the start (Hz). */
  f: number;
  /** Cutoff at the end, swept exponentially. */
  f2?: number;
  q?: number;
}

export interface ToneSpec {
  type?: OscillatorType;
  /** Start frequency (Hz). */
  f: number;
  /** End frequency, glided exponentially over the duration. */
  f2?: number;
  /** Seconds after the synth's start time. */
  at?: number;
  /** Seconds until the sound has died away. */
  dur: number;
  gain?: number;
  attack?: number;
  /** Hold at full level before the decay (seconds). */
  hold?: number;
  detune?: number;
  vibrato?: { rate: number; depth: number };
  filter?: FilterSpec;
}

export interface NoiseSpec {
  at?: number;
  dur: number;
  gain?: number;
  attack?: number;
  hold?: number;
  filter?: FilterSpec;
  /** Playback rate of the noise buffer (lower = grainier). */
  rate?: number;
}

const FLOOR = 0.0001;

export class Synth {
  constructor(
    readonly ctx: BaseAudioContext,
    readonly out: AudioNode,
    readonly t0: number,
    readonly noiseBuffer: AudioBuffer,
  ) {}

  /** A gain envelope: rise over `attack`, hold, then decay exponentially until `dur`. */
  private envelope(start: number, o: { dur: number; gain?: number; attack?: number; hold?: number }): GainNode {
    const g = this.ctx.createGain();
    const peak = Math.max(FLOOR * 2, o.gain ?? 0.3);
    const attack = Math.max(0.002, o.attack ?? 0.005);
    const hold = o.hold ?? 0;
    const end = start + Math.max(attack + hold + 0.01, o.dur);
    g.gain.setValueAtTime(FLOOR, start);
    g.gain.linearRampToValueAtTime(peak, start + attack);
    if (hold > 0) g.gain.setValueAtTime(peak, start + attack + hold);
    g.gain.exponentialRampToValueAtTime(FLOOR, end);
    return g;
  }

  private filter(start: number, dur: number, spec: FilterSpec): BiquadFilterNode {
    const f = this.ctx.createBiquadFilter();
    f.type = spec.type;
    f.Q.value = spec.q ?? 0.8;
    f.frequency.setValueAtTime(spec.f, start);
    if (spec.f2 !== undefined) f.frequency.exponentialRampToValueAtTime(Math.max(20, spec.f2), start + dur);
    return f;
  }

  tone(o: ToneSpec): void {
    const start = this.t0 + (o.at ?? 0);
    const osc = this.ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.f, start);
    if (o.f2 !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), start + o.dur);
    if (o.detune) osc.detune.value = o.detune;
    if (o.vibrato) {
      const lfo = this.ctx.createOscillator();
      const depth = this.ctx.createGain();
      lfo.frequency.value = o.vibrato.rate;
      depth.gain.value = o.vibrato.depth;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(start);
      lfo.stop(start + o.dur + 0.05);
    }
    const env = this.envelope(start, o);
    if (o.filter) osc.connect(this.filter(start, o.dur, o.filter)).connect(env);
    else osc.connect(env);
    env.connect(this.out);
    osc.start(start);
    osc.stop(start + o.dur + 0.05);
  }

  noise(o: NoiseSpec): void {
    const start = this.t0 + (o.at ?? 0);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    src.playbackRate.value = o.rate ?? 1;
    const env = this.envelope(start, o);
    if (o.filter) src.connect(this.filter(start, o.dur, o.filter)).connect(env);
    else src.connect(env);
    env.connect(this.out);
    // Start at a random offset so repeated noises don't sound identical.
    src.start(start, Math.random() * 1.5);
    src.stop(start + o.dur + 0.05);
  }
}

/** Two seconds of white noise, shared by every noise voice. */
export function makeNoise(ctx: BaseAudioContext): AudioBuffer {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

/** A synthetic room: exponentially decaying stereo noise for a ConvolverNode. */
export function makeImpulse(ctx: BaseAudioContext, seconds = 2.4, decay = 3): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

/** MIDI note number to frequency. */
export function midiHz(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}
