/**
 * All pixel art: units (crew by discipline, every enemy template), props, cover and
 * skill icons. Templates describe fills only; outlines are added by buildSprite.
 *
 * Template legend (per palette): a/b/c = main material dark/mid/light, d/D = secondary,
 * v/w = visor/glint, e = emissive, k = near-black, g/G = metal light/dark, s/S = skin,
 * r/R = red, x/y/z = extra.
 */
import { DISCIPLINE_DEFS, type CombatUnit, type Discipline } from '../../core';
import { buildSprite, cached, flipped, silhouette, type Palette } from './pixels';

// ---------------------------------------------------------------------------
// Crew
// ---------------------------------------------------------------------------

const CREW_TEMPLATES: Record<Discipline, string[]> = {
  vanguard: [
    '.....aaaa.....gg.',
    '....abccba...gGGg',
    '....bvvvwb...gGGg',
    '....bvvvvb....gg.',
    '..dd.abba.dd..k..',
    '.dDDdbbbbdDDd.k..',
    '.dDbbbeebbbDd.k..',
    '..abbbeebbba..k..',
    '..kabbbbbbak.kk..',
    '..kaffffffa.kk...',
    '....bba.abb......',
    '....bba.abb......',
    '....kka.akk......',
    '...kkk...kkk.....',
  ],
  marksman: [
    '.....aaaa.......',
    '....abbcca......',
    '....avvvwa......',
    '....abbbba......',
    '.....abba.......',
    '....dbbbbd......',
    '...dbbeebbd.....',
    '...bbbbbbbbgggg.',
    '..kbbkkkkkkGGGGg',
    '..k.affffaG.k...',
    '....bba.abb.....',
    '....bba.abb.....',
    '....kk...kk.....',
    '...kkk...kkk....',
  ],
  engineer: [
    '.....aaaa.......',
    '....abccba..x...',
    '....bvvvwb.xx...',
    '..ddbvvvvbdd....',
    '..dD.abba.Dd....',
    '..dDbbbbbbDd....',
    '..dDbbeebbDd.gg.',
    '..ddbbeebbdd.gG.',
    '...kbbbbbbkkkgG.',
    '...kaffffa..gg..',
    '....bba.abb.....',
    '....bba.abb.....',
    '....kk...kk.....',
    '...kkk...kkk....',
  ],
  medic: [
    '.....aaaa.......',
    '....abccba......',
    '....bvvvwb......',
    '....bvvvvb......',
    '.....abba.......',
    '...ccbbbbcc.....',
    '..cbbbrrbbbc....',
    '..bbbrrrrbbb....',
    '..kbbbrrbbbkgg..',
    '..k.affffa.kG...',
    '....bba.abb.....',
    '....bba.abb.....',
    '....aa...aa.....',
    '...kkk...kkk....',
  ],
  psion: [
    '.....aaaaa......',
    '....abbbbba.....',
    '...abaaaaaba....',
    '...ba.v.v.ab..e.',
    '...ba.....ab.eEe',
    '...abbbbbbba..e.',
    '..abbccccbbba.k.',
    '..bbcbeebcbbb.k.',
    '..kbbbeebbbbk.k.',
    '...abbbbbbba..k.',
    '...abbbbbbba..k.',
    '..abbbbbbbbba.k.',
    '..abbbbbbbbba...',
    '..aaakk.kkaaa...',
  ],
};

const CREW_PALETTES: Record<Discipline, Palette> = {
  vanguard: {
    a: '#2b3d5c', b: '#4a6a96', c: '#8fb3dd', d: '#d08a3a', D: '#8a5524', e: '#ffb347',
    v: '#ffb347', w: '#fff4cf', k: '#1a1d26', f: '#3e3628', g: '#c9d3e0', G: '#6c7a8f',
  },
  marksman: {
    a: '#3a442e', b: '#66764a', c: '#a6b87c', d: '#4b5240', e: '#7dff9a', v: '#7dff9a',
    w: '#eaffef', k: '#191d16', f: '#2e2a1f', g: '#b7bec9', G: '#5b6270',
  },
  engineer: {
    a: '#6a4710', b: '#c88e1d', c: '#f5cb56', d: '#454e5c', D: '#2c323c', e: '#4fd8ff',
    v: '#4fd8ff', w: '#e6fbff', k: '#1a1b20', f: '#3a3122', g: '#c9d3e0', G: '#6c7a8f', x: '#4fd8ff',
  },
  medic: {
    a: '#7d889c', b: '#d3dae6', c: '#ffffff', r: '#e03a48', e: '#ff5f6d', v: '#5ee8c5',
    w: '#e9fff9', k: '#1c1f27', f: '#3b414f', g: '#c9d3e0', G: '#6c7a8f',
  },
  psion: {
    a: '#26163d', b: '#4f327c', c: '#8a62c6', e: '#f3c6ff', E: '#c07cff', v: '#f3c6ff',
    k: '#9aa6bd',
  },
};

