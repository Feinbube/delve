/**
 * Who looks like what. Every crew member has a hand-made look; hostiles get one from their
 * sprite's palette and faction (a scav with goggles, a synthetic's visor, a xeno's
 * mandibles, a cultist's hood, the Hollow's cracked pale skin); named characters and the
 * clients on the board have their own. Pure lookups, so tests can check that every
 * speaker in the game has a face.
 */
import { CAPTAIN_ID, CONTRACTS, CREW, getEnemy, getSummon, type Appearance, type CareerId, type CrewId } from '../../core';
import { appearanceKey, appearanceLook } from './captain';
import type { Eyewear, Facial, Gear, Hair, Look, Mark } from './faces';
import { hostilePalette, setCaptainColors } from './sprites';

const PLATE = { crew: '#1c3a5c', hostile: '#4a1c1c', client: '#4a3a16', ally: '#1c4a3a', void: '#2c1c4a', cult: '#3a1430' };

export const CREW_LOOKS: Record<CrewId, Look> = {
  rook: {
    head: 'human', skin: '#7a4e34', hair: { style: 'buzz', color: '#1a1410' }, eyes: '#4a2a18', facial: 'stubble',
    outfit: '#4a6a96', trim: '#d08a3a', collar: 'armor', plate: PLATE.crew,
  },
  sabine: {
    head: 'human', skin: '#ecc8ac', hair: { style: 'ponytail', color: '#c8b07a' }, eyes: '#3a6a8a', eyewear: 'monocle', glass: '#7dff9a',
    outfit: '#66764a', trim: '#a6b87c', collar: 'high', plate: PLATE.crew,
  },
  taro: {
    head: 'human', skin: '#e2b894', hair: { style: 'swept', color: '#a0522d' }, eyes: '#3a5a3a', facial: 'beard', eyewear: 'goggles-up', glass: '#4fd8ff',
    outfit: '#c88e1d', trim: '#454e5c', collar: 'jumpsuit', plate: PLATE.crew,
  },
  mireille: {
    head: 'human', skin: '#5e3c2a', hair: { style: 'bun', color: '#141010' }, eyes: '#3a2010',
    outfit: '#d3dae6', trim: '#e03a48', collar: 'high', gear: ['earring'], plate: PLATE.crew,
  },
  vestari: {
    head: 'human', skin: '#cbbcd8', hair: { style: 'long', color: '#ece4f4' }, eyes: '#f3c6ff', glowEyes: true, marks: ['sigil'], markColor: '#8a62c6', glow: '#f3c6ff',
    outfit: '#4f327c', trim: '#8a62c6', collar: 'robe', plate: PLATE.crew,
  },
  kaia: {
    head: 'human', skin: '#b47a52', hair: { style: 'long', color: '#2a1810' }, eyes: '#5a3a1a', marks: ['scar'], markColor: '#e0a08a',
    outfit: '#5a4a32', trim: '#a6b87c', collar: 'coat', gear: ['earring'], plate: PLATE.crew,
  },
  dutch: {
    head: 'human', skin: '#d6ae8c', hair: { style: 'bald', color: '#8a8a8a' }, eyes: '#5a6a7a', facial: 'beard', eyewear: 'cyber', glow: '#ff5a4a',
    outfit: '#3a4a5e', trim: '#d08a3a', collar: 'armor', plate: PLATE.crew,
  },
  wren: {
    head: 'human', skin: '#f0d2ba', hair: { style: 'buzz', color: '#e6dcb8' }, eyes: '#4a7a5a', marks: ['tattoo'], markColor: '#3a4a7a',
    outfit: '#66764a', trim: '#c86a2a', collar: 'jumpsuit', plate: PLATE.crew,
  },
  juno: {
    head: 'human', skin: '#c48e6a', hair: { style: 'afro', color: '#2a1a12' }, eyes: '#4a2a18', eyewear: 'goggles-up', glass: '#ffb347', marks: ['freckles'],
    outfit: '#c88e1d', trim: '#1a1b20', collar: 'jumpsuit', plate: PLATE.crew,
  },
  oren: {
    head: 'human', skin: '#c2966c', hair: { style: 'crop', color: '#7a7a7a' }, eyes: '#3a3a3a', facial: 'stubble', eyewear: 'glasses',
    outfit: '#b8c0cc', trim: '#e03a48', collar: 'coat', plate: PLATE.crew,
  },
  brann: {
    head: 'human', skin: '#4e3020', hair: { style: 'bald', color: '#141010' }, eyes: '#2a1a10', facial: 'beard', marks: ['scar'], markColor: '#8a5a4a',
    outfit: '#556070', trim: '#d08a3a', collar: 'armor', plate: PLATE.crew,
  },
  sable: {
    head: 'human', skin: '#dccabe', hair: { style: 'buzz', color: '#141014' }, eyes: '#ff8ae0', glowEyes: true, marks: ['paint', 'sigil'], markColor: '#2a1a2e', glow: '#ff8ae0',
    outfit: '#2a1a2e', trim: '#c9a24a', collar: 'robe', plate: PLATE.crew,
  },
  hal: {
    head: 'human', skin: '#a8704c', hair: { style: 'crop', color: '#8a8a8a' }, eyes: '#3a3a2a', facial: 'mustache', marks: ['scar', 'tattoo'], markColor: '#3a4a6a',
    outfit: '#44546a', trim: '#ffd23a', collar: 'armor', gear: ['headset'], plate: PLATE.crew,
  },
  isolde: {
    head: 'human', skin: '#f0d2ba', hair: { style: 'braids', color: '#d6d0c4' }, eyes: '#2f8a9a', eyewear: 'glasses', glass: '#7fe0e8', marks: ['freckles'],
    outfit: '#2f6f80', trim: '#ffe27a', collar: 'coat', plate: PLATE.crew,
  },
  tamsin: {
    head: 'human', skin: '#a8724e', hair: { style: 'mohawk', color: '#3f6e2a' }, eyes: '#b6ff4a', marks: ['paint'], markColor: '#3f6e2a',
    outfit: '#3f6e48', trim: '#6a4a2a', collar: 'coat', gear: ['earring'], plate: PLATE.crew,
  },
  corvin: {
    head: 'human', skin: '#d8ccc0', hair: { style: 'swept', color: '#2a2a2e' }, eyes: '#7dffb0', eyewear: 'mask', glass: '#7dffb0', marks: ['scar'],
    outfit: '#4a4e58', trim: '#d8d4c4', collar: 'high', plate: PLATE.crew,
  },
};

