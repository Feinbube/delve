import type { Discipline, SkillId, StatBonus } from '../types';

export type NodeId = string;

/**
 * What a node needs besides its parent and skill points:
 * - pattern: the ship knows the skill (siphoned from a carrier or a retrieved schematic).
 *   Shared knowledge: once known, every crew member of the class can unlock the node.
 * - rune: one void rune, used up by the crew member who unlocks the node.
 * - psi: psi points, used up by the crew member who unlocks the node.
 */
export type NodeKey = { kind: 'pattern' } | { kind: 'rune' } | { kind: 'psi'; count: number };

export type NodeGrant = { kind: 'skill'; skill: SkillId } | { kind: 'stats'; bonus: StatBonus; label: string };

export interface TreeNode {
  id: NodeId;
  discipline: Discipline;
  /** Branch index (0-2); each branch is a column on the crew screen. */
  branch: number;
  /** Row within the branch (0 = root). */
  row: number;
  name: string;
  parent: NodeId | null;
  /** Skill points to unlock (0 for starting nodes, 2 for elite skills). */
  cost: number;
  grants: NodeGrant;
  key?: NodeKey;
  /** Unlocked at level 1 for every crew member of the class. */
  start?: boolean;
}

export interface ClassTree {
  discipline: Discipline;
  branches: [string, string, string];
  nodes: TreeNode[];
}

type NodeSpec = Omit<TreeNode, 'discipline' | 'id'> & { id: string };

function tree(discipline: Discipline, branches: [string, string, string], specs: NodeSpec[]): ClassTree {
  const prefix = discipline.slice(0, 3);
  const id = (local: string) => `${prefix}.${local}`;
  return {
    discipline,
    branches,
    nodes: specs.map((n) => ({ ...n, id: id(n.id), parent: n.parent ? id(n.parent) : null, discipline })),
  };
}

/** A starting skill: free, unlocked at level 1. */
const start = (id: string, branch: number, row: number, name: string, skill: SkillId, parent: string | null = null): NodeSpec => ({
  id,
  branch,
  row,
  name,
  parent,
  cost: 0,
  grants: { kind: 'skill', skill },
  start: true,
});

/** A skill learned from a pattern the ship knows. */
const pattern = (id: string, branch: number, row: number, name: string, skill: SkillId, parent: string | null, cost = 1): NodeSpec => ({
  id,
  branch,
  row,
  name,
  parent,
  cost,
  grants: { kind: 'skill', skill },
  key: { kind: 'pattern' },
});

/** A void skill: needs a void rune. */
const voidSkill = (id: string, branch: number, row: number, name: string, skill: SkillId, parent: string, cost = 1): NodeSpec => ({
  id,
  branch,
  row,
  name,
  parent,
  cost,
  grants: { kind: 'skill', skill },
  key: { kind: 'rune' },
});

/** A psi technique: a skill node keyed by psi points (used up), not by a pattern. */
const psiSkill = (id: string, branch: number, row: number, name: string, skill: SkillId, parent: string, count: number): NodeSpec => ({
  id,
  branch,
  row,
  name,
  parent,
  cost: 1,
  grants: { kind: 'skill', skill },
  key: { kind: 'psi', count },
});

/** A passive stat bonus (2 points), optionally needing psi points. */
const passive = (id: string, branch: number, row: number, name: string, label: string, bonus: StatBonus, parent: string, psi = 0): NodeSpec => ({
  id,
  branch,
  row,
  name,
  parent,
  cost: 2,
  grants: { kind: 'stats', bonus, label },
  ...(psi > 0 ? { key: { kind: 'psi' as const, count: psi } } : {}),
});

/**
 * Class skill trees. Each class starts with five skills (the fifth sets up a status combo); skill points (two per level after
 * the first, twenty-two by level 12) cannot buy everything, so two crew of the same class end up
 * with different builds. Skills cost 1 point (elites 2), passives 2. The strongest nodes
 * need a key brought home from a contract: a pattern, a schematic, a void rune or psi points.
 */
