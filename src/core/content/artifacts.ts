import type { DamageBonus, StatusId } from '../types';

export type ArtifactId = string;

/** A condition on the bearer, checked when the rules need it. */
export type BearerCondition = 'wounded' | 'unhurt' | 'shielded';

export type ArtifactEffect =
  | { type: 'heal'; dice: string }
  /** `allies`: also every ally within this many tiles. */
  | { type: 'status'; status: StatusId; duration: number; allies?: number };

/**
 * What an artifact does. Combat reads these from the bearer's artifact (combat/artifacts.ts):
 * - damage: extra dice on every damage effect against a target that meets `bonus.when`.
 * - while: a stat bonus while the bearer meets a condition.
 * - fightStart / turnStart / kill / crit: an effect when that happens to the bearer.
 * - lastStand: once per fight, a blow that would down the bearer leaves it at 1 HP.
 */
export type ArtifactTrigger =
  | { on: 'damage'; bonus: DamageBonus }
  | { on: 'while'; when: BearerCondition; stat: 'defense' | 'accuracy' | 'power' | 'speed'; amount: number }
  | { on: 'fightStart'; effect: ArtifactEffect }
  | { on: 'turnStart'; when?: BearerCondition; effect: ArtifactEffect }
  | { on: 'kill'; effect: ArtifactEffect }
  | { on: 'crit'; effect: ArtifactEffect }
  | { on: 'lastStand' };

export interface ArtifactDef {
  id: ArtifactId;
  name: string;
  description: string;
  triggers: ArtifactTrigger[];
}

/**
 * Artifacts: one socket per crew member, swapped freely on the ship. They turn a build
 * into a combo ("my burns hit harder", "I get stronger when hurt"). Contracts pay them out.
 */
