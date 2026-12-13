/**
 * 10x10 pixel skill icons: a white glyph on a plate tinted by discipline (or by role
 * for universal skills). One glyph per family of skills keeps the set small.
 */
import { currentSetting, getSkill, type Discipline, type SkillDef } from '../../core';
import { buildSprite, cached, shade } from './pixels';

const GLYPHS: Record<string, string[]> = {
  hammer: ['..####....', '..#####...', '..####....', '...#......', '....#.....', '.....#....', '......#...', '.......#..', '........#.', '..........'],
  crosshair: ['....#.....', '..#####...', '.#..#..#..', '.#.....#..', '###.#.###.', '.#.....#..', '.#..#..#..', '..#####...', '....#.....', '..........'],
  pistol: ['..........', '.########.', '.########.', '.###......', '.##.......', '.##.......', '..........', '..........', '..........', '..........'],
  shotgun: ['.......#..', '......#...', '.####.....', '.#####.#..', '.####.....', '......#...', '.......#..', '..........', '..........', '..........'],
  flame: ['....#.....', '...##.....', '...###.#..', '..####.#..', '..#####...', '.######...', '.##..###..', '.#....##..', '..#..##...', '...###....'],
  bolt: ['.....##...', '....##....', '...##.....', '..######..', '.....##...', '....##....', '...##.....', '..##......', '.#........', '..........'],
  grenade: ['....##....', '...#..#...', '..####....', '.######...', '.##.###...', '.######...', '.######...', '..####....', '..........', '..........'],
  flask: ['...##.....', '...##.....', '...##.....', '..####....', '.######...', '.#.####...', '.######...', '..####....', '..........', '..........'],
  cloud: ['..........', '...##.....', '..####.##.', '.#########', '##########', '##########', '.########.', '..........', '..........', '..........'],
  shield: ['.########.', '.#......#.', '.#.####.#.', '.#.####.#.', '.#.####.#.', '..#.##.#..', '...#..#...', '....##....', '..........', '..........'],
  cross: ['...####...', '...####...', '########..', '########..', '...####...', '...####...', '..........', '..........', '..........', '..........'],
  syringe: ['........#.', '.......#..', '......##..', '.....###..', '....###...', '...###....', '..###.....', '.##.......', '#.........', '..........'],
  eye: ['..........', '...####...', '.##....##.', '#..###...#', '#..#.#...#', '#..###...#', '.##....##.', '...####...', '..........', '..........'],
  brain: ['..######..', '.#.#..#.#.', '#.##.##.##', '#..#..#..#', '#.##.##.##', '.#..##..#.', '..######..', '....##....', '....##....', '..........'],
  wave: ['..........', '#...#.....', '.#...#....', '..#...#...', '..#...#...', '.#...#....', '#...#.....', '..........', '..........', '..........'],
  lock: ['...####...', '..#....#..', '..#....#..', '.########.', '.###..###.', '.####.###.', '.###..###.', '.########.', '..........', '..........'],
  vortex: ['..#####...', '.#.....#..', '#..###..#.', '#.#...#.#.', '#.#.#.#.#.', '#.#..##.#.', '#..#....#.', '.#..####..', '..#.......', '..........'],
  claw: ['#...#...#.', '#...#...#.', '.#...#...#', '.#...#...#', '..#...#..#', '..#...#..#', '...#...#..', '..........', '..........', '..........'],
  droplet: ['....#.....', '....#.....', '...###....', '...###....', '..#####...', '..##.##...', '..#####...', '...###....', '..........', '..........'],
  snow: ['....#.....', '.#..#..#..', '..#.#.#...', '...###....', '#########.', '...###....', '..#.#.#...', '.#..#..#..', '....#.....', '..........'],
  boot: ['..........', '##........', '..###.....', '##.##.....', '...##.....', '...#####..', '..#######.', '..#######.', '..........', '..........'],
  palm: ['..#.#.#...', '..#.#.#...', '..#.#.#.#.', '..######.#', '..#######.', '..######..', '...####...', '...####...', '..........', '..........'],
  gear: ['...#..#...', '..######..', '.##....##.', '.#..##..#.', '.#..##..#.', '.##....##.', '..######..', '...#..#...', '..........', '..........'],
  magnet: ['.###..###.', '.###..###.', '.##....##.', '.##....##.', '.##....##.', '..##..##..', '...####...', '..........', '..........', '..........'],
  burst: ['#...#...#.', '.#..#..#..', '..#.#.#...', '...###....', '#########.', '...###....', '..#.#.#...', '.#..#..#..', '#...#...#.', '..........'],
  heart: ['..........', '.##...##..', '####.####.', '#########.', '#########.', '.#######..', '..#####...', '...###....', '....#.....', '..........'],
  portal: ['...####...', '..#....#..', '.#..##..#.', '.#.#..#.#.', '.#.#..#.#.', '.#..##..#.', '..#....#..', '...####...', '..........', '..........'],
  skull: ['..#####...', '.#######..', '.#..#..#..', '.#..#..#..', '.#######..', '..#.#.#...', '..#####...', '..........', '..........', '..........'],
  fist: ['..........', '.######...', '.#.#.#.#..', '.#######..', '.#######..', '..######..', '..#####...', '#...#...#.', '.#..#..#..', '..........'],
  shell: ['...####...', '..#.##.#..', '.#.####.#.', '.##.##.##.', '.#.####.#.', '.##.##.##.', '..######..', '..........', '..........', '..........'],
  arrow: ['......###.', '.......##.', '......#.#.', '.....#....', '....#.....', '...#......', '..#.......', '.#........', '..........', '..........'],
  needle: ['.........#', '........#.', '.......#..', '......#...', '.....#....', '....#.....', '...##.....', '..###.....', '..##......', '..........'],
  pill: ['..........', '....###...', '...#####..', '..###.###.', '.###.###..', '.#####....', '..###.....', '..........', '..........', '..........'],
  blade: ['.........#', '........##', '.......##.', '......##..', '.....##...', '.#..##....', '..###.....', '..##......', '.#..#.....', '#.........'],
  axe: ['.....####.', '....######', '.....#####', '....#.###.', '...#......', '..#.......', '.#........', '#.........', '..........', '..........'],
  bullets: ['..#....#..', '.###..###.', '.###..###.', '.###..###.', '.###..###.', '.###..###.', '#####.####', '..........', '..........', '..........'],
  drone: ['#..####..#', '.########.', '#..#..#..#', '...####...', '..##..##..', '..#....#..', '..........', '..........', '..........', '..........'],
  chain: ['.##.......', '#..#......', '#..##.....', '.##..#....', '....#.##..', '.....#..#.', '......#..#', '.......##.', '..........', '..........'],
  star: ['....#.....', '....#.....', '.#..#..#..', '..#.#.#...', '####.####.', '..#.#.#...', '.#..#..#..', '....#.....', '....#.....', '..........'],
  mask: ['..........', '.########.', '#.##..##.#', '#.#....#.#', '#.##..##.#', '.########.', '..##..##..', '..........', '..........', '..........'],
  web: ['#...#...#.', '.#..#..#..', '..#####...', '..#.#.#...', '#########.', '..#.#.#...', '..#####...', '.#..#..#..', '#...#...#.', '..........'],
  hourglass: ['..######..', '..#....#..', '...#..#...', '....##....', '....##....', '...#..#...', '..#.##.#..', '..######..', '..........', '..........'],
  swap: ['...#......', '..##......', '.########.', '..##......', '...#..#...', '......##..', '.########.', '......##..', '......#...', '..........'],
  horn: ['.......#..', '.....###..', '..######..', '#########.', '#########.', '..######..', '.....###..', '.......#..', '..........', '..........'],
  jaw: ['#.#.#.#.#.', '##########', '#........#', '#........#', '##########', '#.#.#.#.#.', '..........', '..........', '..........', '..........'],
  bomb: ['......#...', '.....#....', '..####....', '.######...', '.######...', '..####.##.', '......####', '......####', '.......##.', '..........'],
  beam: ['#.........', '##........', '.##.......', '..########', '..########', '.##.......', '##........', '#.........', '..........', '..........'],
  hex: ['....#.....', '...#.#....', '..#...#...', '.#..#..#..', '#..###..#.', '.#..#..#..', '..#...#...', '...#.#....', '....#.....', '..........'],
  wrench: ['.##.......', '#.#.......', '#..#......', '.####.....', '....##....', '.....##...', '......##..', '.......##.', '........##', '..........'],
  leaf: ['.......##.', '.....####.', '...######.', '..#####.#.', '.####.##..', '.###.##...', '.#.##.....', '#.........', '..........', '..........'],
  turret: ['..........', '....####..', '...#....##', '..######..', '..#.##.#..', '...####...', '....##....', '..######..', '.########.', '..........'],
  crystal: ['....#.....', '...###....', '..#.###...', '..#.###.#.', '.##.####..', '.##.####..', '..#.###...', '...###....', '....#.....', '..........'],
  rune: ['...###....', '..#...#...', '..#.#.#...', '..#...#...', '...###....', '....#.....', '.#######..', '....#.....', '...#.#....', '..#...#...'],
};