/** The captain's look, set from the save (the app calls setCaptainLook whenever it renders). */
let captain: { look: Look; key: string } | null = null;

export function setCaptainLook(c: { appearance: Appearance; career: CareerId } | null | undefined): void {
  captain = c ? { look: appearanceLook(c.appearance, c.career), key: appearanceKey(c.appearance, c.career) } : null;
  setCaptainColors(captain ? { outfit: captain.look.outfit, trim: captain.look.trim } : null);
}

/** A crew member's look: the hand-made ones, or the captain's from the save. */
export function crewLook(id: CrewId): Look | undefined {
  return id === CAPTAIN_ID ? captain?.look : CREW_LOOKS[id];
}

/** The portrait cache key for a crew member (the captain's changes with their face). */
export function crewLookKey(id: CrewId): string {
  return id === CAPTAIN_ID && captain ? `captain:${captain.key}` : id;
}

/** Clients and other voices on the comms who are not hostiles. */
const PEOPLE: Record<string, Partial<Look> & { outfit: string; trim: string }> = {
  'Magpie ops': { hair: { style: 'crop', color: '#3a2a1a' }, gear: ['headset'], outfit: '#2a3a5a', trim: '#e0b030', collar: 'jumpsuit', plate: PLATE.ally },
  'Dock Authority': { hair: { style: 'crop', color: '#5a5a5a' }, gear: ['cap'], facial: 'mustache', outfit: '#3a4a5a', trim: '#e0b030', collar: 'high' },
  'Free Clinic Ceres': { hair: { style: 'bun', color: '#6a3a1a' }, eyewear: 'glasses', outfit: '#d3dae6', trim: '#5ee8c5', collar: 'high' },
  'Belt Militia': { hair: { style: 'buzz', color: '#2a2a1a' }, gear: ['cap'], marks: ['scar'], outfit: '#4a5a3a', trim: '#c9a24a', collar: 'armor' },
  'Quarantine Office': { eyewear: 'mask', hair: { style: 'crop', color: '#2a2a2a' }, outfit: '#e0c030', trim: '#1a1b20', collar: 'jumpsuit' },
  'Consortium Salvage Court': { hair: { style: 'swept', color: '#cfcfd8' }, outfit: '#1a1a24', trim: '#e0b030', collar: 'coat' },
  'Dockmaster Petrov': { hair: { style: 'crop', color: '#9a9a9a' }, facial: 'mustache', gear: ['cap'], outfit: '#4a3a2a', trim: '#8a96a8', collar: 'coat' },
  'Lane Authority': { hair: { style: 'swept', color: '#1a1a2a' }, gear: ['headset'], outfit: '#2a4a7a', trim: '#e6ecf5', collar: 'high' },
  'Hydroponics Guild': { hair: { style: 'braids', color: '#3a2a1a' }, marks: ['freckles'], outfit: '#3a6a3a', trim: '#c9a24a', collar: 'open' },
  'Station Medical': { hair: { style: 'crop', color: '#1a1a1a' }, gear: ['headset'], outfit: '#d3dae6', trim: '#e03a48', collar: 'high' },
  'Kessler Penal Colony': { eyewear: 'visor', glass: '#ff5a4a', hair: { style: 'buzz', color: '#2a2a2a' }, outfit: '#5a5f6a', trim: '#ffb347', collar: 'armor' },
  'Orbital Survey': { hair: { style: 'ponytail', color: '#c8a070' }, gear: ['headset'], outfit: '#c86a2a', trim: '#e6ecf5', collar: 'jumpsuit' },
  'Mining Consortium': { hair: { style: 'crop', color: '#3a2a1a' }, facial: 'beard', eyewear: 'goggles-up', glass: '#ffb347', outfit: '#6a5a3a', trim: '#e0b030', collar: 'jumpsuit' },
  'Free Traders': { hair: { style: 'long', color: '#5a2a1a' }, gear: ['earring'], outfit: '#7a2a4a', trim: '#e0b030', collar: 'coat' },
  'Salvage Guild': { hair: { style: 'crop', color: '#4a3020' }, eyewear: 'goggles', glass: '#ffd24a', outfit: '#8a4a2a', trim: '#c9d3e0', collar: 'coat' },
  'A rival salvage crew': { hair: { style: 'mohawk', color: '#c23b2b' }, eyewear: 'goggles', glass: '#ffd24a', outfit: '#5f6a4c', trim: '#8a9870', collar: 'coat', plate: PLATE.hostile },
  Ilse: { hair: { style: 'long', color: '#c87a3a' }, marks: ['freckles'], outfit: '#3a6a3a', trim: '#e0c070', collar: 'open', plate: PLATE.ally },
  // M6: voices of the prologue.
  'Lieutenant Vasquez': { hair: { style: 'bun', color: '#1a1410' }, gear: ['headset'], marks: ['scar'], markColor: '#c08a7a', outfit: '#4a5a3a', trim: '#c9a24a', collar: 'armor' },
  'Yard Boss Hennig': { hair: { style: 'bald', color: '#6a6a6a' }, facial: 'beard', eyewear: 'goggles-up', glass: '#ffb347', outfit: '#8a4a2a', trim: '#c9d3e0', collar: 'jumpsuit' },
  'Doctor Amsel': { hair: { style: 'crop', color: '#d6d0c4' }, eyewear: 'glasses', outfit: '#d3dae6', trim: '#e03a48', collar: 'coat' },
  Patient: { hair: { style: 'swept', color: '#7a5a3a' }, facial: 'stubble', outfit: '#b8c8d8', trim: '#8aa0b8', collar: 'open', plate: PLATE.ally },
  Moll: { hair: { style: 'bun', color: '#8a2a3a' }, marks: ['tattoo'], markColor: '#2a4a6a', gear: ['earring'], outfit: '#3a2a22', trim: '#d6d0c4', collar: 'open' },
  // The saga: the Magpie's first pilot, and the Company's man at the table.
  'Ione Marsh': { hair: { style: 'ponytail', color: '#b8b0a0' }, gear: ['headset'], marks: ['freckles'], outfit: '#2a3a4a', trim: '#ffb347', collar: 'jumpsuit', plate: PLATE.ally },
  'Factor Dorne': { hair: { style: 'swept', color: '#3a3a44' }, eyewear: 'monocle', outfit: '#20232c', trim: '#c9a24a', collar: 'high' },
};
/** Long names on the board, short names on the comms. */
const ALIASES: Record<string, string> = { 'Botanist Ilse Varga': 'Ilse', 'Bartender Moll': 'Moll', Everyone: 'Magpie ops' };

