/**
 * Seeded, serialisable pseudo-random number generator (mulberry32).
 *
 * All randomness in the rules core MUST go through an RngState that lives inside
 * the state being mutated (combat, run). That keeps fights and runs reproducible
 * from a seed, which makes tests, replays, bug reports and balance sims possible.
 */
export interface RngState {
  s: number;
}

export function createRng(seed: number | string): RngState {
  return { s: typeof seed === 'string' ? hashString(seed) : seed >>> 0 };
}

export function hashString(text: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Uniform float in [0, 1). */
export function nextFloat(rng: RngState): number {
  rng.s = (rng.s + 0x6d2b79f5) >>> 0;
  let t = rng.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Uniform integer in [min, max] (inclusive). */
export function nextInt(rng: RngState, min: number, max: number): number {
  return min + Math.floor(nextFloat(rng) * (max - min + 1));
}

export function chance(rng: RngState, probability: number): boolean {
  return nextFloat(rng) < probability;
}

export function pick<T>(rng: RngState, items: readonly T[]): T {
  if (items.length === 0) throw new Error('pick() from empty list');
  return items[nextInt(rng, 0, items.length - 1)] as T;
}

export function pickWeighted<T>(rng: RngState, items: readonly { item: T; weight: number }[]): T {
  const total = items.reduce((sum, i) => sum + Math.max(0, i.weight), 0);
  if (total <= 0) throw new Error('pickWeighted() with no positive weights');
  let roll = nextFloat(rng) * total;
  for (const entry of items) {
    roll -= Math.max(0, entry.weight);
    if (roll < 0) return entry.item;
  }
  return items[items.length - 1]!.item;
}

export function shuffle<T>(rng: RngState, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = nextInt(rng, 0, i);
    [items[i], items[j]] = [items[j] as T, items[i] as T];
  }
  return items;
}

/** Derive an independent child seed, e.g. one per room of a run. */
export function forkSeed(rng: RngState): number {
  return Math.floor(nextFloat(rng) * 4294967296) >>> 0;
}