const SKILL_GLYPH: Record<string, string> = {
  // Biomancer and Necrotech.
  barbed_lash: 'chain', bonded_beast: 'jaw', pack_command: 'horn', sap_mend: 'leaf', snare_vines: 'web', feral_form: 'claw',
  rallying_howl: 'horn', entangle: 'web', barkskin: 'shell', call_razorback: 'jaw', pack_mending: 'leaf', thorn_volley: 'needle',
  stampede: 'jaw', wild_growth: 'leaf', primal_roar: 'wave', hollow_hound: 'portal', rot_bloom: 'cloud', devouring_vines: 'vortex',
  leech_bolt: 'needle', bone_thrall: 'skull', raise_dead: 'skull', corpse_burst: 'burst', grave_chill: 'snow', sacrifice: 'bomb',
  soul_harvest: 'heart', life_leech: 'droplet', bone_armor: 'shell', plague_cloud: 'cloud', enfeeble: 'hex', death_knell: 'hourglass',
  dark_frenzy: 'mask', bone_ward: 'shield', grave_swap: 'swap', army_of_the_dead: 'skull', soul_storm: 'vortex', entropy_touch: 'palm',
  grave_tide: 'wave', hollow_rising: 'skull',
  // Pair techniques.
  pin_and_pound: 'arrow', breach_charge: 'bomb', battle_triage: 'cross', kinetic_slam: 'fist', mauling_charge: 'claw', blood_oath: 'blade',
  smart_round: 'crosshair', tranq_shot: 'syringe', mindsight_shot: 'eye', hunting_party: 'horn', rot_round: 'bullets', field_hospital: 'cross',
  psi_amplifier: 'wave', bio_bomb: 'leaf', galvanic_raise: 'bolt', soothing_mind: 'brain', verdant_bloom: 'leaf', plague_doctor: 'mask',
  mind_meld: 'brain', soul_rend: 'blade', rot_and_bloom: 'leaf',
  dash: 'boot', shove: 'palm', interact: 'gear', siphon: 'brain', stabilize: 'heart',
  shock_maul: 'hammer', breach_shotgun: 'shotgun', flamer: 'flame', adrenal_surge: 'arrow', bulwark: 'shield',
  mag_tether: 'magnet', seismic_slam: 'fist',
  rail_rifle: 'crosshair', quickdraw: 'pistol', field_dressing: 'cross', target_paint: 'eye', suppressing_fire: 'shotgun', deadeye: 'skull',
  arc_caster: 'bolt', rivet_driver: 'needle', shield_projector: 'shield', frag_grenade: 'grenade', incendiary_grenade: 'flame',
  accelerant_flask: 'flask', smoke_canister: 'cloud', overload_pulse: 'burst',
  needle_pistol: 'needle', sedative_jab: 'syringe', triage: 'cross', combat_stim: 'pill', cryo_canister: 'snow',
  purge_protocol: 'droplet', nanite_cloud: 'cloud',
  mind_spike: 'brain', kinetic_wave: 'wave', psychic_mending: 'heart', phase_step: 'portal', stasis_lock: 'lock', singularity: 'vortex',
  rending_claws: 'claw', acid_spit: 'droplet', chitin_harden: 'shell', pounce: 'arrow', brood_shriek: 'wave',
  event_horizon: 'rune', null_round: 'rune', vacuum_charge: 'rune', hollow_ward: 'rune', unmaking: 'rune',
  // Arsenal
  chain_blade: 'blade', cleave: 'axe', gut_punch: 'fist', executioner: 'axe', bone_breaker: 'hammer', rampage: 'burst',
  stand_fast: 'shield', shield_wall: 'shield', guardian_leap: 'boot', fortress_protocol: 'lock', war_cry: 'horn', ground_pound: 'fist',
  intimidate: 'skull', battering_ram: 'wave', power_fist: 'fist', burst_carbine: 'bullets', ap_round: 'crosshair', headshot: 'skull',
  ricochet: 'chain', incendiary_rounds: 'flame', fan_the_hammer: 'bullets', concussive_shot: 'burst', flashbang: 'star', hunters_mark: 'eye',
  camo_cloak: 'mask', tactical_retreat: 'boot', rally: 'horn', survival_instinct: 'heart', lancer_beam: 'beam', bullet_storm: 'bullets',
  coilgun: 'beam', trauma_kit: 'cross', chain_lightning: 'chain', emp_burst: 'bolt', system_shock: 'bolt', tesla_storm: 'bolt',
  cluster_bomb: 'bomb', thermite_charge: 'grenade', detonator: 'bomb', napalm_strike: 'flame', repair_swarm: 'wrench', targeting_uplink: 'crosshair',
  deflector_field: 'shield', plasma_torch: 'flame', gauss_driver: 'magnet', toxin_dart: 'needle', vital_scalpel: 'blade', neurotoxin: 'flask',
  virulent_cloud: 'cloud', catalyst: 'flask', quarantine: 'snow', plague_bomb: 'cloud', mending_field: 'heart', transfusion: 'droplet',
  adrenaline_shot: 'syringe', nerve_booster: 'pill', pain_editor: 'syringe', berserker_serum: 'pill', lazarus_protocol: 'heart', defibrillator: 'bolt',
  sedative_rifle: 'syringe', psychic_lash: 'brain', psychic_leech: 'droplet', dread: 'hex', mind_blast: 'wave', hex: 'hex',
  psychic_storm: 'vortex', gravity_well: 'vortex', crushing_gravity: 'fist', repulsor_field: 'wave', displacement: 'swap', time_slip: 'hourglass',
  psi_barrier: 'shield', empathic_link: 'heart', signal_hymn: 'horn', mass_hysteria: 'brain', psi_blade: 'blade', venom_sting: 'needle',
  feeding_frenzy: 'jaw', web_spray: 'web', burrow: 'claw', regrowth: 'leaf', spore_burst: 'leaf', tail_sweep: 'wave',
  devour: 'jaw',
  deploy_turret: 'turret', combat_drone: 'drone', drone_swarm: 'drone', medi_drone: 'cross', spore_pod: 'leaf', unleash_hound: 'jaw',
  spawn_brood: 'claw', call_the_faithful: 'mask', phantom_double: 'swap',
  // Void, second wave
  gravity_slam: 'fist', void_aegis: 'shield', hollow_point: 'crosshair', rift_step: 'portal', collapse_field: 'vortex',
  entropy_cell: 'grenade', null_transfusion: 'droplet', void_suture: 'cross', hollow_echo: 'hex', oblivion: 'vortex',
  // Schematic weapons and psi techniques, second wave
  thunder_hammer: 'hammer', scattergun: 'shotgun', longshot_rifle: 'crosshair', arc_lance: 'beam', flak_launcher: 'bomb', bone_saw: 'blade',
  mind_lance: 'beam', mind_over_matter: 'shield', precog_shot: 'eye', psi_capacitor: 'bolt', empathic_surge: 'heart', thought_spear: 'brain',
  mind_fortress: 'shield',
  // Ironmark Company and the Lattice (M5)
  pin_down: 'crosshair', kill_order: 'eye', hailstorm: 'bullets', grapple_out: 'arrow', shield_bash: 'shield', hold_the_line: 'horn',
  breaching_charge: 'bomb', adaptive_plating: 'shield', fire_mission: 'flame', trauma_injector: 'syringe',
  crystal_shard: 'crystal', prism_beam: 'beam', refraction_ward: 'crystal', resonance_pulse: 'wave', stellar_lance: 'star',
  encase: 'snow', lattice_mend: 'crystal', shatter_strike: 'fist', crystal_eruption: 'crystal', maw_of_the_deep: 'jaw', starfall: 'star',
  // Supplies (items on the belt)
  hand_grenade: 'grenade', stun_grenade: 'star', emp_grenade: 'bolt', stim_shot: 'syringe', smoke_bomb: 'cloud', shield_cell: 'shield',
};