/** Named hostiles: the template they are drawn from. */
export const NAMED_HOSTILES: Record<string, string> = {
  // M6: the prologue.
  'Silas Varr': 'scav_gunner',
  'Elder Thessaly': 'cult_acolyte',
  Gutter: 'scav_thug',
  Knuckles: 'scav_thug',
  Slice: 'scav_cutter',
  'Gorran the Wall': 'scav_warlord',
  'Silver Jo': 'scav_gunslinger',
  'Vesna Crane': 'shrike_captain',
  'Head Cook Varn': 'scav_chemist',
  'Warden Bastion': 'bastion_frame',
  Whisper: 'cult_mindbreaker',
  'First Mate Orsolya': 'hollow_warden',
  'Scrap Baron': 'scrap_baron',
  'The Foundry Mind': 'foundry_mind',
  'Voice of the Signal': 'voice_of_the_signal',
  'The Butcher': 'scav_butcher',
  'The Overseer': 'artillery_walker',
  'The Harbinger': 'cult_harbinger',
  'The Altar Seer': 'hollow_seer',
  'The Core Keeper': 'hollow_engine',
  'The Navigator': 'hollow_seer',
  'The Hollow King': 'hollow_king',
  'Sergeant Kade': 'ironmark_trooper',
  'Lieutenant Sorrel': 'ironmark_marksman',
  'Captain Ostrava': 'ironmark_shieldbearer',
  'Big Sully': 'ironmark_exo',
  'Exo Pilot': 'ironmark_exo',
  'Major Vance': 'ironmark_officer',
  'The Iron Marshal': 'iron_marshal',
  'Marshal Prime': 'iron_marshal',
  'The Glass Warden': 'lattice_encaser',
  'The Choir of Glass': 'lattice_resonator',
  'The Walking Door': 'lattice_colossus',
  'The Curator': 'the_curator',
  'The Second Curator': 'the_curator',
  'The Tyrant of Halcyon': 'scrap_baron',
  'Doubting Harbinger': 'cult_harbinger',
  'The Last Cantor': 'voice_of_the_signal',
  'The Leviathan Heart': 'xeno_leviathan',
  'The Last Backup': 'foundry_mind',
  'The Architect': 'the_architect',
};