// ---------------------------------------------------------------------------
// Hostiles
// ---------------------------------------------------------------------------

const HUMANOID = [
  '.....hhh.......',
  '....hsssh......',
  '....svvvs......',
  '....sssSs......',
  '.....sSs.......',
  '...abbbbba.....',
  '..abbbccbba....',
  '..sbbbbbbbs....',
  '..s.ddddd.sgggg',
  '....bb.bb..GG..',
  '....bb.bb......',
  '....kk.kk......',
  '...kkk.kkk.....',
];

const HUMANOID_BIG = [
  '......hhhh.......',
  '.....hsssss......',
  '.....svvvvs......',
  '.....ssSsss......',
  '..ddd.sSSs.ddd...',
  '.dDDDbbbbbbDDDd..',
  '.dDbbbbccbbbbDd..',
  '..sbbbbccbbbbs...',
  '..ssbbbbbbbbss...',
  '..ss.ddddddd.ss..',
  '.....bbb.bbb.....',
  '.....bbb.bbb.....',
  '.....kkk.kkk.....',
  '....kkkk.kkkk....',
];

const SCAV_RAT = [
  '...hhh......',
  '..hsssh.....',
  '..svvs......',
  '..ssSs......',
  '.abbbba.....',
  'abbccbbs.g..',
  'sbbbbbbsgg..',
  '.sddddd.g...',
  '..bb.bb.....',
  '..kk.kk.....',
  '.kkk.kkk....',
];

const BOSS_HUMANOID = [
  '.......hhhhhh.......',
  '......hhsssssh......',
  '......ssvvvvss......',
  '......sssSSsss......',
  '..ggg..ssSSss..ggg..',
  '.gGGGGbbbbbbbbGGGGg.',
  '.gGGGbbbbccbbbbGGGg.',
  '..GbbbbbbccbbbbbbG..',
  '..sbbbbbeeeebbbbbs..',
  '.sssbbbbeeeebbbbsss.',
  '.sss.bbbbbbbbbb.sss.',
  '.sss.dddddddddd.sss.',
  '.....bbbb..bbbb.....',
  '.....bbbb..bbbb.....',
  '.....bbbb..bbbb.....',
  '.....kkkk..kkkk.....',
  '....kkkkk..kkkkk....',
];

const DRONE = [
  '....gggg....',
  '..gGGGGGGg..',
  '.gGaaaaaaGg.',
  'gGaabeebaaGg',
  'gGabeEEebaGg',
  'gGaabeebaaGg',
  '.gGaaaaaaGg.',
  '..gGGGGGGg..',
  '...k.kk.k...',
  '...k....k...',
];

const BOT = [
  '...gggggggg...',
  '..gGGGGGGGGg..',
  '..GaaaeeaaaG..',
  '..GaaaeEaaaG..',
  '.ddGGGGGGGGdd.',
  'dDDbbbbbbbbDDd',
  'dDbbbccccbbbDd',
  'dDbbbbbbbbbbDd',
  '.dkkkkkkkkkkd.',
  'kKkKkKkKkKkKkK',
  '.kkkkkkkkkkkk.',
];

const MECH = [
  '.....gggggg.....',
  '....gGaaaaGg....',
  '....GaeeEeaG....',
  '....gGaaaaGg....',
  '.dd..GGGGGG..dd.',
  'dDDdbbbbbbbbdDDd',
  'dDDbbbbccbbbbDDd',
  'gg.bbbbccbbbb.gg',
  'GG.bbbbbbbbbb.GG',
  'gg..aaaaaaaa..gg',
  '....bbb..bbb....',
  '....bbb..bbb....',
  '...dbbb..bbbd...',
  '...ddDd..dDdd...',
  '..kkkkk..kkkkk..',
];