/** Fantasy glyphs: a bow, a potion, a sheaf of arrows. */
const FANTASY_GLYPHS: Record<string, string[]> = {
  bow: ['..##......', '...#.#....', '....##....', '....#.#...', '....#..#..', '....#..#..', '....#.#...', '....##....', '...#.#....', '..##......'],
  potion: ['...##.....', '...##.....', '..####....', '...##.....', '..####....', '.######...', '.#.#####..', '.######...', '..####....', '..........'],
  arrows: ['.#..#..#..', '###.###.##', '.#..#..#..', '.#..#..#..', '.#..#..#..', '.#..#..#..', '.#..#..#..', '##.###.###', '#.##.##.#.', '..........'],
};
/** Sci-fi glyphs and what they become in the fantasy setting. */
const FANTASY_GLYPH: Record<string, string> = { pistol: 'bow', shotgun: 'bow', syringe: 'potion', pill: 'potion', bullets: 'arrows', grenade: 'bomb', drone: 'eye' };

/** Plates in the fantasy setting: heraldic, warmer. */
const FANTASY_COLOR: Record<Discipline | 'any', string> = {
  vanguard: '#8a2a26',
  marksman: '#4e6a2a',
  engineer: '#a8701a',
  medic: '#b89a4a',
  psion: '#5a3a8a',
  biomancer: '#3e6a2a',
  necrotech: '#3a2a3a',
  any: '#5a6a2a',
};

