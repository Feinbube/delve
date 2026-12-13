import type { ParleyId } from './parleys';
import type { SetPieceId } from './setpieces';
import type { SiteLayoutId } from './sites';
import type { CrewId, EnemyFaction, FightRule, SkillId, TemplateId } from '../types';
import type { ArtifactId } from './artifacts';
import type { CoreTier, ImplantId, ModuleId, PlantId } from './items';
import { PROLOGUE_CONTRACTS } from './prologue';

export type ContractId = string;

/**
 * Room themes dress a room with a recognisable setup (see expedition/mapgen.ts):
 * fuel cells next to oil in a fuel depot, power nodes next to coolant in a reactor...
 */
export type RoomTheme =
  | 'airlock'
  | 'cargo'
  | 'fuel_depot'
  | 'reactor'
  | 'hydroponics'
  | 'breached'
  | 'medbay'
  | 'barracks'
  | 'chapel'
  | 'hive'
  | 'foundry'
  | 'bridge'
  // M5
  | 'armory'
  | 'crystal'
  | 'cryo';

export interface SiteRecipe {
  /** Fixed seed: the same contract always has the same map. */
  seed: number;
  /** Rooms, including the airlock. */
  rooms: number;
  /** Themes for the other rooms, from the airlock outwards (repeated if needed). */
  themes: RoomTheme[];
  /** Theme of the target room, the one farthest from the airlock. */
  target: RoomTheme;
  /** The target room is this hand-made set piece instead of a generated room. */
  piece?: SetPieceId;
  /**
   * The whole site is hand-made (content/sites.ts): `rooms` must match its room count,
   * and its own themes replace `themes` and `target`. Used by the prologue's chapters.
   */
  layout?: SiteLayoutId;
}

export interface GroupMember {
  template: TemplateId;
  /** Referenced by Hunt objectives. */
  key?: string;
  /** Named foes show their name instead of the template's. */
  name?: string;
}

export interface GroupDef {
  /** Where on the site: 0 = near the airlock, 1 = the target room. */
  at: number;
  members: (TemplateId | GroupMember)[];
  /** Walks back and forth between its room and the next room towards the airlock. */
  patrol?: boolean;
  /** Stands on the set piece's guard marks (the target room must be a set piece). */
  piece?: boolean;
  /** Talks before it shoots (content/parleys.ts). Never on a group with a Hunt carrier. */
  parley?: ParleyId;
  /** A set-piece rule that runs in any fight this group is in (combat/rules.ts). */
  rule?: FightRule;
}

/** Everything a contract can pay. All of it is listed on the board before you go. */
export type Reward =
  | { kind: 'pattern'; skill: SkillId }
  | { kind: 'schematic'; skill: SkillId }
  | { kind: 'implant'; implant: ImplantId }
  | { kind: 'artifact'; artifact: ArtifactId }
  | { kind: 'psi'; count: number }
  | { kind: 'rune'; name: string }
  | { kind: 'recruit'; crew: CrewId }
  | { kind: 'plant'; plant: PlantId }
  | { kind: 'module'; module: ModuleId }
  | { kind: 'core'; tier: Exclude<CoreTier, 1> }
  /** Whoever stayed behind at the end of the prologue joins (nothing on saves without a captain). */
  | { kind: 'companion' };

interface ObjectiveBase {
  id: string;
  label: string;
  xp: number;
  primary?: boolean;
  rewards: Reward[];
}

export type ObjectiveDef =
  /** Capture `skill` with a siphon (the named carrier has it). */
  | (ObjectiveBase & { kind: 'hunt'; skill: SkillId; carrier: string })
  /** Walk onto the item / the stranded crew member. */
  | (ObjectiveBase & { kind: 'retrieve' | 'rescue'; at: number; item: string; piece?: boolean });

/**
 * When a tutorial hint shows: the start, being spotted, a fight, a prop or a Hunt carrier in
 * a fight, a wind-up, an objective in sight or collected; and for the prologue (M6) a closed
 * door or a patrol in sight, a parley, picking up supplies, or reaching a walk-here mark.
 */
export type HintTrigger = 'start' | 'spotted' | 'fight' | 'prop' | 'hunt' | 'windup' | 'objective' | 'collected' | 'door' | 'patrol' | 'parley' | 'supplied' | 'reach';

export interface HintDef {
  on: HintTrigger;
  /** For 'reach': which walk-here mark (0 = nearest the airlock). */
  mark?: number;
  text: string;
}

export interface ContractDef {
  id: ContractId;
  name: string;
  client: string;
  briefing: string;
  faction: EnemyFaction;
  /** A second faction on the site (a cult ship taken by the Hollow...). */
  mixed?: EnemyFaction;
  /** Contract tier: needs a power core of at least this tier. */
  tier: CoreTier;
  /** 1-8. */
  threat: number;
  /** Tutorial contracts teach one thing each. */
  tutorial?: { lesson: string; hints: HintDef[] };
  /** A chapter of the life-path prologue: never on the board, a wipe replays it. */
  prologue?: boolean;
  site: SiteRecipe;
  groups: GroupDef[];
  objectives: ObjectiveDef[];
  requires: { core: CoreTier; contracts: ContractId[] };
}

const named = (template: TemplateId, key: string, name?: string): GroupMember => ({ template, key, ...(name ? { name } : {}) });

