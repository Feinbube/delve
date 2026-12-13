import type { CombatEvent, CombatState } from '../combat/state';
import type { BreakId, CareerId, ContractId, OriginId, ParleyId, ParleyResult, RoomTheme } from '../content';
import type { Vec } from '../geometry';
import type { GridMap } from '../grid/map';
import type { RngState } from '../rng';
import type { CrewId, Discipline, EnemyTier, SkillId, TemplateId, UnitStats } from '../types';
import type { SiteRoom } from './mapgen';

export interface ExpeditionCrew {
  id: CrewId;
  name: string;
  discipline: Discipline;
  glyph: string;
  pos: Vec;
  hp: number;
  stats: UnitStats;
  /** The locked 8-slot bar (filled slots only). */
  skills: SkillId[];
  /** Socketed artifact, if any. */
  artifact?: string;
  /** Items carried: item skill -> charges (content/supplies.ts). */
  belt?: Record<SkillId, number>;
}

/** Ship perks an expedition carries (progression/ship.ts). Missing on older saves. */
export interface ExpeditionPerkState {
  vision: number;
  downedHp: number;
  summonTurns: number;
  /** The site's layout is known on arrival (Sensor Suite Mk II). */
  layout?: boolean;
  /** Wounds close while exploring up to this share of max HP (missing: half). */
  regenCap?: number;
}

/**
 * A hostile on the move between fights: one tile per tick of exploration time.
 * Patrols walk their route back and forth; investigators walk to a noise and stop there.
 */
export interface HostileRoute {
  kind: 'patrol' | 'investigate';
  /** The tiles to walk, the start included. */
  tiles: Vec[];
  /** Index of the tile the hostile stands on. */
  at: number;
  dir: 1 | -1;
}

export interface ExpeditionHostile {
  id: string;
  template: TemplateId;
  name: string;
  tier: EnemyTier;
  glyph: string;
  /** Contract key for named foes (Hunt carriers). */
  key: string | null;
  group: number;
  pos: Vec;
  hp: number;
  stats: UnitStats;
  skills: SkillId[];
  /** Items it still carries (item skill -> charges). */
  charges?: Record<SkillId, number>;
  alive: boolean;
  route?: HostileRoute;
  /** Walked away after a parley (no XP, never fights). */
  fled?: boolean;
}

/** A stash of supplies on the site: whoever walks onto it takes it onto their belt. */
export interface SupplyCache {
  pos: Vec;
  item: SkillId;
  count: number;
  taken: boolean;
}

export interface ExpeditionGroup {
  id: number;
  room: number;
  defeated: boolean;
  /** Stood down after a parley: ignores the crew until attacked. */
  calm?: boolean;
  /** Its parley has come up (it happens once). */
  talked?: boolean;
}

/** A parley waiting for the player's choice. */
export interface PendingParley {
  group: number;
  parley: ParleyId;
  /** The crew member who was spotted (does the talking unless an option needs someone else). */
  crewId: CrewId;
  /** The hostile who spotted them. */
  hostileId: string;
}

export interface ExpeditionObjective {
  id: string;
  /** null for Hunts. */
  pos: Vec | null;
  done: boolean;
}

/** What the crew can take after a won fight (expedition/spoils.ts): one of the three. */
export interface SpoilsOffer {
  /** Skills beaten rank-and-file foes carried that the ship lacks: one trace of each is on offer. */
  patterns: SkillId[];
  /** Supplies for one crew member's belt (item skill -> charges). */
  loot: Record<SkillId, number>;
  /** Bonus XP for everyone on the contract. */
  xp: number;
}

export type SpoilsChoice = { kind: 'pattern'; skill: SkillId } | { kind: 'loot'; crewId: CrewId } | { kind: 'xp' };

export interface SpoilsState {
  /** Waiting for a choice (set when a fight is won). */
  offer: SpoilsOffer | null;
  /** Pattern traces taken (one per entry). In the haul: lost on a wipe. */
  patterns: SkillId[];
  /** Bonus XP taken. In the haul: lost on a wipe. */
  xp: number;
}

export type ExpeditionPhase = 'explore' | 'parley' | 'combat' | 'extracted' | 'wiped';