export const DISCIPLINE_COLOR: Record<Discipline | 'any', string> = {
  vanguard: '#4a6a96',
  marksman: '#66764a',
  engineer: '#b07c18',
  medic: '#b8404c',
  psion: '#6a46a8',
  biomancer: '#3f8a4a',
  necrotech: '#3a4a46',
  any: '#4f7a2a',
};

function plateColor(skill: SkillDef): string {
  const fantasy = currentSetting() === 'fantasy';
  if (skill.id === 'siphon') return fantasy ? '#6a1a4a' : '#7a2fb8';
  if (skill.slot === 'universal') return fantasy ? '#4a3a2c' : '#3a4352';
  if (skill.slot === 'item') return '#8a5a1c';
  return (fantasy ? FANTASY_COLOR : DISCIPLINE_COLOR)[skill.discipline];
}

function glyphFor(skillId: string): string[] {
  const name = SKILL_GLYPH[skillId] ?? 'burst';
  if (currentSetting() !== 'fantasy') return GLYPHS[name]!;
  const swap = FANTASY_GLYPH[name];
  return (swap && (FANTASY_GLYPHS[swap] ?? GLYPHS[swap])) || GLYPHS[name]!;
}

/** 12x12 icon (10x10 glyph on a 1px-bordered plate). */
export function skillIcon(skillId: string): HTMLCanvasElement {
  return cached(`icon:${skillId}`, () => {
    const skill = getSkill(skillId);
    const glyph = glyphFor(skillId);
    const rows = ['pppppppppppp'];
    for (const line of glyph) rows.push(`p${line.replace(/\./g, 'q').replace(/#/g, 'w')}p`);
    rows.push('pppppppppppp');
    // Top-left bevel on the plate.
    const bevelled = rows.map((r, y) => (y === 1 ? r.replace(/q/g, 'h') : r));
    const fantasy = currentSetting() === 'fantasy';
    return buildSprite(bevelled, { p: fantasy ? '#2a1a0c' : '#0b0f18', q: plateColor(skill), h: shade(plateColor(skill), 1.35), w: fantasy ? '#fff0d0' : '#f4f7fb' }, null, false);
  });
}
