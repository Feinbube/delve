/**
 * The music, written as code: each mood is a tempo, a key, a chord progression and a set of
 * parts (bass, pads, arpeggios, a lead, drums) that compose one bar at a time. Variation
 * comes from a small seeded generator per bar, so a mood loops every 32 bars and sounds
 * the same each time it plays. Pure functions: no Web Audio, so tests can check the notes.
 */

export type Mood = 'title' | 'hub' | 'explore' | 'combat' | 'boss';
export type Instrument = 'bass' | 'pad' | 'choir' | 'arp' | 'pluck' | 'lead' | 'bell' | 'drone' | 'kick' | 'snare' | 'hat' | 'tom' | 'crash';
export type StingKind = 'victory' | 'defeat';

export interface Note {
  /** Sixteenth-note step inside the bar (0-15). */
  step: number;
  /** Length in sixteenths. */
  len: number;
  /** MIDI note (ignored by drums). */
  midi: number;
  /** 0-1. */
  vel: number;
  inst: Instrument;
}

export interface MoodDef {
  bpm: number;
  /** MIDI note of the key's root (the bass octave). */
  root: number;
  scale: readonly number[];
  /** Scale degrees of each chord's root. */
  progression: readonly number[];
  barsPerChord: number;
}

export const STEPS = 16;
/** A mood repeats after this many bars. */
export const LOOP_BARS = 32;

const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const AEOLIAN = [0, 2, 3, 5, 7, 8, 10];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];

export const MOODS: Record<Mood, MoodDef> = {
  title: { bpm: 68, root: 50, scale: LYDIAN, progression: [0, 4, 5, 1], barsPerChord: 2 },
  hub: { bpm: 84, root: 48, scale: DORIAN, progression: [0, 3, 6, 4], barsPerChord: 2 },
  explore: { bpm: 66, root: 45, scale: PHRYGIAN, progression: [0, 0, 1, 0, 5, 5, 6, 1], barsPerChord: 1 },
  combat: { bpm: 126, root: 45, scale: AEOLIAN, progression: [0, 5, 2, 6], barsPerChord: 1 },
  boss: { bpm: 138, root: 42, scale: PHRYGIAN, progression: [0, 1, 0, 6, 0, 1, 5, 6], barsPerChord: 1 },
};

/** Seconds per sixteenth at a tempo. */
export function stepSeconds(bpm: number): number {
  return 60 / bpm / 4;
}

/** Mulberry32: a tiny deterministic generator. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates shuffle with the bar's generator. */
function shuffle<T>(xs: T[], r: () => number): T[] {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [xs[i], xs[j]] = [xs[j]!, xs[i]!];
  }
  return xs;
}

const MOOD_SALT: Record<Mood, number> = { title: 11, hub: 23, explore: 37, combat: 53, boss: 71 };

/** The semitone offset of a scale degree (degrees past 6 climb octaves). */
export function degree(scale: readonly number[], d: number): number {
  const n = scale.length;
  const oct = Math.floor(d / n);
  return scale[((d % n) + n) % n]! + 12 * oct;
}

/** A triad (or seventh) on a scale degree, as MIDI notes above `base`. */
function chord(def: MoodDef, d: number, base: number, size = 3): number[] {
  return Array.from({ length: size }, (_, k) => base + degree(def.scale, d + k * 2));
}

/** The chord degree for a bar. */
export function chordOf(def: MoodDef, bar: number): number {
  const i = Math.floor(bar / def.barsPerChord) % def.progression.length;
  return def.progression[i]!;
}