const FOUNDRY = [
  '......eeeeeeee......',
  '....eeEEEEEEEEee....',
  '...eEEEeeEEeeEEEe...',
  '...eEEeeEEEEeeEEe...',
  '...gEEEEEEEEEEEEg...',
  '....gGGGGGGGGGGg....',
  '..ddd.GaaaaaaG.ddd..',
  '.dDDDdbbbbbbbbdDDDd.',
  'dDDDbbbbbccbbbbbDDDd',
  'gGG.bbbbbccbbbbb.GGg',
  'gGG.bbbbbbbbbbbb.GGg',
  'gg...aaaaaaaaaa...gg',
  '.....bbbb..bbbb.....',
  '.....bbbb..bbbb.....',
  '....dbbbb..bbbbd....',
  '....dDDDd..dDDDd....',
  '...kkkkkk..kkkkkk...',
];

const SKITTER = [
  '..k......k..',
  '...k....k...',
  '....bbbb....',
  '.k.bccccb.k.',
  'k.bbeccebb.k',
  '.kbbbbbbbbk.',
  'k.kbbaabbk.k',
  '.k.kaaaak.k.',
  '..k..kk..k..',
];

const STALKER = [
  '..........bb..',
  '........bbcbb.',
  '.......bbbeeb.',
  '......bbbbbsss',
  '.....bbbbbb...',
  '....bbccbbb...',
  '...abbcccbb...',
  '..aabbbbbbbs..',
  '.aa.bbbbbb.ss.',
  'a...bb..bb....',
  '...bb....bb...',
  '..kkk....kkk..',
];

const SPITTER = [
  '....dddd....',
  '...dDDDDd...',
  '..dDeeeeDd..',
  '..dDeEEeDd..',
  '..ddDDDDdd..',
  '...bbbbbb...',
  '..bccbbccb..',
  '.bbbbbbbbbb.',
  '.bb.bbbb.bb.',
  '.k..k..k..k.',
  'k...k..k...k',
];

const BRUTE = [
  '......bbbbb......',
  '.....bcccccb.....',
  '....bbeebeebb....',
  '...dbbbbbbbbbd...',
  '..dDDbbsssbbDDd..',
  '.dDDbbbbbbbbbDDd.',
  'dDDbbbbccbbbbbDDd',
  'dDbbbbccccbbbbbDd',
  '.ssbbbbbbbbbbbss.',
  'sss.bbbbbbbbb.sss',
  'ss..aaaaaaaaa..ss',
  '....bbbb.bbbb....',
  '...bbbb...bbbb...',
  '..kkkk.....kkkk..',
];

const BROODMOTHER = [
  '.......dddddd.......',
  '.....ddDDDDDDdd.....',
  '....dDDeeDDeeDDd....',
  '....dDDDDDDDDDDd....',
  'kk...dDDsssDDDd...kk',
  '.kk.bbbbbbbbbbbb.kk.',
  '..kbbccbbbbbbccbbk..',
  'kkkbccccbbbbccccbkkk',
  '...bbccbbeebbccbbb..',
  '..kbbbbbeeeebbbbbbk.',
  '.kkbbbbbbeebbbbbbbkk',
  'kk..abbbbbbbbbbbba.k',
  '....aaabbbbbbaaa....',
  '...kk.aaaaaaaa.kk...',
  '..kk...k....k...kk..',
  '.kk...kk....kk...kk.',
];

const THRALL = [
  '.....hhh......',
  '....hsssh.....',
  '....sveVs.....',
  '....sSSSs.....',
  '...abbbbba....',
  '..sbbbbbbbs...',
  '.s.bbbccbb.s..',
  's..bbbbbbb..s.',
  '...abbbbba....',
  '....bb.bb.....',
  '...bb...bb....',
  '...kk...kk....',
];

