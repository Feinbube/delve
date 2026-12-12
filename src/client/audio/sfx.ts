/**
 * Every sound effect, made in code from oscillators and noise (no audio files). Each recipe
 * schedules its voices on a Synth whose start time is "now". Levels are set so a typical
 * hit peaks well below full scale; the engine's compressor catches the pile-ups.
 */
import { midiHz, type Synth } from './synth';

export type SfxId =
  // Interface
  | 'click'
  | 'tick'
  | 'select'
  | 'error'
  | 'open'
  | 'turn'
  // Exploration
  | 'step'
  | 'door'
  | 'alarm'
  | 'pickup'
  | 'objective'
  | 'comms'
  | 'parley'
  | 'sneak'
  // Weapons and impacts
  | 'shot_kinetic'
  | 'shot_energy'
  | 'shot_thermal'
  | 'shot_toxic'
  | 'shot_psionic'
  | 'melee'
  | 'throw'
  | 'hit'
  | 'hit_heavy'
  | 'hit_shield'
  | 'crit'
  | 'miss'
  | 'explosion'
  | 'blast'
  | 'splash'
  | 'clank'
  // Support and statuses
  | 'heal'
  | 'shield'
  | 'buff'
  | 'debuff'
  | 'beam'
  | 'windup'
  | 'interrupt'
  | 'siphon'
  | 'capture'
  | 'chime'
  // Bodies
  | 'downed'
  | 'death'
  | 'revive'
  | 'summon'
  | 'unsummon'
  | 'teleport'
  | 'dash'
  | 'shove'
  | 'fall'
  // Environment
  | 'ignite'
  | 'zap'
  | 'steam'
  | 'switch'
  // Moments
  | 'levelup'
  | 'launch';

type Recipe = (s: Synth) => void;

/** A short pitched blip. */
const blip = (s: Synth, f: number, at = 0, dur = 0.06, gain = 0.12, type: OscillatorType = 'square') => s.tone({ type, f, at, dur, gain, attack: 0.002, filter: { type: 'lowpass', f: 4200 } });

/** Arpeggio of MIDI notes. */
const arp = (s: Synth, notes: number[], step: number, o: { type?: OscillatorType; gain?: number; dur?: number; at?: number } = {}) =>
  notes.forEach((n, i) => s.tone({ type: o.type ?? 'triangle', f: midiHz(n), at: (o.at ?? 0) + i * step, dur: o.dur ?? 0.35, gain: o.gain ?? 0.12, attack: 0.004 }));

const thump = (s: Synth, f = 140, at = 0, gain = 0.4, dur = 0.18) => s.tone({ type: 'sine', f, f2: 38, at, dur, gain, attack: 0.002 });

