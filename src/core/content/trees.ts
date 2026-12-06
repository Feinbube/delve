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
const voidSkill = (id: string, branch: number, row: number, name: string, skill: SkillId, parent: string): NodeSpec => ({
  id,
  branch,
  row,
  name,
  parent,
  cost: 1,
  grants: { kind: 'skill', skill },
  key: { kind: 'rune' },
});

/** A passive stat bonus, optionally needing psi points. */
const passive = (id: string, branch: number, row: number, name: string, label: string, bonus: StatBonus, parent: string, psi = 0): NodeSpec => ({
  id,
  branch,
  row,
  name,
  parent,
  cost: 1,
  grants: { kind: 'stats', bonus, label },
  ...(psi > 0 ? { key: { kind: 'psi' as const, count: psi } } : {}),
});

/**
 * Class skill trees. Each class starts with four skills; skill points (one per level
 * after the first, nine in all) cannot buy everything, so two crew of the same class
 * end up with different builds. The strongest nodes need a key brought home from a
 * contract: a pattern, a void rune or psi points.
 */
export const TREES: ClassTree[] = [
  tree('vanguard', ['Breacher', 'Bulwark', 'Warlord'], [
    start('maul', 0, 0, 'Shock Maul', 'shock_maul'),
    start('shotgun', 0, 1, 'Breach Shotgun', 'breach_shotgun', 'maul'),
    passive('heavy', 0, 2, 'Heavy Hands', '+1 accuracy', { accuracy: 1 }, 'shotgun'),
    pattern('flamer', 0, 2, 'Flamer', 'flamer', 'shotgun'),
    pattern('claws', 0, 3, 'Rending Claws', 'rending_claws', 'flamer'),
    start('bulwark', 1, 0, 'Bulwark', 'bulwark'),
    start('surge', 1, 1, 'Adrenal Surge', 'adrenal_surge', 'bulwark'),
    passive('frame', 1, 2, 'Reinforced Frame', '+6 max HP', { maxHp: 6 }, 'surge'),
    passive('capacitor', 1, 2, 'Shield Capacitor', '+4 shield', { maxShield: 4 }, 'surge'),
    pattern('chitin', 1, 3, 'Chitin Harden', 'chitin_harden', 'frame'),
    passive('dampener', 1, 3, 'Neural Dampener', '+2 Mind saves, +1 Defense', { defense: 1, saves: { mind: 2 } }, 'capacitor', 1),
    pattern('tether', 2, 0, 'Mag Tether', 'mag_tether', null),
    pattern('pounce', 2, 1, 'Pounce', 'pounce', 'tether'),
    voidSkill('horizon', 2, 1, 'Event Horizon', 'event_horizon', 'tether'),
    pattern('slam', 2, 2, 'Seismic Slam', 'seismic_slam', 'pounce', 2),
    passive('juggernaut', 2, 3, 'Juggernaut', '+1 power', { power: 1 }, 'slam'),
  ]),
  tree('marksman', ['Rifles', 'Tactics', 'Field'], [
    start('rail', 0, 0, 'Rail Rifle', 'rail_rifle'),
    start('quickdraw', 0, 1, 'Quickdraw', 'quickdraw', 'rail'),
    passive('steady', 0, 2, 'Steady Aim', '+1 accuracy', { accuracy: 1 }, 'quickdraw'),
    voidSkill('null', 0, 2, 'Null Round', 'null_round', 'quickdraw'),
    pattern('deadeye', 0, 3, 'Deadeye', 'deadeye', 'steady', 2),
    start('paint', 1, 0, 'Target Paint', 'target_paint'),
    pattern('suppress', 1, 1, 'Suppressing Fire', 'suppressing_fire', 'paint'),
    passive('overwatch', 1, 1, 'Overwatch', '+3 initiative', { initiative: 3 }, 'paint'),
    pattern('acid', 1, 2, 'Acid Spit', 'acid_spit', 'suppress'),
    passive('predator', 1, 2, 'Predator Focus', '+1 power', { power: 1 }, 'overwatch', 1),
    start('dressing', 2, 0, 'Field Dressing', 'field_dressing'),
    passive('light', 2, 1, 'Light Frame', '+1 speed', { speed: 1 }, 'dressing'),
    passive('kevlar', 2, 1, 'Kevlar Weave', '+5 max HP', { maxHp: 5 }, 'dressing'),
    passive('mesh', 2, 2, 'Deflector Mesh', '+4 shield', { maxShield: 4 }, 'light'),
    passive('psisight', 2, 2, 'Psi Sight', '+2 Mind and Reflex saves', { saves: { mind: 2, reflex: 2 } }, 'kevlar', 1),
  ]),
  tree('engineer', ['Weapons', 'Ordnance', 'Systems'], [
    start('arc', 0, 0, 'Arc Caster', 'arc_caster'),
    start('rivet', 0, 1, 'Rivet Driver', 'rivet_driver', 'arc'),
    passive('cells', 0, 2, 'Overcharged Cells', '+1 accuracy', { accuracy: 1 }, 'rivet'),
    voidSkill('vacuum', 0, 2, 'Vacuum Charge', 'vacuum_charge', 'rivet'),
    pattern('overload', 0, 3, 'Overload Pulse', 'overload_pulse', 'cells', 2),
    start('frag', 1, 0, 'Frag Grenade', 'frag_grenade'),
    pattern('incendiary', 1, 1, 'Incendiary Grenade', 'incendiary_grenade', 'frag'),
    pattern('smoke', 1, 1, 'Smoke Canister', 'smoke_canister', 'frag'),
    pattern('accelerant', 1, 2, 'Accelerant Flask', 'accelerant_flask', 'incendiary'),
    passive('demolitions', 1, 3, 'Demolitions Expert', '+1 power', { power: 1 }, 'accelerant'),
    start('projector', 2, 0, 'Shield Projector', 'shield_projector'),
    passive('harmonics', 2, 1, 'Shield Harmonics', '+5 shield', { maxShield: 5 }, 'projector'),
    passive('servo', 2, 1, 'Servo Rig', '+1 speed, +4 max HP', { speed: 1, maxHp: 4 }, 'projector'),
    passive('firewall', 2, 2, 'Neural Firewall', '+2 Mind saves, +1 Defense', { defense: 1, saves: { mind: 2 } }, 'harmonics', 1),
  ]),
  tree('medic', ['Toxins', 'Trauma', 'Augments'], [
    start('needle', 0, 0, 'Needle Pistol', 'needle_pistol'),
    start('jab', 0, 1, 'Sedative Jab', 'sedative_jab', 'needle'),
    passive('toxicology', 0, 2, 'Toxicology', '+1 accuracy', { accuracy: 1 }, 'jab'),
    pattern('cryo', 0, 2, 'Cryo Canister', 'cryo_canister', 'jab'),
    passive('neurotoxin', 0, 3, 'Neurotoxin Synthesis', '+1 power', { power: 1 }, 'toxicology'),
    start('triage', 1, 0, 'Triage', 'triage'),
    pattern('purge', 1, 1, 'Purge Protocol', 'purge_protocol', 'triage'),
    passive('surgeon', 1, 1, 'Field Surgeon', '+5 max HP', { maxHp: 5 }, 'triage'),
    pattern('nanites', 1, 2, 'Nanite Cloud', 'nanite_cloud', 'purge', 2),
    start('stim', 2, 0, 'Combat Stim', 'combat_stim'),
    voidSkill('ward', 2, 1, 'Hollow Ward', 'hollow_ward', 'stim'),
    passive('reflexmods', 2, 1, 'Reflex Mods', '+2 initiative, +1 speed', { initiative: 2, speed: 1 }, 'stim'),
    passive('psishield', 2, 2, 'Psi Shielding', '+3 shield, +2 Mind saves', { maxShield: 3, saves: { mind: 2 } }, 'reflexmods', 1),
  ]),
  tree('psion', ['Mind', 'Space', 'Signal'], [
    start('spike', 0, 0, 'Mind Spike', 'mind_spike'),
    passive('focus', 0, 1, 'Psi Focus', '+1 power', { power: 1 }, 'spike', 1),
    voidSkill('unmaking', 0, 1, 'Unmaking', 'unmaking', 'spike'),
    passive('deepfocus', 0, 2, 'Deep Focus', '+1 accuracy', { accuracy: 1 }, 'focus', 1),
    start('wave', 1, 0, 'Kinetic Wave', 'kinetic_wave'),
    start('phase', 1, 1, 'Phase Step', 'phase_step', 'wave'),
    pattern('stasis', 1, 2, 'Stasis Lock', 'stasis_lock', 'phase'),
    pattern('singularity', 1, 3, 'Singularity', 'singularity', 'stasis', 2),
    start('mending', 2, 0, 'Psychic Mending', 'psychic_mending'),
    passive('ward', 2, 1, 'Mind Ward', '+3 shield, +2 Mind saves', { maxShield: 3, saves: { mind: 2 } }, 'mending', 1),
    passive('ecto', 2, 1, 'Ectoplasmic Skin', '+5 max HP', { maxHp: 5 }, 'mending'),
    pattern('shriek', 2, 2, 'Brood Shriek', 'brood_shriek', 'ecto', 2),
    passive('ascendant', 2, 3, 'Ascendant', '+1 power, +1 Defense', { power: 1, defense: 1 }, 'ward', 2),
  ]),
];