const ROBED = [
  '.....aaaa......',
  '....abbbba.....',
  '...abaaaaba....',
  '...ba.e.e.b....',
  '...ba.....b....',
  '...abbbbbba..g.',
  '..abbccccbba.g.',
  '..sbbceecbbs.g.',
  '..sbbbeebbbssG.',
  '...abbbbbba..g.',
  '...abbbbbba..g.',
  '..abbbbbbbba...',
  '..aaaaaaaaaa...',
];

const HIEROPHANT = [
  '....e..e..e....',
  '....ddddddd....',
  '....aaaaaaa....',
  '...abbbbbbba...',
  '...ba.e.e.ab...',
  '...ba.....ab...',
  '..dabbbbbbbad..',
  '.dDbbccccccbDd.',
  '.dsbbcceeccbsd.',
  '..sbbbbeebbbs..',
  '...abbbbbbba...',
  '...abbbbbbba...',
  '..abbbbbbbbba..',
  '.abbbbbbbbbbba.',
  '.aaaaaaaaaaaaa.',
];

const VOICE = [
  '........eeee........',
  '......eeEEEEee......',
  '.....eE..ee..Ee.....',
  '....e...dddd...e....',
  '.......aaaaaa.......',
  '......abbbbbba......',
  '.....ab.eeee.ba.....',
  '.....ab......ba.....',
  '..dd.aabbbbbbaa.dd..',
  '.dDDdbbccccccbbdDDd.',
  'dDDsbbcceeeeccbbsDDd',
  '.d.sbbbceeeecbbbs.d.',
  '....abbbceecbbba....',
  '....abbbbbbbbbba....',
  '...abbbbbbbbbbbba...',
  '..abbbbbbbbbbbbbba..',
  '..a.a.a.a.a.a.a.a...',
];

interface HostileArt {
  rows: string[];
  palette: Palette;
}

const SKIN = { s: '#c99a7a', S: '#8f6650' };
const PALE = { s: '#b8c0b0', S: '#7e8a7c' };