export const SFX: Record<SfxId, Recipe> = {
  // --- Interface ------------------------------------------------------------------------
  click: (s) => blip(s, 1250, 0, 0.035, 0.05),
  tick: (s) => s.tone({ type: 'sine', f: 2600, dur: 0.02, gain: 0.025 }),
  select: (s) => {
    blip(s, 880, 0, 0.05, 0.06, 'triangle');
    blip(s, 1320, 0.04, 0.07, 0.06, 'triangle');
  },
  error: (s) => {
    s.tone({ type: 'square', f: 150, dur: 0.14, gain: 0.07, filter: { type: 'lowpass', f: 900 } });
    s.tone({ type: 'square', f: 142, at: 0.09, dur: 0.14, gain: 0.07, filter: { type: 'lowpass', f: 900 } });
  },
  open: (s) => {
    s.noise({ dur: 0.12, gain: 0.04, filter: { type: 'bandpass', f: 1800, f2: 4500, q: 1.5 } });
    blip(s, 660, 0.02, 0.06, 0.05, 'triangle');
  },
  turn: (s) => {
    s.tone({ type: 'sine', f: midiHz(76), dur: 0.3, gain: 0.08 });
    s.tone({ type: 'sine', f: midiHz(83), at: 0.08, dur: 0.4, gain: 0.07 });
  },

  // --- Exploration ----------------------------------------------------------------------
  step: (s) => {
    s.noise({ dur: 0.05, gain: 0.07, filter: { type: 'lowpass', f: 700 + Math.random() * 300 } });
    s.tone({ type: 'sine', f: 90 + Math.random() * 20, f2: 50, dur: 0.06, gain: 0.08 });
  },
  door: (s) => {
    s.noise({ dur: 0.45, gain: 0.12, attack: 0.03, filter: { type: 'bandpass', f: 500, f2: 2600, q: 1.2 } });
    thump(s, 110, 0.36, 0.25, 0.2);
    s.tone({ type: 'square', f: 70, at: 0.0, dur: 0.3, gain: 0.03, filter: { type: 'lowpass', f: 300 } });
  },
  alarm: (s) => {
    for (let i = 0; i < 2; i++) {
      s.tone({ type: 'square', f: 880, at: i * 0.22, dur: 0.11, gain: 0.07, filter: { type: 'lowpass', f: 3000 } });
      s.tone({ type: 'square', f: 660, at: i * 0.22 + 0.11, dur: 0.11, gain: 0.07, filter: { type: 'lowpass', f: 3000 } });
    }
  },
  pickup: (s) => {
    blip(s, 990, 0, 0.06, 0.07);
    blip(s, 1480, 0.06, 0.12, 0.07);
  },
  objective: (s) => {
    arp(s, [72, 76, 79, 84], 0.07, { type: 'triangle', gain: 0.1, dur: 0.5 });
    s.tone({ type: 'sine', f: midiHz(96), at: 0.28, dur: 0.8, gain: 0.04 });
  },
  comms: (s) => {
    s.noise({ dur: 0.08, gain: 0.03, filter: { type: 'bandpass', f: 2500, q: 2 } });
    blip(s, 1600, 0.02, 0.04, 0.04);
    blip(s, 2100, 0.07, 0.05, 0.04);
  },
  parley: (s) => {
    s.noise({ dur: 0.15, gain: 0.03, filter: { type: 'bandpass', f: 1800, q: 3 } });
    blip(s, 700, 0.05, 0.08, 0.05, 'triangle');
    blip(s, 940, 0.14, 0.12, 0.05, 'triangle');
  },
  sneak: (s) => s.tone({ type: 'sine', f: 420, f2: 260, dur: 0.25, gain: 0.05 }),

  // --- Weapons and impacts --------------------------------------------------------------
  shot_kinetic: (s) => {
    s.noise({ dur: 0.12, gain: 0.22, filter: { type: 'highpass', f: 900 } });
    s.noise({ dur: 0.2, gain: 0.12, filter: { type: 'lowpass', f: 1200, f2: 200 } });
    thump(s, 160, 0, 0.3, 0.12);
  },
  shot_energy: (s) => {
    s.tone({ type: 'sawtooth', f: 1900, f2: 260, dur: 0.18, gain: 0.2, filter: { type: 'lowpass', f: 5000, f2: 900 } });
    s.tone({ type: 'square', f: 2400, f2: 600, dur: 0.1, gain: 0.06 });
    s.noise({ dur: 0.05, gain: 0.08, filter: { type: 'highpass', f: 4000 } });
  },
  shot_thermal: (s) => {
    s.noise({ dur: 0.38, gain: 0.4, attack: 0.04, filter: { type: 'bandpass', f: 600, f2: 1600, q: 0.7 } });
    s.noise({ dur: 0.3, gain: 0.25, filter: { type: 'lowpass', f: 400 } });
  },
  shot_toxic: (s) => {
    s.noise({ dur: 0.18, gain: 0.12, filter: { type: 'lowpass', f: 1400, f2: 300 } });
    s.tone({ type: 'sine', f: 340, f2: 180, dur: 0.22, gain: 0.1, vibrato: { rate: 30, depth: 40 } });
  },
  shot_psionic: (s) => {
    s.tone({ type: 'sine', f: 520, f2: 880, dur: 0.32, gain: 0.08, vibrato: { rate: 9, depth: 25 } });
    s.tone({ type: 'sine', f: 527, f2: 893, dur: 0.32, gain: 0.08 });
    s.tone({ type: 'triangle', f: 1760, at: 0.05, dur: 0.25, gain: 0.03 });
  },
  melee: (s) => {
    s.noise({ dur: 0.14, gain: 0.4, attack: 0.03, filter: { type: 'bandpass', f: 2600, f2: 700, q: 1.4 } });
  },
  throw: (s) => {
    s.noise({ dur: 0.22, gain: 0.3, attack: 0.05, filter: { type: 'bandpass', f: 900, f2: 2200, q: 2 } });
    s.tone({ type: 'sine', f: 1300, f2: 700, dur: 0.25, gain: 0.03 });
  },
  hit: (s) => {
    thump(s, 130, 0, 0.32, 0.12);
    s.noise({ dur: 0.06, gain: 0.12, filter: { type: 'bandpass', f: 1800, q: 1 } });
  },
  hit_heavy: (s) => {
    thump(s, 110, 0, 0.45, 0.25);
    s.noise({ dur: 0.18, gain: 0.18, filter: { type: 'lowpass', f: 2200, f2: 300 } });
  },
  hit_shield: (s) => {
    s.tone({ type: 'triangle', f: 1400, dur: 0.22, gain: 0.07 });
    s.tone({ type: 'sine', f: 2120, dur: 0.18, gain: 0.05 });
    s.noise({ dur: 0.05, gain: 0.05, filter: { type: 'highpass', f: 3000 } });
  },
  crit: (s) => {
    s.noise({ dur: 0.08, gain: 0.18, filter: { type: 'highpass', f: 2500 } });
    thump(s, 180, 0.01, 0.45, 0.22);
    s.tone({ type: 'square', f: 1800, f2: 900, dur: 0.12, gain: 0.04 });
  },
  miss: (s) => s.noise({ dur: 0.18, gain: 0.22, attack: 0.04, filter: { type: 'bandpass', f: 3200, f2: 1200, q: 2 } }),
  explosion: (s) => {
    s.noise({ dur: 1.1, gain: 0.45, attack: 0.005, filter: { type: 'lowpass', f: 2400, f2: 90, q: 0.5 } });
    s.tone({ type: 'sine', f: 75, f2: 28, dur: 0.9, gain: 0.5 });
    s.noise({ at: 0.05, dur: 0.6, gain: 0.08, rate: 0.3, filter: { type: 'bandpass', f: 400, q: 0.6 } });
  },
  blast: (s) => {
    s.noise({ dur: 0.5, gain: 0.25, filter: { type: 'lowpass', f: 1800, f2: 150 } });
    thump(s, 90, 0, 0.4, 0.4);
  },
  splash: (s) => {
    s.noise({ dur: 0.3, gain: 0.12, filter: { type: 'bandpass', f: 1200, f2: 400, q: 1 } });
    s.tone({ type: 'sine', f: 300, f2: 120, dur: 0.15, gain: 0.08 });
  },
  clank: (s) => {
    s.tone({ type: 'square', f: 330, dur: 0.12, gain: 0.05, filter: { type: 'bandpass', f: 1200, q: 3 } });
    s.tone({ type: 'triangle', f: 1170, dur: 0.15, gain: 0.04 });
    s.noise({ dur: 0.04, gain: 0.06, filter: { type: 'highpass', f: 2000 } });
  },

  // --- Support and statuses -------------------------------------------------------------
  heal: (s) => {
    arp(s, [72, 76, 79], 0.06, { type: 'sine', gain: 0.09, dur: 0.5 });
    s.noise({ dur: 0.4, gain: 0.02, attack: 0.1, filter: { type: 'highpass', f: 6000 } });
  },
  shield: (s) => {
    s.tone({ type: 'triangle', f: 300, f2: 900, dur: 0.3, gain: 0.08 });
    s.tone({ type: 'triangle', f: 304, f2: 912, dur: 0.3, gain: 0.06 });
    s.tone({ type: 'sine', f: 1800, at: 0.18, dur: 0.3, gain: 0.03 });
  },
  buff: (s) => arp(s, [79, 86], 0.05, { type: 'sine', gain: 0.05, dur: 0.25 }),
  debuff: (s) => arp(s, [67, 63], 0.07, { type: 'triangle', gain: 0.05, dur: 0.3 }),
  beam: (s) => s.tone({ type: 'sine', f: 700, f2: 1200, dur: 0.25, gain: 0.06, vibrato: { rate: 14, depth: 20 } }),
  windup: (s) => {
    s.tone({ type: 'sawtooth', f: 90, f2: 420, dur: 0.6, gain: 0.07, attack: 0.3, filter: { type: 'lowpass', f: 400, f2: 2400 }, vibrato: { rate: 12, depth: 8 } });
    s.tone({ type: 'sine', f: 180, f2: 840, dur: 0.6, gain: 0.04, attack: 0.3 });
  },
  interrupt: (s) => {
    s.noise({ dur: 0.18, gain: 0.14, filter: { type: 'highpass', f: 3000 } });
    s.tone({ type: 'square', f: 900, f2: 120, dur: 0.25, gain: 0.06, filter: { type: 'lowpass', f: 2500 } });
  },
  siphon: (s) => {
    s.tone({ type: 'sine', f: 300, f2: 600, dur: 0.7, gain: 0.08, attack: 0.2, vibrato: { rate: 6, depth: 30 } });
    s.tone({ type: 'triangle', f: 451, f2: 902, dur: 0.7, gain: 0.05, attack: 0.25 });
  },
  capture: (s) => {
    arp(s, [76, 79, 83, 88, 91], 0.06, { type: 'triangle', gain: 0.09, dur: 0.6 });
    s.tone({ type: 'sine', f: midiHz(100), at: 0.3, dur: 1.2, gain: 0.04, vibrato: { rate: 5, depth: 6 } });
  },
  chime: (s) => {
    s.tone({ type: 'sine', f: midiHz(88), dur: 0.6, gain: 0.05 });
    s.tone({ type: 'sine', f: midiHz(95), at: 0.05, dur: 0.6, gain: 0.03 });
  },

  // --- Bodies ---------------------------------------------------------------------------
  downed: (s) => {
    s.tone({ type: 'sawtooth', f: 420, f2: 70, dur: 0.7, gain: 0.07, filter: { type: 'lowpass', f: 1500, f2: 300 } });
    thump(s, 100, 0.25, 0.3, 0.3);
  },
  death: (s) => {
    s.noise({ dur: 0.35, gain: 0.15, filter: { type: 'lowpass', f: 1600, f2: 120 } });
    s.tone({ type: 'square', f: 220, f2: 55, dur: 0.35, gain: 0.05, filter: { type: 'lowpass', f: 700 } });
  },
  revive: (s) => arp(s, [67, 71, 74, 79], 0.08, { type: 'triangle', gain: 0.09, dur: 0.5 }),
  summon: (s) => {
    for (let i = 0; i < 5; i++) blip(s, 600 + i * 220, i * 0.04, 0.05, 0.05);
    s.tone({ type: 'sine', f: 200, f2: 400, dur: 0.3, gain: 0.06 });
  },
  unsummon: (s) => {
    for (let i = 0; i < 4; i++) blip(s, 1300 - i * 250, i * 0.04, 0.05, 0.04);
  },
  teleport: (s) => {
    s.tone({ type: 'sine', f: 200, f2: 2400, dur: 0.18, gain: 0.07 });
    s.tone({ type: 'sine', f: 2400, f2: 300, at: 0.16, dur: 0.2, gain: 0.06 });
  },
  dash: (s) => s.noise({ dur: 0.22, gain: 0.35, attack: 0.03, filter: { type: 'bandpass', f: 600, f2: 2400, q: 1.5 } }),
  shove: (s) => {
    s.noise({ dur: 0.2, gain: 0.1, filter: { type: 'bandpass', f: 1200, f2: 400, q: 1 } });
    thump(s, 120, 0.12, 0.3, 0.15);
  },
  fall: (s) => s.tone({ type: 'sine', f: 1200, f2: 90, dur: 1.2, gain: 0.07, vibrato: { rate: 7, depth: 12 } }),

  // --- Environment ----------------------------------------------------------------------
  ignite: (s) => {
    s.noise({ dur: 0.7, gain: 0.22, attack: 0.08, filter: { type: 'lowpass', f: 500, f2: 2200 } });
    s.noise({ at: 0.1, dur: 0.6, gain: 0.06, filter: { type: 'highpass', f: 3000 } });
  },
  zap: (s) => {
    for (let i = 0; i < 6; i++) s.tone({ type: 'square', f: 1800 + Math.random() * 2400, at: i * 0.035, dur: 0.03, gain: 0.04 });
    s.noise({ dur: 0.25, gain: 0.08, filter: { type: 'highpass', f: 4000 } });
  },
  steam: (s) => s.noise({ dur: 0.7, gain: 0.1, attack: 0.05, filter: { type: 'highpass', f: 2500, f2: 5000 } }),
  switch: (s) => {
    blip(s, 500, 0, 0.03, 0.06);
    s.noise({ at: 0.03, dur: 0.05, gain: 0.05, filter: { type: 'bandpass', f: 1500, q: 2 } });
  },

  // --- Moments --------------------------------------------------------------------------
  levelup: (s) => {
    arp(s, [67, 72, 76, 79, 84], 0.09, { type: 'square', gain: 0.05, dur: 0.4 });
    arp(s, [67, 72, 76, 79, 84], 0.09, { type: 'triangle', gain: 0.07, dur: 0.6 });
    s.tone({ type: 'triangle', f: midiHz(88), at: 0.45, dur: 1.2, gain: 0.07, vibrato: { rate: 6, depth: 8 } });
  },
  launch: (s) => {
    s.noise({ dur: 1.6, gain: 0.18, attack: 0.6, filter: { type: 'lowpass', f: 200, f2: 1800 } });
    s.tone({ type: 'sawtooth', f: 50, f2: 110, dur: 1.6, gain: 0.08, attack: 0.5, filter: { type: 'lowpass', f: 300 } });
  },
};

export const SFX_IDS = Object.keys(SFX) as SfxId[];