export const CONTRACTS: ContractDef[] = [
  // ---------------------------------------------------------------------------
  // Tier 1: Core Mk I, small sites. The first four are tutorials.
  // ---------------------------------------------------------------------------
  {
    // Was the Shakedown Run before the life path (M6). The id and the objective id stay, so
    // old saves that finished it do not collect its rewards twice.
    id: 'shakedown',
    name: 'Back for them',
    client: 'Magpie ops',
    briefing:
      'Whoever stayed behind to hold the shuttle door was sold on to a scav crew squatting in a gutted freighter. They are aboard, alive, and waiting. Go and bring them home.',
    faction: 'scavengers',
    tier: 1,
    threat: 1,
    tutorial: {
      lesson: 'Your first contract: rescues, and a crew at level 2.',
      hints: [
        { on: 'start', text: 'Rescue: walk onto the captive and they join the crew when you extract. Everyone reached level 2 at the end of the prologue: new skills, new choices.' },
        { on: 'objective', text: 'There they are. Walk onto them to cut them loose.' },
        { on: 'collected', text: 'Got them. Back to the airlock (the green hatch) and Extract.' },
      ],
    },
    site: { seed: 1101, rooms: 3, themes: ['cargo'], target: 'cargo' },
    groups: [
      { at: 0.5, members: ['scav_rat', 'scav_rat'] },
      { at: 1, members: ['scav_rat', 'scav_gunner'] },
    ],
    objectives: [{ id: 'nav', kind: 'rescue', primary: true, label: 'Bring your crewmate home', item: 'Captive', at: 1, xp: 80, rewards: [{ kind: 'companion' }, { kind: 'psi', count: 1 }, { kind: 'artifact', artifact: 'ambush_lens' }] }],
    requires: { core: 1, contracts: [] },
  },
  {
    id: 'firebug_nest',
    name: 'Firebug Nest',
    client: 'Dock Authority',
    briefing:
      'Firebugs took a fuel depot and are torching anyone who comes close. They stole a flamer schematic from the dock armoury. Fuel cells and oil everywhere: use that.',
    faction: 'scavengers',
    tier: 1,
    threat: 2,
    tutorial: {
      lesson: 'Props, oil and chain reactions. Starting a fight with an ambush.',
      hints: [
        { on: 'start', text: 'Enemies that have not seen you can be ambushed: use a skill on one (or on a fuel cell next to it) and its group loses its first turn.' },
        { on: 'prop', text: 'Fuel cells explode when shot. Thermal damage sets a whole oil slick alight. Hover a prop to see what it does.' },
        { on: 'fight', text: 'Look for enemies standing in oil or next to fuel cells. One shot can hit them all.' },
      ],
    },
    site: { seed: 2207, rooms: 4, themes: ['cargo', 'fuel_depot'], target: 'fuel_depot' },
    groups: [
      { at: 0.5, members: ['scav_rat', 'scav_firebug'] },
      { at: 1, members: ['scav_firebug', 'scav_rat', 'scav_rat'] },
    ],
    objectives: [
      { id: 'schematic', kind: 'retrieve', primary: true, label: 'Steal back the flamer schematic', item: 'Flamer schematic', at: 1, xp: 100, rewards: [{ kind: 'schematic', skill: 'flamer' }, { kind: 'artifact', artifact: 'ember_charm' }] },
      { id: 'psi', kind: 'retrieve', label: 'Grab the psi crystal', item: 'Psi crystal', at: 0.5, xp: 30, rewards: [{ kind: 'psi', count: 1 }, { kind: 'implant', implant: 'thermal_lining' }] },
    ],
    requires: { core: 1, contracts: ['shakedown'] },
  },
  {
    id: 'the_bruiser',
    name: 'The Bruiser',
    client: 'Vesna Crane (the Shrike)',
    briefing:
      'A scav enforcer called Knuckles drags people off their feet with a mag tether. Vesna Crane, captain of the rival salvage cutter Shrike, wants that trick taken off him and pays first. Slot Neural Siphon on someone before you launch.',
    faction: 'scavengers',
    tier: 1,
    threat: 2,
    tutorial: {
      lesson: 'Slotting Neural Siphon and capturing a named foe\'s skill.',
      hints: [
        { on: 'start', text: 'Hunt: capture Mag Tether from Knuckles. Someone needs Neural Siphon on their skill bar.' },
        { on: 'hunt', text: 'Get Knuckles below half HP, stand within 2 tiles and use Neural Siphon. Don\'t kill him: the capture completes at the start of your next turn if the channel holds.' },
        { on: 'collected', text: 'The pattern is in your haul. Extract to keep it, then unlock Mag Tether in a Vanguard\'s skill tree.' },
      ],
    },
    site: { seed: 3313, rooms: 4, themes: ['cargo', 'barracks'], target: 'barracks' },
    groups: [
      { at: 0.4, members: ['scav_rat', 'scav_rat'], parley: 'rat_toll' },
      { at: 1, members: [named('scav_thug', 'knuckles', 'Knuckles'), 'scav_rat'] },
    ],
    objectives: [
      { id: 'tether', kind: 'hunt', primary: true, label: 'Capture Mag Tether from Knuckles', skill: 'mag_tether', carrier: 'knuckles', xp: 100, rewards: [{ kind: 'pattern', skill: 'mag_tether' }, { kind: 'artifact', artifact: 'grit_totem' }] },
      { id: 'plating', kind: 'retrieve', label: 'Take the subdermal plating', item: 'Subdermal Plating', at: 0.7, xp: 40, rewards: [{ kind: 'implant', implant: 'subdermal_plating' }] },
    ],
    requires: { core: 1, contracts: ['shakedown'] },
  },
  {
    id: 'distress_beacon',
    name: 'Distress Beacon',
    client: 'Taro Lindqvist (by beacon)',
    briefing:
      'An engineer is hiding in a reactor room on a dead hauler. A warden mech is patrolling right outside. Its overload pulse takes a turn to charge: get out of the blast, or knock it off its feet.',
    faction: 'synthetics',
    tier: 1,
    threat: 3,
    tutorial: {
      lesson: 'Rescuing a recruit. Telegraphed attacks and interrupts.',
      hints: [
        { on: 'start', text: 'Rescue Taro: walk onto him. He joins the crew when you extract.' },
        { on: 'windup', text: 'Red floor markings show an attack that fires on the caster\'s next turn. Step out of it, or interrupt: Shove it, stun it or down it first.' },
      ],
    },
    site: { seed: 4421, rooms: 5, themes: ['cargo', 'medbay', 'reactor'], target: 'reactor' },
    groups: [
      { at: 0.4, members: ['rivet_drone', 'rivet_drone'] },
      { at: 1, members: ['warden_mech', 'rivet_drone'] },
    ],
    objectives: [
      { id: 'taro', kind: 'rescue', primary: true, label: 'Rescue Taro', item: 'Taro', at: 1, xp: 120, rewards: [{ kind: 'recruit', crew: 'taro' }, { kind: 'artifact', artifact: 'aegis_shard' }] },
      { id: 'rune', kind: 'retrieve', label: 'Recover the void rune', item: 'Rune of Hollowing', at: 0.6, xp: 40, rewards: [{ kind: 'rune', name: 'Rune of Hollowing' }, { kind: 'module', module: 'training_deck' }] },
    ],
    requires: { core: 1, contracts: ['the_bruiser'] },
  },
  {
    id: 'cold_medbay',
    name: 'Cold Medbay',
    client: 'Free Clinic Ceres',
    briefing:
      'A clinic ship went silent. Its surgeon locked herself in the medbay while the maintenance drones turned on the staff. Bring her back. The sentry drones carry cryo canisters worth studying.',
    faction: 'synthetics',
    tier: 1,
    threat: 3,
    site: { seed: 5519, rooms: 5, themes: ['hydroponics', 'cargo', 'medbay'], target: 'medbay' },
    groups: [
      { at: 0.3, members: ['rivet_drone', 'sentry_drone', 'rivet_drone', 'rivet_drone'], patrol: true, parley: 'drone_scan' },
      { at: 0.7, members: [named('sentry_drone', 'sentry'), 'rivet_drone', 'rivet_drone', 'rivet_drone', 'rivet_drone'] },
      { at: 1, members: ['sentry_drone', 'demolition_bot', 'rivet_drone', 'sentry_drone', 'rivet_drone'] },
    ],
    objectives: [
      { id: 'mireille', kind: 'rescue', primary: true, label: 'Rescue Mireille', item: 'Mireille', at: 1, xp: 120, rewards: [{ kind: 'recruit', crew: 'mireille' }, { kind: 'artifact', artifact: 'regen_moss' }] },
      { id: 'cryo', kind: 'hunt', label: 'Capture Cryo Canister', skill: 'cryo_canister', carrier: 'sentry', xp: 50, rewards: [{ kind: 'pattern', skill: 'cryo_canister' }, { kind: 'plant', plant: 'ghost_orchid' }] },
      { id: 'eye', kind: 'retrieve', label: 'Take the targeting eye', item: 'Targeting Eye', at: 0.6, xp: 30, rewards: [{ kind: 'implant', implant: 'targeting_eye' }, { kind: 'module', module: 'med_bay' }] },
    ],
    requires: { core: 1, contracts: ['distress_beacon'] },
  },
  {
    id: 'reactor_heist',
    name: 'Reactor Heist',
    client: 'Magpie ops',
    briefing:
      'A decommissioned refinery still has a Mk II power core in its reactor. Fit it and the Magpie can carry a fourth crew member and take bigger jobs. Demolition bots guard the place.',
    faction: 'synthetics',
    tier: 1,
    threat: 4,
    site: { seed: 6637, rooms: 6, themes: ['cargo', 'fuel_depot', 'breached', 'reactor'], target: 'reactor', piece: 'vault' },
    groups: [
      { at: 0.3, members: ['rivet_drone', 'rivet_drone', 'rivet_drone', 'rivet_drone', 'rivet_drone'], patrol: true, parley: 'heist_lockdown' },
      { at: 0.6, members: [named('demolition_bot', 'demo'), 'sentry_drone', 'rivet_drone', 'sentry_drone', 'rivet_drone'] },
      { at: 1, members: ['demolition_bot', 'sentry_drone', 'rivet_drone', 'rivet_drone'], piece: true, rule: { kind: 'overload', name: 'Reactor Surge', every: 3, dice: '1d6', damageType: 'energy' } },
    ],
    objectives: [
      { id: 'core', kind: 'retrieve', primary: true, label: 'Pull the Mk II power core', item: 'Core Mk II', at: 1, piece: true, xp: 150, rewards: [{ kind: 'core', tier: 2 }, { kind: 'artifact', artifact: 'capacitor_heart' }] },
      { id: 'incendiary', kind: 'hunt', label: 'Capture Incendiary Grenade', skill: 'incendiary_grenade', carrier: 'demo', xp: 60, rewards: [{ kind: 'pattern', skill: 'incendiary_grenade' }] },
      { id: 'psi', kind: 'retrieve', label: 'Grab the psi crystal', item: 'Psi crystal', at: 0.5, xp: 30, rewards: [{ kind: 'psi', count: 1 }] },
    ],
    requires: { core: 1, contracts: ['distress_beacon'] },
  },

  // ---------------------------------------------------------------------------
  // Tier 2: Core Mk II, medium sites.
  // ---------------------------------------------------------------------------
  {
    id: 'warlords_den',
    name: "Warlord's Den",
    client: 'Belt Militia',
    briefing:
      'Gorran the Wall runs the biggest scav gang in the belt from a gutted troop carrier. His seismic slam rig stuns everything around him. Take it from him.',
    faction: 'scavengers',
    tier: 2,
    threat: 3,
    site: { seed: 7741, rooms: 7, themes: ['cargo', 'fuel_depot', 'breached', 'barracks'], target: 'barracks' },
    groups: [
      { at: 0.25, members: ['scav_rat', 'scav_rat', 'scav_gunner', 'scav_rat', 'scav_rat'], parley: 'den_gate' },
      { at: 0.5, members: [named('scav_gunner', 'gunner'), 'scav_patcher', 'scav_rat', 'scav_patcher'] },
      { at: 0.75, members: ['scav_firebug', 'scav_thug', 'scav_rat', 'scav_firebug'], patrol: true },
      { at: 1, members: [named('scav_warlord', 'gorran', 'Gorran the Wall'), 'scav_thug', 'scav_rat', 'scav_rat', 'scav_thug'] },
    ],
    objectives: [
      { id: 'slam', kind: 'hunt', primary: true, label: 'Capture Seismic Slam from Gorran', skill: 'seismic_slam', carrier: 'gorran', xp: 200, rewards: [{ kind: 'pattern', skill: 'seismic_slam' }, { kind: 'artifact', artifact: 'war_drum' }] },
      { id: 'suppress', kind: 'hunt', label: 'Capture Suppressing Fire', skill: 'suppressing_fire', carrier: 'gunner', xp: 60, rewards: [{ kind: 'pattern', skill: 'suppressing_fire' }, { kind: 'implant', implant: 'synthetic_muscle' }] },
      { id: 'booster', kind: 'retrieve', label: 'Take the reflex booster', item: 'Reflex Booster', at: 0.75, xp: 40, rewards: [{ kind: 'implant', implant: 'reflex_booster' }] },
      { id: 'scatter', kind: 'retrieve', label: 'Take the scattergun schematic', item: 'Scattergun schematic', at: 0.6, xp: 40, rewards: [{ kind: 'schematic', skill: 'scattergun' }] },
    ],
    requires: { core: 2, contracts: [] },
  },
  {
    id: 'hive_ship',
    name: 'The Hive Ship',
    client: 'Botanist Ilse Varga',
    briefing:
      'An agri-ship overrun by xenos. Somewhere in its hydroponics bay grows a lumen vine: plant it in our hydroponics and every contract starts with more med-gel. The stalkers pounce from the dark.',
    faction: 'xenos',
    tier: 2,
    threat: 4,
    site: { seed: 8853, rooms: 7, themes: ['hive', 'breached', 'cargo', 'hive'], target: 'hydroponics', piece: 'hive_nest' },
    groups: [
      { at: 0.25, members: ['xeno_skitter', 'xeno_skitter', 'xeno_skitter', 'xeno_skitter'], patrol: true },
      { at: 0.5, members: [named('xeno_stalker', 'stalker'), 'xeno_skitter', 'xeno_skitter', 'xeno_skitter'] },
      { at: 0.75, members: [named('xeno_spitter', 'spitter'), 'xeno_stalker', 'xeno_skitter', 'xeno_stalker'] },
      { at: 1, members: ['xeno_spitter', 'xeno_stalker', 'xeno_skitter', 'xeno_skitter', 'xeno_skitter'], piece: true },
    ],
    objectives: [
      { id: 'vine', kind: 'retrieve', primary: true, label: 'Cut a lumen vine', item: 'Lumen Vine', at: 1, piece: true, xp: 180, rewards: [{ kind: 'plant', plant: 'lumen_vine' }, { kind: 'artifact', artifact: 'berserker_tooth' }] },
      { id: 'pounce', kind: 'hunt', label: 'Capture Pounce', skill: 'pounce', carrier: 'stalker', xp: 60, rewards: [{ kind: 'pattern', skill: 'pounce' }, { kind: 'plant', plant: 'ironroot' }] },
      { id: 'acid', kind: 'hunt', label: 'Capture Acid Spit', skill: 'acid_spit', carrier: 'spitter', xp: 60, rewards: [{ kind: 'pattern', skill: 'acid_spit' }] },
    ],
    requires: { core: 2, contracts: [] },
  },
  {
    id: 'signal_chapel',
    name: 'Chapel of the Signal',
    client: "Ves'tari (by tightbeam)",
    briefing:
      'A psion escaped the cult and is pinned down in their chapel ship. Zealots lock minds in stasis; a hierophant leads the rite. Get her out and she will fight for us.',
    faction: 'cult',
    tier: 2,
    threat: 5,
    site: { seed: 9967, rooms: 7, themes: ['barracks', 'cargo', 'medbay', 'chapel'], target: 'chapel', piece: 'chapel_altar' },
    groups: [
      { at: 0.25, members: ['cult_thrall', 'cult_thrall', 'cult_acolyte', 'cult_thrall', 'cult_thrall'], parley: 'chapel_flock' },
      { at: 0.5, members: [named('cult_zealot', 'zealot'), 'cult_thrall', 'cult_thrall', 'cult_thrall'] },
      { at: 0.75, members: ['cult_bonecantor', 'cult_zealot', 'cult_thrall', 'cult_acolyte'], patrol: true },
      { at: 1, members: ['cult_hierophant', 'cult_thrall', 'cult_acolyte', 'cult_thrall'], piece: true },
    ],
    objectives: [
      { id: 'vestari', kind: 'rescue', primary: true, label: "Rescue Ves'tari", item: "Ves'tari", at: 1, piece: true, xp: 200, rewards: [{ kind: 'recruit', crew: 'vestari' }, { kind: 'artifact', artifact: 'breaker_spike' }] },
      { id: 'stasis', kind: 'hunt', label: 'Capture Stasis Lock', skill: 'stasis_lock', carrier: 'zealot', xp: 60, rewards: [{ kind: 'pattern', skill: 'stasis_lock' }, { kind: 'implant', implant: 'psi_damper' }] },
      { id: 'rune', kind: 'retrieve', label: 'Steal the void rune', item: 'Rune of Unmaking', at: 0.75, xp: 40, rewards: [{ kind: 'rune', name: 'Rune of Unmaking' }] },
    ],
    requires: { core: 2, contracts: [] },
  },
  {
    id: 'kaia_bounty',
    name: "Bounty Hunter's Debt",
    client: 'Kaia Moreno (collect call)',
    briefing:
      'A bounty hunter is held for ransom on a scav medical barge. The patchers there run a purge protocol that strips every status off their own. Free her; she pays in rifles.',
    faction: 'scavengers',
    tier: 2,
    threat: 3,
    site: { seed: 10079, rooms: 6, themes: ['cargo', 'breached', 'barracks', 'medbay'], target: 'medbay' },
    groups: [
      { at: 0.3, members: ['scav_rat', 'scav_gunner', 'scav_rat', 'scav_rat'], patrol: true, parley: 'kaia_collectors' },
      { at: 0.6, members: [named('scav_patcher', 'patcher'), 'scav_thug', 'scav_rat', 'scav_thug'] },
      { at: 1, members: ['scav_gunner', 'scav_patcher', 'scav_thug', 'scav_firebug', 'scav_rat', 'scav_gunner'] },
    ],
    objectives: [
      { id: 'kaia', kind: 'rescue', primary: true, label: 'Free Kaia', item: 'Kaia', at: 1, xp: 180, rewards: [{ kind: 'recruit', crew: 'kaia' }, { kind: 'artifact', artifact: 'hunters_sigil' }] },
      { id: 'purge', kind: 'hunt', label: 'Capture Purge Protocol', skill: 'purge_protocol', carrier: 'patcher', xp: 50, rewards: [{ kind: 'pattern', skill: 'purge_protocol' }] },
      { id: 'psi', kind: 'retrieve', label: 'Take the psi cache', item: 'Psi cache', at: 0.6, xp: 40, rewards: [{ kind: 'psi', count: 2 }, { kind: 'plant', plant: 'focus_lotus' }] },
    ],
    requires: { core: 2, contracts: [] },
  },
  {
    id: 'foundry_breach',
    name: 'Foundry Breach',
    client: 'Magpie ops',
    briefing:
      'A drone foundry with a Mk III core at its heart. With it the Magpie fields a full crew of five and can reach the deep wrecks. A warden mech guards the reactor; its overload pulse is worth stealing.',
    faction: 'synthetics',
    tier: 2,
    threat: 6,
    site: { seed: 11083, rooms: 8, themes: ['foundry', 'cargo', 'fuel_depot', 'breached', 'foundry'], target: 'reactor' },
    groups: [
      { at: 0.2, members: ['rivet_drone', 'rivet_drone', 'sentry_drone', 'rivet_drone', 'rivet_drone'], parley: 'foundry_work_order' },
      { at: 0.45, members: [named('demolition_bot', 'demo'), 'sentry_drone', 'rivet_drone', 'sentry_drone'] },
      { at: 0.7, members: ['demolition_bot', 'rivet_drone', 'rivet_drone', 'rivet_drone', 'demolition_bot'], patrol: true },
      { at: 1, members: [named('warden_mech', 'warden'), 'sentry_drone', 'demolition_bot', 'rivet_drone', 'sentry_drone'], rule: { kind: 'debris', name: 'Falling Girders', every: 2, tiles: 4, dice: '2d6' } },
    ],
    objectives: [
      { id: 'core', kind: 'retrieve', primary: true, label: 'Pull the Mk III power core', item: 'Core Mk III', at: 1, xp: 250, rewards: [{ kind: 'core', tier: 3 }, { kind: 'artifact', artifact: 'quickstep_rig' }] },
      { id: 'overload', kind: 'hunt', label: 'Capture Overload Pulse', skill: 'overload_pulse', carrier: 'warden', xp: 80, rewards: [{ kind: 'pattern', skill: 'overload_pulse' }, { kind: 'module', module: 'fabricator' }] },
      { id: 'smoke', kind: 'hunt', label: 'Capture Smoke Canister', skill: 'smoke_canister', carrier: 'demo', xp: 50, rewards: [{ kind: 'pattern', skill: 'smoke_canister' }, { kind: 'plant', plant: 'shield_lichen' }] },
      { id: 'rune', kind: 'retrieve', label: 'Recover the void rune', item: 'Rune of the Hollow Gate', at: 0.7, xp: 40, rewards: [{ kind: 'rune', name: 'Rune of the Hollow Gate' }] },
    ],
    requires: { core: 2, contracts: ['warlords_den'] },
  },

  // ---------------------------------------------------------------------------
  // Tier 3: Core Mk III, large sites with bosses.
  // ---------------------------------------------------------------------------
  {
    id: 'baron_throne',
    name: "The Scrap Baron's Throne",
    client: 'Belt Militia',
    briefing:
      'The Scrap Baron rules a city of welded hulls. Nobody survives his deadeye shot twice. Take it from him. Our old diver Dutch went in last month and never came out.',
    faction: 'scavengers',
    tier: 3,
    threat: 6,
    site: { seed: 12097, rooms: 11, themes: ['cargo', 'breached', 'fuel_depot', 'barracks', 'medbay', 'cargo'], target: 'bridge', piece: 'scrap_throne' },
    groups: [
      { at: 0.15, members: ['scav_rat', 'scav_rat', 'scav_gunner', 'scav_rat', 'scav_thug', 'scav_rat'] },
      { at: 0.35, members: ['scav_firebug', 'scav_thug', 'scav_rat', 'scav_rat', 'scav_thug', 'scav_firebug'], parley: 'baron_tithe' },
      { at: 0.55, members: ['scav_gunner', 'scav_patcher', 'scav_thug', 'scav_rat', 'scav_thug', 'scav_gunner'], patrol: true },
      { at: 0.75, members: ['scav_warlord', 'scav_rat', 'scav_rat', 'scav_rat', 'scav_thug', 'scav_rat'] },
      { at: 1, members: [named('scrap_baron', 'baron'), 'scav_gunner', 'scav_patcher', 'scav_rat', 'scav_thug'], piece: true },
    ],
    objectives: [
      { id: 'deadeye', kind: 'hunt', primary: true, label: 'Capture Deadeye from the Scrap Baron', skill: 'deadeye', carrier: 'baron', xp: 350, rewards: [{ kind: 'pattern', skill: 'deadeye' }, { kind: 'artifact', artifact: 'trophy_chain' }] },
      { id: 'dutch', kind: 'rescue', label: 'Find Dutch', item: 'Dutch', at: 0.7, xp: 100, rewards: [{ kind: 'recruit', crew: 'dutch' }] },
      { id: 'pump', kind: 'retrieve', label: 'Take the adrenal pump', item: 'Adrenal Pump', at: 0.5, xp: 50, rewards: [{ kind: 'implant', implant: 'adrenal_pump' }] },
      { id: 'longshot', kind: 'retrieve', label: "Take the Baron's longshot schematic", item: 'Longshot Rifle schematic', at: 0.7, xp: 50, rewards: [{ kind: 'schematic', skill: 'longshot_rifle' }] },
    ],
    requires: { core: 3, contracts: [] },
  },
  {
    id: 'broodmother',
    name: 'Mother of the Brood',
    client: 'Quarantine Office',
    briefing:
      'The hive ship had a queen. Her brutes shriek loud enough to rattle a mind loose. Capture the shriek and burn the nest on the way out.',
    faction: 'xenos',
    tier: 3,
    threat: 6,
    site: { seed: 13109, rooms: 11, themes: ['hive', 'hydroponics', 'breached', 'hive', 'cargo'], target: 'hive', piece: 'hive_nest' },
    groups: [
      { at: 0.15, members: ['xeno_skitter', 'xeno_skitter', 'xeno_skitter', 'xeno_skitter', 'xeno_spitter', 'xeno_skitter'], parley: 'brood_pickets' },
      { at: 0.35, members: [named('xeno_skitter', 'skitter'), 'xeno_stalker', 'xeno_spitter', 'xeno_skitter', 'xeno_spitter', 'xeno_stalker'] },
      { at: 0.55, members: [named('xeno_brute', 'brute'), 'xeno_shepherd', 'xeno_skitter', 'xeno_spitter', 'xeno_skitter'] },
      { at: 0.75, members: ['xeno_stalker', 'xeno_spitter', 'xeno_stalker', 'xeno_skitter', 'xeno_spitter', 'xeno_stalker'], patrol: true },
      { at: 1, members: ['broodmother', 'xeno_skitter', 'xeno_skitter', 'xeno_skitter', 'xeno_spitter'], piece: true, rule: { kind: 'flood', name: 'Brood Bile', every: 2, tiles: 5, surface: 'toxic', duration: 8 } },
    ],
    objectives: [
      { id: 'shriek', kind: 'hunt', primary: true, label: 'Capture Brood Shriek', skill: 'brood_shriek', carrier: 'brute', xp: 350, rewards: [{ kind: 'pattern', skill: 'brood_shriek' }, { kind: 'artifact', artifact: 'blood_idol' }] },
      { id: 'claws', kind: 'hunt', label: 'Capture Rending Claws', skill: 'rending_claws', carrier: 'skitter', xp: 40, rewards: [{ kind: 'pattern', skill: 'rending_claws' }, { kind: 'plant', plant: 'memory_fern' }] },
      { id: 'rune', kind: 'retrieve', label: 'Cut out the void rune', item: 'Rune of the Hungry Dark', at: 0.6, xp: 50, rewards: [{ kind: 'rune', name: 'Rune of the Hungry Dark' }] },
      { id: 'psi', kind: 'retrieve', label: 'Harvest the psi gland', item: 'Psi gland', at: 0.8, xp: 40, rewards: [{ kind: 'psi', count: 2 }] },
    ],
    requires: { core: 3, contracts: ['hive_ship'] },
  },
  {
    id: 'foundry_mind',
    name: 'The Foundry Mind',
    client: 'Consortium Salvage Court',
    briefing:
      'The intelligence behind the drone foundries hides in a core ship ringed by turrets. Its nanite cloud rebuilds anything that serves it. Capture the cloud.',
    faction: 'synthetics',
    tier: 3,
    threat: 6,
    site: { seed: 14143, rooms: 10, themes: ['foundry', 'reactor', 'cargo', 'fuel_depot', 'breached'], target: 'foundry', piece: 'reactor_core' },
    groups: [
      { at: 0.15, members: ['rivet_drone', 'rivet_drone', 'sentry_drone', 'rivet_drone', 'sentry_drone', 'rivet_drone'] },
      { at: 0.35, members: ['demolition_bot', 'sentry_drone', 'rivet_drone', 'rivet_drone', 'sentry_drone', 'demolition_bot'] },
      { at: 0.55, members: ['warden_mech', 'rivet_drone', 'rivet_drone', 'sentry_drone', 'rivet_drone'], patrol: true },
      { at: 0.75, members: ['demolition_bot', 'sentry_drone', 'sentry_drone', 'rivet_drone', 'sentry_drone', 'demolition_bot'] },
      { at: 1, members: [named('foundry_mind', 'mind', 'The Foundry Mind'), 'rivet_drone', 'rivet_drone', 'rivet_drone', 'sentry_drone'], piece: true },
    ],
    objectives: [
      { id: 'nanites', kind: 'hunt', primary: true, label: 'Capture Nanite Cloud', skill: 'nanite_cloud', carrier: 'mind', xp: 350, rewards: [{ kind: 'pattern', skill: 'nanite_cloud' }, { kind: 'artifact', artifact: 'phoenix_cell' }] },
      { id: 'lace', kind: 'retrieve', label: 'Take the neural lace', item: 'Neural Lace', at: 0.6, xp: 50, rewards: [{ kind: 'implant', implant: 'neural_lace' }] },
      { id: 'psi', kind: 'retrieve', label: 'Take the psi lattice', item: 'Psi lattice', at: 0.4, xp: 40, rewards: [{ kind: 'psi', count: 2 }] },
    ],
    requires: { core: 3, contracts: ['foundry_breach'] },
  },
  {
    id: 'voice_signal',
    name: 'The Voice of the Signal',
    client: "Ves'tari",
    briefing:
      'The cult\'s prophet broadcasts from a cathedral ship. Its hierophants fold space into a singularity. End the broadcast and take that power for ourselves.',
    faction: 'cult',
    tier: 3,
    threat: 6,
    site: { seed: 15161, rooms: 12, themes: ['barracks', 'chapel', 'breached', 'medbay', 'cargo', 'chapel'], target: 'chapel', piece: 'chapel_altar' },
    groups: [
      { at: 0.15, members: ['cult_thrall', 'cult_thrall', 'cult_acolyte', 'cult_thrall', 'cult_acolyte', 'cult_thrall'] },
      { at: 0.35, members: ['cult_zealot', 'cult_acolyte', 'cult_thrall', 'cult_thrall', 'cult_acolyte', 'cult_zealot'], parley: 'voice_zealots' },
      { at: 0.55, members: [named('cult_hierophant', 'hiero'), 'cult_thrall', 'cult_thrall', 'cult_acolyte', 'cult_thrall'] },
      { at: 0.75, members: ['cult_zealot', 'cult_zealot', 'cult_acolyte', 'cult_thrall', 'cult_acolyte', 'cult_zealot'], patrol: true },
      { at: 1, members: ['voice_of_the_signal', 'cult_acolyte', 'cult_thrall', 'cult_thrall', 'cult_acolyte'], piece: true },
    ],
    objectives: [
      { id: 'singularity', kind: 'hunt', primary: true, label: 'Capture Singularity', skill: 'singularity', carrier: 'hiero', xp: 350, rewards: [{ kind: 'pattern', skill: 'singularity' }, { kind: 'artifact', artifact: 'loaded_die' }] },
      { id: 'rune', kind: 'retrieve', label: 'Take the void rune from the altar', item: 'Rune of Silence', at: 0.7, xp: 50, rewards: [{ kind: 'rune', name: 'Rune of Silence' }] },
      { id: 'psi', kind: 'retrieve', label: 'Take the psi reliquary', item: 'Psi reliquary', at: 0.5, xp: 40, rewards: [{ kind: 'psi', count: 2 }, { kind: 'implant', implant: 'iron_will' }] },
    ],
    requires: { core: 3, contracts: ['signal_chapel'] },
  },

  // ---------------------------------------------------------------------------
  // Arsenal contracts (M2): homes for the new hostiles, hunts and schematics.
  // ---------------------------------------------------------------------------
  {
    id: 'chop_shop',
    name: 'The Chop Shop',
    client: 'Dockmaster Petrov',
    briefing:
      'A scav crew strips stolen ships in a hollowed-out ore hauler. Their cutters bleed you with chainblades; their chemist keeps them standing. A power fist schematic sits in the foreman\'s locker.',
    faction: 'scavengers',
    tier: 1,
    threat: 3,
    site: { seed: 16183, rooms: 5, themes: ['cargo', 'fuel_depot', 'barracks'], target: 'barracks' },
    groups: [
      { at: 0.3, members: ['scav_rat', 'scav_cutter', 'scav_rat', 'scav_rat'], patrol: true, parley: 'chop_shop_closed' },
      { at: 0.65, members: [named('scav_cutter', 'slice', 'Slice'), 'scav_rat', 'scav_rat', 'scav_rat', 'scav_rat'] },
      { at: 1, members: ['scav_chemist', 'scav_rat', 'scav_cutter', 'scav_chemist', 'scav_chemist'] },
    ],
    objectives: [
      { id: 'fist', kind: 'retrieve', primary: true, label: 'Take the power fist schematic', item: 'Power Fist schematic', at: 1, xp: 120, rewards: [{ kind: 'schematic', skill: 'power_fist' }, { kind: 'artifact', artifact: 'executioners_coin' }] },
      { id: 'chainblade', kind: 'hunt', label: 'Capture Chainblade from Slice', skill: 'chain_blade', carrier: 'slice', xp: 50, rewards: [{ kind: 'pattern', skill: 'chain_blade' }, { kind: 'implant', implant: 'bone_lacing' }] },
      { id: 'psi', kind: 'retrieve', label: 'Recover a psi crystal', item: 'Psi crystal', at: 0.65, xp: 30, rewards: [{ kind: 'psi', count: 1 }] },
    ],
    requires: { core: 1, contracts: ['the_bruiser'] },
  },
  {
    id: 'dead_relay',
    name: 'Dead Relay',
    client: 'Lane Authority',
    briefing:
      'A comms relay went dark and its maintenance drones turned on the techs. Tesla drones strip shields; repair drones keep the swarm patched. The relay vault holds a gauss driver schematic.',
    faction: 'synthetics',
    tier: 1,
    threat: 4,
    site: { seed: 17191, rooms: 5, themes: ['reactor', 'cargo', 'foundry'], target: 'reactor' },
    groups: [
      { at: 0.3, members: ['rivet_drone', 'rivet_drone', 'tesla_drone', 'rivet_drone', 'rivet_drone'], patrol: true, parley: 'relay_maintenance' },
      { at: 0.65, members: [named('repair_drone', 'mender', 'Mender Unit'), 'rivet_drone', 'rivet_drone', 'rivet_drone', 'rivet_drone'] },
      { at: 1, members: ['tesla_drone', 'repair_drone', 'rivet_drone', 'tesla_drone', 'tesla_drone'] },
    ],
    objectives: [
      { id: 'gauss', kind: 'retrieve', primary: true, label: 'Pull the gauss driver schematic', item: 'Gauss Driver schematic', at: 1, xp: 120, rewards: [{ kind: 'schematic', skill: 'gauss_driver' }, { kind: 'artifact', artifact: 'arc_coil' }] },
      { id: 'swarm', kind: 'hunt', label: 'Capture Repair Swarm from the Mender Unit', skill: 'repair_swarm', carrier: 'mender', xp: 50, rewards: [{ kind: 'pattern', skill: 'repair_swarm' }, { kind: 'module', module: 'sensor_suite' }] },
      { id: 'psi', kind: 'retrieve', label: 'Recover a psi crystal', item: 'Psi crystal', at: 0.3, xp: 30, rewards: [{ kind: 'psi', count: 1 }] },
    ],
    requires: { core: 1, contracts: ['distress_beacon'] },
  },
  {
    id: 'spore_garden',
    name: 'The Spore Garden',
    client: 'Hydroponics Guild',
    briefing:
      'A seed vault ship went quiet. Something blooms in the grow rooms now: sporecasters that blind and drug, stingers that tunnel under the plates. A medic\'s sedative rifle schematic was left in the lab.',
    faction: 'xenos',
    tier: 1,
    threat: 4,
    site: { seed: 18211, rooms: 5, themes: ['hydroponics', 'hive', 'medbay'], target: 'hydroponics' },
    groups: [
      { at: 0.3, members: ['xeno_skitter', 'xeno_skitter', 'xeno_skitter', 'xeno_skitter', 'xeno_skitter'], patrol: true },
      { at: 0.65, members: [named('xeno_stinger', 'stinger', 'Burrowing Stinger'), 'xeno_shepherd', 'xeno_skitter', 'xeno_skitter'] },
      { at: 1, members: [named('xeno_sporecaster', 'bloom', 'Bloom'), 'xeno_skitter', 'xeno_skitter', 'xeno_skitter', 'xeno_skitter'] },
    ],
    objectives: [
      { id: 'rifle', kind: 'retrieve', primary: true, label: 'Take the sedative rifle schematic', item: 'Sedative Rifle schematic', at: 0.65, xp: 120, rewards: [{ kind: 'schematic', skill: 'sedative_rifle' }, { kind: 'artifact', artifact: 'venom_gland' }] },
      { id: 'sting', kind: 'hunt', label: 'Capture Venom Sting', skill: 'venom_sting', carrier: 'stinger', xp: 50, rewards: [{ kind: 'pattern', skill: 'venom_sting' }, { kind: 'implant', implant: 'toxin_filter' }] },
      { id: 'regrowth', kind: 'hunt', label: 'Capture Regrowth from Bloom', skill: 'regrowth', carrier: 'bloom', xp: 50, rewards: [{ kind: 'pattern', skill: 'regrowth' }, { kind: 'plant', plant: 'bitter_kelp' }] },
      { id: 'tamsin', kind: 'rescue', label: 'Find Tamsin in the spore beds', item: 'Tamsin', at: 0.45, xp: 70, rewards: [{ kind: 'recruit', crew: 'tamsin' }] },
    ],
    requires: { core: 1, contracts: ['the_bruiser'] },
  },
  {
    id: 'rustbucket',
    name: 'Last Call at the Rustbucket',
    client: 'Bartender Moll',
    briefing:
      'Silver Jo and her gunslingers took over a station bar and are drinking it dry. She empties a cylinder faster than you can blink. Moll wants them gone; there is a coilgun schematic behind the bar.',
    faction: 'scavengers',
    tier: 2,
    threat: 5,
    site: { seed: 19231, rooms: 7, themes: ['cargo', 'barracks', 'fuel_depot', 'cargo'], target: 'bridge' },
    groups: [
      { at: 0.25, members: ['scav_rat', 'scav_gunslinger', 'scav_rat', 'scav_rat'], patrol: true, parley: 'rustbucket_regulars' },
      { at: 0.5, members: [named('scav_sniper', 'longshot', 'Longshot'), 'scav_thug', 'scav_rat', 'scav_thug'] },
      { at: 0.75, members: [named('scav_houndmaster', 'kennel', 'Kennelmaster Pell'), 'scav_gunslinger', 'scav_rat', 'scav_gunslinger'] },
      { at: 1, members: [named('scav_gunslinger', 'jo', 'Silver Jo'), 'scav_sniper', 'scav_thug', 'scav_rat', 'scav_sniper'] },
      // The Shrike's crew, after the same schematic.
      { at: 0.65, members: ['scav_gunslinger', 'scav_gunner'], parley: 'vesna_rustbucket' },
    ],
    objectives: [
      { id: 'fan', kind: 'hunt', primary: true, label: 'Capture Fan the Hammer from Silver Jo', skill: 'fan_the_hammer', carrier: 'jo', xp: 180, rewards: [{ kind: 'pattern', skill: 'fan_the_hammer' }, { kind: 'artifact', artifact: 'duelist_ribbon' }] },
      { id: 'headshot', kind: 'hunt', label: 'Capture Headshot from Longshot', skill: 'headshot', carrier: 'longshot', xp: 60, rewards: [{ kind: 'pattern', skill: 'headshot' }, { kind: 'implant', implant: 'gyro_stabilizer' }] },
      { id: 'hound', kind: 'hunt', label: 'Capture Unleash Hound from Kennelmaster Pell', skill: 'unleash_hound', carrier: 'kennel', xp: 60, rewards: [{ kind: 'pattern', skill: 'unleash_hound' }] },
      { id: 'coilgun', kind: 'retrieve', label: 'Take the coilgun schematic', item: 'Coilgun schematic', at: 0.75, xp: 50, rewards: [{ kind: 'schematic', skill: 'coilgun' }] },
      { id: 'flak', kind: 'retrieve', label: 'Take the flak launcher schematic', item: 'Flak Launcher schematic', at: 0.6, xp: 40, rewards: [{ kind: 'schematic', skill: 'flak_launcher' }] },
    ],
    requires: { core: 2, contracts: [] },
  },
  {
    id: 'cookhouse',
    name: 'The Cookhouse',
    client: 'Station Medical',
    briefing:
      'Combat drugs are flooding the belt from a lab ship. Its head chemist brews a catalyst that turns any poison lethal. Shut it down; the lab keeps a trauma kit schematic.',
    faction: 'scavengers',
    tier: 2,
    threat: 3,
    site: { seed: 20249, rooms: 7, themes: ['medbay', 'cargo', 'fuel_depot', 'medbay'], target: 'medbay' },
    groups: [
      { at: 0.25, members: ['scav_rat', 'scav_cutter', 'scav_rat', 'scav_rat'], parley: 'cookhouse_inspector' },
      { at: 0.5, members: ['scav_chemist', 'scav_patcher', 'scav_rat', 'scav_chemist'], patrol: true },
      { at: 0.75, members: [named('scav_chemist', 'mixer', 'The Mixer'), 'scav_cutter', 'scav_thug', 'scav_cutter'] },
      { at: 1, members: [named('scav_chemist', 'cook', 'Head Cook Varn'), 'scav_patcher', 'scav_cutter', 'scav_rat', 'scav_patcher'] },
    ],
    objectives: [
      { id: 'catalyst', kind: 'hunt', primary: true, label: 'Capture Catalyst from Head Cook Varn', skill: 'catalyst', carrier: 'cook', xp: 180, rewards: [{ kind: 'pattern', skill: 'catalyst' }, { kind: 'artifact', artifact: 'cold_iron' }] },
      { id: 'cloud', kind: 'hunt', label: 'Capture Virulent Cloud from the Mixer', skill: 'virulent_cloud', carrier: 'mixer', xp: 60, rewards: [{ kind: 'pattern', skill: 'virulent_cloud' }, { kind: 'plant', plant: 'quickthorn' }] },
      { id: 'kit', kind: 'retrieve', label: 'Take the trauma kit schematic', item: 'Trauma Kit schematic', at: 1, xp: 50, rewards: [{ kind: 'schematic', skill: 'trauma_kit' }] },
    ],
    requires: { core: 2, contracts: [] },
  },
  {
    id: 'lockdown',
    name: 'Lockdown',
    client: 'Kessler Penal Colony',
    briefing:
      'The prison ship\'s security AI sealed the decks. Riot androids hold the corridors and a Bastion Frame shields the warden\'s office. Take its Fortress Protocol; the armory has a plasma torch schematic.',
    faction: 'synthetics',
    tier: 2,
    threat: 3,
    site: { seed: 21269, rooms: 7, themes: ['barracks', 'cargo', 'reactor', 'barracks'], target: 'bridge' },
    groups: [
      { at: 0.25, members: ['rivet_drone', 'riot_android', 'rivet_drone', 'rivet_drone'], parley: 'lockdown_headcount' },
      { at: 0.5, members: [named('riot_android', 'guard', 'Guard Unit 7'), 'sentry_drone', 'rivet_drone', 'sentry_drone'] },
      { at: 0.75, members: ['repair_drone', 'riot_android', 'rivet_drone', 'rivet_drone', 'repair_drone'], patrol: true },
      { at: 1, members: [named('bastion_frame', 'bastion', 'Warden Bastion'), 'repair_drone', 'rivet_drone', 'rivet_drone', 'repair_drone'] },
    ],
    objectives: [
      { id: 'fortress', kind: 'hunt', primary: true, label: 'Capture Fortress Protocol from the Warden Bastion', skill: 'fortress_protocol', carrier: 'bastion', xp: 200, rewards: [{ kind: 'pattern', skill: 'fortress_protocol' }, { kind: 'module', module: 'armory' }] },
      { id: 'standfast', kind: 'hunt', label: 'Capture Stand Fast from Guard Unit 7', skill: 'stand_fast', carrier: 'guard', xp: 60, rewards: [{ kind: 'pattern', skill: 'stand_fast' }, { kind: 'implant', implant: 'ablative_plates' }] },
      { id: 'wren', kind: 'rescue', label: 'Break Wren out of her cell', item: 'Wren', at: 0.55, xp: 80, rewards: [{ kind: 'recruit', crew: 'wren' }] },
      { id: 'torch', kind: 'retrieve', label: 'Take the plasma torch schematic', item: 'Plasma Torch schematic', at: 0.75, xp: 50, rewards: [{ kind: 'schematic', skill: 'plasma_torch' }] },
    ],
    requires: { core: 2, contracts: [] },
  },
  {
    id: 'tesla_works',
    name: 'The Tesla Works',
    client: 'Orbital Survey',
    briefing:
      'An automated capacitor plant builds weapons for nobody. Tesla drones arc between the coils; an Artillery Walker shells anything that moves. Its Napalm Strike is telegraphed: stay out of the circle.',
    faction: 'synthetics',
    tier: 2,
    threat: 3,
    site: { seed: 22279, rooms: 7, themes: ['reactor', 'foundry', 'fuel_depot', 'reactor'], target: 'foundry' },
    groups: [
      { at: 0.25, members: ['rivet_drone', 'tesla_drone', 'rivet_drone', 'rivet_drone'] },
      { at: 0.5, members: [named('tesla_drone', 'coil', 'Coil'), 'rivet_drone', 'demolition_bot', 'rivet_drone'] },
      { at: 0.75, members: ['tesla_drone', 'repair_drone', 'rivet_drone', 'tesla_drone'], patrol: true },
      { at: 1, members: [named('artillery_walker', 'walker', 'Siege Walker'), 'tesla_drone', 'rivet_drone', 'rivet_drone', 'tesla_drone'] },
    ],
    objectives: [
      { id: 'napalm', kind: 'hunt', primary: true, label: 'Capture Napalm Strike from the Siege Walker', skill: 'napalm_strike', carrier: 'walker', xp: 200, rewards: [{ kind: 'pattern', skill: 'napalm_strike' }] },
      { id: 'chain', kind: 'hunt', label: 'Capture Chain Lightning from Coil', skill: 'chain_lightning', carrier: 'coil', xp: 60, rewards: [{ kind: 'pattern', skill: 'chain_lightning' }, { kind: 'implant', implant: 'faraday_mesh' }] },
      { id: 'juno', kind: 'rescue', label: 'Dig Juno out of the fuse vault', item: 'Juno', at: 0.5, xp: 80, rewards: [{ kind: 'recruit', crew: 'juno' }] },
      { id: 'psi', kind: 'retrieve', label: 'Recover psi crystals', item: 'Psi crystals', at: 0.75, xp: 40, rewards: [{ kind: 'psi', count: 1 }] },
    ],
    requires: { core: 2, contracts: ['dead_relay'] },
  },
  {
    id: 'burrow_deep',
    name: 'Burrow Deep',
    client: 'Mining Consortium',
    briefing:
      'Miners cut into a xeno warren inside an asteroid. A Ravager hunts the tunnels, invisible until it feeds. A dead field medic down there carried a defibrillator schematic.',
    faction: 'xenos',
    tier: 2,
    threat: 3,
    site: { seed: 23293, rooms: 7, themes: ['hive', 'breached', 'hive', 'cargo'], target: 'hive' },
    groups: [
      { at: 0.25, members: ['xeno_skitter', 'xeno_stinger', 'xeno_skitter', 'xeno_skitter'], parley: 'burrow_feeders' },
      { at: 0.5, members: [named('xeno_stinger', 'digger', 'Digger'), 'xeno_sporecaster', 'xeno_skitter', 'xeno_sporecaster'] },
      { at: 0.75, members: ['xeno_shepherd', 'xeno_sporecaster', 'xeno_skitter', 'xeno_stalker'], patrol: true },
      { at: 1, members: [named('xeno_ravager', 'ravager', 'The Unseen'), 'xeno_stinger', 'xeno_skitter', 'xeno_skitter', 'xeno_stinger'] },
    ],
    objectives: [
      { id: 'devour', kind: 'hunt', primary: true, label: 'Capture Devour from the Unseen', skill: 'devour', carrier: 'ravager', xp: 200, rewards: [{ kind: 'pattern', skill: 'devour' }] },
      { id: 'burrow', kind: 'hunt', label: 'Capture Burrow from Digger', skill: 'burrow', carrier: 'digger', xp: 60, rewards: [{ kind: 'pattern', skill: 'burrow' }, { kind: 'implant', implant: 'leg_servos' }] },
      { id: 'oren', kind: 'rescue', label: 'Find Oren in the tunnels', item: 'Oren', at: 0.55, xp: 80, rewards: [{ kind: 'recruit', crew: 'oren' }] },
      { id: 'defib', kind: 'retrieve', label: 'Recover the defibrillator schematic', item: 'Defibrillator schematic', at: 0.75, xp: 50, rewards: [{ kind: 'schematic', skill: 'defibrillator' }] },
    ],
    requires: { core: 2, contracts: ['spore_garden'] },
  },
  {
    id: 'whisper_market',
    name: 'The Whispering Market',
    client: 'Free Traders',
    briefing:
      'The cult runs a black market from a drifting bazaar: mindbreakers hex the buyers, gravitists bend the aisles, blood priests heal the faithful. A psi blade schematic is for sale. Take it.',
    faction: 'cult',
    tier: 2,
    threat: 5,
    site: { seed: 24317, rooms: 7, themes: ['cargo', 'chapel', 'medbay', 'cargo'], target: 'chapel' },
    groups: [
      { at: 0.25, members: ['cult_thrall', 'cult_mindbreaker', 'cult_thrall', 'cult_thrall'], patrol: true, parley: 'market_whisperer' },
      { at: 0.5, members: [named('cult_gravitist', 'bender', 'The Bender'), 'cult_thrall', 'cult_thrall', 'cult_thrall'] },
      { at: 0.75, members: [named('cult_mindbreaker', 'whisper', 'Whisper'), 'cult_blood_priest', 'cult_thrall', 'cult_blood_priest'] },
      { at: 1, members: ['cult_blood_priest', 'cult_gravitist', 'cult_bonecantor', 'cult_thrall', 'cult_blood_priest'] },
    ],
    objectives: [
      { id: 'blade', kind: 'retrieve', primary: true, label: 'Take the psi blade schematic', item: 'Psi Blade schematic', at: 1, xp: 180, rewards: [{ kind: 'schematic', skill: 'psi_blade' }] },
      { id: 'well', kind: 'hunt', label: 'Capture Gravity Well from the Bender', skill: 'gravity_well', carrier: 'bender', xp: 60, rewards: [{ kind: 'pattern', skill: 'gravity_well' }, { kind: 'module', module: 'psi_lab' }] },
      { id: 'hex', kind: 'hunt', label: 'Capture Hex from Whisper', skill: 'hex', carrier: 'whisper', xp: 60, rewards: [{ kind: 'pattern', skill: 'hex' }, { kind: 'implant', implant: 'kill_switch' }] },
    ],
    requires: { core: 2, contracts: [] },
  },
  {
    id: 'butchers_yard',
    name: "The Butcher's Yard",
    client: 'Belt Militia',
    briefing:
      'With Gorran gone, his enforcer took the gang. The Butcher finishes the wounded with a two-handed chainblade and his Rampage clears whole rooms. His sharpshooters cover the yard.',
    faction: 'scavengers',
    tier: 3,
    threat: 5,
    site: { seed: 25339, rooms: 10, themes: ['cargo', 'fuel_depot', 'barracks', 'breached', 'medbay'], target: 'barracks' },
    groups: [
      { at: 0.2, members: ['scav_rat', 'scav_cutter', 'scav_rat', 'scav_gunslinger', 'scav_rat'], parley: 'yard_boss' },
      { at: 0.4, members: [named('scav_sniper', 'eye', 'Hawkeye'), 'scav_thug', 'scav_rat', 'scav_cutter', 'scav_thug'] },
      { at: 0.6, members: ['scav_chemist', 'scav_cutter', 'scav_houndmaster', 'scav_rat', 'scav_chemist'], patrol: true },
      { at: 0.8, members: ['scav_sniper', 'scav_thug', 'scav_patcher', 'scav_rat', 'scav_cutter', 'scav_sniper'] },
      { at: 1, members: [named('scav_butcher', 'butcher', 'The Butcher'), 'scav_cutter', 'scav_chemist', 'scav_rat', 'scav_thug', 'scav_cutter'] },
    ],
    objectives: [
      { id: 'rampage', kind: 'hunt', primary: true, label: 'Capture Rampage from the Butcher', skill: 'rampage', carrier: 'butcher', xp: 260, rewards: [{ kind: 'pattern', skill: 'rampage' }, { kind: 'artifact', artifact: 'butchers_hook' }] },
      { id: 'ap', kind: 'hunt', label: 'Capture AP Round from Hawkeye', skill: 'ap_round', carrier: 'eye', xp: 70, rewards: [{ kind: 'pattern', skill: 'ap_round' }, { kind: 'implant', implant: 'nanite_blood' }] },
      { id: 'psi', kind: 'retrieve', label: 'Recover psi crystals', item: 'Psi crystals', at: 0.6, xp: 50, rewards: [{ kind: 'psi', count: 2 }] },
      { id: 'saw', kind: 'retrieve', label: "Take the butcher's bone saw schematic", item: 'Bone Saw schematic', at: 0.7, xp: 50, rewards: [{ kind: 'schematic', skill: 'bone_saw' }] },
    ],
    requires: { core: 3, contracts: ['warlords_den'] },
  },
  {
    id: 'iron_bastion',
    name: 'Iron Bastion',
    client: 'Lane Authority',
    briefing:
      'The Foundry\'s defence grid woke up on a fortress station. Bastion Frames shield the drones, wardens patrol the halls, and the Overseer, a siege walker, charges a Lancer Beam down the main hall.',
    faction: 'synthetics',
    tier: 3,
    threat: 6,
    site: { seed: 26357, rooms: 10, themes: ['cargo', 'reactor', 'barracks', 'foundry', 'breached'], target: 'reactor', piece: 'gun_line' },
    groups: [
      { at: 0.2, members: ['rivet_drone', 'riot_android', 'tesla_drone', 'rivet_drone', 'rivet_drone'] },
      { at: 0.4, members: [named('bastion_frame', 'shield', 'Shieldwall'), 'rivet_drone', 'repair_drone', 'rivet_drone', 'rivet_drone'] },
      { at: 0.6, members: ['warden_mech', 'tesla_drone', 'rivet_drone', 'rivet_drone', 'tesla_drone'], patrol: true },
      { at: 0.8, members: ['riot_android', 'repair_drone', 'sentry_drone', 'rivet_drone', 'rivet_drone', 'riot_android'] },
      { at: 1, members: [named('artillery_walker', 'overseer', 'The Overseer'), 'riot_android', 'tesla_drone', 'rivet_drone', 'repair_drone'], piece: true },
    ],
    objectives: [
      { id: 'lancer', kind: 'hunt', primary: true, label: 'Capture Lancer Beam from the Overseer', skill: 'lancer_beam', carrier: 'overseer', xp: 260, rewards: [{ kind: 'pattern', skill: 'lancer_beam' }] },
      { id: 'deflector', kind: 'hunt', label: 'Capture Deflector Field from Shieldwall', skill: 'deflector_field', carrier: 'shield', xp: 70, rewards: [{ kind: 'pattern', skill: 'deflector_field' }, { kind: 'implant', implant: 'shield_capacitor' }] },
      { id: 'brann', kind: 'rescue', label: 'Reach Sergeant Okafor', item: 'Brann', at: 0.5, xp: 90, rewards: [{ kind: 'recruit', crew: 'brann' }] },
      { id: 'psi', kind: 'retrieve', label: 'Recover psi crystals', item: 'Psi crystals', at: 0.8, xp: 50, rewards: [{ kind: 'psi', count: 2 }] },
      { id: 'hammer', kind: 'retrieve', label: 'Take the thunder hammer schematic', item: 'Thunder Hammer schematic', at: 0.7, xp: 50, rewards: [{ kind: 'schematic', skill: 'thunder_hammer' }] },
    ],
    requires: { core: 3, contracts: ['tesla_works'] },
  },
  {
    id: 'apex',
    name: 'Apex',
    client: 'Botanist Ilse Varga',
    briefing:
      'The brood that fled the Broodmother nested in a derelict liner. Ravagers stalk the decks and a brute leads them with a charge that flattens bulkheads. Ilse wants samples of everything.',
    faction: 'xenos',
    tier: 3,
    threat: 5,
    site: { seed: 27367, rooms: 10, themes: ['hive', 'hydroponics', 'breached', 'hive', 'cargo'], target: 'hive' },
    groups: [
      { at: 0.2, members: ['xeno_skitter', 'xeno_stinger', 'xeno_skitter', 'xeno_skitter', 'xeno_skitter'] },
      { at: 0.4, members: [named('xeno_ravager', 'ghost', 'Ghost'), 'xeno_skitter', 'xeno_sporecaster', 'xeno_skitter'] },
      { at: 0.6, members: ['xeno_stalker', 'xeno_stinger', 'xeno_spitter', 'xeno_skitter', 'xeno_stalker'], patrol: true },
      { at: 0.8, members: [named('xeno_alpha', 'alpha', 'The Pack Alpha'), 'xeno_shepherd', 'xeno_skitter', 'xeno_skitter', 'xeno_spitter'] },
      { at: 1, members: [named('xeno_brute', 'ram', 'The Ram'), 'xeno_ravager', 'xeno_skitter', 'xeno_skitter', 'xeno_skitter'] },
    ],
    objectives: [
      { id: 'ram', kind: 'hunt', primary: true, label: 'Capture Battering Ram from the Ram', skill: 'battering_ram', carrier: 'ram', xp: 260, rewards: [{ kind: 'pattern', skill: 'battering_ram' }] },
      { id: 'camo', kind: 'hunt', label: 'Capture Camo Cloak from Ghost', skill: 'camo_cloak', carrier: 'ghost', xp: 70, rewards: [{ kind: 'pattern', skill: 'camo_cloak' }, { kind: 'implant', implant: 'reflex_coil' }] },
      { id: 'rune', kind: 'retrieve', label: 'Pry out a void rune', item: 'Rune of the Long Night', at: 0.8, xp: 50, rewards: [{ kind: 'rune', name: 'Rune of the Long Night' }] },
    ],
    requires: { core: 3, contracts: ['burrow_deep'] },
  },
  {
    id: 'the_choir',
    name: 'The Choir',
    client: "Ves'tari",
    briefing:
      'The Signal speaks through a Harbinger now, singing from a cathedral ship. Blood priests keep the choir alive; its Psychic Storm tears minds apart. Silence it.',
    faction: 'cult',
    tier: 3,
    threat: 6,
    site: { seed: 28387, rooms: 10, themes: ['chapel', 'barracks', 'medbay', 'chapel', 'cargo'], target: 'chapel' },
    groups: [
      { at: 0.2, members: ['cult_thrall', 'cult_mindbreaker', 'cult_thrall', 'cult_acolyte', 'cult_thrall'], parley: 'choir_novices' },
      { at: 0.4, members: [named('cult_blood_priest', 'cantor', 'The Cantor'), 'cult_zealot', 'cult_thrall', 'cult_thrall', 'cult_zealot'] },
      { at: 0.6, members: ['cult_gravitist', 'cult_mindbreaker', 'cult_thrall', 'cult_thrall', 'cult_gravitist'], patrol: true },
      { at: 0.8, members: ['cult_blood_priest', 'cult_zealot', 'cult_acolyte', 'cult_thrall', 'cult_thrall', 'cult_blood_priest'] },
      { at: 1, members: [named('cult_harbinger', 'harbinger', 'The Harbinger'), 'cult_blood_priest', 'cult_mindbreaker', 'cult_thrall', 'cult_thrall', 'cult_blood_priest'] },
    ],
    objectives: [
      { id: 'storm', kind: 'hunt', primary: true, label: 'Capture Psychic Storm from the Harbinger', skill: 'psychic_storm', carrier: 'harbinger', xp: 260, rewards: [{ kind: 'pattern', skill: 'psychic_storm' }] },
      { id: 'link', kind: 'hunt', label: 'Capture Empathic Link from the Cantor', skill: 'empathic_link', carrier: 'cantor', xp: 70, rewards: [{ kind: 'pattern', skill: 'empathic_link' }, { kind: 'implant', implant: 'cortex_link' }] },
      { id: 'sable', kind: 'rescue', label: 'Free Sable from the choir loft', item: 'Sable', at: 0.5, xp: 90, rewards: [{ kind: 'recruit', crew: 'sable' }] },
      { id: 'psi', kind: 'retrieve', label: 'Recover psi crystals', item: 'Psi crystals', at: 0.6, xp: 50, rewards: [{ kind: 'psi', count: 2 }] },
    ],
    requires: { core: 3, contracts: ['whisper_market'] },
  },

  // ---------------------------------------------------------------------------
  // The Hollow (2f): a fifth faction, from the void gate. Retrieve-heavy: the Hollow
  // fight with void skills, which can't be siphoned, so these contracts pay void runes,
  // void relics and, at the gate, the Core Mk IV that opens tier 4.
  // ---------------------------------------------------------------------------
  {
    id: 'pale_wake',
    name: "The Pale Regent's Wake",
    client: 'Salvage Guild',
    briefing:
      "Something came back through the void gate in the Pale Regent's wake: a drift tender full of crew who no longer breathe. The Guild wants the gate log, and to know what you saw.",
    faction: 'hollow',
    tier: 2,
    threat: 5,
    site: { seed: 41017, rooms: 7, themes: ['cargo', 'barracks', 'breached', 'medbay'], target: 'bridge', piece: 'breach_bridge' },
    groups: [
      { at: 0.25, members: ['hollow_husk', 'hollow_husk', 'hollow_drifter', 'hollow_husk'] },
      { at: 0.5, members: ['hollow_husk', 'hollow_gravewright', 'hollow_drifter', 'hollow_husk'], patrol: true },
      { at: 0.75, members: ['hollow_warden', 'hollow_husk', 'hollow_husk', 'hollow_warden'] },
      { at: 1, members: [named('hollow_warden', 'mate', 'First Mate Orsolya'), 'hollow_mender', 'hollow_drifter', 'hollow_husk'], piece: true },
    ],
    objectives: [
      { id: 'log', kind: 'retrieve', primary: true, label: 'Recover the gate log', item: 'Gate log', at: 1, piece: true, xp: 200, rewards: [{ kind: 'rune', name: 'Rune of the Pale Wake' }, { kind: 'artifact', artifact: 'null_lens' }] },
      { id: 'shard', kind: 'retrieve', label: 'Pry loose a gate shard', item: 'Gate shard', at: 0.6, xp: 50, rewards: [{ kind: 'artifact', artifact: 'gate_shard' }] },
      { id: 'psi', kind: 'retrieve', label: 'Recover psi crystals', item: 'Psi crystals', at: 0.4, xp: 40, rewards: [{ kind: 'psi', count: 1 }] },
      { id: 'corvin', kind: 'rescue', label: 'Cut Corvin out of the morgue locker', item: 'Corvin', at: 0.7, xp: 90, rewards: [{ kind: 'recruit', crew: 'corvin' }] },
    ],
    requires: { core: 2, contracts: ['signal_chapel'] },
  },
  {
    id: 'lacuna',
    name: 'Lacuna Drift Station',
    client: "Ves'tari",
    briefing:
      "The Hollow have taken a whole drift station and are singing it towards the gate. Its engines feed their menders; its void-touched crew feed the rest. Ves'tari wants its rune vault before it goes under.",
    faction: 'hollow',
    tier: 2,
    threat: 4,
    site: { seed: 41123, rooms: 8, themes: ['reactor', 'barracks', 'cargo', 'breached'], target: 'reactor' },
    groups: [
      { at: 0.2, members: ['hollow_husk', 'hollow_drifter', 'hollow_husk', 'hollow_husk'] },
      { at: 0.45, members: ['hollow_engine', 'hollow_husk', 'hollow_husk', 'hollow_engine'], patrol: true },
      { at: 0.7, members: ['hollow_mender', 'hollow_warden', 'hollow_gravewright', 'hollow_mender'] },
      { at: 1, members: ['hollow_engine', 'hollow_mender', 'hollow_drifter', 'hollow_husk', 'hollow_husk', 'hollow_engine'] },
    ],
    objectives: [
      { id: 'vault', kind: 'retrieve', primary: true, label: 'Empty the rune vault', item: 'Rune vault', at: 1, xp: 220, rewards: [{ kind: 'rune', name: 'Rune of the Lacuna' }, { kind: 'artifact', artifact: 'hollow_heart' }] },
      { id: 'rune', kind: 'retrieve', label: 'Take the void rune from the drift core', item: 'Rune of Drift', at: 0.5, xp: 50, rewards: [{ kind: 'rune', name: 'Rune of Drift' }] },
      { id: 'damper', kind: 'retrieve', label: "Strip the station psi damper", item: 'Psi damper', at: 0.75, xp: 40, rewards: [{ kind: 'implant', implant: 'psi_damper' }] },
      { id: 'lance', kind: 'retrieve', label: 'Take the arc lance schematic', item: 'Arc Lance schematic', at: 0.6, xp: 40, rewards: [{ kind: 'schematic', skill: 'arc_lance' }] },
    ],
    requires: { core: 2, contracts: ['pale_wake'] },
  },
  {
    id: 'null_cathedral',
    name: 'The Null Cathedral',
    client: "Ves'tari",
    briefing:
      'A Choir cathedral ship went quiet. Now it hums. The Hollow walked in and the faithful stood aside; some of them followed. A Hollow Seer reads the gate from the altar.',
    faction: 'hollow',
    mixed: 'cult',
    tier: 3,
    threat: 6,
    site: { seed: 41231, rooms: 9, themes: ['chapel', 'barracks', 'chapel', 'medbay', 'cargo'], target: 'chapel', piece: 'null_well' },
    groups: [
      { at: 0.2, members: ['hollow_husk', 'cult_thrall', 'cult_thrall', 'hollow_drifter', 'hollow_husk'], parley: 'cathedral_penitents' },
      { at: 0.4, members: ['hollow_mender', 'cult_mindbreaker', 'hollow_husk', 'hollow_husk', 'hollow_mender'] },
      { at: 0.6, members: ['hollow_warden', 'hollow_engine', 'cult_thrall', 'cult_thrall', 'hollow_warden'], patrol: true },
      { at: 0.8, members: [named('hollow_reaper', 'reaper', 'The Sexton'), 'hollow_gravewright', 'hollow_husk', 'cult_zealot'] },
      { at: 1, members: [named('hollow_seer', 'seer', 'The Altar Seer'), 'hollow_warden', 'hollow_mender', 'hollow_husk', 'hollow_husk'], piece: true },
    ],
    objectives: [
      { id: 'reliquary', kind: 'retrieve', primary: true, label: 'Take the null reliquary', item: 'Null reliquary', at: 1, piece: true, xp: 260, rewards: [{ kind: 'rune', name: 'Rune of the Null Choir' }, { kind: 'artifact', artifact: 'void_tear' }] },
      { id: 'rune', kind: 'retrieve', label: 'Lift the void rune from the font', item: 'Rune of the Font', at: 0.6, xp: 50, rewards: [{ kind: 'rune', name: 'Rune of the Font' }] },
      { id: 'psi', kind: 'retrieve', label: 'Recover psi crystals', item: 'Psi crystals', at: 0.4, xp: 50, rewards: [{ kind: 'psi', count: 2 }] },
      { id: 'mindlance', kind: 'retrieve', label: 'Take the mind lance schematic', item: 'Mind Lance schematic', at: 0.8, xp: 50, rewards: [{ kind: 'schematic', skill: 'mind_lance' }] },
    ],
    requires: { core: 3, contracts: ['lacuna'] },
  },
  {
    id: 'gate_station',
    name: 'Gate Station Kestrel',
    client: 'Salvage Guild',
    briefing:
      "Kestrel watched the void gate for forty years. Then it started watching back. Its reactor is a Mk IV core, the only one this side of the gate; the Guild says it is yours if you can carry it out.",
    faction: 'hollow',
    tier: 3,
    threat: 6,
    site: { seed: 41357, rooms: 10, themes: ['airlock', 'barracks', 'cargo', 'reactor', 'breached'], target: 'reactor' },
    groups: [
      { at: 0.2, members: ['hollow_husk', 'hollow_husk', 'hollow_drifter', 'hollow_drifter'] },
      { at: 0.4, members: ['hollow_engine', 'hollow_mender', 'hollow_husk', 'hollow_husk'] },
      { at: 0.6, members: ['hollow_warden', 'hollow_warden', 'hollow_drifter'], patrol: true },
      { at: 0.8, members: ['hollow_seer', 'hollow_mender', 'hollow_husk', 'hollow_husk'] },
      { at: 1, members: [named('hollow_engine', 'keeper', 'The Core Keeper'), 'hollow_engine', 'hollow_warden', 'hollow_mender', 'hollow_drifter'], rule: { kind: 'overload', name: 'Gate Core Pulse', every: 3, dice: '1d6', damageType: 'energy' } },
    ],
    objectives: [
      { id: 'core', kind: 'retrieve', primary: true, label: 'Pull the Mk IV power core', item: 'Power core Mk IV', at: 1, xp: 280, rewards: [{ kind: 'core', tier: 4 }, { kind: 'artifact', artifact: 'regent_compass' }] },
      { id: 'rune', kind: 'retrieve', label: 'Recover the watch-officer\'s void rune', item: 'Rune of the Watch', at: 0.6, xp: 50, rewards: [{ kind: 'rune', name: 'Rune of the Watch' }] },
      { id: 'psi', kind: 'retrieve', label: 'Recover psi crystals', item: 'Psi crystals', at: 0.4, xp: 50, rewards: [{ kind: 'psi', count: 2 }] },
    ],
    requires: { core: 3, contracts: ['null_cathedral'] },
  },

  // ---------------------------------------------------------------------------
  // Tier 4: Core Mk IV, parties of six. The endgame: three Hollow contracts through the
  // gate to the Hollow King, and one last job for each of the other factions.
  // ---------------------------------------------------------------------------
  {
    id: 'drowned_gate',
    name: 'The Drowned Gate',
    client: 'Salvage Guild',
    briefing:
      'The gate has a mouth, and the mouth has anchors: four void-forged pylons that hold it open. Cut one and the Hollow lose their road home. They will not let you.',
    faction: 'hollow',
    tier: 4,
    threat: 6,
    site: { seed: 41471, rooms: 11, themes: ['breached', 'reactor', 'cargo', 'breached', 'barracks'], target: 'reactor' },
    groups: [
      { at: 0.2, members: ['hollow_husk', 'hollow_husk', 'hollow_drifter', 'hollow_drifter', 'hollow_husk'] },
      { at: 0.4, members: ['hollow_warden', 'hollow_engine', 'hollow_mender', 'hollow_husk'] },
      { at: 0.6, members: ['hollow_seer', 'hollow_drifter', 'hollow_drifter', 'hollow_husk', 'hollow_husk'], patrol: true },
      { at: 0.8, members: ['hollow_warden', 'hollow_warden', 'hollow_mender', 'hollow_engine'] },
      { at: 1, members: ['hollow_seer', 'hollow_engine', 'hollow_warden', 'hollow_mender', 'hollow_husk', 'hollow_husk'], rule: { kind: 'flood', name: 'Rising Coolant', every: 2, tiles: 6, surface: 'coolant', duration: 10 } },
    ],
    objectives: [
      { id: 'anchor', kind: 'retrieve', primary: true, label: 'Cut the gate anchor', item: 'Gate anchor', at: 1, xp: 320, rewards: [{ kind: 'rune', name: 'Rune of the Drowned Gate' }, { kind: 'psi', count: 2 }] },
      { id: 'rune', kind: 'retrieve', label: 'Fish a void rune out of the mouth', item: 'Rune of the Mouth', at: 0.6, xp: 60, rewards: [{ kind: 'rune', name: 'Rune of the Mouth' }] },
      { id: 'shard', kind: 'retrieve', label: 'Break off a second gate shard', item: 'Gate shard', at: 0.4, xp: 60, rewards: [{ kind: 'artifact', artifact: 'gate_shard' }] },
    ],
    requires: { core: 4, contracts: ['gate_station'] },
  },
  {
    id: 'regent_hull',
    name: 'Hull of the Pale Regent',
    client: 'Salvage Guild',
    briefing:
      "The Pale Regent itself, the ship that opened the gate, drifting just inside. Its crew are all still aboard, at their posts. The captain's log says who steers it now.",
    faction: 'hollow',
    tier: 4,
    threat: 6,
    site: { seed: 41593, rooms: 11, themes: ['airlock', 'barracks', 'medbay', 'cargo', 'reactor', 'barracks'], target: 'bridge' },
    groups: [
      { at: 0.2, members: ['hollow_husk', 'hollow_husk', 'hollow_husk', 'hollow_mender', 'hollow_drifter'] },
      { at: 0.4, members: ['hollow_warden', 'hollow_drifter', 'hollow_drifter', 'hollow_husk'] },
      { at: 0.6, members: ['hollow_engine', 'hollow_engine', 'hollow_mender', 'hollow_husk', 'hollow_husk'], patrol: true },
      { at: 0.8, members: ['hollow_reaper', 'hollow_warden', 'hollow_mender', 'hollow_gravewright'] },
      { at: 1, members: [named('hollow_seer', 'navigator', 'The Navigator'), 'hollow_seer', 'hollow_warden', 'hollow_warden', 'hollow_husk', 'hollow_husk'], rule: { kind: 'overload', name: 'The Regent Dreams', every: 3, dice: '1d6', damageType: 'psionic' } },
    ],
    objectives: [
      { id: 'log', kind: 'retrieve', primary: true, label: "Take the captain's log", item: "Captain's log", at: 1, xp: 340, rewards: [{ kind: 'rune', name: 'Rune of the Regent' }, { kind: 'psi', count: 3 }] },
      { id: 'heart', kind: 'retrieve', label: 'Cut a hollow heart from the medbay', item: 'Hollow heart', at: 0.4, xp: 60, rewards: [{ kind: 'artifact', artifact: 'hollow_heart' }] },
      { id: 'lens', kind: 'retrieve', label: 'Take the navigator\'s null lens', item: 'Null lens', at: 0.8, xp: 60, rewards: [{ kind: 'artifact', artifact: 'null_lens' }] },
    ],
    requires: { core: 4, contracts: ['drowned_gate'] },
  },
  {
    id: 'hollow_throne',
    name: 'The Hollow King',
    client: 'Everyone',
    briefing:
      'Past the Regent, on a hull plate that floats in nothing, the captain still steers. Every Hollow you met came back through his gate. End it, and take the crown that makes the dead obey.',
    faction: 'hollow',
    tier: 4,
    threat: 7,
    site: { seed: 41729, rooms: 12, themes: ['breached', 'chapel', 'barracks', 'reactor', 'breached', 'cargo'], target: 'bridge' },
    groups: [
      { at: 0.15, members: ['hollow_husk', 'hollow_husk', 'hollow_drifter', 'hollow_drifter', 'hollow_mender'] },
      { at: 0.35, members: ['hollow_warden', 'hollow_engine', 'hollow_husk', 'hollow_husk', 'hollow_husk'] },
      { at: 0.55, members: ['hollow_seer', 'hollow_mender', 'hollow_drifter', 'hollow_drifter'], patrol: true },
      { at: 0.75, members: ['hollow_warden', 'hollow_warden', 'hollow_engine', 'hollow_mender', 'hollow_husk'] },
      { at: 1, members: [named('hollow_king', 'king', 'The Hollow King'), 'hollow_seer', 'hollow_warden', 'hollow_mender', 'hollow_husk', 'hollow_husk'], rule: { kind: 'debris', name: 'The Throne Hall Falls', every: 2, tiles: 5, dice: '2d8' } },
    ],
    objectives: [
      { id: 'crown', kind: 'retrieve', primary: true, label: "Take the Hollow King's crown", item: 'Hollow crown', at: 1, xp: 400, rewards: [{ kind: 'artifact', artifact: 'kings_crown' }, { kind: 'psi', count: 3 }] },
      { id: 'compass', kind: 'retrieve', label: "Take the Regent's second compass", item: "Regent's compass", at: 0.55, xp: 60, rewards: [{ kind: 'artifact', artifact: 'regent_compass' }] },
      { id: 'tear', kind: 'retrieve', label: 'Bottle a void tear', item: 'Void tear', at: 0.75, xp: 60, rewards: [{ kind: 'artifact', artifact: 'void_tear' }] },
    ],
    requires: { core: 4, contracts: ['regent_hull'] },
  },
  {
    id: 'scrap_armada',
    name: 'The Scrap Armada',
    client: 'Kaia Moreno',
    briefing:
      "With the Baron gone, every clan boss wants his throne. They've lashed their hulks into one armada and crowned a Warlord. Kaia's old bounty is on that flagship, and so is a fortune in implants.",
    faction: 'scavengers',
    tier: 4,
    threat: 6,
    site: { seed: 41857, rooms: 11, themes: ['cargo', 'barracks', 'fuel_depot', 'cargo', 'reactor'], target: 'bridge' },
    groups: [
      { at: 0.2, members: ['scav_rat', 'scav_rat', 'scav_gunner', 'scav_thug', 'scav_houndmaster'] },
      { at: 0.4, members: ['scav_cutter', 'scav_chemist', 'scav_gunslinger', 'scav_patcher'], parley: 'armada_bosun' },
      { at: 0.6, members: ['scav_firebug', 'scav_sniper', 'scav_thug', 'scav_rat', 'scav_rat'], patrol: true },
      { at: 0.8, members: ['scav_butcher', 'scav_houndmaster', 'scav_patcher', 'scav_gunner'] },
      { at: 1, members: ['scav_warlord', 'scav_warlord', 'scav_patcher', 'scav_sniper', 'scav_gunslinger', 'scav_rat'] },
      // Vesna Crane, the last time: she came for the same chest.
      { at: 0.7, members: [named('shrike_captain', 'vesna', 'Vesna Crane'), 'scav_gunslinger', 'scav_gunner'] },
    ],
    objectives: [
      { id: 'chest', kind: 'retrieve', primary: true, label: "Crack the flagship's implant chest", item: 'Implant chest', at: 1, xp: 320, rewards: [{ kind: 'implant', implant: 'kill_switch' }, { kind: 'implant', implant: 'synthetic_muscle' }, { kind: 'artifact', artifact: 'trophy_chain' }] },
      { id: 'idol', kind: 'retrieve', label: 'Take the clan blood idol', item: 'Blood idol', at: 0.6, xp: 60, rewards: [{ kind: 'artifact', artifact: 'blood_idol' }] },
      { id: 'psi', kind: 'retrieve', label: 'Recover psi crystals', item: 'Psi crystals', at: 0.4, xp: 50, rewards: [{ kind: 'psi', count: 2 }] },
      { id: 'grapple', kind: 'hunt', label: 'Capture Grapple Out from Vesna Crane', skill: 'grapple_out', carrier: 'vesna', xp: 120, rewards: [{ kind: 'pattern', skill: 'grapple_out' }] },
    ],
    requires: { core: 4, contracts: ['baron_throne'] },
  },
  {
    id: 'foundry_heart',
    name: 'Heart of the Foundry',
    client: 'Taro Lindqvist',
    briefing:
      'The Foundry Mind left a backup: a second foundry deep in the asteroid, building walkers and bastions for a war no one declared. Taro wants its armour line, and its heart shut down for good.',
    faction: 'synthetics',
    tier: 4,
    threat: 6,
    site: { seed: 41981, rooms: 11, themes: ['foundry', 'reactor', 'cargo', 'foundry', 'barracks'], target: 'foundry' },
    groups: [
      { at: 0.2, members: ['rivet_drone', 'rivet_drone', 'sentry_drone', 'repair_drone', 'tesla_drone'] },
      { at: 0.4, members: ['riot_android', 'riot_android', 'demolition_bot', 'repair_drone'], parley: 'foundry_enforcers' },
      { at: 0.6, members: ['artillery_walker', 'sentry_drone', 'tesla_drone', 'rivet_drone', 'rivet_drone'], patrol: true },
      { at: 0.8, members: ['bastion_frame', 'warden_mech', 'repair_drone', 'tesla_drone'] },
      { at: 1, members: ['foundry_mind', 'bastion_frame', 'repair_drone', 'riot_android', 'sentry_drone'] },
    ],
    objectives: [
      { id: 'heart', kind: 'retrieve', primary: true, label: "Pull the foundry's heart", item: 'Foundry heart', at: 1, xp: 320, rewards: [{ kind: 'implant', implant: 'shield_capacitor' }, { kind: 'implant', implant: 'ablative_plates' }, { kind: 'artifact', artifact: 'capacitor_heart' }] },
      { id: 'coil', kind: 'retrieve', label: 'Take a spare arc coil', item: 'Arc coil', at: 0.6, xp: 60, rewards: [{ kind: 'artifact', artifact: 'arc_coil' }] },
      { id: 'psi', kind: 'retrieve', label: 'Recover psi crystals', item: 'Psi crystals', at: 0.4, xp: 50, rewards: [{ kind: 'psi', count: 2 }] },
    ],
    requires: { core: 4, contracts: ['foundry_mind'] },
  },
  {
    id: 'brood_world',
    name: 'Brood World',
    client: 'Mireille Osei',
    briefing:
      "The broodmother you killed was a daughter. Her mother has grown into a whole derelict colony ship. Mireille wants tissue samples from the nursery; the hive wants everyone.",
    faction: 'xenos',
    tier: 4,
    threat: 6,
    site: { seed: 42101, rooms: 11, themes: ['hive', 'hydroponics', 'hive', 'medbay', 'hive'], target: 'hive' },
    groups: [
      { at: 0.2, members: ['xeno_skitter', 'xeno_skitter', 'xeno_skitter', 'xeno_stalker', 'xeno_spitter'] },
      { at: 0.4, members: ['xeno_stinger', 'xeno_sporecaster', 'xeno_skitter', 'xeno_skitter'] },
      { at: 0.6, members: ['xeno_brute', 'xeno_ravager', 'xeno_spitter', 'xeno_skitter'], patrol: true },
      { at: 0.8, members: ['xeno_stalker', 'xeno_stalker', 'xeno_sporecaster', 'xeno_stinger', 'xeno_skitter'] },
      { at: 1, members: ['broodmother', 'xeno_ravager', 'xeno_brute', 'xeno_spitter', 'xeno_skitter', 'xeno_skitter'] },
    ],
    objectives: [
      { id: 'samples', kind: 'retrieve', primary: true, label: 'Take nursery tissue samples', item: 'Tissue samples', at: 1, xp: 320, rewards: [{ kind: 'implant', implant: 'nanite_blood' }, { kind: 'implant', implant: 'toxin_filter' }, { kind: 'artifact', artifact: 'venom_gland' }] },
      { id: 'moss', kind: 'retrieve', label: 'Harvest regen moss', item: 'Regen moss', at: 0.6, xp: 60, rewards: [{ kind: 'artifact', artifact: 'regen_moss' }] },
      { id: 'psi', kind: 'retrieve', label: 'Recover psi crystals', item: 'Psi crystals', at: 0.4, xp: 50, rewards: [{ kind: 'psi', count: 2 }] },
    ],
    requires: { core: 4, contracts: ['broodmother'] },
  },
  {
    id: 'signal_source',
    name: 'Source of the Signal',
    client: "Ves'tari",
    briefing:
      "The Signal was never the Choir's god. It is the void gate, heard by people who should not hear it. Ves'tari has found where it is loudest: a relay the cult built to listen. Burn it down.",
    faction: 'cult',
    tier: 4,
    threat: 6,
    site: { seed: 42239, rooms: 11, themes: ['chapel', 'barracks', 'chapel', 'reactor', 'medbay'], target: 'chapel' },
    groups: [
      { at: 0.2, members: ['cult_thrall', 'cult_thrall', 'cult_acolyte', 'cult_zealot', 'cult_thrall'], parley: 'source_wardens' },
      { at: 0.4, members: ['cult_mindbreaker', 'cult_gravitist', 'cult_thrall', 'cult_thrall'] },
      { at: 0.6, members: ['cult_blood_priest', 'cult_hierophant', 'cult_zealot', 'cult_thrall'], patrol: true },
      { at: 0.8, members: ['cult_harbinger', 'cult_mindbreaker', 'cult_acolyte', 'cult_thrall', 'cult_thrall'] },
      { at: 1, members: ['voice_of_the_signal', 'cult_harbinger', 'cult_blood_priest', 'cult_gravitist', 'cult_thrall'] },
    ],
    objectives: [
      { id: 'relay', kind: 'retrieve', primary: true, label: 'Pull the listening relay', item: 'Listening relay', at: 1, xp: 320, rewards: [{ kind: 'implant', implant: 'iron_will' }, { kind: 'implant', implant: 'cortex_link' }, { kind: 'artifact', artifact: 'war_drum' }] },
      { id: 'rune', kind: 'retrieve', label: 'Take the relay\'s void rune', item: 'Rune of Listening', at: 0.6, xp: 60, rewards: [{ kind: 'rune', name: 'Rune of Listening' }] },
      { id: 'psi', kind: 'retrieve', label: 'Recover psi crystals', item: 'Psi crystals', at: 0.4, xp: 50, rewards: [{ kind: 'psi', count: 3 }] },
    ],
    requires: { core: 4, contracts: ['voice_signal'] },
  },

  // ---------------------------------------------------------------------------
  // M5: the Ironmark Company. A private army that bought the Drift's salvage rights
  // from the Consortium and collects with guns. Tier 2 to tier 4.
  // ---------------------------------------------------------------------------
  {
    id: 'claim_jumpers',
    name: 'Claim Jumpers',
    client: 'Free Traders',
    briefing:
      "The Ironmark Company bought the salvage rights to the whole Drift, then sent troopers to collect. They took the Free Traders' claim on the hulk Saint Agathe at gunpoint. The traders want their black box back before the Company wipes it.",
    faction: 'ironmark',
    tier: 2,
    threat: 5,
    site: { seed: 51013, rooms: 7, themes: ['cargo', 'barracks', 'armory', 'breached'], target: 'bridge' },
    groups: [
      { at: 0.25, members: ['ironmark_hireling', 'ironmark_hireling', 'ironmark_trooper', 'ironmark_trooper'], parley: 'ironmark_picket' },
      { at: 0.5, members: ['ironmark_breacher', 'ironmark_trooper', 'ironmark_hireling', 'ironmark_corpsman'], patrol: true },
      { at: 0.75, members: ['ironmark_marksman', 'ironmark_hireling', 'ironmark_hireling', 'ironmark_trooper'] },
      { at: 1, members: [named('ironmark_trooper', 'kade', 'Sergeant Kade'), 'ironmark_shieldbearer', 'ironmark_trooper', 'ironmark_corpsman', 'ironmark_hireling'] },
    ],
    objectives: [
      { id: 'box', kind: 'retrieve', primary: true, label: "Recover the Saint Agathe's black box", item: 'Black box', at: 1, xp: 200, rewards: [{ kind: 'artifact', artifact: 'company_scrip' }, { kind: 'psi', count: 1 }] },
      { id: 'pindown', kind: 'hunt', label: 'Capture Pin Down from Sergeant Kade', skill: 'pin_down', carrier: 'kade', xp: 70, rewards: [{ kind: 'pattern', skill: 'pin_down' }, { kind: 'implant', implant: 'combat_reflexes' }] },
      { id: 'shop', kind: 'retrieve', label: "Salvage the traders' machine shop", item: 'Machine shop rig', at: 0.5, xp: 60, rewards: [{ kind: 'module', module: 'machine_shop' }] },
    ],
    requires: { core: 2, contracts: [] },
  },
  {
    id: 'payroll',
    name: 'The Payroll Shuttle',
    client: 'Bartender Moll',
    briefing:
      'The Company pays its hirelings in hard chits, and the payroll shuttle docks at a relay off the lane every month. Moll has a buyer for the chits and a grudge against the Company. Rob it.',
    faction: 'ironmark',
    tier: 2,
    threat: 5,
    site: { seed: 51127, rooms: 7, themes: ['cargo', 'armory', 'cargo', 'barracks'], target: 'cargo' },
    groups: [
      { at: 0.25, members: ['ironmark_hireling', 'ironmark_hireling', 'ironmark_trooper', 'ironmark_breacher'] },
      { at: 0.5, members: ['ironmark_operator', 'ironmark_trooper', 'ironmark_hireling', 'ironmark_hireling'], patrol: true },
      { at: 0.75, members: ['ironmark_shieldbearer', 'ironmark_corpsman', 'ironmark_trooper', 'ironmark_hireling'], parley: 'payroll_guard' },
      { at: 1, members: [named('ironmark_marksman', 'sorrel', 'Lieutenant Sorrel'), 'ironmark_breacher', 'ironmark_trooper', 'ironmark_trooper', 'ironmark_corpsman'] },
    ],
    objectives: [
      { id: 'chits', kind: 'retrieve', primary: true, label: 'Take the payroll chits', item: 'Payroll chits', at: 1, xp: 200, rewards: [{ kind: 'artifact', artifact: 'squad_tags' }, { kind: 'implant', implant: 'servo_frame' }] },
      { id: 'order', kind: 'hunt', label: 'Capture Kill Order from Lieutenant Sorrel', skill: 'kill_order', carrier: 'sorrel', xp: 70, rewards: [{ kind: 'pattern', skill: 'kill_order' }, { kind: 'psi', count: 2 }] },
      { id: 'redbean', kind: 'retrieve', label: "Lift the quartermaster's redbean shrub", item: 'Redbean shrub', at: 0.75, xp: 50, rewards: [{ kind: 'plant', plant: 'redbean' }] },
    ],
    requires: { core: 2, contracts: ['claim_jumpers'] },
  },
  {
    id: 'iron_redoubt',
    name: 'The Ironmark Redoubt',
    client: 'Belt Militia',
    briefing:
      'The Company fortified the old Tannhauser mine into a redoubt and started charging the Militia tolls. It also holds a deserter in its brig: Hal Brask, a combat engineer who refused to breach a hab with families inside. The Militia want the toll guns silenced. Brask wants out.',
    faction: 'ironmark',
    tier: 3,
    threat: 6,
    site: { seed: 51231, rooms: 10, themes: ['armory', 'barracks', 'cargo', 'armory', 'medbay'], target: 'armory', piece: 'kill_house' },
    groups: [
      { at: 0.2, members: ['ironmark_hireling', 'ironmark_hireling', 'ironmark_trooper', 'ironmark_trooper', 'ironmark_marksman', 'ironmark_trooper'] },
      { at: 0.4, members: ['ironmark_breacher', 'ironmark_operator', 'ironmark_trooper', 'ironmark_hireling', 'ironmark_breacher'] },
      { at: 0.6, members: ['ironmark_shieldbearer', 'ironmark_shieldbearer', 'ironmark_corpsman', 'ironmark_hireling', 'ironmark_shieldbearer'], patrol: true },
      { at: 0.8, members: [named('ironmark_shieldbearer', 'ostrava', 'Captain Ostrava'), 'ironmark_marksman', 'ironmark_trooper', 'ironmark_corpsman', 'ironmark_marksman'] },
      { at: 1, members: ['ironmark_officer', 'ironmark_breacher', 'ironmark_trooper', 'ironmark_trooper', 'ironmark_hireling', 'ironmark_breacher'], piece: true },
    ],
    objectives: [
      { id: 'hal', kind: 'rescue', primary: true, label: 'Break Hal Brask out of the brig', item: 'Hal Brask', at: 1, piece: true, xp: 260, rewards: [{ kind: 'recruit', crew: 'hal' }, { kind: 'artifact', artifact: 'shrapnel_locket' }] },
      { id: 'holdline', kind: 'hunt', label: 'Capture Hold the Line from Captain Ostrava', skill: 'hold_the_line', carrier: 'ostrava', xp: 80, rewards: [{ kind: 'pattern', skill: 'hold_the_line' }, { kind: 'module', module: 'armory_2' }] },
      { id: 'psi', kind: 'retrieve', label: 'Recover psi crystals', item: 'Psi crystals', at: 0.4, xp: 50, rewards: [{ kind: 'psi', count: 2 }] },
    ],
    requires: { core: 3, contracts: ['payroll'] },
  },
  {
    id: 'exo_yards',
    name: 'The Exo Yards',
    client: 'Mining Consortium',
    briefing:
      "The Company refits mining exo-frames into war machines at the Brennan yards. Their best test pilot, Big Sully, has a cannon rig the Consortium would like to see in somebody else's hands. Preferably yours.",
    faction: 'ironmark',
    tier: 3,
    threat: 6,
    site: { seed: 51347, rooms: 10, themes: ['foundry', 'armory', 'cargo', 'reactor', 'barracks'], target: 'foundry' },
    groups: [
      { at: 0.2, members: ['ironmark_hireling', 'ironmark_trooper', 'ironmark_trooper', 'ironmark_operator', 'ironmark_trooper'] },
      { at: 0.4, members: ['ironmark_breacher', 'ironmark_breacher', 'ironmark_corpsman', 'ironmark_hireling', 'ironmark_breacher'], parley: 'yard_foreman' },
      { at: 0.6, members: ['ironmark_exo', 'ironmark_trooper', 'ironmark_hireling', 'ironmark_hireling', 'ironmark_trooper'], patrol: true },
      { at: 0.8, members: ['ironmark_marksman', 'ironmark_marksman', 'ironmark_shieldbearer', 'ironmark_corpsman', 'ironmark_marksman'] },
      { at: 1, members: [named('ironmark_exo', 'sully', 'Big Sully'), 'ironmark_operator', 'ironmark_shieldbearer', 'ironmark_trooper', 'ironmark_corpsman', 'ironmark_operator'] },
    ],
    objectives: [
      { id: 'hailstorm', kind: 'hunt', primary: true, label: 'Capture Hailstorm from Big Sully', skill: 'hailstorm', carrier: 'sully', xp: 260, rewards: [{ kind: 'pattern', skill: 'hailstorm' }, { kind: 'implant', implant: 'servo_frame' }, { kind: 'artifact', artifact: 'aegis_shard' }] },
      { id: 'fab', kind: 'retrieve', label: "Strip the yard's fabricator arrays", item: 'Fabricator array', at: 0.8, xp: 60, rewards: [{ kind: 'module', module: 'fabricator_2' }] },
      { id: 'psi', kind: 'retrieve', label: 'Recover psi crystals', item: 'Psi crystals', at: 0.4, xp: 50, rewards: [{ kind: 'psi', count: 2 }] },
    ],
    requires: { core: 3, contracts: ['claim_jumpers'] },
  },

  // ---------------------------------------------------------------------------
  // M5: the Lattice. Crystal constructs guarding the vaults of the people who built the
  // void gate. Tier 3 to tier 4; the Curator's archive pays the Core Mk V.
  // ---------------------------------------------------------------------------
  {
    id: 'glass_tomb',
    name: 'The Glass Tomb',
    client: 'Orbital Survey',
    briefing:
      'A survey drone cracked open an asteroid and found it hollow: halls of living crystal, older than anything in the lanes. Survey\'s xenoarchaeologist, Dr. Isolde Rhee, went in after the drone. Her beacon still answers. Nothing else does.',
    faction: 'lattice',
    mixed: 'scavengers',
    tier: 3,
    threat: 6,
    site: { seed: 51459, rooms: 10, themes: ['crystal', 'cryo', 'crystal', 'breached', 'crystal'], target: 'crystal' },
    groups: [
      { at: 0.2, members: ['lattice_shardling', 'lattice_shardling', 'lattice_shardling', 'lattice_sentinel', 'lattice_sentinel'] },
      { at: 0.4, members: ['lattice_sentinel', 'lattice_weaver', 'lattice_shardling', 'lattice_shardling', 'lattice_sentinel'] },
      { at: 0.6, members: ['lattice_encaser', 'lattice_shardling', 'lattice_shardling', 'lattice_sentinel', 'lattice_encaser'], patrol: true },
      { at: 0.8, members: [named('lattice_encaser', 'warden', 'The Glass Warden'), 'lattice_resonator', 'lattice_shardling', 'lattice_shardling', 'lattice_resonator'] },
      { at: 1, members: ['lattice_resonator', 'lattice_sentinel', 'lattice_weaver', 'lattice_shardling', 'lattice_shardling', 'lattice_resonator'] },
      // The Shrike got here first.
      { at: 0.5, members: [named('scav_gunslinger', 'vesna', 'Vesna Crane'), 'scav_gunner', 'scav_cutter'] },
    ],
    objectives: [
      { id: 'isolde', kind: 'rescue', primary: true, label: 'Find Dr. Isolde Rhee', item: 'Isolde Rhee', at: 1, xp: 260, rewards: [{ kind: 'recruit', crew: 'isolde' }, { kind: 'artifact', artifact: 'frost_glass' }] },
      { id: 'encase', kind: 'hunt', label: 'Capture Encase from the Glass Warden', skill: 'encase', carrier: 'warden', xp: 80, rewards: [{ kind: 'pattern', skill: 'encase' }, { kind: 'implant', implant: 'prism_eye' }] },
      { id: 'lily', kind: 'retrieve', label: 'Cut a prism lily from the tomb garden', item: 'Prism lily', at: 0.6, xp: 60, rewards: [{ kind: 'plant', plant: 'prism_lily' }] },
    ],
    requires: { core: 3, contracts: [] },
  },
  {
    id: 'singing_vault',
    name: 'The Singing Vault',
    client: 'Isolde Rhee',
    briefing:
      "Isolde has read the tomb's walls. They point to a second vault, one that sings: a resonance chamber the constructs use to think together. Silence it, and bring back the prism at its heart.",
    faction: 'lattice',
    tier: 3,
    threat: 6,
    site: { seed: 51563, rooms: 10, themes: ['crystal', 'cryo', 'breached', 'crystal', 'reactor'], target: 'crystal', piece: 'prism_hall' },
    groups: [
      { at: 0.2, members: ['lattice_shardling', 'lattice_shardling', 'lattice_sentinel', 'lattice_sentinel', 'lattice_shardling', 'lattice_sentinel'] },
      { at: 0.4, members: ['lattice_resonator', 'lattice_weaver', 'lattice_shardling', 'lattice_shardling', 'lattice_resonator'] },
      { at: 0.6, members: ['lattice_encaser', 'lattice_encaser', 'lattice_shardling', 'lattice_weaver', 'lattice_encaser'], patrol: true },
      { at: 0.8, members: [named('lattice_resonator', 'choir', 'The Choir of Glass'), 'lattice_resonator', 'lattice_sentinel', 'lattice_shardling', 'lattice_resonator'] },
      { at: 1, members: ['lattice_colossus', 'lattice_sentinel', 'lattice_weaver', 'lattice_shardling', 'lattice_shardling', 'lattice_sentinel'], piece: true },
    ],
    objectives: [
      { id: 'prism', kind: 'retrieve', primary: true, label: 'Take the singing prism', item: 'Singing prism', at: 1, piece: true, xp: 280, rewards: [{ kind: 'artifact', artifact: 'prism_heart' }, { kind: 'psi', count: 2 }] },
      { id: 'resonance', kind: 'hunt', label: 'Capture Resonance Pulse from the Choir of Glass', skill: 'resonance_pulse', carrier: 'choir', xp: 80, rewards: [{ kind: 'pattern', skill: 'resonance_pulse' }, { kind: 'implant', implant: 'lattice_graft' }] },
      { id: 'charts', kind: 'retrieve', label: "Pull the vault's star-charts", item: 'Star-charts', at: 0.6, xp: 60, rewards: [{ kind: 'module', module: 'sensor_suite_2' }] },
    ],
    requires: { core: 3, contracts: ['glass_tomb'] },
  },
  {
    id: 'iron_marshal',
    name: 'The Iron Marshal',
    client: 'Consortium Salvage Court',
    briefing:
      'The Salvage Court has revoked the Company\'s charter. The Company did not take it well. Its commander, the Iron Marshal, holds the charter vault aboard the flagship Unbroken and has never lost a war. Serve the writ. Bring back the charter.',
    faction: 'ironmark',
    tier: 4,
    threat: 7,
    site: { seed: 51677, rooms: 12, themes: ['armory', 'barracks', 'cargo', 'armory', 'reactor', 'medbay'], target: 'bridge', piece: 'command_deck' },
    groups: [
      { at: 0.15, members: ['ironmark_hireling', 'ironmark_hireling', 'ironmark_trooper', 'ironmark_trooper', 'ironmark_breacher', 'ironmark_shieldbearer'] },
      { at: 0.35, members: ['ironmark_operator', 'ironmark_shieldbearer', 'ironmark_corpsman', 'ironmark_trooper', 'ironmark_hireling'], parley: 'unbroken_deck' },
      { at: 0.55, members: ['ironmark_exo', 'ironmark_breacher', 'ironmark_trooper', 'ironmark_hireling', 'ironmark_breacher'], patrol: true },
      { at: 0.75, members: [named('ironmark_officer', 'vance', 'Major Vance'), 'ironmark_marksman', 'ironmark_shieldbearer', 'ironmark_corpsman', 'ironmark_trooper'] },
      { at: 1, members: [named('iron_marshal', 'marshal', 'The Iron Marshal'), 'ironmark_shieldbearer', 'ironmark_marksman', 'ironmark_corpsman', 'ironmark_trooper', 'ironmark_trooper'], piece: true },
    ],
    objectives: [
      { id: 'charter', kind: 'retrieve', primary: true, label: 'Seize the Company charter', item: 'Company charter', at: 1, piece: true, xp: 360, rewards: [{ kind: 'artifact', artifact: 'marshals_baton' }, { kind: 'implant', implant: 'combat_reflexes' }, { kind: 'psi', count: 2 }] },
      { id: 'firemission', kind: 'hunt', label: 'Capture Fire Mission from Major Vance', skill: 'fire_mission', carrier: 'vance', xp: 90, rewards: [{ kind: 'pattern', skill: 'fire_mission' }, { kind: 'module', module: 'training_deck_2' }] },
      { id: 'pods', kind: 'retrieve', label: "Salvage the flagship's escape pods", item: 'Escape pod cluster', at: 0.55, xp: 60, rewards: [{ kind: 'module', module: 'escape_pods' }] },
    ],
    requires: { core: 4, contracts: ['iron_redoubt', 'exo_yards'] },
  },
  {
    id: 'walking_door',
    name: 'The Walking Door',
    client: 'Isolde Rhee',
    briefing:
      'The vaults have a door that walks, and it has started walking toward the lanes. Isolde wants to know why. She also wants the crystal it grows, which grows back.',
    faction: 'lattice',
    tier: 4,
    threat: 7,
    site: { seed: 51789, rooms: 11, themes: ['crystal', 'breached', 'cryo', 'crystal', 'reactor'], target: 'crystal' },
    groups: [
      { at: 0.2, members: ['lattice_shardling', 'lattice_shardling', 'lattice_sentinel', 'lattice_sentinel', 'lattice_weaver'] },
      { at: 0.4, members: ['lattice_encaser', 'lattice_resonator', 'lattice_shardling', 'lattice_shardling', 'lattice_shardling'] },
      { at: 0.6, members: ['lattice_colossus', 'lattice_weaver', 'lattice_shardling', 'lattice_shardling'], patrol: true },
      { at: 0.8, members: ['lattice_resonator', 'lattice_resonator', 'lattice_encaser', 'lattice_sentinel'] },
      { at: 1, members: [named('lattice_colossus', 'door', 'The Walking Door'), 'lattice_encaser', 'lattice_weaver', 'lattice_sentinel', 'lattice_shardling', 'lattice_shardling'] },
    ],
    objectives: [
      { id: 'eruption', kind: 'hunt', primary: true, label: 'Capture Crystal Eruption from the Walking Door', skill: 'crystal_eruption', carrier: 'door', xp: 360, rewards: [{ kind: 'pattern', skill: 'crystal_eruption' }, { kind: 'artifact', artifact: 'resonant_shard' }, { kind: 'psi', count: 2 }] },
      { id: 'mendcrystal', kind: 'retrieve', label: 'Pry loose a mend-crystal', item: 'Mend-crystal', at: 0.8, xp: 60, rewards: [{ kind: 'module', module: 'med_bay_2' }] },
      { id: 'graft', kind: 'retrieve', label: 'Cut a lattice graft from the walls', item: 'Lattice graft', at: 0.4, xp: 60, rewards: [{ kind: 'implant', implant: 'lattice_graft' }] },
    ],
    requires: { core: 4, contracts: ['singing_vault'] },
  },
  {
    id: 'curators_archive',
    name: "The Curator's Archive",
    client: 'Isolde Rhee',
    briefing:
      "Isolde found what the constructs guard: an archive, and in it the plans for the void gate. The people who built the vaults built the gate too, as a lock, and with the Hollow King dead the lock is failing. The archive's mind, the Curator, keeps a star in a jar. You will need that star to go where this ends.",
    faction: 'lattice',
    tier: 4,
    threat: 7,
    site: { seed: 51893, rooms: 12, themes: ['crystal', 'cryo', 'crystal', 'reactor', 'breached', 'crystal'], target: 'crystal', piece: 'star_vault' },
    groups: [
      { at: 0.15, members: ['lattice_shardling', 'lattice_shardling', 'lattice_shardling', 'lattice_sentinel', 'lattice_sentinel'] },
      { at: 0.35, members: ['lattice_weaver', 'lattice_encaser', 'lattice_resonator', 'lattice_shardling', 'lattice_shardling'] },
      { at: 0.55, members: ['lattice_colossus', 'lattice_sentinel', 'lattice_shardling', 'lattice_shardling', 'lattice_sentinel'], patrol: true },
      { at: 0.75, members: ['lattice_resonator', 'lattice_encaser', 'lattice_weaver', 'lattice_sentinel', 'lattice_shardling'] },
      { at: 1, members: [named('the_curator', 'curator', 'The Curator'), 'lattice_colossus', 'lattice_weaver', 'lattice_sentinel', 'lattice_shardling', 'lattice_shardling'], piece: true },
    ],
    objectives: [
      { id: 'star', kind: 'retrieve', primary: true, label: 'Take the star in a jar', item: 'Core Mk V', at: 1, piece: true, xp: 380, rewards: [{ kind: 'core', tier: 5 }, { kind: 'artifact', artifact: 'curators_eye' }] },
      { id: 'lance', kind: 'hunt', label: 'Capture Stellar Lance from the Curator', skill: 'stellar_lance', carrier: 'curator', xp: 100, rewards: [{ kind: 'pattern', skill: 'stellar_lance' }, { kind: 'psi', count: 3 }] },
      { id: 'plans', kind: 'retrieve', label: "Copy the gate's plans", item: 'Gate plans', at: 0.75, xp: 60, rewards: [{ kind: 'rune', name: 'Rune of the Lock' }] },
    ],
    requires: { core: 4, contracts: ['walking_door', 'hollow_throne'] },
  },

  // ---------------------------------------------------------------------------
  // Tier 5: Core Mk V, parties of six. The gate is failing open. Every faction makes a
  // last stand around it, and the Architect waits in its heart.
  // ---------------------------------------------------------------------------
  {
    id: 'company_blockade',
    name: 'The Company Blockade',
    client: 'Salvage Guild',
    briefing:
      "The Company's directors want the gate for themselves: whoever holds the lock holds every lane. Their whole fleet blockades the approach under a new commander, a machine built from the old Marshal's tactics. Break the command ship, or nobody reaches the gate.",
    faction: 'ironmark',
    tier: 5,
    threat: 7,
    site: { seed: 52001, rooms: 12, themes: ['armory', 'barracks', 'reactor', 'armory', 'cargo', 'medbay'], target: 'bridge', piece: 'command_deck' },
    groups: [
      { at: 0.15, members: ['ironmark_trooper', 'ironmark_trooper', 'ironmark_breacher', 'ironmark_hireling', 'ironmark_hireling', 'ironmark_corpsman'] },
      { at: 0.3, members: ['ironmark_exo', 'ironmark_operator', 'ironmark_trooper', 'ironmark_hireling', 'ironmark_hireling', 'ironmark_operator'] },
      { at: 0.5, members: ['ironmark_officer', 'ironmark_shieldbearer', 'ironmark_shieldbearer', 'ironmark_marksman', 'ironmark_corpsman', 'ironmark_shieldbearer'], patrol: true },
      { at: 0.7, members: ['ironmark_exo', 'ironmark_exo', 'ironmark_corpsman', 'ironmark_breacher', 'ironmark_corpsman'], parley: 'blockade_pilots' },
      { at: 0.85, members: ['ironmark_marksman', 'ironmark_marksman', 'ironmark_operator', 'ironmark_shieldbearer', 'ironmark_trooper', 'ironmark_marksman'] },
      { at: 1, members: [named('iron_marshal', 'prime', 'Marshal Prime'), 'ironmark_officer', 'ironmark_shieldbearer', 'ironmark_corpsman', 'ironmark_trooper', 'ironmark_trooper'], piece: true },
    ],
    objectives: [
      { id: 'codes', kind: 'retrieve', primary: true, label: "Take the blockade's command codes", item: 'Command codes', at: 1, piece: true, xp: 440, rewards: [{ kind: 'implant', implant: 'combat_reflexes' }, { kind: 'implant', implant: 'servo_frame' }, { kind: 'psi', count: 2 }] },
      { id: 'shuttle', kind: 'retrieve', label: 'Seize a drop shuttle', item: 'Drop shuttle', at: 0.5, xp: 80, rewards: [{ kind: 'module', module: 'shuttle_bay' }] },
      { id: 'tags', kind: 'retrieve', label: "Crack the fleet's armoury", item: 'Fleet armoury', at: 0.85, xp: 80, rewards: [{ kind: 'artifact', artifact: 'marshals_baton' }] },
    ],
    requires: { core: 5, contracts: [] },
  },
  {
    id: 'free_port',
    name: 'Free Port Rising',
    client: 'Kaia Moreno',
    briefing:
      "The clans have had enough of the Company's tolls. They rose at Free Port Halcyon, and Kaia's old crew rose with them. A Company garrison still holds the docks; a clan tyrant holds the rest and wants it all. Help the port, not the tyrant.",
    faction: 'scavengers',
    mixed: 'ironmark',
    tier: 5,
    threat: 7,
    site: { seed: 52117, rooms: 12, themes: ['cargo', 'fuel_depot', 'armory', 'barracks', 'cargo', 'reactor'], target: 'bridge' },
    groups: [
      { at: 0.15, members: ['scav_rat', 'scav_rat', 'scav_gunner', 'scav_thug', 'scav_houndmaster', 'scav_patcher'], parley: 'halcyon_clans' },
      { at: 0.3, members: ['ironmark_trooper', 'ironmark_trooper', 'ironmark_breacher', 'ironmark_corpsman', 'ironmark_hireling'] },
      { at: 0.5, members: ['scav_butcher', 'scav_chemist', 'scav_firebug', 'scav_rat', 'scav_rat'], patrol: true },
      { at: 0.7, members: ['ironmark_exo', 'ironmark_marksman', 'ironmark_operator', 'ironmark_shieldbearer'] },
      { at: 0.85, members: ['scav_warlord', 'scav_sniper', 'scav_gunslinger', 'scav_cutter', 'scav_patcher'] },
      { at: 1, members: [named('scrap_baron', 'tyrant', 'The Tyrant of Halcyon'), 'scav_warlord', 'scav_patcher', 'scav_sniper', 'scav_thug', 'scav_rat'] },
    ],
    objectives: [
      { id: 'deed', kind: 'retrieve', primary: true, label: 'Take the port deed from the Tyrant', item: 'Port deed', at: 1, xp: 440, rewards: [{ kind: 'implant', implant: 'kill_switch' }, { kind: 'artifact', artifact: 'trophy_chain' }, { kind: 'psi', count: 2 }] },
      { id: 'stores', kind: 'retrieve', label: "Free the Company's impounded stores", item: 'Impounded stores', at: 0.7, xp: 80, rewards: [{ kind: 'implant', implant: 'gyro_stabilizer' }] },
      { id: 'psi', kind: 'retrieve', label: 'Recover psi crystals', item: 'Psi crystals', at: 0.5, xp: 80, rewards: [{ kind: 'psi', count: 2 }] },
    ],
    requires: { core: 5, contracts: ['scrap_armada'] },
  },
  {
    id: 'last_hymn',
    name: 'The Last Hymn',
    client: "Ves'tari",
    briefing:
      "The Choir is singing again, louder than ever, and the dead are singing with them. With the King gone, the gate's voice found new mouths. Sable knows where the last cathedral is. End the hymn.",
    faction: 'cult',
    mixed: 'hollow',
    tier: 5,
    threat: 8,
    site: { seed: 52231, rooms: 12, themes: ['chapel', 'barracks', 'chapel', 'medbay', 'breached', 'chapel'], target: 'chapel', piece: 'null_well' },
    groups: [
      { at: 0.15, members: ['cult_thrall', 'cult_thrall', 'cult_thrall', 'cult_acolyte', 'hollow_husk', 'hollow_husk'] },
      { at: 0.3, members: ['cult_mindbreaker', 'cult_blood_priest', 'hollow_drifter', 'hollow_husk', 'cult_thrall', 'cult_mindbreaker'] },
      { at: 0.5, members: ['hollow_warden', 'hollow_mender', 'cult_zealot', 'cult_zealot', 'cult_thrall', 'hollow_warden'], patrol: true },
      { at: 0.7, members: ['cult_harbinger', 'cult_gravitist', 'hollow_drifter', 'cult_thrall', 'cult_thrall', 'cult_gravitist'], parley: 'hymn_doubters' },
      { at: 0.85, members: ['hollow_seer', 'hollow_engine', 'cult_hierophant', 'cult_acolyte', 'hollow_husk', 'hollow_engine'] },
      { at: 1, members: [named('voice_of_the_signal', 'cantor', 'The Last Cantor'), 'hollow_seer', 'cult_harbinger', 'cult_blood_priest', 'hollow_warden', 'cult_thrall'], piece: true },
    ],
    objectives: [
      { id: 'stone', kind: 'retrieve', primary: true, label: 'Silence the hymn-stone', item: 'Hymn-stone', at: 1, piece: true, xp: 440, rewards: [{ kind: 'implant', implant: 'iron_will' }, { kind: 'implant', implant: 'psi_damper' }, { kind: 'psi', count: 3 }] },
      { id: 'lab', kind: 'retrieve', label: "Take the choir's psi crystal lab", item: 'Psi crystal lab', at: 0.85, xp: 80, rewards: [{ kind: 'module', module: 'psi_lab_2' }] },
      { id: 'rune', kind: 'retrieve', label: 'Take the cantor\'s void rune', item: 'Rune of the Last Hymn', at: 0.5, xp: 80, rewards: [{ kind: 'rune', name: 'Rune of the Last Hymn' }] },
    ],
    requires: { core: 5, contracts: ['signal_source'] },
  },
  {
    id: 'leviathan',
    name: 'The Leviathan',
    client: 'Mireille Osei',
    briefing:
      "Mireille's counter-agent starved the broods, and they did what starving things do: they ate each other until one was left. It has grown into a living ship and it is heading for the inner lanes. Get inside, and cut out its heart.",
    faction: 'xenos',
    tier: 5,
    threat: 8,
    site: { seed: 52343, rooms: 12, themes: ['hive', 'hydroponics', 'hive', 'breached', 'hive', 'medbay'], target: 'hive', piece: 'hive_nest' },
    groups: [
      { at: 0.15, members: ['xeno_skitter', 'xeno_skitter', 'xeno_skitter', 'xeno_skitter', 'xeno_stalker', 'xeno_spitter'] },
      { at: 0.3, members: ['xeno_brute', 'xeno_sporecaster', 'xeno_stinger', 'xeno_skitter', 'xeno_skitter', 'xeno_sporecaster'] },
      { at: 0.5, members: ['xeno_ravager', 'xeno_ravager', 'xeno_spitter', 'xeno_skitter', 'xeno_spitter'], patrol: true },
      { at: 0.7, members: ['broodmother', 'xeno_stalker', 'xeno_stalker', 'xeno_skitter', 'xeno_skitter', 'xeno_stalker'] },
      { at: 0.85, members: ['xeno_brute', 'xeno_brute', 'xeno_sporecaster', 'xeno_stinger', 'xeno_skitter', 'xeno_sporecaster'] },
      { at: 1, members: [named('xeno_leviathan', 'heart', 'The Leviathan Heart'), 'xeno_ravager', 'xeno_spitter', 'xeno_stalker', 'xeno_skitter'], piece: true },
    ],
    objectives: [
      { id: 'heart', kind: 'retrieve', primary: true, label: "Cut out the leviathan's heart", item: 'Leviathan heart', at: 1, piece: true, xp: 440, rewards: [{ kind: 'implant', implant: 'nanite_blood' }, { kind: 'implant', implant: 'bone_lacing' }, { kind: 'psi', count: 2 }] },
      { id: 'maw', kind: 'hunt', label: 'Capture Maw of the Deep from the Leviathan Heart', skill: 'maw_of_the_deep', carrier: 'heart', xp: 100, rewards: [{ kind: 'pattern', skill: 'maw_of_the_deep' }, { kind: 'artifact', artifact: 'regen_moss' }] },
      { id: 'ichor', kind: 'retrieve', label: 'Bottle leviathan ichor', item: 'Leviathan ichor', at: 0.5, xp: 80, rewards: [{ kind: 'artifact', artifact: 'venom_gland' }] },
    ],
    requires: { core: 5, contracts: ['brood_world'] },
  },
  {
    id: 'war_foundry',
    name: 'The War Foundry',
    client: 'Taro Lindqvist',
    briefing:
      "The Company bought what was left of the Foundry Mind's war line and restarted it under contract: walkers and bastions in Company yellow, sold to whoever pays. Taro wants the line dead and the Mind's last backup wiped.",
    faction: 'synthetics',
    mixed: 'ironmark',
    tier: 5,
    threat: 8,
    site: { seed: 52457, rooms: 12, themes: ['foundry', 'armory', 'reactor', 'foundry', 'cargo', 'barracks'], target: 'foundry', piece: 'reactor_core' },
    groups: [
      { at: 0.15, members: ['rivet_drone', 'rivet_drone', 'sentry_drone', 'ironmark_trooper', 'ironmark_trooper', 'ironmark_hireling'] },
      { at: 0.3, members: ['riot_android', 'riot_android', 'ironmark_operator', 'repair_drone', 'tesla_drone', 'riot_android'] },
      { at: 0.5, members: ['artillery_walker', 'ironmark_shieldbearer', 'ironmark_corpsman', 'rivet_drone', 'rivet_drone', 'ironmark_shieldbearer'], patrol: true },
      { at: 0.7, members: ['bastion_frame', 'warden_mech', 'repair_drone', 'ironmark_marksman', 'repair_drone'] },
      { at: 0.85, members: ['ironmark_exo', 'ironmark_officer', 'tesla_drone', 'sentry_drone', 'ironmark_breacher', 'tesla_drone'] },
      { at: 1, members: [named('foundry_mind', 'backup', 'The Last Backup'), 'bastion_frame', 'repair_drone', 'ironmark_officer', 'ironmark_shieldbearer'], piece: true },
    ],
    objectives: [
      { id: 'backup', kind: 'retrieve', primary: true, label: "Wipe the Mind's last backup", item: 'Last backup', at: 1, piece: true, xp: 440, rewards: [{ kind: 'implant', implant: 'shield_capacitor' }, { kind: 'implant', implant: 'faraday_mesh' }, { kind: 'psi', count: 2 }] },
      { id: 'plate', kind: 'retrieve', label: 'Steal a war-line armour plate', item: 'War-line plate', at: 0.85, xp: 80, rewards: [{ kind: 'artifact', artifact: 'capacitor_heart' }] },
      { id: 'psi', kind: 'retrieve', label: 'Recover psi crystals', item: 'Psi crystals', at: 0.5, xp: 80, rewards: [{ kind: 'psi', count: 2 }] },
    ],
    requires: { core: 5, contracts: ['foundry_heart'] },
  },
  {
    id: 'vault_of_stars',
    name: 'Vault of Stars',
    client: 'Isolde Rhee',
    briefing:
      "The Curator was one mind of many. The gate's builders kept their last vault at the gate's very edge, and every construct still awake is gathering there. Isolde needs the vault's keystone to open the heart of the gate.",
    faction: 'lattice',
    tier: 5,
    threat: 7,
    site: { seed: 52561, rooms: 12, themes: ['crystal', 'cryo', 'crystal', 'breached', 'reactor', 'crystal'], target: 'crystal', piece: 'star_vault' },
    groups: [
      { at: 0.15, members: ['lattice_shardling', 'lattice_shardling', 'lattice_shardling', 'lattice_sentinel', 'lattice_sentinel', 'lattice_weaver'] },
      { at: 0.3, members: ['lattice_colossus', 'lattice_encaser', 'lattice_shardling', 'lattice_shardling', 'lattice_encaser'] },
      { at: 0.5, members: ['lattice_resonator', 'lattice_resonator', 'lattice_weaver', 'lattice_sentinel', 'lattice_shardling', 'lattice_resonator'], patrol: true },
      { at: 0.7, members: ['lattice_colossus', 'lattice_encaser', 'lattice_encaser', 'lattice_weaver', 'lattice_encaser'] },
      { at: 0.85, members: ['lattice_sentinel', 'lattice_sentinel', 'lattice_resonator', 'lattice_weaver', 'lattice_shardling', 'lattice_shardling'] },
      { at: 1, members: [named('the_curator', 'second', 'The Second Curator'), 'lattice_colossus', 'lattice_resonator', 'lattice_weaver', 'lattice_shardling', 'lattice_shardling'], piece: true },
    ],
    objectives: [
      { id: 'keystone', kind: 'retrieve', primary: true, label: "Take the vault's keystone", item: 'Keystone', at: 1, piece: true, xp: 440, rewards: [{ kind: 'implant', implant: 'prism_eye' }, { kind: 'implant', implant: 'lattice_graft' }, { kind: 'psi', count: 3 }] },
      { id: 'rune', kind: 'retrieve', label: 'Take the keystone\'s void rune', item: 'Rune of the Keystone', at: 0.7, xp: 80, rewards: [{ kind: 'rune', name: 'Rune of the Keystone' }] },
      { id: 'prism', kind: 'retrieve', label: 'Take a second prism heart', item: 'Prism heart', at: 0.5, xp: 80, rewards: [{ kind: 'artifact', artifact: 'prism_heart' }] },
    ],
    requires: { core: 5, contracts: [] },
  },
  {
    id: 'gate_heart',
    name: 'The Heart of the Gate',
    client: 'Everyone',
    briefing:
      'The gate was a lock, and something has been leaning on the door for a million years. Its builder never left: the Architect, the last of the people who made the vaults, wired into the gate\'s heart and gone strange in the dark. The Hollow crowd around it like moths. Take the keystone in, and close the gate for good.',
    faction: 'lattice',
    mixed: 'hollow',
    tier: 5,
    threat: 8,
    site: { seed: 52673, rooms: 12, themes: ['breached', 'crystal', 'chapel', 'crystal', 'reactor', 'breached'], target: 'crystal', piece: 'gate_heart' },
    groups: [
      { at: 0.15, members: ['hollow_husk', 'hollow_husk', 'hollow_drifter', 'hollow_drifter', 'lattice_shardling', 'lattice_shardling'] },
      { at: 0.3, members: ['lattice_colossus', 'lattice_weaver', 'hollow_husk', 'hollow_husk'] },
      { at: 0.5, members: ['hollow_seer', 'lattice_resonator', 'hollow_warden', 'hollow_husk'], patrol: true },
      { at: 0.7, members: ['hollow_engine', 'hollow_engine', 'lattice_encaser', 'lattice_weaver', 'hollow_drifter'] },
      { at: 0.85, members: ['lattice_colossus', 'hollow_seer', 'hollow_warden', 'lattice_resonator', 'lattice_sentinel'] },
      { at: 1, members: [named('the_architect', 'architect', 'The Architect'), 'lattice_colossus', 'hollow_seer', 'lattice_weaver', 'hollow_warden', 'hollow_husk'], piece: true },
    ],
    objectives: [
      { id: 'close', kind: 'retrieve', primary: true, label: 'Close the gate', item: 'Gate lock', at: 1, piece: true, xp: 600, rewards: [{ kind: 'artifact', artifact: 'architects_seal' }, { kind: 'psi', count: 3 }] },
      { id: 'starfall', kind: 'hunt', label: 'Capture Starfall from the Architect', skill: 'starfall', carrier: 'architect', xp: 120, rewards: [{ kind: 'pattern', skill: 'starfall' }, { kind: 'psi', count: 3 }] },
      { id: 'rune', kind: 'retrieve', label: 'Take the last void rune', item: 'Rune of the Gate', at: 0.5, xp: 80, rewards: [{ kind: 'rune', name: 'Rune of the Gate' }] },
    ],
    requires: { core: 5, contracts: ['company_blockade', 'vault_of_stars', 'last_hymn'] },
  },
  // The life-path prologue (M6): never on the board.
  ...PROLOGUE_CONTRACTS,
];