const HOSTILE_ART: Record<string, HostileArt> = {
  // Scavengers: patched leathers, goggles, scavenged metal.
  scav_rat: { rows: SCAV_RAT, palette: { ...SKIN, h: '#7a4b2a', v: '#ffd24a', a: '#4a3a2a', b: '#7b5a3a', c: '#a8805a', d: '#3a2e22', k: '#1d1814', g: '#8fa0b5' } },
  scav_thug: { rows: HUMANOID_BIG, palette: { ...SKIN, h: '#2a2a2a', v: '#ff5a3c', a: '#3f3a33', b: '#6e5d48', c: '#9b8569', d: '#5c4a36', D: '#8c7458', k: '#1d1814' } },
  scav_gunner: { rows: HUMANOID, palette: { ...SKIN, h: '#c23b2b', v: '#ffd24a', a: '#3e4434', b: '#5f6a4c', c: '#8a9870', d: '#3a2e22', k: '#1d1814', g: '#a7b2c2', G: '#4d5563' } },
  scav_patcher: { rows: HUMANOID, palette: { ...SKIN, h: '#d9d9d9', v: '#6de8ff', a: '#6b6f78', b: '#a8adb8', c: '#d6dae2', d: '#c23b2b', k: '#1d1814', g: '#c23b2b', G: '#7a1f18' } },
  scav_firebug: { rows: HUMANOID, palette: { ...SKIN, h: '#ff7a2f', v: '#ffd24a', a: '#5a2a18', b: '#8e4321', c: '#c46a31', d: '#3a2e22', k: '#1d1814', g: '#ff9b3d', G: '#7a3a12' } },
  scav_warlord: { rows: HUMANOID_BIG, palette: { ...SKIN, h: '#b02a2a', v: '#ff3c3c', a: '#2c2a2a', b: '#55504a', c: '#8a8478', d: '#a7b2c2', D: '#5d6676', k: '#141210' } },
  scrap_baron: { rows: BOSS_HUMANOID, palette: { ...SKIN, h: '#d4a017', v: '#ff3c3c', a: '#2c2a2a', b: '#6b5b3e', c: '#a8905a', d: '#3a2e22', e: '#ffcf4a', g: '#c9d3e0', G: '#6c7a8f', k: '#141210' } },
  // Synthetics: white plastics, steel, cyan/red sensors.
  rivet_drone: { rows: DRONE, palette: { a: '#39424f', b: '#5c6878', e: '#ff4b4b', E: '#ffd0d0', g: '#b9c3d1', G: '#6d7888', k: '#2a2f38' } },
  sentry_drone: { rows: DRONE, palette: { a: '#2a4a5a', b: '#3f6e85', e: '#4fd8ff', E: '#e6fbff', g: '#d7e2ee', G: '#7a8da3', k: '#2a2f38' } },
  demolition_bot: { rows: BOT, palette: { a: '#2a2f38', e: '#ffb347', E: '#fff2c4', g: '#c9d3e0', G: '#6c7a8f', b: '#c8a12a', c: '#f0cf5a', d: '#3c4450', D: '#262b33', k: '#15171c', K: '#4a515d' } },
  warden_mech: { rows: MECH, palette: { a: '#2a2f38', e: '#ff4b4b', E: '#ffd0d0', g: '#dfe6ef', G: '#7f8b9b', b: '#b9c3d1', c: '#e9eef5', d: '#5a6576', D: '#3a4250', k: '#15171c' } },
  foundry_mind: { rows: FOUNDRY, palette: { e: '#9df0ff', E: '#3fb7d9', a: '#2a2f38', g: '#dfe6ef', G: '#7f8b9b', b: '#b9c3d1', c: '#e9eef5', d: '#5a6576', D: '#3a4250', k: '#15171c' } },
  // Xenos: chitin, bioluminescence.
  xeno_skitter: { rows: SKITTER, palette: { a: '#2a1a3a', b: '#5b3b6e', c: '#8a5fa0', e: '#b6ff4a', k: '#1c1224' } },
  xeno_stalker: { rows: STALKER, palette: { a: '#2a1a3a', b: '#4a3760', c: '#7a5f95', e: '#b6ff4a', s: '#d8d0e0', k: '#1c1224' } },
  xeno_spitter: { rows: SPITTER, palette: { b: '#4a3760', c: '#7a5f95', d: '#3f6e2a', D: '#5f9a3a', e: '#b6ff4a', E: '#f0ffd0', k: '#1c1224' } },
  xeno_brute: { rows: BRUTE, palette: { a: '#2a1a3a', b: '#5a3f70', c: '#8a6aa6', d: '#7a2f4a', D: '#a8456a', e: '#ff5af0', s: '#d8d0e0', k: '#1c1224' } },
  broodmother: { rows: BROODMOTHER, palette: { a: '#2a1a3a', b: '#5a3f70', c: '#8a6aa6', d: '#7a2f4a', D: '#a8456a', e: '#b6ff4a', s: '#d8d0e0', k: '#1c1224' } },
  // Cult: robes, sigils, psionic glow.
  cult_thrall: { rows: THRALL, palette: { ...PALE, h: '#3a3a3a', v: '#ff5af0', e: '#ff5af0', V: '#ff5af0', a: '#3a2a2a', b: '#5e4545', c: '#8a6a6a', k: '#1a1414' } },
  cult_acolyte: { rows: ROBED, palette: { ...PALE, a: '#3a1420', b: '#6e2234', c: '#a8384f', e: '#ff8ae0', g: '#c9a24a', G: '#7a5a1a' } },
  cult_zealot: { rows: ROBED, palette: { ...PALE, a: '#1f1f2a', b: '#3a3a4f', c: '#5a5a78', e: '#ff5a5a', g: '#c9d3e0', G: '#6c7a8f' } },
  cult_hierophant: { rows: HIEROPHANT, palette: { ...PALE, a: '#3a1420', b: '#6e2234', c: '#c9a24a', d: '#c9a24a', D: '#7a5a1a', e: '#ff8ae0' } },
  voice_of_the_signal: { rows: VOICE, palette: { ...PALE, a: '#20102a', b: '#3e1f52', c: '#c9a24a', d: '#c9a24a', D: '#7a5a1a', e: '#ff8ae0', E: '#ffd6f5' } },
};

/** Fallback for unknown templates (mods, tests). */
const FALLBACK: HostileArt = { rows: HUMANOID, palette: { ...SKIN, h: '#444', v: '#f44', a: '#333', b: '#666', c: '#999', d: '#444', k: '#111', g: '#aaa', G: '#555' } };