export const ARTIFACTS: ArtifactDef[] = [
  // --- Against a condition ----------------------------------------------------
  { id: 'ember_charm', name: 'Ember Charm', description: '+1d4 damage against Burning targets.', triggers: [{ on: 'damage', bonus: { when: 'burning', dice: '1d4' } }] },
  { id: 'venom_gland', name: 'Venom Gland', description: '+1d4 damage against Poisoned targets.', triggers: [{ on: 'damage', bonus: { when: 'poisoned', dice: '1d4' } }] },
  { id: 'butchers_hook', name: "Butcher's Hook", description: '+1d4 damage against Bleeding targets.', triggers: [{ on: 'damage', bonus: { when: 'bleeding', dice: '1d4' } }] },
  { id: 'hunters_sigil', name: "Hunter's Sigil", description: '+1d4 damage against Marked targets.', triggers: [{ on: 'damage', bonus: { when: 'marked', dice: '1d4' } }] },
  { id: 'cold_iron', name: 'Cold Iron Band', description: '+1d6 damage against Chilled targets.', triggers: [{ on: 'damage', bonus: { when: 'chilled', dice: '1d6' } }] },
  { id: 'executioners_coin', name: "Executioner's Coin", description: '+1d4 damage against targets below half HP.', triggers: [{ on: 'damage', bonus: { when: 'wounded', dice: '1d4' } }] },
  { id: 'arc_coil', name: 'Arc Coil', description: '+1d6 damage against shielded targets.', triggers: [{ on: 'damage', bonus: { when: 'shielded', dice: '1d6' } }] },
  { id: 'breaker_spike', name: 'Breaker Spike', description: '+1d6 damage against targets winding up a skill.', triggers: [{ on: 'damage', bonus: { when: 'casting', dice: '1d6' } }] },
  // --- While the bearer... -----------------------------------------------------
  { id: 'grit_totem', name: 'Grit Totem', description: '+2 Defense while below half HP.', triggers: [{ on: 'while', when: 'wounded', stat: 'defense', amount: 2 }] },
  { id: 'berserker_tooth', name: 'Berserker Tooth', description: '+2 power while below half HP.', triggers: [{ on: 'while', when: 'wounded', stat: 'power', amount: 2 }] },
  { id: 'duelist_ribbon', name: "Duelist's Ribbon", description: '+2 accuracy while unhurt.', triggers: [{ on: 'while', when: 'unhurt', stat: 'accuracy', amount: 2 }] },
  { id: 'capacitor_heart', name: 'Capacitor Heart', description: '+1 power and +1 speed while your shield holds.', triggers: [{ on: 'while', when: 'shielded', stat: 'power', amount: 1 }, { on: 'while', when: 'shielded', stat: 'speed', amount: 1 }] },
  // --- When something happens --------------------------------------------------
  { id: 'ambush_lens', name: 'Ambush Lens', description: 'Fights start with you Focused (+2 accuracy) for 2 turns.', triggers: [{ on: 'fightStart', effect: { type: 'status', status: 'focused', duration: 2 } }] },
  { id: 'quickstep_rig', name: 'Quickstep Rig', description: 'Fights start with you Hasted (+3 speed, +1 Defense) for 2 turns.', triggers: [{ on: 'fightStart', effect: { type: 'status', status: 'hasted', duration: 2 } }] },
  { id: 'aegis_shard', name: 'Aegis Shard', description: 'Fights start with a Barrier (+3 Defense) for 2 turns.', triggers: [{ on: 'fightStart', effect: { type: 'status', status: 'barrier', duration: 2 } }] },
  { id: 'regen_moss', name: 'Regen Moss', description: 'Below half HP, heal 1d4 at the start of each of your turns.', triggers: [{ on: 'turnStart', when: 'wounded', effect: { type: 'heal', dice: '1d4' } }] },
  { id: 'blood_idol', name: 'Blood Idol', description: 'Destroying a foe heals you 1d8.', triggers: [{ on: 'kill', effect: { type: 'heal', dice: '1d8' } }] },
  { id: 'trophy_chain', name: 'Trophy Chain', description: 'Destroying a foe makes you Empowered (+2 power) for 2 turns.', triggers: [{ on: 'kill', effect: { type: 'status', status: 'empowered', duration: 2 } }] },
  { id: 'war_drum', name: 'War Drum', description: 'Destroying a foe makes you and allies within 3 tiles Focused for 2 turns.', triggers: [{ on: 'kill', effect: { type: 'status', status: 'focused', duration: 2, allies: 3 } }] },
  { id: 'loaded_die', name: 'Loaded Die', description: 'A critical hit makes you Hasted for 2 turns.', triggers: [{ on: 'crit', effect: { type: 'status', status: 'hasted', duration: 2 } }] },
  { id: 'phoenix_cell', name: 'Phoenix Cell', description: 'Once per fight, a blow that would down you leaves you at 1 HP.', triggers: [{ on: 'lastStand' }] },
  // --- Void relics (2f): paid by Hollow contracts ------------------------------
  { id: 'null_lens', name: 'Null Lens', description: '+1d6 damage against Hexed targets.', triggers: [{ on: 'damage', bonus: { when: 'hexed', dice: '1d6' } }] },
  { id: 'void_tear', name: 'Void Tear', description: '+1d6 damage against Dazed targets.', triggers: [{ on: 'damage', bonus: { when: 'dazed', dice: '1d6' } }] },
  { id: 'gate_shard', name: 'Gate Shard', description: 'Fights start with you Evasive for 2 turns.', triggers: [{ on: 'fightStart', effect: { type: 'status', status: 'evasive', duration: 2 } }] },
  { id: 'hollow_heart', name: 'Hollow Heart', description: 'Destroying a foe gives you a Barrier (+3 Defense) for 2 turns.', triggers: [{ on: 'kill', effect: { type: 'status', status: 'barrier', duration: 2 } }] },
  { id: 'regent_compass', name: "Regent's Compass", description: 'Below half HP, start each of your turns Hasted.', triggers: [{ on: 'turnStart', when: 'wounded', effect: { type: 'status', status: 'hasted', duration: 1 } }] },
  // --- Keepsakes (M6): one from each life-path break, about half a contract artifact --
  { id: 'claim_marker', name: 'Claim Marker', description: 'Keepsake. +1 power while your shield holds.', triggers: [{ on: 'while', when: 'shielded', stat: 'power', amount: 1 }] },
  { id: 'debt_ledger', name: 'Debt Ledger', description: 'Keepsake. +1 Defense while below half HP.', triggers: [{ on: 'while', when: 'wounded', stat: 'defense', amount: 1 }] },
  { id: 'void_scar', name: 'Void Scar', description: 'Keepsake. Fights start with you Evasive for 1 turn.', triggers: [{ on: 'fightStart', effect: { type: 'status', status: 'evasive', duration: 1 } }] },
  { id: 'tomb_glass', name: 'Tomb Glass', description: 'Keepsake. Fights start with a Barrier (+3 Defense) for 1 turn.', triggers: [{ on: 'fightStart', effect: { type: 'status', status: 'barrier', duration: 1 } }] },
  {
    id: 'kings_crown',
    name: "The Hollow King's Crown",
    description: '+2 power while unhurt, and once per fight a blow that would down you leaves you at 1 HP.',
    triggers: [{ on: 'while', when: 'unhurt', stat: 'power', amount: 2 }, { on: 'lastStand' }],
  },
  // --- Campaign (M5): the Ironmark Company, the Lattice and the gate --------------
  { id: 'company_scrip', name: 'Company Scrip', description: '+1d6 damage against Exposed targets.', triggers: [{ on: 'damage', bonus: { when: 'exposed', dice: '1d6' } }] },
  { id: 'shrapnel_locket', name: 'Shrapnel Locket', description: '+1d6 damage against Rooted targets.', triggers: [{ on: 'damage', bonus: { when: 'rooted', dice: '1d6' } }] },
  { id: 'squad_tags', name: 'Squad Tags', description: 'A critical hit makes you and allies within 3 tiles Focused for 2 turns.', triggers: [{ on: 'crit', effect: { type: 'status', status: 'focused', duration: 2, allies: 3 } }] },
  {
    id: 'marshals_baton',
    name: "Marshal's Baton",
    description: 'Fights start with you and allies within 3 tiles Fortified (+2 Defense) for 2 turns.',
    triggers: [{ on: 'fightStart', effect: { type: 'status', status: 'fortified', duration: 2, allies: 3 } }],
  },
  { id: 'frost_glass', name: 'Frost Glass', description: '+1d8 damage against Frozen targets.', triggers: [{ on: 'damage', bonus: { when: 'frozen', dice: '1d8' } }] },
  { id: 'prism_heart', name: 'Prism Heart', description: '+1 power and +1 accuracy while your shield holds.', triggers: [{ on: 'while', when: 'shielded', stat: 'power', amount: 1 }, { on: 'while', when: 'shielded', stat: 'accuracy', amount: 1 }] },
  { id: 'resonant_shard', name: 'Resonant Shard', description: 'Fights start with you Empowered (+2 power) for 2 turns.', triggers: [{ on: 'fightStart', effect: { type: 'status', status: 'empowered', duration: 2 } }] },
  {
    id: 'curators_eye',
    name: "The Curator's Eye",
    description: '+1d6 damage against Blinded targets, and fights start with you Focused (+2 accuracy) for 2 turns.',
    triggers: [{ on: 'damage', bonus: { when: 'blinded', dice: '1d6' } }, { on: 'fightStart', effect: { type: 'status', status: 'focused', duration: 2 } }],
  },
  {
    id: 'architects_seal',
    name: "The Architect's Seal",
    description: '+1 power and +1 Defense while your shield holds, and once per fight a blow that would down you leaves you at 1 HP.',
    triggers: [{ on: 'while', when: 'shielded', stat: 'power', amount: 1 }, { on: 'while', when: 'shielded', stat: 'defense', amount: 1 }, { on: 'lastStand' }],
  },
];
