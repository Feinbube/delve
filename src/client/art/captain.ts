/**
 * The captain's face: the creator's option lists and the step from a saved Appearance
 * (plain strings) to a Look the portrait code draws. Unknown values from a save fall back
 * to the first option, so a hand-edited save cannot break a portrait.
 */
import type { Appearance, CareerId } from '../../core';
import type { Collar, Eyewear, Facial, Gear, Hair, Look, Mark } from './faces';

export interface Choice<T extends string> {
  value: T;
  label: string;
}

const c = <T extends string>(value: T, label: string): Choice<T> => ({ value, label });

export const SKIN_TONES = ['#f0d2ba', '#ecc8ac', '#e2b894', '#d6ae8c', '#c48e6a', '#b47a52', '#a8704c', '#7a4e34', '#5e3c2a', '#4e3020'];
export const HAIR_COLORS = ['#141010', '#2a1a12', '#5a3a1a', '#a0522d', '#c87a3a', '#c8b07a', '#e6dcb8', '#d6d0c4', '#8a8a8a', '#c23b2b', '#3a6ad0', '#8a62c6'];
export const EYE_COLORS = ['#3a2010', '#4a2a18', '#5a6a7a', '#3a6a8a', '#4a7a5a', '#2f8a9a', '#7a5a2a', '#6a3a8a'];
export const OUTFIT_COLORS = ['#4a6a96', '#66764a', '#c88e1d', '#d3dae6', '#4f327c', '#5a4a32', '#3a4a5e', '#7a2a4a', '#8a4a2a', '#2a3a5a', '#2a1a2e', '#2f6f80'];
export const TRIM_COLORS = ['#d08a3a', '#ffd23a', '#e0b030', '#a6b87c', '#e03a48', '#8a62c6', '#4fd8ff', '#c9d3e0', '#1a1b20', '#ff9a3a', '#7dff9a', '#f3c6ff'];

export const HAIR_STYLES: Choice<Hair>[] = [
  c('crop', 'Crop'), c('buzz', 'Buzz'), c('swept', 'Swept'), c('long', 'Long'), c('bun', 'Bun'),
  c('ponytail', 'Ponytail'), c('braids', 'Braids'), c('afro', 'Afro'), c('mohawk', 'Mohawk'), c('bald', 'Bald'),
];
export const FACIAL_HAIR: Choice<Facial | 'none'>[] = [c('none', 'None'), c('stubble', 'Stubble'), c('beard', 'Beard'), c('mustache', 'Mustache')];
export const EYEWEAR: Choice<Eyewear | 'none'>[] = [
  c('none', 'None'), c('glasses', 'Glasses'), c('goggles-up', 'Goggles (up)'), c('goggles', 'Goggles'), c('monocle', 'Monocle'), c('visor', 'Visor'), c('cyber', 'Cyber eye'),
];
export const MARKS: Choice<Mark | 'none'>[] = [c('none', 'None'), c('scar', 'Scar'), c('tattoo', 'Tattoo'), c('freckles', 'Freckles'), c('paint', 'Face paint')];
export const GEAR: Choice<Gear | 'none'>[] = [c('none', 'None'), c('earring', 'Earring'), c('headset', 'Headset'), c('cap', 'Cap')];

/** What a career wears at the collar (the captain's portrait follows their old job). */
const CAREER_COLLAR: Record<CareerId, Collar> = { marine: 'armor', tracker: 'coat', yard: 'jumpsuit', medic: 'high', sensitive: 'robe', handler: 'coat', morgue: 'high' };

const MARK_COLORS: Record<string, string> = { scar: '#d08a7a', tattoo: '#2a4a6a', paint: '#2a1a2e' };
const GLASS: Record<string, string> = { glasses: '#9fd8ff', 'goggles-up': '#ffb347', goggles: '#ffd24a', monocle: '#7dff9a', visor: '#4fd8ff', cyber: '#ff5a4a' };

const pick = <T extends string>(value: string | null, options: Choice<T>[]): T => (options.find((o) => o.value === value) ?? options[0]!).value;
const hex = (value: string | null | undefined, fallback: string): string => (value && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback);
const none = <T extends string>(v: T | 'none'): T | undefined => (v === 'none' ? undefined : v);

/** The portrait's look for an appearance (and the collar of the captain's career). */
export function appearanceLook(a: Appearance, career?: CareerId): Look {
  const eyewear = none(pick(a.eyewear, EYEWEAR));
  const mark = none(pick(a.mark, MARKS));
  const gear = none(pick(a.gear, GEAR));
  const skin = hex(a.skin, SKIN_TONES[4]!);
  return {
    head: 'human',
    skin,
    hair: { style: pick(a.hair, HAIR_STYLES), color: hex(a.hairColor, HAIR_COLORS[1]!) },
    eyes: hex(a.eyes, EYE_COLORS[0]!),
    facial: none(pick(a.facial, FACIAL_HAIR)),
    eyewear,
    glass: eyewear ? GLASS[eyewear] : undefined,
    glow: eyewear === 'cyber' ? GLASS.cyber : undefined,
    marks: mark ? [mark] : [],
    markColor: mark ? (MARK_COLORS[mark] ?? skin) : undefined,
    gear: gear ? [gear] : [],
    outfit: hex(a.outfit, OUTFIT_COLORS[0]!),
    trim: hex(a.trim, TRIM_COLORS[0]!),
    collar: career ? CAREER_COLLAR[career] : 'open',
    plate: '#1c3a5c',
  };
}

/** A stable cache key for an appearance (portraits and sprites are cached by it). */
export function appearanceKey(a: Appearance, career?: CareerId): string {
  return [a.skin, a.hair, a.hairColor, a.eyes, a.facial, a.eyewear, a.mark, a.gear, a.outfit, a.trim, career ?? ''].join('|');
}

const any = <T>(list: readonly T[], rand: () => number): T => list[Math.floor(rand() * list.length)]!;

/** A random face. Optional parts turn up about half the time. */
export function randomAppearance(rand: () => number = Math.random): Appearance {
  const maybe = <T extends string>(options: Choice<T | 'none'>[], chance: number): T | null => (rand() < chance ? (any(options.slice(1), rand).value as T) : null);
  return {
    skin: any(SKIN_TONES, rand),
    hair: any(HAIR_STYLES, rand).value,
    hairColor: any(HAIR_COLORS.slice(0, 9), rand),
    eyes: any(EYE_COLORS, rand),
    facial: maybe(FACIAL_HAIR, 0.35),
    eyewear: maybe(EYEWEAR, 0.3),
    mark: maybe(MARKS, 0.35),
    gear: maybe(GEAR, 0.3),
    outfit: any(OUTFIT_COLORS, rand),
    trim: any(TRIM_COLORS, rand),
  };
}