const glyphToDiscipline = new Map(Object.values(DISCIPLINE_DEFS).map((d) => [d.glyph, d.id]));

export function crewDiscipline(unit: Pick<CombatUnit, 'glyph'>): Discipline {
  return glyphToDiscipline.get(unit.glyph) ?? 'vanguard';
}

export function crewSprite(discipline: Discipline): HTMLCanvasElement {
  return cached(`crew:${discipline}`, () => buildSprite(CREW_TEMPLATES[discipline], CREW_PALETTES[discipline]));
}

export function hostileSprite(templateId: string): HTMLCanvasElement {
  return cached(`hostile:${templateId}`, () => {
    const art = HOSTILE_ART[templateId] ?? FALLBACK;
    return buildSprite(art.rows, art.palette);
  });
}

/** Sprite for a combat unit, facing right (or left when `flip`). */
export function unitSprite(unit: Pick<CombatUnit, 'faction' | 'sourceId' | 'glyph'>, flip = false): HTMLCanvasElement {
  const key = unit.faction === 'crew' ? `crew:${crewDiscipline(unit)}` : `hostile:${unit.sourceId}`;
  const base = unit.faction === 'crew' ? crewSprite(crewDiscipline(unit)) : hostileSprite(unit.sourceId);
  return flip ? cached(`${key}:flip`, () => flipped(base)) : base;
}

export function unitFlash(unit: Pick<CombatUnit, 'faction' | 'sourceId' | 'glyph'>, flip: boolean, color = '#ffffff'): HTMLCanvasElement {
  const key = unit.faction === 'crew' ? `crew:${crewDiscipline(unit)}` : `hostile:${unit.sourceId}`;
  return cached(`${key}:${flip}:sil:${color}`, () => silhouette(unitSprite(unit, flip), color));
}

/** Floating units hover instead of standing (no shadow contact, bob animation). */
export function hovers(unit: Pick<CombatUnit, 'faction' | 'sourceId'>): boolean {
  return unit.faction === 'hostile' && (unit.sourceId === 'rivet_drone' || unit.sourceId === 'sentry_drone' || unit.sourceId === 'voice_of_the_signal');
}

// ---------------------------------------------------------------------------
// Props and cover
// ---------------------------------------------------------------------------

const PROP_ART: Record<string, HostileArt> = {
  fuel_cell: {
    rows: [
      '...gggg...',
      '..gGGGGg..',
      '.aabbbbaa.',
      '.abccccba.',
      '.aekkekka.',
      '.akkekkea.',
      '.akekkeka.',
      '.abbbbbba.',
      '.abccccba.',
      '.aabbbbaa.',
      '..GGGGGG..',
    ],
    palette: { a: '#8a3a12', b: '#d8661d', c: '#ff9b3d', k: '#1d1814', e: '#ffd24a', g: '#c9d3e0', G: '#6c7a8f' },
  },
  power_node: {
    rows: [
      '....ee....',
      '...eEEe...',
      '....ee....',
      '..gGGGGg..',
      '..GaeeaG..',
      '..GaEEaG..',
      '..GaeeaG..',
      '..GaEEaG..',
      '.gGGGGGGg.',
      '.GkkkkkkG.',
      'gGGGGGGGGg',
    ],
    palette: { a: '#1f3a4a', e: '#4fd8ff', E: '#e6fbff', g: '#b9c3d1', G: '#5c6878', k: '#1a1d26' },
  },
  coolant_tank: {
    rows: [
      '..gggggg..',
      '.gccccccg.',
      '.cbbbbbbc.',
      '.bwbbbbbb.',
      '.bwbeebbb.',
      '.bbbeebbb.',
      '.bwbbbbbb.',
      '.bbbbbbbb.',
      '.aaaaaaaa.',
      '.gGGGGGGg.',
    ],
    palette: { a: '#3a6a8a', b: '#6fb8de', c: '#bfeaff', w: '#ffffff', e: '#1f4a66', g: '#c9d3e0', G: '#6c7a8f' },
  },
  toxic_vat: {
    rows: [
      '.gggggggg.',
      'gGeeeeeeGg',
      'gaEeeEeeag',
      '.abbbbbba.',
      '.ayyyyyya.',
      '.akykykya.',
      '.ayyyyyya.',
      '.abbbbbba.',
      '.aaaaaaaa.',
      '.GGGGGGGG.',
    ],
    palette: { a: '#2e4a1e', b: '#5c8a2e', y: '#f2c54b', k: '#1d2a14', e: '#b6ff4a', E: '#f0ffd0', g: '#c9d3e0', G: '#6c7a8f' },
  },
  coolant_valve: {
    rows: [
      '...rrrr...',
      '..r.RR.r..',
      '.r..RR..r.',
      '.rRRrrRRr.',
      '.r..RR..r.',
      '..r.RR.r..',
      '...rrrr...',
      '....gg....',
      'ggggGGgggg',
      'GbbbbbbbbG',
      'GaaaaaaaaG',
      'gggggggggg',
    ],
    palette: { r: '#d84a3a', R: '#8a2a20', g: '#c9d3e0', G: '#6c7a8f', a: '#3a6a8a', b: '#6fb8de' },
  },
  fuel_pump: {
    rows: [
      '..gggggg..',
      '.gGGGGGGg.',
      '.GaaaaaaG.',
      '.GaeeeeaG.',
      '.GaaaaaaGk',
      '.GbbbbbbG.k',
      '.GbccccbG.k',
      '.GbbbbbbGkk',
      '.GbbbbbbG.',
      'gGGGGGGGGg',
    ],
    palette: { a: '#1d1814', e: '#ffb347', b: '#8a5a1a', c: '#c58a3a', g: '#c9d3e0', G: '#6c7a8f', k: '#2a2a2a' },
  },
};

