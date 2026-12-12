/**
 * The fantasy setting's look: class sprites, foe palettes and the dungeon's stone. The art
 * direction is warm and high-contrast: torchlight on dark stone, steel, leather and oxblood,
 * gold for what matters, and a cold ghost-green or violet only for the uncanny. Same
 * template legend as sprites.ts, so poses, outlines and rim light work unchanged.
 */
import { ENEMIES, type Discipline, type EnemyFaction } from '../../core';
import type { Palette } from './pixels';
import type { Theme } from './terrain';

// ---------------------------------------------------------------------------
// The company: knight, ranger, artificer, cleric, witch
// ---------------------------------------------------------------------------

export const FANTASY_CREW_TEMPLATES: Record<Discipline, string[]> = {
  vanguard: [
    '.......rr.......',
    '......rr........',
    '.....aaaa....g..',
    '....abccba...g..',
    '....bkkkkb...g..',
    '....bbvbbb...g..',
    '..dd.abba...GgG.',
    '.dDDdbbbbbbbbk..',
    '.dDedbbccbbb....',
    '.dDDdbbccbb.....',
    '..dd.affffa.....',
    '....bba.abb.....',
    '....bba.abb.....',
    '....kka.akk.....',
    '...kkk...kkk....',
  ],
  marksman: [
    '.....aaaa.......',
    '....abbbba...g..',
    '...abbaabba..gG.',
    '...ab.ss.ba..g.G',
    '...ab.vs.ba..g.G',
    '....abbbba...g.G',
    '....dbbbbd...g.G',
    '...dbbccbbd.kg.G',
    '...bbbccbbbbkgG.',
    '..kbbbbbbbb..g..',
    '....affffa......',
    '....bba.abb.....',
    '....bba.abb.....',
    '....kk...kk.....',
    '...kkk...kkk....',
  ],
  engineer: [
    '...dddddddd.....',
    '.....DvvD...x...',
    '....abDDba.xex..',
    '....bssssb..x...',
    '....bsssSb..g...',
    '.....abba...g...',
    '..ddbbbbbbddg...',
    '..dDbcccbbDdg...',
    '..dDbcccbbbbg...',
    '..ddbcccbbdd....',
    '...kaffffa......',
    '....bba.abb.....',
    '....bba.abb.....',
    '....kk...kk.....',
    '...kkk...kkk....',
  ],
  medic: [
    '.....cccc.......',
    '....cbbbbc......',
    '....bssssb......',
    '....bsvsvb......',
    '....bssssb...gg.',
    '.....cbbc....gG.',
    '...ccbbbbcc..g..',
    '..cbbbrrbbbc.g..',
    '..bbbrrrrbbbbg..',
    '..kbbbrrbbbk....',
    '...abbbbbba.....',
    '...abbbbbba.....',
    '...abbbbbba.....',
    '....aa...aa.....',
    '...kkk...kkk....',
  ],
  psion: [
    '......a.........',
    '.....aba.....e..',
    '....abbba...eEe.',
    '..aaabbbaaa..e..',
    '....bssssb...k..',
    '....svsvsb...k..',
    '....bssssb...k..',
    '...abbccbba..k..',
    '..abbcbeebbbbk..',
    '..kbbbeebbbbbk..',
    '...abbbbbbba.k..',
    '...abbbbbbba.k..',
    '..abbbbbbbbba...',
    '..abbbbbbbbba...',
    '..aaakk.kkaaa...',
  ],
};

export const FANTASY_CREW_PALETTES: Record<Discipline, Palette> = {
  vanguard: {
    a: '#454a56', b: '#8a909c', c: '#ccd0d8', d: '#8a2226', D: '#4e1216', e: '#e8b84a',
    r: '#d23a30', v: '#ffd890', w: '#fff4cf', k: '#1c1712', f: '#5e3c22', g: '#e0e4ea', G: '#9a7238',
  },
  marksman: {
    a: '#2c3a22', b: '#4e6432', c: '#7e924c', d: '#6a4426', s: '#d8a880', v: '#2a1c12',
    k: '#1c1710', f: '#4a3220', g: '#9a6430', G: '#efe6cc',
  },
  engineer: {
    a: '#4e301a', b: '#80522c', c: '#b07e4c', d: '#3c3a44', D: '#24222a', s: '#e2b28e', S: '#b8865a',
    v: '#ffcf5a', x: '#8fe8ff', e: '#ffffff', k: '#1c1510', f: '#3a2a1a', g: '#6e4c2a',
  },
  medic: {
    a: '#a89a7a', b: '#ece4d0', c: '#ffffff', r: '#e2b240', s: '#e0b090', v: '#3a2a1a',
    k: '#1e1b16', g: '#d0d0c8', G: '#9a7238',
  },
  psion: {
    a: '#1e1430', b: '#402a5e', c: '#7c5aaa', e: '#b4ffc4', E: '#3ee08a', s: '#dcb898', v: '#3ee08a',
    k: '#5e3c22',
  },
};

// ---------------------------------------------------------------------------
// Foes: each faction re-dressed, keeping each template's own accent where it can
// ---------------------------------------------------------------------------

/** Colours that read as sci-fi (neon cyan, hot pink, acid green, signal yellow) and their warm stand-ins. */
const NEON: Record<string, string> = {
  '#4fd8ff': '#ffb347',
  '#6de8ff': '#ffc46a',
  '#9df0ff': '#ffd890',
  '#7fe4ff': '#ffd890',
  '#e6fbff': '#fff2d0',
  '#ff5af0': '#ff7a3a',
  '#ff8ae0': '#ff9a5a',
  '#ffd6f5': '#ffe0c0',
  '#b6ff4a': '#ff5a2a',
  '#f0ffd0': '#ffe0b0',
  '#ffd23a': '#b8262e',
  '#a88a1a': '#6a141a',
};

