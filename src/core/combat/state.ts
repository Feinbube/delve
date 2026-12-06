import type { Vec } from '../geometry';
import type { GridMap } from '../grid/map';
import type { RngState } from '../rng';
import type { EnemyTier, Faction, SaveKind, SkillId, StatusId, SurfaceId, DamageType, UnitStats } from '../types';

export type UnitId = string;
export type UnitState = 'active' | 'downed' | 'dead';

export interface StatusInstance {
  id: StatusId;
  /** Decremented at the end of the bearer's turn; removed at 0. */
  turnsLeft: number;
  sourceId: UnitId | null;
}

/** BG3-style per-turn resources. Reaction refreshes at the start of the unit's own turn. */
export interface TurnEconomy {
  action: boolean;
  bonus: boolean;
  reaction: boolean;
  movement: number;
}

export interface CombatUnit {
  id: UnitId;
  name: string;
  faction: Faction;
  /** Crew id for crew members, enemy template id for hostiles. */
  sourceId: string;
  tier: EnemyTier | 'crew';
  glyph: string;
  pos: Vec;
  hp: number;
  shield: number;
  stats: UnitStats;
  /** Slotted skills followed by innate universal skills. */
  skills: SkillId[];
  cooldowns: Record<SkillId, number>;
  statuses: StatusInstance[];
  state: UnitState;
  economy: TurnEconomy;
}

export interface SiphonRecord {
  by: UnitId;
  templateId: string;
  skills: SkillId[];
}

export type CombatOutcome = 'ongoing' | 'victory' | 'defeat';

/**
 * Entire state of a fight. Plain JSON-compatible data: clone it with structuredClone,
 * save it, diff it. Only the functions in combat/* mutate it.
 */
export interface CombatState {
  map: GridMap;
  units: CombatUnit[];
  /** Initiative order. */
  order: UnitId[];
  turnIndex: number;
  round: number;
  rng: RngState;
  outcome: CombatOutcome;
  siphoned: SiphonRecord[];
}

export interface UnitSpawn {
  id: UnitId;
  name: string;
  faction: Faction;
  sourceId: string;
  tier: EnemyTier | 'crew';
  glyph: string;
  pos: Vec;
  stats: UnitStats;
  /** Slotted skills only; universal skills are added automatically. */
  skills: SkillId[];
  /** Carry-over HP from earlier fights. Defaults to max. */
  hp?: number;
}

export interface CombatSetup {
  map: GridMap;
  units: UnitSpawn[];
  seed: number;
}

// ---------------------------------------------------------------------------
// Commands (input) and events (output)
// ---------------------------------------------------------------------------

export type Command =
  | { type: 'move'; unitId: UnitId; to: Vec }
  | { type: 'useSkill'; unitId: UnitId; skillId: SkillId; target: Vec }
  | { type: 'endTurn'; unitId: UnitId };

export type CombatEvent =
  | { type: 'combatStarted'; order: UnitId[]; initiative: Record<UnitId, number> }
  | { type: 'roundStarted'; round: number }
  | { type: 'turnStarted'; unitId: UnitId; round: number }
  | { type: 'turnSkipped'; unitId: UnitId; reason: 'stunned' }
  | { type: 'turnEnded'; unitId: UnitId }
  | { type: 'moved'; unitId: UnitId; path: Vec[] }
  | { type: 'forcedMove'; unitId: UnitId; from: Vec; to: Vec }
  | { type: 'teleported'; unitId: UnitId; from: Vec; to: Vec }
  | { type: 'dashed'; unitId: UnitId; movement: number }
  | { type: 'skillUsed'; unitId: UnitId; skillId: SkillId; target: Vec; tiles: Vec[] }
  | { type: 'reactionAttack'; unitId: UnitId; targetId: UnitId; skillId: SkillId }
  | {
      type: 'attackRoll';
      attackerId: UnitId;
      targetId: UnitId;
      skillId: SkillId;
      rolls: number[];
      natural: number;
      total: number;
      defense: number;
      advantage: number;
      hit: boolean;
      crit: boolean;
    }
  | { type: 'saveRoll'; targetId: UnitId; skillId: SkillId; save: SaveKind; natural: number; total: number; dc: number; success: boolean }
  | { type: 'damaged'; unitId: UnitId; hpLost: number; shieldLost: number; damageType: DamageType; sourceId: UnitId | null }
  | { type: 'healed'; unitId: UnitId; amount: number }
  | { type: 'shielded'; unitId: UnitId; amount: number }
  | { type: 'statusApplied'; unitId: UnitId; status: StatusId; turns: number }
  | { type: 'statusRemoved'; unitId: UnitId; status: StatusId; reason: 'expired' | 'cleansed' }
  | { type: 'surfaceCreated'; surface: SurfaceId; tiles: Vec[] }
  | { type: 'downed'; unitId: UnitId }
  | { type: 'killed'; unitId: UnitId; byId: UnitId | null }
  | { type: 'revived'; unitId: UnitId; hp: number }
  | { type: 'siphoned'; unitId: UnitId; targetId: UnitId; templateId: string }
  | { type: 'combatEnded'; outcome: CombatOutcome };