export interface ExpeditionState {
  contractId: ContractId;
  /** The wanted elite hidden on a replay (progression/hunting.ts). */
  wanted?: { name: string; skill: SkillId };
  map: GridMap;
  rooms: SiteRoom[];
  /** Room id per tile, -1 outside rooms. */
  zone: number[];
  airlock: Vec;
  crew: ExpeditionCrew[];
  perks?: ExpeditionPerkState;
  hostiles: ExpeditionHostile[];
  groups: ExpeditionGroup[];
  objectives: ExpeditionObjective[];
  /** Supply caches (missing on older saves). */
  caches?: SupplyCache[];
  /** 1 = explored, per tile (row-major). */
  explored: number[];
  /** Patterns the ship knew when the contract started. */
  known: SkillId[];
  /** Crossroads answered before launch (story beats can depend on them). */
  choices?: Record<string, string>;
  /** Pattern traces the ship held at launch (skill -> count; TRACES_PER_PATTERN make the pattern). */
  traces?: Record<SkillId, number>;
  haul: {
    /** Objectives completed (rewards come home on extraction). */
    objectives: string[];
    /** Every pattern siphoned on this contract. */
    patterns: SkillId[];
  };
  /** XP from hostiles defeated so far. */
  killXp: number;
  /** Rewards taken after fights (missing on older saves). */
  spoils?: SpoilsState;
  medgel: number;
  phase: ExpeditionPhase;
  combat: CombatState | null;
  /** Groups taking part in the current fight. */
  fightGroups: number[];
  rng: RngState;
  stats: { fights: number; rounds: number; ambushes: number };
  /** Exploration ticks so far (one per step; patrols move on ticks). Missing on old saves. */
  clock?: number;
  /** Sneaking: hostiles notice the crew only up close, but patrols move twice per step. */
  sneaking?: boolean;
  /** Set while phase is 'parley'. */
  parley?: PendingParley | null;
  /** Story beats already fired (indexes into content/stories.ts for this contract). */
  beatsSeen?: number[];
  /** Walk-here marks of a hand-made site, nearest the start first (M6). */
  marks?: { pos: Vec; reached: boolean }[];
  /** The captain's life path, when the captain is in the party (story lines and parleys use it). */
  captain?: { origin: OriginId; career: CareerId; break: BreakId | null; companion: CrewId | null };
}

/** What happened while exploring (clients animate these). */
export type ExploreEvent =
  /** One tick of movement: everyone who moved and where to (hostiles on the move too). */
  | { type: 'stepped'; moves: { id: CrewId; to: Vec }[]; hostiles?: { id: string; to: Vec }[] }
  /** A closed door slid open (crew or hostile walked into it). */
  | { type: 'doorOpened'; pos: Vec; by: string }
  | { type: 'collected'; objectiveId: string; by: CrewId | null }
  | { type: 'supplied'; crewId: CrewId; item: SkillId; count: number }
  | { type: 'spotted'; hostileId: string; crewId: CrewId }
  /** A group that talks spotted the crew: the expedition waits for a choice. */
  | { type: 'parley'; group: number; parley: ParleyId; crewId: CrewId; hostileId: string }
  /**
   * The choice was made. `fled`: hostiles that walked away; `revealed`: the map was shared;
   * `gift`: supplies handed over. A fight or ambush follows as a fightStarted event.
   */
  | { type: 'parleyed'; group: number; option: number; result: ParleyResult; speaker: CrewId; fled: string[]; revealed: boolean; gift?: { crewId: CrewId; item: SkillId; count: number } }
  /** `heard`: groups too far to join that heard the fight and are coming to look. */
  | { type: 'fightStarted'; groups: number[]; ambush: boolean; events: CombatEvent[]; heard?: number[] }
  | { type: 'fightEnded'; outcome: 'victory' | 'defeat'; xp: number }
  /** One of a won fight's spoils was taken (`offer` is what was on the table). */
  | { type: 'spoilsTaken'; choice: SpoilsChoice; offer: SpoilsOffer }
  | { type: 'healed'; crewId: CrewId; amount: number }
  /** Wounds closing on their own while exploring (HP gained over the walk or the wait). */
  | { type: 'recovered'; amounts: { crewId: CrewId; amount: number }[] }
  /** A story beat: someone says a line (`crewId` when a crew member in the party speaks). */
  | { type: 'story'; beat: number; speaker: string; crewId?: CrewId; line: string }
  /** Someone reached a walk-here mark (index into `marks`). */
  | { type: 'reached'; mark: number; by: CrewId }
  | { type: 'extracted' };

export const THEME_NAMES: Record<RoomTheme, string> = {
  airlock: 'Airlock',
  cargo: 'Cargo bay',
  fuel_depot: 'Fuel depot',
  reactor: 'Reactor',
  hydroponics: 'Hydroponics',
  breached: 'Breached hall',
  medbay: 'Medbay',
  barracks: 'Barracks',
  chapel: 'Chapel',
  hive: 'Hive',
  foundry: 'Foundry',
  bridge: 'Bridge',
  armory: 'Armoury',
  crystal: 'Crystal hall',
  cryo: 'Cryo vault',
};