export const TREES: ClassTree[] = [
  tree('vanguard', ['Breacher', 'Bulwark', 'Warlord'], [
    start('maul', 0, 0, 'Shock Maul', 'shock_maul'),
    start('shotgun', 0, 1, 'Breach Shotgun', 'breach_shotgun', 'maul'),
    start('gauntlet', 0, 1, 'Cryo Gauntlet', 'cryo_gauntlet', 'maul'),
    pattern('hammer', 0, 2, 'Thunder Hammer', 'thunder_hammer', 'shotgun'),
    pattern('chainblade', 0, 1, 'Chainblade', 'chain_blade', 'maul'),
    passive('heavy', 0, 2, 'Heavy Hands', '+1 accuracy', { accuracy: 1 }, 'shotgun'),
    pattern('flamer', 0, 2, 'Flamer', 'flamer', 'shotgun'),
    pattern('cleave', 0, 2, 'Cleave', 'cleave', 'chainblade'),
    pattern('fist', 0, 3, 'Power Fist', 'power_fist', 'heavy'),
    pattern('claws', 0, 3, 'Rending Claws', 'rending_claws', 'flamer'),
    pattern('executioner', 0, 3, "Executioner's Swing", 'executioner', 'cleave'),
    pattern('frenzy', 0, 4, 'Feeding Frenzy', 'feeding_frenzy', 'claws'),
    pattern('bonebreaker', 0, 4, 'Bonebreaker', 'bone_breaker', 'executioner'),
    pattern('rampage', 0, 4, 'Rampage', 'rampage', 'executioner', 2),
    pattern('devour', 0, 5, 'Devour', 'devour', 'frenzy', 2),
    pattern('brood', 0, 5, 'Spawn Brood', 'spawn_brood', 'frenzy'),
    start('bulwark', 1, 0, 'Bulwark', 'bulwark'),
    start('surge', 1, 1, 'Adrenal Surge', 'adrenal_surge', 'bulwark'),
    psiSkill('mom', 1, 2, 'Mind over Matter', 'mind_over_matter', 'surge', 1),
    pattern('standfast', 1, 1, 'Stand Fast', 'stand_fast', 'bulwark'),
    passive('frame', 1, 2, 'Reinforced Frame', '+6 max HP', { maxHp: 6 }, 'surge'),
    passive('capacitor', 1, 2, 'Shield Capacitor', '+4 shield', { maxShield: 4 }, 'surge'),
    pattern('shieldwall', 1, 2, 'Shield Wall', 'shield_wall', 'standfast'),
    pattern('chitin', 1, 3, 'Chitin Harden', 'chitin_harden', 'frame'),
    passive('dampener', 1, 3, 'Neural Dampener', '+2 Mind saves, +1 Defense', { defense: 1, saves: { mind: 2 } }, 'capacitor', 1),
    pattern('leap', 1, 3, 'Guardian Leap', 'guardian_leap', 'shieldwall'),
    passive('unbreakable', 1, 4, 'Unbreakable', '+8 max HP, +1 Defense', { maxHp: 8, defense: 1 }, 'chitin', 2),
    pattern('fortress', 1, 4, 'Fortress Protocol', 'fortress_protocol', 'leap', 2),
    pattern('tether', 2, 0, 'Mag Tether', 'mag_tether', null),
    pattern('warcry', 2, 0, 'War Cry', 'war_cry', null),
    pattern('pounce', 2, 1, 'Pounce', 'pounce', 'tether'),
    voidSkill('horizon', 2, 1, 'Event Horizon', 'event_horizon', 'tether'),
    voidSkill('gravity', 2, 2, 'Gravity Slam', 'gravity_slam', 'horizon'),
    voidSkill('aegis', 2, 2, 'Void Aegis', 'void_aegis', 'horizon'),
    pattern('intimidate', 2, 1, 'Intimidate', 'intimidate', 'warcry'),
    pattern('slam', 2, 2, 'Seismic Slam', 'seismic_slam', 'pounce', 2),
    pattern('gutpunch', 2, 2, 'Gut Punch', 'gut_punch', 'intimidate'),
    pattern('groundpound', 2, 2, 'Ground Pound', 'ground_pound', 'intimidate'),
    passive('juggernaut', 2, 3, 'Juggernaut', '+1 power', { power: 1 }, 'slam'),
    pattern('tailsweep', 2, 3, 'Tail Sweep', 'tail_sweep', 'slam'),
    pattern('ram', 2, 3, 'Battering Ram', 'battering_ram', 'groundpound', 2),
    // M5: the Ironmark Company and the Lattice.
    pattern('shatter', 0, 3, 'Shatter Strike', 'shatter_strike', 'cleave'),
    pattern('bash', 1, 3, 'Shield Bash', 'shield_bash', 'shieldwall'),
    pattern('eruption', 1, 4, 'Crystal Eruption', 'crystal_eruption', 'bash', 2),
    pattern('holdline', 2, 1, 'Hold the Line', 'hold_the_line', 'warcry'),
    pattern('maw', 0, 4, 'Maw of the Deep', 'maw_of_the_deep', 'shatter', 2),
  ]),
  tree('marksman', ['Rifles', 'Tactics', 'Field'], [
    start('rail', 0, 0, 'Rail Rifle', 'rail_rifle'),
    start('quickdraw', 0, 1, 'Quickdraw', 'quickdraw', 'rail'),
    start('flare', 0, 1, 'Flare Round', 'flare_round', 'rail'),
    pattern('scatter', 0, 1, 'Scattergun', 'scattergun', 'rail'),
    pattern('longshot', 0, 2, 'Longshot Rifle', 'longshot_rifle', 'quickdraw'),
    pattern('carbine', 0, 1, 'Burst Carbine', 'burst_carbine', 'rail'),
    passive('steady', 0, 2, 'Steady Aim', '+1 accuracy', { accuracy: 1 }, 'quickdraw'),
    voidSkill('null', 0, 2, 'Null Round', 'null_round', 'quickdraw'),
    voidSkill('hollowpoint', 0, 3, 'Hollow Point', 'hollow_point', 'null'),
    voidSkill('rift', 0, 3, 'Rift Step', 'rift_step', 'null'),
    pattern('coilgun', 0, 2, 'Coilgun', 'coilgun', 'carbine'),
    pattern('deadeye', 0, 3, 'Deadeye', 'deadeye', 'steady', 2),
    pattern('ap', 0, 3, 'AP Round', 'ap_round', 'steady'),
    pattern('fan', 0, 3, 'Fan the Hammer', 'fan_the_hammer', 'coilgun'),
    pattern('headshot', 0, 4, 'Headshot', 'headshot', 'ap'),
    pattern('lancer', 0, 4, 'Lancer Beam', 'lancer_beam', 'ap', 2),
    pattern('incendiary', 0, 4, 'Incendiary Rounds', 'incendiary_rounds', 'fan'),
    passive('eagle', 0, 5, 'Eagle Eye', '+1 power', { power: 1 }, 'headshot', 1),
    start('paint', 1, 0, 'Target Paint', 'target_paint'),
    psiSkill('precog', 1, 1, 'Precognitive Shot', 'precog_shot', 'paint', 1),
    pattern('suppress', 1, 1, 'Suppressing Fire', 'suppressing_fire', 'paint'),
    passive('overwatch', 1, 1, 'Overwatch', '+3 initiative', { initiative: 3 }, 'paint'),
    pattern('mark', 1, 1, "Hunter's Mark", 'hunters_mark', 'paint'),
    pattern('acid', 1, 2, 'Acid Spit', 'acid_spit', 'suppress'),
    passive('predator', 1, 2, 'Predator Focus', '+1 power', { power: 1 }, 'overwatch', 1),
    pattern('flashbang', 1, 2, 'Flashbang', 'flashbang', 'mark'),
    pattern('concussive', 1, 3, 'Concussive Shot', 'concussive_shot', 'suppress'),
    pattern('storm', 1, 3, 'Bullet Storm', 'bullet_storm', 'acid', 2),
    pattern('ricochet', 1, 3, 'Ricochet', 'ricochet', 'flashbang'),
    pattern('web', 1, 4, 'Web Spray', 'web_spray', 'ricochet'),
    start('dressing', 2, 0, 'Field Dressing', 'field_dressing'),
    passive('light', 2, 1, 'Light Frame', '+1 speed', { speed: 1 }, 'dressing'),
    passive('kevlar', 2, 1, 'Kevlar Weave', '+5 max HP', { maxHp: 5 }, 'dressing'),
    pattern('rally', 2, 1, 'Rally', 'rally', 'dressing'),
    pattern('hound', 2, 2, 'Unleash Hound', 'unleash_hound', 'rally'),
    pattern('loyalhound', 2, 2, 'Loyal Hound', 'loyal_hound', 'rally'),
    pattern('camo', 2, 2, 'Camo Cloak', 'camo_cloak', 'light'),
    passive('mesh', 2, 2, 'Deflector Mesh', '+4 shield', { maxShield: 4 }, 'light'),
    passive('psisight', 2, 2, 'Psi Sight', '+2 Mind and Reflex saves', { saves: { mind: 2, reflex: 2 } }, 'kevlar', 1),
    pattern('traumakit', 2, 2, 'Trauma Kit', 'trauma_kit', 'rally'),
    pattern('retreat', 2, 3, 'Tactical Retreat', 'tactical_retreat', 'camo'),
    pattern('grapple', 2, 4, 'Grapple Out', 'grapple_out', 'retreat'),
    pattern('burrow', 2, 3, 'Burrow', 'burrow', 'camo'),
    pattern('instinct', 2, 3, 'Survival Instinct', 'survival_instinct', 'traumakit'),
    // M5: the Ironmark Company and the Lattice.
    pattern('shard', 0, 2, 'Crystal Shard', 'crystal_shard', 'scatter'),
    pattern('pindown', 1, 2, 'Pin Down', 'pin_down', 'suppress'),
    pattern('hailstorm', 1, 3, 'Hailstorm', 'hailstorm', 'pindown', 2),
    pattern('killorder', 1, 2, 'Kill Order', 'kill_order', 'mark'),
  ]),
  tree('engineer', ['Weapons', 'Ordnance', 'Systems'], [
    start('arc', 0, 0, 'Arc Caster', 'arc_caster'),
    start('rivet', 0, 1, 'Rivet Driver', 'rivet_driver', 'arc'),
    start('coolant', 0, 1, 'Coolant Spray', 'coolant_spray', 'arc'),
    pattern('lance', 0, 2, 'Arc Lance', 'arc_lance', 'rivet'),
    pattern('chain', 0, 1, 'Chain Lightning', 'chain_lightning', 'arc'),
    passive('cells', 0, 2, 'Overcharged Cells', '+1 accuracy', { accuracy: 1 }, 'rivet'),
    voidSkill('vacuum', 0, 2, 'Vacuum Charge', 'vacuum_charge', 'rivet'),
    voidSkill('collapse', 0, 3, 'Collapse Field', 'collapse_field', 'vacuum'),
    voidSkill('entropy', 0, 3, 'Entropy Cell', 'entropy_cell', 'vacuum'),
    pattern('emp', 0, 2, 'EMP Burst', 'emp_burst', 'chain'),
    pattern('overload', 0, 3, 'Overload Pulse', 'overload_pulse', 'cells', 2),
    pattern('gauss', 0, 3, 'Gauss Driver', 'gauss_driver', 'cells'),
    pattern('shock', 0, 3, 'System Shock', 'system_shock', 'emp'),
    pattern('torch', 0, 4, 'Plasma Torch', 'plasma_torch', 'gauss'),
    pattern('tesla', 0, 4, 'Tesla Storm', 'tesla_storm', 'shock', 2),
    start('frag', 1, 0, 'Frag Grenade', 'frag_grenade'),
    pattern('flak', 1, 1, 'Flak Launcher', 'flak_launcher', 'frag'),
    pattern('incendiary', 1, 1, 'Incendiary Grenade', 'incendiary_grenade', 'frag'),
    pattern('smoke', 1, 1, 'Smoke Canister', 'smoke_canister', 'frag'),
    pattern('cluster', 1, 1, 'Cluster Bomb', 'cluster_bomb', 'frag'),
    pattern('accelerant', 1, 2, 'Accelerant Flask', 'accelerant_flask', 'incendiary'),
    pattern('thermite', 1, 2, 'Thermite Charge', 'thermite_charge', 'cluster'),
    passive('demolitions', 1, 3, 'Demolitions Expert', '+1 power', { power: 1 }, 'accelerant'),
    pattern('detonator', 1, 3, 'Detonator', 'detonator', 'accelerant'),
    pattern('napalm', 1, 3, 'Napalm Strike', 'napalm_strike', 'thermite', 2),
    start('projector', 2, 0, 'Shield Projector', 'shield_projector'),
    psiSkill('psicap', 2, 1, 'Psi Capacitor', 'psi_capacitor', 'projector', 1),
    passive('harmonics', 2, 1, 'Shield Harmonics', '+5 shield', { maxShield: 5 }, 'projector'),
    passive('servo', 2, 1, 'Servo Rig', '+1 speed, +4 max HP', { speed: 1, maxHp: 4 }, 'projector'),
    pattern('swarm', 2, 1, 'Repair Swarm', 'repair_swarm', 'projector'),
    passive('firewall', 2, 2, 'Neural Firewall', '+2 Mind saves, +1 Defense', { defense: 1, saves: { mind: 2 } }, 'harmonics', 1),
    pattern('uplink', 2, 2, 'Targeting Uplink', 'targeting_uplink', 'servo'),
    pattern('drone', 2, 2, 'Combat Drone', 'combat_drone', 'servo'),
    pattern('wingman', 2, 2, 'Wingman Drone', 'wingman_drone', 'servo'),
    pattern('turret', 2, 3, 'Deploy Turret', 'deploy_turret', 'drone'),
    pattern('droneswarm', 2, 4, 'Drone Swarm', 'drone_swarm', 'turret', 2),
    pattern('deflector', 2, 2, 'Deflector Field', 'deflector_field', 'swarm'),
    passive('reactor', 2, 3, 'Reactor Tap', '+4 shield, +1 power', { maxShield: 4, power: 1 }, 'firewall', 2),
    // M5: the Ironmark Company and the Lattice.
    pattern('prism', 0, 3, 'Prism Beam', 'prism_beam', 'lance'),
    pattern('breach', 1, 2, 'Breaching Charge', 'breaching_charge', 'smoke'),
    pattern('firemission', 1, 3, 'Fire Mission', 'fire_mission', 'breach', 2),
    pattern('plating', 2, 2, 'Adaptive Plating', 'adaptive_plating', 'harmonics'),
    pattern('refraction', 2, 3, 'Refraction Ward', 'refraction_ward', 'deflector'),
    pattern('starfall', 0, 4, 'Starfall', 'starfall', 'prism', 2),
  ]),
  tree('medic', ['Toxins', 'Trauma', 'Augments'], [
    start('needle', 0, 0, 'Needle Pistol', 'needle_pistol'),
    pattern('saw', 0, 1, 'Bone Saw', 'bone_saw', 'needle'),
    start('jab', 0, 1, 'Sedative Jab', 'sedative_jab', 'needle'),
    start('neurodart', 0, 1, 'Neuro Dart', 'neuro_dart', 'needle'),
    pattern('dart', 0, 1, 'Toxin Dart', 'toxin_dart', 'needle'),
    passive('toxicology', 0, 2, 'Toxicology', '+1 accuracy', { accuracy: 1 }, 'jab'),
    pattern('cryo', 0, 2, 'Cryo Canister', 'cryo_canister', 'jab'),
    pattern('catalyst', 0, 2, 'Catalyst', 'catalyst', 'dart'),
    passive('neurotoxin', 0, 3, 'Neurotoxin Synthesis', '+1 power', { power: 1 }, 'toxicology'),
    pattern('ntx', 0, 3, 'Neurotoxin', 'neurotoxin', 'cryo'),
    pattern('virulent', 0, 3, 'Virulent Cloud', 'virulent_cloud', 'catalyst'),
    pattern('sedrifle', 0, 4, 'Sedative Rifle', 'sedative_rifle', 'ntx'),
    pattern('quarantine', 0, 4, 'Quarantine', 'quarantine', 'virulent'),
    pattern('plague', 0, 4, 'Plague Bomb', 'plague_bomb', 'virulent', 2),
    pattern('sting', 0, 5, 'Venom Sting', 'venom_sting', 'sedrifle'),
    pattern('spores', 0, 5, 'Spore Burst', 'spore_burst', 'quarantine'),
    pattern('pod', 0, 6, 'Spore Pod', 'spore_pod', 'spores'),
    start('triage', 1, 0, 'Triage', 'triage'),
    psiSkill('empsurge', 1, 1, 'Empathic Surge', 'empathic_surge', 'triage', 2),
    pattern('purge', 1, 1, 'Purge Protocol', 'purge_protocol', 'triage'),
    passive('surgeon', 1, 1, 'Field Surgeon', '+5 max HP', { maxHp: 5 }, 'triage'),
    pattern('field', 1, 1, 'Mending Field', 'mending_field', 'triage'),
    pattern('nanites', 1, 2, 'Nanite Cloud', 'nanite_cloud', 'purge', 2),
    pattern('transfusion', 1, 2, 'Transfusion', 'transfusion', 'surgeon'),
    pattern('defib', 1, 2, 'Defibrillator', 'defibrillator', 'field'),
    pattern('nursedrone', 1, 2, 'Nurse Drone', 'nurse_drone', 'field'),
    pattern('scalpel', 1, 3, 'Vital Scalpel', 'vital_scalpel', 'transfusion'),
    pattern('lazarus', 1, 3, 'Lazarus Protocol', 'lazarus_protocol', 'defib', 2),
    pattern('medidrone', 1, 3, 'Medi-Drone', 'medi_drone', 'defib'),
    start('stim', 2, 0, 'Combat Stim', 'combat_stim'),
    voidSkill('ward', 2, 1, 'Hollow Ward', 'hollow_ward', 'stim'),
    voidSkill('nulltransfusion', 2, 2, 'Null Transfusion', 'null_transfusion', 'ward'),
    voidSkill('suture', 2, 2, 'Void Suture', 'void_suture', 'ward'),
    passive('reflexmods', 2, 1, 'Reflex Mods', '+2 initiative, +1 speed', { initiative: 2, speed: 1 }, 'stim'),
    pattern('adrenaline', 2, 1, 'Adrenaline Shot', 'adrenaline_shot', 'stim'),
    passive('psishield', 2, 2, 'Psi Shielding', '+3 shield, +2 Mind saves', { maxShield: 3, saves: { mind: 2 } }, 'reflexmods', 1),
    pattern('booster', 2, 2, 'Nerve Booster', 'nerve_booster', 'adrenaline'),
    pattern('paineditor', 2, 2, 'Pain Editor', 'pain_editor', 'adrenaline'),
    passive('glands', 2, 3, 'Adrenal Glands', '+2 initiative, +5 max HP', { initiative: 2, maxHp: 5 }, 'psishield', 1),
    pattern('serum', 2, 3, 'Berserker Serum', 'berserker_serum', 'booster'),
    pattern('regrowth', 2, 3, 'Regrowth', 'regrowth', 'paineditor'),
    // M5: the Ironmark Company and the Lattice.
    pattern('encase', 0, 3, 'Encase', 'encase', 'cryo'),
    pattern('injector', 1, 2, 'Trauma Injector', 'trauma_injector', 'surgeon'),
    pattern('latticemend', 1, 4, 'Lattice Mend', 'lattice_mend', 'medidrone'),
  ]),
  tree('psion', ['Mind', 'Space', 'Signal'], [
    start('spike', 0, 0, 'Mind Spike', 'mind_spike'),
    pattern('mindlance', 0, 1, 'Mind Lance', 'mind_lance', 'spike'),
    passive('focus', 0, 1, 'Psi Focus', '+1 power', { power: 1 }, 'spike', 1),
    voidSkill('unmaking', 0, 1, 'Unmaking', 'unmaking', 'spike'),
    voidSkill('echo', 0, 2, 'Hollow Echo', 'hollow_echo', 'unmaking'),
    voidSkill('oblivion', 0, 3, 'Oblivion', 'oblivion', 'echo', 2),
    pattern('lash', 0, 1, 'Psychic Lash', 'psychic_lash', 'spike'),
    passive('deepfocus', 0, 2, 'Deep Focus', '+1 accuracy', { accuracy: 1 }, 'focus', 1),
    pattern('hex', 0, 2, 'Hex', 'hex', 'lash'),
    pattern('dread', 0, 2, 'Dread', 'dread', 'lash'),
    pattern('blade', 0, 3, 'Psi Blade', 'psi_blade', 'hex'),
    pattern('phantom', 0, 3, 'Phantom Double', 'phantom_double', 'hex'),
    pattern('blast', 0, 3, 'Mind Blast', 'mind_blast', 'dread'),
    pattern('psistorm', 0, 4, 'Psychic Storm', 'psychic_storm', 'blast', 2),
    pattern('hysteria', 0, 4, 'Mass Hysteria', 'mass_hysteria', 'blast', 2),
    start('wave', 1, 0, 'Kinetic Wave', 'kinetic_wave'),
    start('phase', 1, 1, 'Phase Step', 'phase_step', 'wave'),
    start('grip', 1, 1, 'Stasis Grip', 'stasis_grip', 'wave'),
    psiSkill('fortress', 1, 2, 'Mind Fortress', 'mind_fortress', 'phase', 2),
    pattern('repulsor', 1, 1, 'Repulsor Field', 'repulsor_field', 'wave'),
    pattern('stasis', 1, 2, 'Stasis Lock', 'stasis_lock', 'phase'),
    pattern('displace', 1, 2, 'Displacement', 'displacement', 'phase'),
    pattern('well', 1, 2, 'Gravity Well', 'gravity_well', 'repulsor'),
    pattern('singularity', 1, 3, 'Singularity', 'singularity', 'stasis', 2),
    pattern('timeslip', 1, 3, 'Time Slip', 'time_slip', 'displace'),
    pattern('crush', 1, 3, 'Crushing Gravity', 'crushing_gravity', 'well'),
    passive('voidmind', 1, 4, 'Void Mind', '+1 power, +2 Mind saves', { power: 1, saves: { mind: 2 } }, 'singularity', 2),
    start('mending', 2, 0, 'Psychic Mending', 'psychic_mending'),
    psiSkill('spear', 2, 1, 'Thought Spear', 'thought_spear', 'mending', 1),
    passive('ward', 2, 1, 'Mind Ward', '+3 shield, +2 Mind saves', { maxShield: 3, saves: { mind: 2 } }, 'mending', 1),
    passive('ecto', 2, 1, 'Ectoplasmic Skin', '+5 max HP', { maxHp: 5 }, 'mending'),
    pattern('barrier', 2, 1, 'Psi Barrier', 'psi_barrier', 'mending'),
    pattern('shriek', 2, 2, 'Brood Shriek', 'brood_shriek', 'ecto', 2),
    pattern('leech', 2, 2, 'Psychic Leech', 'psychic_leech', 'ecto'),
    pattern('thrall', 2, 2, 'Bound Thrall', 'bound_thrall', 'ecto'),
    pattern('link', 2, 2, 'Empathic Link', 'empathic_link', 'barrier'),
    passive('ascendant', 2, 3, 'Ascendant', '+1 power, +1 Defense', { power: 1, defense: 1 }, 'ward', 2),
    pattern('hymn', 2, 3, 'Signal Hymn', 'signal_hymn', 'link'),
    pattern('faithful', 2, 3, 'Call the Faithful', 'call_the_faithful', 'leech'),
    // M5: the Lattice.
    pattern('resonance', 0, 3, 'Resonance Pulse', 'resonance_pulse', 'dread'),
    pattern('stellar', 1, 4, 'Stellar Lance', 'stellar_lance', 'crush', 2),
  ]),
  tree('biomancer', ['Pack', 'Growth', 'Shape'], [
    start('beast', 0, 0, 'Bonded Beast', 'bonded_beast'),
    start('command', 0, 1, 'Pack Command', 'pack_command', 'beast'),
    pattern('razorback', 0, 1, 'Call Razorback', 'call_razorback', 'beast'),
    passive('packbond', 0, 2, 'Pack Bond', '+1 power', { power: 1 }, 'command'),
    pattern('howl', 0, 2, 'Rallying Howl', 'rallying_howl', 'command'),
    pattern('brood', 0, 2, 'Spawn Brood', 'spawn_brood', 'razorback'),
    voidSkill('hound', 0, 3, 'Hollow Hound', 'hollow_hound', 'razorback'),
    pattern('packmend', 0, 3, 'Pack Mending', 'pack_mending', 'howl'),
    pattern('stampede', 0, 3, 'Stampede', 'stampede', 'brood', 2),
    passive('alpha', 0, 4, 'Alpha', '+2 initiative, +5 max HP', { initiative: 2, maxHp: 5 }, 'packmend', 1),
    start('mend', 1, 0, 'Graft Mend', 'sap_mend'),
    start('snare', 1, 1, 'Snare Vines', 'snare_vines', 'mend'),
    pattern('barkskin', 1, 1, 'Barkskin', 'barkskin', 'mend'),
    passive('heartwood', 1, 1, 'Heartwood', '+5 max HP', { maxHp: 5 }, 'mend'),
    pattern('entangle', 1, 2, 'Entangle', 'entangle', 'snare'),
    pattern('web', 1, 2, 'Web Spray', 'web_spray', 'snare'),
    pattern('regrowth', 1, 2, 'Regrowth', 'regrowth', 'barkskin'),
    passive('roots', 1, 2, 'Deep Roots', '+1 Defense, +2 Body saves', { defense: 1, saves: { body: 2 } }, 'heartwood'),
    pattern('volley', 1, 3, 'Thorn Volley', 'thorn_volley', 'entangle'),
    pattern('spores', 1, 3, 'Spore Burst', 'spore_burst', 'web'),
    voidSkill('rotbloom', 1, 3, 'Rot Bloom', 'rot_bloom', 'web'),
    pattern('wildgrowth', 1, 3, 'Wild Growth', 'wild_growth', 'regrowth', 2),
    start('lash', 2, 0, 'Barbed Lash', 'barbed_lash'),
    pattern('claws', 2, 1, 'Rending Claws', 'rending_claws', 'lash'),
    pattern('feral', 2, 1, 'Feral Graft', 'feral_form', 'lash'),
    passive('beastmind', 2, 1, 'Beast Mind', '+2 Mind saves, +1 accuracy', { accuracy: 1, saves: { mind: 2 } }, 'lash', 1),
    pattern('pounce', 2, 2, 'Pounce', 'pounce', 'claws'),
    pattern('harden', 2, 2, 'Chitin Harden', 'chitin_harden', 'feral'),
    pattern('burrow', 2, 2, 'Burrow', 'burrow', 'feral'),
    pattern('frenzy', 2, 3, 'Feeding Frenzy', 'feeding_frenzy', 'pounce'),
    pattern('sting', 2, 3, 'Venom Sting', 'venom_sting', 'pounce'),
    voidSkill('vines', 2, 3, 'Devouring Vines', 'devouring_vines', 'burrow'),
    passive('hide', 2, 3, 'Thick Hide', '+1 Defense, +4 max HP', { defense: 1, maxHp: 4 }, 'harden'),
    pattern('devour', 2, 4, 'Devour', 'devour', 'frenzy', 2),
    pattern('roar', 2, 4, 'Primal Roar', 'primal_roar', 'hide', 2),
  ]),
  tree('necrotech', ['Grave', 'Rot', 'Blood'], [
    start('thrall', 0, 0, 'Bone Thrall', 'bone_thrall'),
    start('raise', 0, 1, 'Reanimate', 'raise_dead', 'thrall'),
    pattern('sacrifice', 0, 1, 'Sacrifice', 'sacrifice', 'thrall'),
    passive('boneyard', 0, 2, 'Boneyard', '+1 Defense, +4 max HP', { defense: 1, maxHp: 4 }, 'raise'),
    pattern('frenzy', 0, 2, 'Dark Frenzy', 'dark_frenzy', 'raise'),
    pattern('swap', 0, 2, 'Grave Swap', 'grave_swap', 'sacrifice'),
    voidSkill('rising', 0, 3, 'Hollow Rising', 'hollow_rising', 'swap'),
    pattern('army', 0, 3, 'Army of the Dead', 'army_of_the_dead', 'frenzy', 2),
    passive('gravelord', 0, 4, 'Lord of Graves', '+1 power, +2 Mind saves', { power: 1, saves: { mind: 2 } }, 'army', 1),
    start('burst', 1, 0, 'Corpse Burst', 'corpse_burst'),
    start('chill', 1, 1, 'Grave Chill', 'grave_chill', 'burst'),
    pattern('plague', 1, 1, 'Plague Cloud', 'plague_cloud', 'burst'),
    pattern('enfeeble', 1, 2, 'Enfeeble', 'enfeeble', 'chill'),
    pattern('harvest', 1, 2, 'Harvest', 'soul_harvest', 'plague'),
    passive('miasma', 1, 2, 'Miasma Lungs', 'Resist toxic, +2 Body saves', { affinities: { toxic: 'resist' }, saves: { body: 2 } }, 'plague'),
    pattern('soulstorm', 1, 3, 'Soul Storm', 'soul_storm', 'enfeeble', 2),
    voidSkill('tide', 1, 3, 'Grave Tide', 'grave_tide', 'harvest'),
    start('bolt', 2, 0, 'Leech Bolt', 'leech_bolt'),
    pattern('leech', 2, 1, 'Life Leech', 'life_leech', 'bolt'),
    pattern('armor', 2, 1, 'Bone Plating', 'bone_armor', 'bolt'),
    passive('bloodpact', 2, 1, 'Blood Pact', '+5 max HP', { maxHp: 5 }, 'bolt'),
    pattern('knell', 2, 2, 'Death Knell', 'death_knell', 'leech'),
    pattern('ward', 2, 2, 'Bone Ward', 'bone_ward', 'armor'),
    passive('deathless', 2, 2, 'Deathless', '+3 shield, +2 Mind saves', { maxShield: 3, saves: { mind: 2 } }, 'bloodpact', 1),
    voidSkill('entropy', 2, 3, 'Entropy Touch', 'entropy_touch', 'knell'),
    passive('lich', 2, 3, 'Cold Blood', '+1 power', { power: 1 }, 'deathless', 2),
  ]),
];