/** Stable hash of a name (for picking hair, eyewear and so on). */
export function nameHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const SKINS = ['#f0d2ba', '#e2b894', '#c48e6a', '#a8704c', '#7a4e34', '#5e3c2a'];
const HAIRS = ['#1a1410', '#3a2a1a', '#6a3a1a', '#a0522d', '#c8b07a', '#8a8a8a', '#d6d0c4'];
const HAIR_STYLES: Hair[] = ['crop', 'buzz', 'swept', 'long', 'bun', 'ponytail', 'bald', 'braids'];
const pick = <T>(xs: readonly T[], h: number, salt: number): T => xs[Math.floor(h / (salt + 1)) % xs.length]!;

function person(name: string, base: Partial<Look> & { outfit: string; trim: string }): Look {
  const h = nameHash(name);
  return {
    head: 'human',
    skin: pick(SKINS, h, 1),
    hair: { style: pick(HAIR_STYLES, h, 2), color: pick(HAIRS, h, 3) },
    eyes: pick(['#3a2a1a', '#3a5a7a', '#4a6a3a', '#5a4a3a'], h, 4),
    collar: 'high',
    plate: PLATE.client,
    ...base,
  };
}

type Pal = Record<string, string>;
const p = (pal: Pal, ...keys: string[]): string => {
  for (const k of keys) if (pal[k]) return pal[k]!;
  return '#808080';
};