export function composeBar(mood: Mood, bar: number): Note[] {
  const def = MOODS[mood];
  const b = ((bar % LOOP_BARS) + LOOP_BARS) % LOOP_BARS;
  const r = rng(MOOD_SALT[mood] * 1000 + b);
  const d = chordOf(def, b);
  const notes: Note[] = [];
  const add = (step: number, len: number, midi: number, vel: number, inst: Instrument) => notes.push({ step, len, midi, vel, inst });
  const root = def.root;
  const chordStart = b % def.barsPerChord === 0;
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;

  switch (mood) {
    case 'title': {
      if (chordStart) for (const m of chord(def, d, root + 12)) add(0, STEPS * def.barsPerChord, m, 0.5, 'pad');
      add(0, STEPS, root + degree(def.scale, d) - 12, 0.5, 'drone');
      // A slow bell melody over a pentatonic slice of the scale.
      const penta = [0, 1, 2, 4, 5];
      const count = 2 + Math.floor(r() * 2);
      const spots = shuffle([0, 4, 6, 8, 10, 12], r).slice(0, count).sort((x, y) => x - y);
      for (const s of spots) add(s, 6, root + 24 + degree(def.scale, pick(penta) + (r() < 0.3 ? 7 : 0)), 0.45 + r() * 0.2, 'bell');
      if (b % 2 === 1) chord(def, d, root + 24).concat(chord(def, d, root + 24).reverse()).forEach((m, i) => add(i * 2 + 2, 2, m, 0.18, 'arp'));
      break;
    }
    case 'hub': {
      if (chordStart) for (const m of chord(def, d, root + 12, 4)) add(0, STEPS * def.barsPerChord, m, 0.42, 'pad');
      const bassRoot = root + degree(def.scale, d) - 12;
      add(0, 6, bassRoot, 0.55, 'bass');
      add(6, 2, bassRoot + 12, 0.35, 'bass');
      add(10, 4, bassRoot + 7, 0.45, 'bass');
      add(0, 2, 0, 0.35, 'kick');
      add(8, 2, 0, 0.28, 'kick');
      for (let s = 2; s < STEPS; s += 4) add(s, 1, 0, 0.12, 'hat');
      if (r() < 0.5) add(12, 1, 0, 0.18, 'snare');
      // A lazy pluck arpeggio, every bar a little different.
      const tones = chord(def, d, root + 24, 4);
      for (let s = 0; s < STEPS; s += 2) if (r() < 0.55) add(s, 2, pick(tones), 0.22 + r() * 0.1, 'pluck');
      if (b % 4 === 3) add(4 + 2 * Math.floor(r() * 4), 8, root + 36 + degree(def.scale, pick([0, 2, 4])), 0.3, 'bell');
      break;
    }
    case 'explore': {
      add(0, STEPS, root + degree(def.scale, d) - 12, 0.55, 'drone');
      if (b % 2 === 0) for (const m of chord(def, d, root + 12)) add(0, STEPS * 2, m, 0.28, 'pad');
      // A heartbeat.
      add(0, 1, 0, 0.42, 'kick');
      add(3, 1, 0, 0.26, 'kick');
      // Sparse, echoing plucks: the sound of a dead ship's corridors.
      for (let s = 0; s < STEPS; s++) if (r() < 0.09) add(s, 3, root + 24 + degree(def.scale, Math.floor(r() * 9)), 0.25 + r() * 0.2, 'pluck');
      if (r() < 0.35) add(10, 1, 0, 0.1, 'hat');
      if (b % 8 === 7) add(8, 8, root + 36 + degree(def.scale, pick([1, 4])), 0.25, 'bell');
      break;
    }
    case 'combat': {
      const bassRoot = root + degree(def.scale, d) - 12;
      const pattern = [0, 0, 12, 0, 0, 7, 12, 0];
      pattern.forEach((off, i) => add(i * 2, 2, bassRoot + off, i % 4 === 0 ? 0.75 : 0.55, 'bass'));
      for (const s of [0, 7, 8]) add(s, 1, 0, s === 0 ? 0.85 : 0.65, 'kick');
      if (r() < 0.4) add(14, 1, 0, 0.5, 'kick');
      for (const s of [4, 12]) add(s, 1, 0, 0.6, 'snare');
      for (let s = 0; s < STEPS; s += 2) add(s, 1, 0, s % 4 === 2 ? 0.3 : 0.18, 'hat');
      if (b % 4 === 0) add(0, 1, 0, 0.35, 'crash');
      const tones = chord(def, d, root + 24);
      for (let s = 0; s < STEPS; s++) add(s, 1, tones[s % 3]! + (s >= 8 ? 12 : 0), 0.16, 'arp');
      if (chordStart) for (const m of chord(def, d, root + 12)) add(0, STEPS, m, 0.3, 'pad');
      // A lead phrase every other pair of bars: a random walk on the scale.
      if (b % 4 >= 2) {
        let deg = 7 + Math.floor(r() * 3);
        for (let s = 0; s < STEPS; s += 2) {
          if (r() < 0.45) continue;
          deg += pick([-2, -1, 1, 1, 2]);
          deg = Math.max(4, Math.min(12, deg));
          add(s, r() < 0.3 ? 4 : 2, root + 12 + degree(def.scale, deg), 0.35, 'lead');
        }
      }
      break;
    }
    case 'boss': {
      const bassRoot = root + degree(def.scale, d) - 12;
      for (let s = 0; s < STEPS; s++) add(s, 1, bassRoot + (s % 4 === 3 ? 12 : 0), s % 4 === 0 ? 0.8 : 0.5, 'bass');
      for (const s of [0, 4, 8, 12]) add(s, 1, 0, 0.9, 'kick');
      if (r() < 0.5) add(14, 1, 0, 0.6, 'kick');
      for (const s of [4, 12]) add(s, 1, 0, 0.65, 'snare');
      if (b % 4 === 3) for (let s = 12; s < STEPS; s++) add(s, 1, 0, 0.35 + (s - 12) * 0.1, 'snare');
      if (b % 4 === 3) for (const s of [8, 10]) add(s, 2, 0, 0.6, 'tom');
      for (let s = 2; s < STEPS; s += 4) add(s, 1, 0, 0.25, 'hat');
      if (b % 4 === 0) add(0, 1, 0, 0.45, 'crash');
      if (chordStart) for (const m of chord(def, d, root + 12)) add(0, STEPS, m, 0.38, 'choir');
      const stab = chord(def, d, root + 24);
      for (const s of [0, 3, 6]) for (const m of stab) add(s, 1, m, 0.22, 'pluck');
      if (b % 8 >= 4) {
        let deg = 7;
        for (let s = 0; s < STEPS; s += 4) {
          deg += pick([-1, 1, 1, 0, -2]);
          add(s, 4, root + 12 + degree(def.scale, deg), 0.35, 'lead');
        }
      }
      break;
    }
  }
  return notes;
}

/** A short phrase over the music: a fight won or lost. Returns the notes and its tempo. */
export function composeSting(kind: StingKind): { bpm: number; notes: Note[] } {
  const notes: Note[] = [];
  const add = (step: number, len: number, midi: number, vel: number, inst: Instrument) => notes.push({ step, len, midi, vel, inst });
  if (kind === 'victory') {
    [60, 64, 67, 72].forEach((m, i) => add(i * 2, 2, m, 0.5, 'lead'));
    for (const m of [72, 76, 79]) add(8, 16, m, 0.45, 'pad');
    add(8, 12, 84, 0.5, 'bell');
    add(8, 1, 0, 0.5, 'crash');
    add(8, 16, 48, 0.6, 'bass');
    return { bpm: 132, notes };
  }
  [67, 63, 62, 58].forEach((m, i) => add(i * 4, 4, m, 0.7, 'lead'));
  for (const m of [43, 50, 55]) add(16, 24, m, 0.4, 'pad');
  add(16, 24, 31, 0.5, 'drone');
  return { bpm: 76, notes };
}
