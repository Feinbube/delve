/**
 * All pixel art: units (crew by discipline, every enemy template), props, cover and
 * skill icons. Templates describe fills only; outlines are added by buildSprite.
 *
 * Template legend (per palette): a/b/c = main material dark/mid/light, d/D = secondary,
 * v/w = visor/glint, e = emissive, k = near-black, g/G = metal light/dark, s/S = skin,
 * r/R = red, x/y/z = extra.
 */
import { CAPTAIN_ID, currentSetting, DISCIPLINE_DEFS, type CombatUnit, type Discipline } from '../../core';
import { FANTASY_CREW_PALETTES, FANTASY_CREW_TEMPLATES, FANTASY_PROP_ART, fantasyHostilePalette } from './fantasy';
import { buildSprite, cached, flipped, shade, silhouette, type Palette } from './pixels';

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
  // Biomancer: field coat over a bio-suit, a vine whip, a glowing graft on the shoulder.
  biomancer: [
    '.....aaaa.......',
    '....abccba......',
    '....bvvvwb......',
    '..e.bvvvvb......',
    '.eEe.abba.......',
    '..ddbbbbbbd.....',
    '..dbbeebbbbd....',
    '..dbbeebbbbdx...',
    '..kbbbbbbbbkxx..',
    '...affffffa..x..',
    '...dbba.abbd..x.',
    '....bba.abb...x.',
    '....kk...kk.....',
    '...kkk...kkk....',
  ],
  // Necrotech: long rubber apron, a bone-white skull rebreather, a needle rig on the arm.
  necrotech: [
    '.....aaaaa......',
    '....accccca.....',
    '....cvkcvkc.....',
    '....ccckccc.....',
    '.....ckkkc......',
    '...aabbbbbaa....',
    '..abbbeebbbba.g.',
    '..bbbbeebbbbbgG.',
    '..kbbbbbbbbbkg..',
    '...abbbbbbba....',
    '...abbbbbbba....',
    '...abbbbbbba....',
    '....aa...aa.....',
    '...kkk...kkk....',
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
  biomancer: {
    a: '#1f3a2a', b: '#3f6e48', c: '#7fb07a', d: '#6a4a2a', e: '#b6ff4a', E: '#f0ffd0', v: '#b6ff4a',
    w: '#f0ffd0', k: '#141a12', f: '#3a2e1e', x: '#5f9a3a',
  },
  necrotech: {
    a: '#26282e', b: '#4a4e58', c: '#d8d4c4', e: '#7dffb0', v: '#7dffb0', k: '#121316',
    g: '#c9d3e0', G: '#6c7a8f',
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

// Ironmark Company (M5): steel plate, signal yellow.
const SHIELDBEARER = [
  '.....hhh.........',
  '....hvvvh........',
  '....sssSs........',
  '.....sSs.........',
  '...abbbbba.gggg..',
  '..abbbccbbagGGGg.',
  '..sbbbbbbbsgGeGg.',
  '..s.ddddd..gGGGg.',
  '....bb.bb..gGGGg.',
  '....bb.bb...ggg..',
  '....kk.kk........',
  '...kkk.kkk.......',
];

const EXO = [
  '......gggg.......',
  '.....gvvvvg......',
  '.....gGGGGg......',
  '.ddd.aaaaaa.ddd..',
  'dDDDdbbbbbbdDDDd.',
  'dDeDbbbccbbbDeDd.',
  '.dddbbbccbbbbddd.',
  '.gg.abbbbbba..gg.',
  '.GG..dddddd...GG.',
  '.gg..bbb.bbb..gg.',
  '.....bbb.bbb.....',
  '....dDDd.dDDd....',
  '....kkkk.kkkk....',
];

// The Lattice (M5): living crystal around a glowing core.
const SHARD = [
  '.....c.....',
  '....cbb....',
  '...cbbba...',
  '..cbbebba..',
  '..cbeEeba..',
  '...cbeba...',
  '....cba....',
  '.....a.....',
  '...........',
  '....k.k....',
];

const CRYSTAL_SENTINEL = [
  '......c.......',
  '.....cba......',
  '....cbeba.....',
  '.....cba......',
  '..c.cbbba.a...',
  '.cb.cbebba.ba.',
  '.cbcbbEbbbaba.',
  '..b.cbebba.a..',
  '....cbbbba....',
  '....cb..ba....',
  '...cbb..bba...',
  '...dd....dd...',
];

const COLOSSUS = [
  '.......cc.........',
  '......cbba........',
  '.....cbebba.......',
  '..c..cbbbba...c...',
  '.cbbcbbbbbbacbba..',
  'cbbbcbbeebbbcbbba.',
  'cbebcbeEEebbcbebba',
  '.cbbcbbeebbbacbba.',
  '..cb.cbbbbba..ba..',
  '.....cbbbbba......',
  '....cbba.cbba.....',
  '....cbba.cbba.....',
  '...cbbba.cbbba....',
  '...ddddd.ddddd....',
];

const CURATOR = [
  '........gg........',
  '.....c..gg..c.....',
  '....cb.cbba.ba....',
  '...cbbcbbbbabba...',
  '...cbbcbeebbbba...',
  '..cbbcbeEEebbbba..',
  '..cbbcbeEEebbbba..',
  '...cbbcbeebbbba...',
  '....cbcbbbbaba....',
  '.....c.cbba.a.....',
  '........ba........',
  '.......c..a.......',
  '......c....a......',
];

const ARCHITECT = [
  '.........gg.........',
  '......c..gg..a......',
  '.....cbagGGgcba.....',
  '....cbbacbbacbba....',
  '..c.cbbbbeebbbba.a..',
  '.cb.cbbbeEEebbba.ba.',
  'cbbccbbbeEEebbbbabba',
  'cbebcbbbbeebbbbbaeba',
  '.cbbcbbbbbbbbbbbabb.',
  '..cb.cbbbbbbbbba.b..',
  '.....cbbbbbbbbba....',
  '.....cbbba..cbba....',
  '....cbbbba..cbbba...',
  '....cbbba....cbba...',
  '...ddddd......ddddd.',
];

// The Leviathan (M5): a station-sized xeno, here only its head and forelimbs.
const LEVIATHAN = [
  '.......cccc..........',
  '.....ccbbbbcc........',
  '....cbbbbbbbbc.......',
  '...cbbeebbeebbc..c...',
  '...cbbEebbEebbbc.cc..',
  '..cbbbbbbbbbbbbbccbc.',
  '..cbbkkkkkkkkbbbbbbc.',
  '.cdbkDsDsDsDkbbbbbc..',
  '.cdbkkkkkkkkkbbbbc...',
  'cddabbbbbbbbbbbbc....',
  'cd.aabbbbbbbbbbaa....',
  'c..aa.ab..ab.aa.aa...',
  '...a..ab..ab..a..a...',
  '..kk..kk..kk..kk.kk..',
];

interface HostileArt {
  rows: string[];
  palette: Palette;
}

const TURRET = [
  '............',
  '....gggg....',
  '.kkgGGGGgkk.',
  'kGGgaeeagGGk',
  '.kkgaEEagkk.',
  '....gaag....',
  '...dDDDDd...',
  '..dDDDDDDd..',
  '.dDDkddkDDd.',
  '.kk..kk..kk.',
];

const POD = [
  '....DD....',
  '...DddD...',
  '..DcbbcD..',
  '.DcbeebcD.',
  '.cbbEEbbc.',
  '.cbbeebbc.',
  '..cbbbbc..',
  '.k.cbbc.k.',
  'k..kkkk..k',
  '..k....k..',
];

const SKIN = { s: '#c99a7a', S: '#8f6650' };
const PALE = { s: '#b8c0b0', S: '#7e8a7c' };
const HOLLOW = { s: '#9aa0b8', S: '#5e6280' };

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
  // Arsenal hostiles (M2).
  scav_cutter: { rows: HUMANOID, palette: { ...SKIN, h: '#3a2a22', v: '#ff3c3c', a: '#5a1e1a', b: '#8a2e26', c: '#b8503a', d: '#3a2e22', k: '#1d1814', g: '#c9c2b8', G: '#ff7a2f' } },
  scav_sniper: { rows: HUMANOID, palette: { ...SKIN, h: '#3f4a2a', v: '#9df0ff', a: '#2f3a24', b: '#4a5a34', c: '#6e7f4a', d: '#2a2a22', k: '#1d1814', g: '#5d6676', G: '#2a2f38' } },
  shrike_captain: { rows: HUMANOID, palette: { ...SKIN, h: '#e8e0d0', v: '#5ee8c5', a: '#1c2a3a', b: '#2e4a66', c: '#4f7aa0', d: '#14202c', k: '#0e141c', g: '#d9d9d9', G: '#8a8478' } },
  scav_gunslinger: { rows: HUMANOID, palette: { ...SKIN, h: '#c23b2b', v: '#ffd24a', a: '#4a2e1c', b: '#7a4b2a', c: '#a8703e', d: '#2a1e16', k: '#1d1814', g: '#d9d9d9', G: '#8a8478' } },
  scav_chemist: { rows: HUMANOID, palette: { ...SKIN, h: '#5f9a3a', v: '#b6ff4a', a: '#3f5a2a', b: '#6a8a3a', c: '#9ab85a', d: '#2a3a1e', k: '#141a10', g: '#b6ff4a', G: '#3f6e2a' } },
  scav_butcher: { rows: HUMANOID_BIG, palette: { ...SKIN, h: '#1a1a1a', v: '#ff3c3c', a: '#3a2a2a', b: '#d6d0c4', c: '#a82a2a', d: '#5a1e1a', D: '#8a2e26', k: '#141210' } },
  repair_drone: { rows: DRONE, palette: { a: '#2f5a3a', b: '#4f8a5a', e: '#ffd24a', E: '#fff2c4', g: '#e6ecf2', G: '#8a96a8', k: '#2a2f38' } },
  riot_android: { rows: HUMANOID_BIG, palette: { s: '#c9d3e0', S: '#7f8b9b', h: '#2a2f38', v: '#4fd8ff', a: '#1f2a3a', b: '#2f4a6e', c: '#e9eef5', d: '#3a4250', D: '#5a6576', k: '#15171c' } },
  tesla_drone: { rows: DRONE, palette: { a: '#3a2a5a', b: '#5a3f8a', e: '#9df0ff', E: '#ffffff', g: '#c9b8ff', G: '#6a5a9a', k: '#2a2f38' } },
  artillery_walker: { rows: MECH, palette: { a: '#2a2f38', e: '#ffb347', E: '#fff2c4', g: '#dfe6ef', G: '#7f8b9b', b: '#c8702a', c: '#f09a4a', d: '#5a4030', D: '#3a2a20', k: '#15171c' } },
  bastion_frame: { rows: MECH, palette: { a: '#2a2f38', e: '#4fd8ff', E: '#e6fbff', g: '#e9eef5', G: '#8a96a8', b: '#3f6e95', c: '#7fb0d8', d: '#2a3a50', D: '#1f2a3a', k: '#15171c' } },
  xeno_stinger: { rows: STALKER, palette: { a: '#2a3a10', b: '#4a6a1a', c: '#8ab83a', e: '#ffd24a', s: '#e0e8c0', k: '#141a08' } },
  xeno_sporecaster: { rows: SPITTER, palette: { b: '#6a3a1a', c: '#a85a2a', d: '#8a6a1a', D: '#d8a83a', e: '#ffd24a', E: '#fff2c4', k: '#24140a' } },
  xeno_ravager: { rows: BRUTE, palette: { a: '#0f2a2a', b: '#1f4a4a', c: '#3a7a7a', d: '#1a3a5a', D: '#2a5a8a', e: '#6dffe0', s: '#d0e8e8', k: '#081414' } },
  cult_mindbreaker: { rows: ROBED, palette: { ...PALE, a: '#2a1a3a', b: '#4a2a6e', c: '#7a4aa8', e: '#c07cff', g: '#c9a24a', G: '#7a5a1a' } },
  cult_gravitist: { rows: ROBED, palette: { ...PALE, a: '#101a2a', b: '#1f3050', c: '#3a5a8a', e: '#6de8ff', g: '#c9d3e0', G: '#6c7a8f' } },
  cult_blood_priest: { rows: ROBED, palette: { ...PALE, a: '#3a0a10', b: '#6e1420', c: '#a82a38', e: '#ff4b4b', g: '#e0d0b0', G: '#8a7a5a' } },
  cult_harbinger: { rows: HIEROPHANT, palette: { ...PALE, a: '#101014', b: '#24242e', c: '#c9a24a', d: '#c9a24a', D: '#7a5a1a', e: '#6de8ff' } },
  hollow_husk: { rows: THRALL, palette: { ...HOLLOW, h: '#14141c', v: '#9a8cff', e: '#c0b4ff', V: '#9a8cff', a: '#1f2030', b: '#3a3c52', c: '#5e6280', k: '#0a0a12' } },
  hollow_drifter: { rows: HUMANOID, palette: { ...HOLLOW, h: '#20203a', v: '#c0b4ff', a: '#1a1a2e', b: '#34365a', c: '#5a5e8a', d: '#101020', k: '#07070e', g: '#9a8cff', G: '#4a3e9a' } },
  hollow_warden: { rows: HUMANOID_BIG, palette: { ...HOLLOW, h: '#14141c', v: '#9a8cff', a: '#1a1a26', b: '#3a3c52', c: '#6a6e90', d: '#2a2050', D: '#4a3e9a', k: '#07070e' } },
  hollow_mender: { rows: ROBED, palette: { ...HOLLOW, a: '#14142a', b: '#2a2c4c', c: '#4a4e7a', e: '#c0b4ff', g: '#e0e4f0', G: '#7a7ea0' } },
  hollow_engine: { rows: MECH, palette: { a: '#14141c', e: '#9a8cff', E: '#e6e0ff', g: '#8a8ea8', G: '#4a4e66', b: '#2a2c40', c: '#4a4e6a', d: '#1a1a26', D: '#0e0e16', k: '#07070e' } },
  hollow_seer: { rows: HIEROPHANT, palette: { ...HOLLOW, a: '#0e0e1a', b: '#22223a', c: '#9a8cff', d: '#9a8cff', D: '#4a3e9a', e: '#ffffff' } },
  hollow_king: { rows: BOSS_HUMANOID, palette: { ...HOLLOW, h: '#9a8cff', v: '#ffffff', a: '#0e0e16', b: '#2a2c40', c: '#4a4e6a', d: '#14141c', e: '#c0b4ff', g: '#c9d3e0', G: '#4a3e9a', k: '#07070e' } },
  scav_houndmaster: { rows: HUMANOID, palette: { ...SKIN, h: '#5a3a22', v: '#ff9b3d', a: '#3a2e22', b: '#6e5a3e', c: '#9a8058', d: '#2a1e16', k: '#1d1814', g: '#9aa6b8', G: '#5a6576' } },
  // Ironmark Company: steel plate and signal yellow.
  ironmark_hireling: { rows: HUMANOID, palette: { ...SKIN, h: '#3a3a30', v: '#ffd23a', a: '#3a3f44', b: '#5a6268', c: '#7a848c', d: '#2a2e33', k: '#14171c', g: '#9aa6b8', G: '#4a5566' } },
  ironmark_trooper: { rows: HUMANOID, palette: { ...SKIN, h: '#2a3340', v: '#ffd23a', a: '#2a3340', b: '#44546a', c: '#6e8299', d: '#ffd23a', D: '#a88a1a', k: '#14171c', g: '#9aa6b8', G: '#4a5566' } },
  ironmark_shieldbearer: { rows: SHIELDBEARER, palette: { ...SKIN, h: '#2a3340', v: '#ffd23a', a: '#2a3340', b: '#44546a', c: '#6e8299', d: '#ffd23a', D: '#a88a1a', k: '#14171c', g: '#ffd23a', G: '#44546a', e: '#fff6c8' } },
  ironmark_marksman: { rows: HUMANOID, palette: { ...SKIN, h: '#1f262e', v: '#ff5a3c', a: '#2a3340', b: '#3a4a3a', c: '#5a6a5a', d: '#ffd23a', k: '#14171c', g: '#5d6676', G: '#2a2f38' } },
  ironmark_breacher: { rows: HUMANOID_BIG, palette: { ...SKIN, h: '#2a3340', v: '#ff9b3d', a: '#2a3340', b: '#44546a', c: '#6e8299', d: '#c8702a', D: '#ffd23a', k: '#14171c' } },
  ironmark_corpsman: { rows: HUMANOID, palette: { ...SKIN, h: '#d6d0c4', v: '#6de8ff', a: '#44546a', b: '#c9d3e0', c: '#e9eef5', d: '#ffd23a', k: '#14171c', g: '#e03a48', G: '#7a1f18' } },
  ironmark_operator: { rows: HUMANOID, palette: { ...SKIN, h: '#3a2a1a', v: '#4fd8ff', a: '#2a3340', b: '#44546a', c: '#6e8299', d: '#ffd23a', k: '#14171c', g: '#4fd8ff', G: '#2a6e85' } },
  ironmark_exo: { rows: EXO, palette: { h: '#2a3340', v: '#ffd23a', a: '#2a3340', b: '#44546a', c: '#6e8299', d: '#ffd23a', D: '#a88a1a', k: '#14171c', g: '#9aa6b8', G: '#4a5566', e: '#ff9b3d' } },
  ironmark_officer: { rows: HUMANOID_BIG, palette: { ...SKIN, h: '#1a1a1a', v: '#ffd23a', a: '#1f262e', b: '#2a3340', c: '#ffd23a', d: '#44546a', D: '#6e8299', k: '#0e1014' } },
  iron_marshal: { rows: BOSS_HUMANOID, palette: { ...SKIN, h: '#d6d0c4', v: '#ffd23a', a: '#1f262e', b: '#44546a', c: '#6e8299', d: '#2a3340', e: '#ffd23a', g: '#ffe58a', G: '#a88a1a', k: '#0e1014' } },
  // The Lattice: teal crystal, a gold core.
  lattice_shardling: { rows: SHARD, palette: { a: '#1c3a46', b: '#2f6f80', c: '#7fe0e8', d: '#16262c', e: '#ffe27a', E: '#fffbe0', g: '#ffe27a', G: '#a8862a', k: '#0c1418' } },
  lattice_sentinel: { rows: CRYSTAL_SENTINEL, palette: { a: '#1c3a46', b: '#2f6f80', c: '#7fe0e8', d: '#16262c', e: '#ffe27a', E: '#fffbe0', g: '#ffe27a', G: '#a8862a', k: '#0c1418' } },
  lattice_resonator: { rows: SHARD, palette: { a: '#1c3a46', b: '#3f5a90', c: '#7fe0e8', d: '#16262c', e: '#c07cff', E: '#fffbe0', g: '#ffe27a', G: '#a8862a', k: '#0c1418' } },
  lattice_weaver: { rows: CRYSTAL_SENTINEL, palette: { a: '#1c3a46', b: '#2f8070', c: '#7fe0e8', d: '#16262c', e: '#7dff9a', E: '#fffbe0', g: '#ffe27a', G: '#a8862a', k: '#0c1418' } },
  lattice_encaser: { rows: CRYSTAL_SENTINEL, palette: { a: '#1c3a46', b: '#6fa8c0', c: '#e6fbff', d: '#16262c', e: '#bfefff', E: '#fffbe0', g: '#ffe27a', G: '#a8862a', k: '#0c1418' } },
  lattice_colossus: { rows: COLOSSUS, palette: { a: '#1c3a46', b: '#2f6f80', c: '#7fe0e8', d: '#16262c', e: '#ffe27a', E: '#fffbe0', g: '#ffe27a', G: '#a8862a', k: '#0c1418' } },
  the_curator: { rows: CURATOR, palette: { a: '#1c3a46', b: '#3a8a9a', c: '#7fe0e8', d: '#16262c', e: '#ffe27a', E: '#fffbe0', g: '#ffe27a', G: '#a8862a', k: '#0c1418' } },
  the_architect: { rows: ARCHITECT, palette: { a: '#1c3a46', b: '#24505e', c: '#bff4f8', d: '#16262c', e: '#ffffff', E: '#ffe27a', g: '#ffe27a', G: '#a8862a', k: '#0c1418' } },
  // Tier-5 xeno boss.
  xeno_leviathan: { rows: LEVIATHAN, palette: { a: '#2a1a3a', b: '#4a2f5e', c: '#7a5a95', d: '#7a2f4a', D: '#e6e0d0', s: '#e6e0d0', e: '#ff5af0', E: '#ffd6f5', k: '#1c1224' } },
  // Summons (either side can call them).
  autoturret: { rows: TURRET, palette: { a: '#2a2f38', g: '#c9d3e0', G: '#6c7a8f', e: '#ffb347', E: '#fff2c4', d: '#3c4450', D: '#5a6576', k: '#15171c' } },
  combat_drone: { rows: DRONE, palette: { a: '#3a3f2a', b: '#5c6a3a', e: '#ffb347', E: '#fff2c4', g: '#c9d3e0', G: '#6c7a8f', k: '#2a2f38' } },
  medi_drone: { rows: DRONE, palette: { a: '#d6dae2', b: '#a8adb8', e: '#ff4b4b', E: '#ffd0d0', g: '#ffffff', G: '#8a96a8', k: '#2a2f38' } },
  skitterling: { rows: SKITTER, palette: { a: '#3a2a4a', b: '#7a5f95', c: '#b08acb', e: '#e6ff9a', k: '#1c1224' } },
  faithful: { rows: THRALL, palette: { ...PALE, h: '#1a1a2a', v: '#6de8ff', e: '#6de8ff', V: '#6de8ff', a: '#1f2a3a', b: '#3a4a5e', c: '#6a7a8e', k: '#10141a' } },
  phantom: { rows: ROBED, palette: { ...PALE, a: '#3a2a6e', b: '#6a5ab8', c: '#a89af0', e: '#ffffff', g: '#c07cff', G: '#6a3a9a' } },
  war_hound: { rows: STALKER, palette: { a: '#2a2f38', b: '#5a6576', c: '#9aa6b8', e: '#ff4b4b', s: '#e9eef5', k: '#15171c' } },
  spore_pod: { rows: POD, palette: { b: '#8a6a1a', c: '#d8a83a', d: '#5a3a1a', D: '#a85a2a', e: '#b6ff4a', E: '#f0ffd0', k: '#24140a' } },
  splice_wolf: { rows: STALKER, palette: { a: '#2a3a2a', b: '#4f6e4a', c: '#8fb07a', e: '#b6ff4a', s: '#e6f0d0', k: '#121a10' } },
  razorback: { rows: BRUTE, palette: { a: '#2a2018', b: '#5a4630', c: '#8a7048', d: '#3f6e2a', D: '#5f9a3a', e: '#ffd24a', s: '#e6dcc0', k: '#140f0a' } },
  void_stalker: { rows: STALKER, palette: { a: '#0e0e1a', b: '#2a2c4c', c: '#4a4e7a', e: '#c0b4ff', s: '#e0e4f0', k: '#07070e' } },
  rigged_corpse: { rows: THRALL, palette: { s: '#b8b4a4', S: '#7e7a6c', h: '#2a2a2a', v: '#7dffb0', e: '#7dffb0', V: '#7dffb0', a: '#2a2c30', b: '#4a4e54', c: '#c9d3e0', k: '#101114' } },
  void_husk: { rows: THRALL, palette: { ...HOLLOW, h: '#0e0e16', v: '#ffffff', e: '#c0b4ff', V: '#ffffff', a: '#14142a', b: '#2a2c4c', c: '#4a4e7a', k: '#07070e' } },
  // Carriers of the caller skills.
  xeno_shepherd: { rows: SPITTER, palette: { b: '#3a4a2a', c: '#6a8a4a', d: '#5a3a1a', D: '#8a6a2a', e: '#b6ff4a', E: '#f0ffd0', k: '#141a0a' } },
  xeno_alpha: { rows: STALKER, palette: { a: '#2a1a1a', b: '#5a2f3a', c: '#8a4a5a', e: '#ffb347', s: '#f0e0d0', k: '#160c0c' } },
  cult_bonecantor: { rows: ROBED, palette: { ...PALE, a: '#2a2a2a', b: '#4a4a46', c: '#d8d4c4', e: '#7dffb0', g: '#c9a24a', G: '#7a5a1a' } },
  hollow_gravewright: { rows: ROBED, palette: { ...HOLLOW, a: '#141420', b: '#2a2c3a', c: '#d8d4e4', e: '#7dffb0', g: '#9a8cff', G: '#4a3e9a' } },
  hollow_reaper: { rows: HIEROPHANT, palette: { ...HOLLOW, a: '#0a0a12', b: '#1a1a2a', c: '#d8d4e4', d: '#7dffb0', D: '#3a8a5a', e: '#7dffb0' } },
};

const fantasyArt = new Map<string, HostileArt>();

/** A hostile's art in the active setting (fantasy re-dresses the palette). */
function hostileArt(templateId: string): HostileArt | undefined {
  const art = HOSTILE_ART[templateId];
  if (!art || currentSetting() !== 'fantasy') return art;
  let f = fantasyArt.get(templateId);
  if (!f) {
    f = { rows: art.rows, palette: fantasyHostilePalette(templateId, art.palette) };
    fantasyArt.set(templateId, f);
  }
  return f;
}

const crewRows = (d: Discipline): string[] => (currentSetting() === 'fantasy' ? FANTASY_CREW_TEMPLATES : CREW_TEMPLATES)[d];

/** The palette a hostile (or summon) is painted with: portraits reuse its colours. */
export function hostilePalette(templateId: string): Palette | null {
  return hostileArt(templateId)?.palette ?? null;
}

/** Fallback for unknown templates (mods, tests). */
const FALLBACK: HostileArt = { rows: HUMANOID, palette: { ...SKIN, h: '#444', v: '#f44', a: '#333', b: '#666', c: '#999', d: '#444', k: '#111', g: '#aaa', G: '#555' } };

const glyphToDiscipline = new Map(Object.values(DISCIPLINE_DEFS).map((d) => [d.glyph, d.id]));

export function crewDiscipline(unit: Pick<CombatUnit, 'glyph'>): Discipline {
  return glyphToDiscipline.get(unit.glyph) ?? 'vanguard';
}

/** A class's uniform colours (main and dark), for things drawn without the sprite. */
export function crewColors(discipline: Discipline, id?: string): { main: string; dark: string } {
  const p = crewPalette(discipline, id === CAPTAIN_ID);
  return { main: p['b'] ?? '#8a96a8', dark: p['a'] ?? '#3a4558' };
}

export function crewSprite(discipline: Discipline, id?: string): HTMLCanvasElement {
  const captain = id === CAPTAIN_ID;
  return cached(`crew:${discipline}${captain ? captainKey() : ''}`, () => buildSprite(crewRows(discipline), crewPalette(discipline, captain)));
}

/** The captain wears their own colours over their class's sprite (set from the save). */
let captainColors: { outfit: string; trim: string } | null = null;

export function setCaptainColors(colors: { outfit: string; trim: string } | null): void {
  captainColors = colors;
}

function captainKey(): string {
  return captainColors ? `:captain:${captainColors.outfit}${captainColors.trim}` : '';
}

/** Uniform shades and accent letters of each class sprite. */
const UNIFORM: Record<Discipline, string[]> = { vanguard: ['a', 'b', 'c'], marksman: ['a', 'b', 'c'], engineer: ['a', 'b', 'c'], medic: ['a', 'b', 'c'], psion: ['a', 'b'], biomancer: ['a', 'b', 'c'], necrotech: ['a', 'b'] };
const ACCENT: Record<Discipline, string[]> = { vanguard: ['d', 'D'], marksman: ['d'], engineer: ['d', 'D'], medic: ['r'], psion: ['c'], biomancer: ['d'], necrotech: ['e'] };

function crewPalette(discipline: Discipline, captain: boolean): Palette {
  const base = (currentSetting() === 'fantasy' ? FANTASY_CREW_PALETTES : CREW_PALETTES)[discipline];
  if (!captain || !captainColors) return base;
  const { outfit, trim } = captainColors;
  const pal: Palette = { ...base };
  const [dark, main, light] = UNIFORM[discipline];
  if (dark) pal[dark] = shade(outfit, 0.55);
  if (main) pal[main] = outfit;
  if (light) pal[light] = shade(outfit, 1.45);
  const [accent, accentDark] = ACCENT[discipline];
  if (accent) pal[accent] = trim;
  if (accentDark) pal[accentDark] = shade(trim, 0.62);
  return pal;
}

/** Is this unit the captain (drawn in their own colours)? */
const isCaptain = (unit: Pick<CombatUnit, 'faction' | 'sourceId'>): boolean => unit.faction === 'crew' && unit.sourceId === CAPTAIN_ID;

/** Remains on the floor: a body a Necrotech can still raise, burst or harvest. */
const REMAINS = [
  '................',
  '....bb..........',
  '...bccb.....b...',
  '...bkcb..bbccb..',
  '....bb..bccbb...',
  '..b.bccccb......',
  '.bcbbbcbbcb..b..',
  '..b..b.b..bbcb..',
  '...........bb...',
];

export function remainsSprite(): HTMLCanvasElement {
  const fantasy = currentSetting() === 'fantasy';
  return cached(`remains:${fantasy}`, () => buildSprite(REMAINS, fantasy ? { b: '#8a7e6a', c: '#e8dcc0', k: '#2a1a10' } : { b: '#6a7080', c: '#c9cfd8', k: '#7dffb0' }));
}

export function hostileSprite(templateId: string): HTMLCanvasElement {
  return cached(`hostile:${templateId}`, () => {
    const art = hostileArt(templateId) ?? FALLBACK;
    return buildSprite(art.rows, art.palette);
  });
}

/** Crew members are drawn by class; everyone else (hostiles, either side's summons) by template. */
function drawnAsCrew(unit: Pick<CombatUnit, 'faction' | 'sourceId'>): boolean {
  return unit.faction === 'crew' && HOSTILE_ART[unit.sourceId] === undefined;
}

function spriteKey(unit: Pick<CombatUnit, 'faction' | 'sourceId' | 'glyph'>): string {
  return drawnAsCrew(unit) ? `crew:${crewDiscipline(unit)}${isCaptain(unit) ? captainKey() : ''}` : `hostile:${unit.sourceId}`;
}

/** Sprite for a combat unit, facing right (or left when `flip`). */
export function unitSprite(unit: Pick<CombatUnit, 'faction' | 'sourceId' | 'glyph'>, flip = false): HTMLCanvasElement {
  const base = drawnAsCrew(unit) ? crewSprite(crewDiscipline(unit), unit.sourceId) : hostileSprite(unit.sourceId);
  return flip ? cached(`${spriteKey(unit)}:flip`, () => flipped(base)) : base;
}

export function unitFlash(unit: Pick<CombatUnit, 'faction' | 'sourceId' | 'glyph'>, flip: boolean, color = '#ffffff'): HTMLCanvasElement {
  return cached(`${spriteKey(unit)}:${flip}:sil:${color}`, () => silhouette(unitSprite(unit, flip), color));
}

// ---------------------------------------------------------------------------
// Poses: extra frames derived from each template
// ---------------------------------------------------------------------------

/**
 * idle: the template as drawn. breathe: everything above the legs sinks a pixel.
 * walkA/walkB: one foot lifts. lean: the upper body tips a pixel forward (attacks).
 * recoil: it tips back (hits). Every pose is padded the same way, so frames line up
 * at the feet and the centre.
 */
export type Pose = 'idle' | 'breathe' | 'walkA' | 'walkB' | 'lean' | 'recoil';
export const POSES: Pose[] = ['idle', 'breathe', 'walkA', 'walkB', 'lean', 'recoil'];

export function poseRows(rows: string[], pose: Pose): string[] {
  const width = Math.max(...rows.map((r) => r.length));
  const g = ['.'.repeat(width + 2), ...rows.map((r) => `.${r.padEnd(width, '.')}.`)].map((r) => r.split(''));
  const H = g.length;
  const W = width + 2;
  const legs = Math.max(2, Math.round((H - 1) * 0.3));
  const L = H - legs;
  const mid = Math.floor(W / 2);
  const out = g.map((r) => [...r]);
  const at = (x: number, y: number) => g[y]?.[x] ?? '.';
  switch (pose) {
    case 'walkA':
    case 'walkB': {
      const left = pose === 'walkA';
      for (let y = L; y < H; y++) for (let x = 0; x < W; x++) if (x < mid === left) out[y]![x] = at(x, y + 1);
      break;
    }
    case 'breathe':
      for (let y = 1; y <= L; y++) {
        for (let x = 0; x < W; x++) {
          const above = at(x, y - 1);
          if (y < L || above !== '.') out[y]![x] = above;
        }
      }
      out[0] = Array<string>(W).fill('.');
      break;
    case 'lean':
    case 'recoil': {
      const dx = pose === 'lean' ? 1 : -1;
      for (let y = 0; y < L; y++) for (let x = 0; x < W; x++) out[y]![x] = at(x - dx, y);
      break;
    }
    case 'idle':
      break;
  }
  return out.map((r) => r.join(''));
}

function artOf(unit: Pick<CombatUnit, 'faction' | 'sourceId' | 'glyph'>): HostileArt {
  if (drawnAsCrew(unit)) {
    const d = crewDiscipline(unit);
    return { rows: crewRows(d), palette: crewPalette(d, isCaptain(unit)) };
  }
  return hostileArt(unit.sourceId) ?? FALLBACK;
}

/** The template a unit is drawn from (its rows, before outline and rim light). */
export function artRows(unit: Pick<CombatUnit, 'faction' | 'sourceId' | 'glyph'>): string[] {
  return artOf(unit).rows;
}

/** A unit in a pose, facing right (or left when `flip`). */
export function unitFrame(unit: Pick<CombatUnit, 'faction' | 'sourceId' | 'glyph'>, pose: Pose, flip = false): HTMLCanvasElement {
  const key = `${spriteKey(unit)}:pose:${pose}`;
  const base = cached(key, () => {
    const art = artOf(unit);
    return buildSprite(poseRows(art.rows, pose), art.palette);
  });
  return flip ? cached(`${key}:flip`, () => flipped(base)) : base;
}

export function frameFlash(unit: Pick<CombatUnit, 'faction' | 'sourceId' | 'glyph'>, pose: Pose, flip: boolean, color: string): HTMLCanvasElement {
  return cached(`${spriteKey(unit)}:pose:${pose}:${flip}:sil:${color}`, () => silhouette(unitFrame(unit, pose, flip), color));
}

const classUnit = (discipline: Discipline, id?: string) => ({ faction: 'crew' as const, sourceId: id === CAPTAIN_ID ? CAPTAIN_ID : `class:${discipline}`, glyph: DISCIPLINE_DEFS[discipline].glyph });

/** A crew member's class sprite in a pose (the ship hub). The captain wears their own colours. */
export function crewFrame(discipline: Discipline, pose: Pose, flip = false, id?: string): HTMLCanvasElement {
  return unitFrame(classUnit(discipline, id), pose, flip);
}

/** The same frame as a flat silhouette, for light falling on it. */
export function crewFrameFlash(discipline: Discipline, pose: Pose, flip: boolean, color: string, id?: string): HTMLCanvasElement {
  return frameFlash(classUnit(discipline, id), pose, flip, color);
}

const HOVERING = new Set(['rivet_drone', 'sentry_drone', 'repair_drone', 'tesla_drone', 'voice_of_the_signal', 'combat_drone', 'medi_drone', 'phantom', 'lattice_shardling', 'lattice_resonator', 'the_curator']);

/** Floating units hover instead of standing (no shadow contact, bob animation). */
export function hovers(unit: Pick<CombatUnit, 'faction' | 'sourceId'>): boolean {
  return HOVERING.has(unit.sourceId);
}

// ---------------------------------------------------------------------------
// Props and cover
// ---------------------------------------------------------------------------

const PROP_ART: Record<string, HostileArt> = {
  ammo_crate: {
    rows: [
      '..........',
      '..........',
      '.dddddddd.',
      '.dDDDDDDd.',
      '.daakaaad.',
      '.dabbkbad.',
      '.dakakkad.',
      '.dabbbbad.',
      '.dddddddd.',
      '.k......k.',
    ],
    palette: { a: '#3a4a2a', b: '#5a6a3a', d: '#c8a12a', D: '#ffd23a', k: '#1d1814' },
  },
  resonance_crystal: {
    rows: [
      '....c.....',
      '...cba....',
      '...cba.c..',
      '..cbeba.a.',
      '..cbEbacb.',
      '.c.cbeacba',
      '.cbcbebaba',
      '.cbcbbbaba',
      '..dddddddd',
      '..kkkkkkkk',
    ],
    palette: { a: '#1c3a46', b: '#2f6f80', c: '#7fe0e8', e: '#ffe27a', E: '#ffffff', d: '#16262c', k: '#0c1418' },
  },
  cryo_pod: {
    rows: [
      '..gggggg..',
      '.gGccccGg.',
      '.gcbbbbcg.',
      '.gcbwbbcg.',
      '.gcbsSbcg.',
      '.gcbSsbcg.',
      '.gcbbbbcg.',
      '.gGccccGg.',
      '.gaeaeaag.',
      '.GGGGGGGG.',
    ],
    palette: { a: '#1f4a66', b: '#6fb8de', c: '#bfeaff', w: '#ffffff', s: '#9aa6b8', S: '#5c6878', e: '#4fd8ff', g: '#c9d3e0', G: '#6c7a8f' },
  },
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
    const art = (currentSetting() === 'fantasy' ? FANTASY_PROP_ART[propId] : undefined) ?? PROP_ART[propId] ?? PROP_ART['fuel_cell']!;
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