function factionOf(templateId: string): string {
  try {
    return getEnemy(templateId).faction;
  } catch {
    try {
      getSummon(templateId);
      return 'summon';
    } catch {
      return 'unknown';
    }
  }
}

const SYNTH_SUMMONS = new Set(['autoturret', 'combat_drone', 'medi_drone']);
const BEASTS = new Set(['skitterling', 'war_hound', 'spore_pod']);
const BIG = new Set(['scav_thug', 'scav_warlord', 'scav_butcher', 'scrap_baron', 'riot_android', 'hollow_warden']);

/** A hostile's look from its sprite palette. `name` varies hair and scars between named foes. */
export function lookForTemplate(templateId: string, name = templateId): Look {
  const pal = hostilePalette(templateId) ?? {};
  const faction = factionOf(templateId);
  const h = nameHash(name);
  const boss = templateId === 'scrap_baron' || templateId === 'hollow_king';
  if (faction === 'lattice') {
    return {
      head: 'crystal', skin: p(pal, 'b', 'c'), eyes: p(pal, 'e', 'g'), glow: p(pal, 'e', 'g'), glowEyes: true,
      marks: h % 3 === 0 ? ['cracks'] : [], outfit: p(pal, 'd', 'b'), trim: p(pal, 'g', 'c'), collar: 'armor',
      gear: templateId === 'the_curator' || templateId === 'the_architect' ? ['crown'] : [], plate: PLATE.void,
    };
  }
  if (faction === 'ironmark') {
    const officer = templateId === 'iron_marshal' || templateId === 'ironmark_officer';
    const helmeted = templateId === 'ironmark_exo' || templateId === 'ironmark_shieldbearer' || templateId === 'ironmark_hireling';
    return {
      head: 'human', skin: p(pal, 's'), hair: { style: officer ? 'swept' : pick(['crop', 'buzz', 'bald'] as Hair[], h, 5), color: p(pal, 'h') }, eyes: '#3a3a3a',
      eyewear: helmeted ? 'visor' : templateId === 'ironmark_marksman' ? 'monocle' : templateId === 'ironmark_breacher' ? 'goggles' : undefined,
      glass: p(pal, 'v', 'g'), facial: h % 3 === 0 ? 'stubble' : h % 3 === 1 ? 'mustache' : undefined, marks: h % 4 === 0 ? ['scar'] : [], markColor: '#d08a7a',
      gear: officer ? ['cap'] : templateId === 'ironmark_operator' || templateId === 'ironmark_corpsman' ? ['headset'] : [],
      outfit: p(pal, 'b'), trim: p(pal, 'g', 'c'), collar: officer ? 'high' : 'armor', plate: PLATE.hostile,
    };
  }
  const synth = faction === 'synthetics' || SYNTH_SUMMONS.has(templateId) || templateId === 'hollow_engine';
  if (synth) {
    return {
      head: 'synth', skin: p(pal, 'b', 'g'), eyes: p(pal, 'e'), glass: p(pal, 'a', 'k'), glow: p(pal, 'e'),
      outfit: p(pal, 'G', 'd', 'a'), trim: p(pal, 'g', 'c'), collar: 'armor',
      gear: h % 3 === 0 || templateId.includes('drone') ? ['antenna'] : [],
      plate: faction === 'hollow' ? PLATE.void : PLATE.hostile,
    };
  }
  if (faction === 'xenos' || BEASTS.has(templateId)) {
    return { head: 'xeno', skin: p(pal, 'b'), eyes: p(pal, 'e'), glow: p(pal, 'e'), outfit: p(pal, 'a', 'b'), trim: p(pal, 'c', 'd'), collar: 'armor', plate: PLATE.hostile };
  }
  if (templateId === 'cult_thrall' || templateId === 'faithful' || templateId === 'hollow_husk') {
    return {
      head: faction === 'hollow' ? 'hollow' : 'human', skin: p(pal, 's'), hair: { style: 'bald', color: p(pal, 'h') }, eyes: p(pal, 'v', 'e'), glowEyes: true, glow: p(pal, 'v', 'e'),
      marks: faction === 'hollow' ? ['cracks'] : ['sigil'], markColor: p(pal, 'c'), outfit: p(pal, 'b'), trim: p(pal, 'c'), collar: 'robe',
      plate: faction === 'hollow' ? PLATE.void : PLATE.cult,
    };
  }
  if (faction === 'cult' || templateId === 'phantom') {
    return { head: 'hooded', skin: p(pal, 's'), eyes: p(pal, 'e'), glow: p(pal, 'e'), marks: ['sigil'], outfit: p(pal, 'b'), trim: p(pal, 'c', 'g'), collar: 'robe', plate: PLATE.cult };
  }
  if (faction === 'hollow') {
    return {
      head: 'hollow', skin: p(pal, 's'), hair: h % 2 ? { style: 'long', color: '#d8dcf0' } : { style: 'bald', color: '#d8dcf0' }, eyes: p(pal, 'v', 'e'), glowEyes: true,
      glow: p(pal, 'v', 'e'), marks: ['cracks'], outfit: p(pal, 'b'), trim: p(pal, 'c', 'd'), collar: templateId.includes('seer') || templateId === 'hollow_mender' ? 'robe' : 'armor',
      gear: boss ? ['crown'] : [], plate: PLATE.void,
    };
  }
  // Scavengers (and anything unknown): people in scavenged gear.
  const facial: Facial | undefined = h % 4 === 0 ? 'beard' : h % 4 === 1 ? 'stubble' : h % 4 === 2 ? 'mustache' : undefined;
  const eyewear: Eyewear | undefined = templateId === 'scav_sniper' ? 'monocle' : h % 3 === 0 ? undefined : h % 3 === 1 ? 'goggles' : 'goggles-up';
  const marks: Mark[] = h % 5 < 2 ? ['scar'] : [];
  const gear: Gear[] = boss ? ['crown'] : h % 7 === 0 ? ['earring'] : [];
  return {
    head: 'human', skin: p(pal, 's'), hair: { style: pick(['mohawk', 'crop', 'buzz', 'swept', 'bald', 'long'] as Hair[], h, 5), color: p(pal, 'h') }, eyes: '#3a2a1a',
    eyewear, glass: p(pal, 'v'), facial, marks, markColor: '#d08a7a', gear,
    outfit: p(pal, 'b'), trim: p(pal, BIG.has(templateId) ? 'c' : 'd', 'c'), collar: BIG.has(templateId) ? 'armor' : 'coat', plate: PLATE.hostile,
  };
}

