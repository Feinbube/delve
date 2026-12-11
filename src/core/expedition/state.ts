import type { CombatEvent, CombatState } from '../combat/state';
import type { ContractId, RoomTheme } from '../content';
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
}

export interface ExpeditionObjective {
  id: string;
  /** null for Hunts. */
  pos: Vec | null;
  done: boolean;
}

export type ExpeditionPhase = 'explore' | 'combat' | 'extracted' | 'wiped';

export interface ExpeditionState {
  contractId: ContractId;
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
  haul: {
    /** Objectives completed (rewards come home on extraction). */
    objectives: string[];
    /** Every pattern siphoned on this contract. */
    patterns: SkillId[];
  };
  /** XP from hostiles defeated so far. */
  killXp: number;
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
  /** `heard`: groups too far to join that heard the fight and are coming to look. */
  | { type: 'fightStarted'; groups: number[]; ambush: boolean; events: CombatEvent[]; heard?: number[] }
  | { type: 'fightEnded'; outcome: 'victory' | 'defeat'; xp: number }
  | { type: 'healed'; crewId: CrewId; amount: number }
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
};