export function propSprite(propId: string): HTMLCanvasElement {
  return cached(`prop:${propId}`, () => {
    const art = PROP_ART[propId] ?? PROP_ART['fuel_cell']!;
    return buildSprite(art.rows, art.palette);
  });
}

export function propFlash(propId: string): HTMLCanvasElement {
  return cached(`prop:${propId}:flash`, () => silhouette(propSprite(propId), '#ffffff'));
}

const CRATES: HostileArt[] = [
  {
    rows: [
      'gggggggggggg',
      'gccccccccccg',
      'gcbbbbbbbbcg',
      'gcbybbbbbbcg',
      'gcbbyybbbbcg',
      'gcbbbbyybbcg',
      'gcbbbbbbybcg',
      'gcbbbbbbbbcg',
      'gccccccccccg',
      'GaaaaaaaaaaG',
      'GaaaaaaaaaaG',
    ],
    palette: { g: '#8a6a3a', G: '#5a4426', c: '#b58a4a', b: '#8f6a36', y: '#f2c54b', a: '#4a3820' },
  },
  {
    rows: [
      '.gggggggggg.',
      'gGGGGGGGGGGg',
      'GaeeaeaeeaaG',
      'GaaaaaaaaaaG',
      'GbbbbbbbbbbG',
      'GbccbbbbccbG',
      'GbbbbbbbbbbG',
      'GbbbbbbbbbbG',
      'GGGGGGGGGGGG',
      'GkkkkkkkkkkG',
    ],
    palette: { g: '#b9c3d1', G: '#5c6878', a: '#15202a', e: '#4fd8ff', b: '#3a4352', c: '#556070', k: '#262b33' },
  },
  {
    rows: [
      '............',
      '.yyykkkyyyk.',
      'gyyykkkyyykg',
      'gGGGGGGGGGGg',
      'gbbbbbbbbbbg',
      'gbccbbbbccbg',
      'gbbbbbbbbbbg',
      'gbbbbbbbbbbg',
      'gGGGGGGGGGGg',
      'gaaaaaaaaaag',
    ],
    palette: { y: '#f2c54b', k: '#1a1b20', g: '#7f8b9b', G: '#4a5361', b: '#5c6878', c: '#7f8b9b', a: '#2e343e' },
  },
];

export function coverSprite(variant: number): HTMLCanvasElement {
  const i = Math.abs(variant) % CRATES.length;
  return cached(`cover:${i}`, () => buildSprite(CRATES[i]!.rows, CRATES[i]!.palette));
}