const crewByName = new Map<string, CrewId>();
for (const c of CREW) {
  crewByName.set(c.name, c.id);
  crewByName.set(c.name.split(/\s+/)[0]!, c.id);
}
const clientNames = new Set(CONTRACTS.map((c) => c.client.replace(/\s*\(.*$/, '')));

export type SpeakerLook = { kind: 'crew'; crewId: CrewId } | { kind: 'look'; look: Look; key: string };

/**
 * The face for a voice on the comms: a crew member (by id, or by a name used before they
 * joined), a named hostile, a known client, or a stranger drawn from the name.
 */
export function lookForSpeaker(speaker: string, crewId?: CrewId): SpeakerLook {
  if (crewId && crewLook(crewId)) return { kind: 'crew', crewId };
  const crew = crewByName.get(speaker);
  if (crew) return { kind: 'crew', crewId: crew };
  const name = ALIASES[speaker] ?? speaker;
  const template = NAMED_HOSTILES[name];
  if (template) return { kind: 'look', look: lookForTemplate(template, name), key: `named:${name}` };
  const known = PEOPLE[name];
  if (known) return { kind: 'look', look: person(name, known), key: `person:${name}` };
  return { kind: 'look', look: person(name, { outfit: '#3a4a5a', trim: '#8a96a8', gear: ['headset'] }), key: `person:${name}` };
}

/** True when a speaker has a face of its own (used by tests: no stranger fallbacks). */
export function hasOwnLook(speaker: string): boolean {
  const name = ALIASES[speaker] ?? speaker;
  return crewByName.has(speaker) || NAMED_HOSTILES[name] !== undefined || PEOPLE[name] !== undefined;
}

export function isClient(name: string): boolean {
  return clientNames.has(name);
}