const FACTION_LOOK: Partial<Record<EnemyFaction | 'summon', Palette>> = {
  // The Ragged Hand: cloth masks over the eyes, iron and wood.
  scavengers: { v: '#2e2018', g: '#b8ae98', G: '#6a4a2a' },
  // Forge constructs: bronze and brass with a furnace eye.
  synthetics: { a: '#3a2614', b: '#8a5a2a', c: '#c8904a', d: '#4a3a28', D: '#2e2418', g: '#dcb878', G: '#7a5a30', k: '#1a120a', K: '#5a4028', s: '#c8904a', S: '#7a5a30', h: '#3a2614' },
  // The Brood: earthy chitin, bone and red eyes.
  xenos: { a: '#2a1e12', b: '#5a4026', c: '#8a6a40', s: '#e8dcc0', k: '#140e08' },
  // The Hollow: bone, grave cloth and ghost-fire.
  hollow: { s: '#d2cab0', S: '#8a8270', a: '#1e221e', b: '#3a4038', c: '#5e6658', v: '#7affc8', e: '#7affc8', V: '#7affc8', E: '#e0fff0', k: '#0c0e0c' },
  // Ironmark: steel plate, crimson heraldry, a dark visor slit.
  ironmark: { v: '#1a1a1a', g: '#c8c8c0', G: '#6a6a66' },
};

const SUMMON_LOOK: Record<string, Palette> = {
  autoturret: { a: '#3a2a18', g: '#c8a878', G: '#6a4a28', d: '#5a3a20', D: '#7a5a30', e: '#ffb347', E: '#fff2c4', k: '#1a120a' },
  combat_drone: { a: '#3a2614', b: '#8a5a2a', g: '#dcb878', G: '#7a5a30', e: '#ffb347', E: '#fff2c4', k: '#1a120a' },
  medi_drone: { a: '#cfe0ff', b: '#a8c0e8', g: '#fff8e0', G: '#c8d0e0', e: '#ffffff', E: '#fffbe8', k: '#5a6a8a' },
  war_hound: { a: '#2e2218', b: '#6a4e34', c: '#9a7a54', e: '#ff4b2a', s: '#efe6cc', k: '#140e08' },
};

const FACTION_OF = new Map<string, EnemyFaction>(ENEMIES.map((e) => [e.id, e.faction]));

/** A foe's palette in the fantasy setting. */
export function fantasyHostilePalette(templateId: string, palette: Palette): Palette {
  const out: Palette = {};
  for (const [k, v] of Object.entries(palette)) out[k] = NEON[v.toLowerCase()] ?? v;
  const faction = FACTION_OF.get(templateId);
  Object.assign(out, (faction && FACTION_LOOK[faction]) ?? {}, SUMMON_LOOK[templateId] ?? {});
  // Keep each foe's eye or sigil colour (warmed), so two foes of one faction still read apart.
  if (faction && faction !== 'hollow' && palette['e']) out['e'] = NEON[palette['e'].toLowerCase()] ?? palette['e'];
  return out;
}

// ---------------------------------------------------------------------------
// The dungeon: dark stone, timber, torchlight
// ---------------------------------------------------------------------------

export const FANTASY_THEMES: Record<EnemyFaction, Theme> = {
  scavengers: { floor: '#3a332c', wallTop: '#16120e', wallFace: '#5a4a3c', platform: '#5a3e26', accent: '#c8902a', light: '#ffa040', decal: '#5a2a16', ambient: 'rgba(14,8,4,0.5)' },
  synthetics: { floor: '#34302e', wallTop: '#14110f', wallFace: '#544a42', platform: '#4e3a28', accent: '#e0902a', light: '#ffb050', decal: '#4a3a24', ambient: 'rgba(12,8,4,0.5)' },
  xenos: { floor: '#2e2e24', wallTop: '#100f0a', wallFace: '#47442f', platform: '#4a3a26', accent: '#8a9a3a', light: '#ffa040', decal: '#3a4a1a', ambient: 'rgba(8,8,4,0.55)' },
  cult: { floor: '#332a2c', wallTop: '#120c0e', wallFace: '#523c40', platform: '#4e2c2e', accent: '#c83a2a', light: '#ff8040', decal: '#6a1a1e', ambient: 'rgba(14,4,6,0.55)' },
  hollow: { floor: '#2a2e2c', wallTop: '#0a0c0c', wallFace: '#3e4440', platform: '#3a3a34', accent: '#5adca0', light: '#8affc8', decal: '#1e3a30', ambient: 'rgba(4,10,8,0.6)' },
  ironmark: { floor: '#36332e', wallTop: '#12110f', wallFace: '#56504a', platform: '#54402a', accent: '#b8262e', light: '#ffb050', decal: '#5a1418', ambient: 'rgba(10,8,6,0.5)' },
  lattice: { floor: '#2c3230', wallTop: '#0c0f0f', wallFace: '#404c4a', platform: '#3c4646', accent: '#7fe0e8', light: '#ffd890', decal: '#2a4a44', ambient: 'rgba(4,10,10,0.5)' },
};

export const FANTASY_ROOM_FLOORS: Record<string, string> = {
  airlock: '#3a352e',
  cargo: '#3a3228',
  fuel_depot: '#342c22',
  reactor: '#3e2e24',
  hydroponics: '#2e3424',
  breached: '#2e2c28',
  medbay: '#3a3630',
  barracks: '#3a3428',
  chapel: '#38292c',
  hive: '#302a20',
  foundry: '#40302a',
  bridge: '#3a2e26',
  armory: '#36342c',
  crystal: '#2a3432',
  cryo: '#30383a',
};
