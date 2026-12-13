import type { Vec } from '../geometry';
import type { GridMap } from '../grid/map';
import type { RngState } from '../rng';
import type { DamageType, Element, EnemyTier, Faction, FightRule, PropId, SaveKind, SkillId, StatusId, SummonId, SurfaceId, UnitStats } from '../types';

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

/**
 * A telegraphed skill being wound up (or a siphon being channelled). It resolves at the
 * start of the caster's next turn unless interrupted.
 */
export interface CastState {
  skillId: SkillId;
  /** Target tile at cast time. */
  target: Vec;
  /** Unit-targeted casts follow this unit (and fizzle if it leaves line of sight). */
  targetUnitId: UnitId | null;
  /** Tiles the cast will hit, fixed when it was started (for the telegraph). */
  tiles: Vec[];
  /** Where the caster stood when it started. */
  from: Vec;
  /** Neural Siphon: the skill being ripped out. */
  option?: SkillId;
}

export type InterruptReason = 'stunned' | 'downed' | 'moved' | 'targetLost';

/** Marks a summoned unit: who called it, with which skill, and how many of its turns are left. */
export interface SummonLink {
  ownerId: UnitId;
  skillId: SkillId;
  turnsLeft: number;
}

export interface CombatUnit {
  id: UnitId;
  name: string;
  faction: Faction;
  /** Crew id for crew members, enemy template id for hostiles, summon id for summons. */
  sourceId: string;
  tier: EnemyTier | 'crew';
  glyph: string;
  pos: Vec;
  hp: number;
  shield: number;
  stats: UnitStats;
  /** Slotted skills, then innate universal skills, then items, then an echo (if any). */
  skills: SkillId[];
  /** Items carried (item skill -> charges left). An item with 0 charges cannot be used. */
  charges?: Record<SkillId, number>;
  /** A skill siphoned this fight: usable until the fight ends. Replaced by the next capture. */
  echo: SkillId | null;
  /** Wind-up or siphon channel in progress. */
  casting: CastState | null;
  cooldowns: Record<SkillId, number>;
  statuses: StatusInstance[];
  state: UnitState;
  economy: TurnEconomy;
  /** Set on summoned units only. */
  summon?: SummonLink;
  /** The bearer's artifact (content/artifacts.ts), if any. */
  artifact?: string;
  /** Phoenix-style last stands are spent once per fight. */
  lastStandUsed?: boolean;
  /** Extra turns for this unit's summons. */
  summonTurns?: number;
  /** A corpse that was raised, burst or harvested: nothing more can be done with it. */
  spent?: boolean;
}

/** One successful capture. `isNew` = not in the archive (or captured earlier this fight). */
export interface SiphonRecord {
  by: UnitId;
  templateId: string;
  skillId: SkillId;
  isNew: boolean;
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
  /** Skill patterns the crew already knows (ship + this expedition): decides what counts as new. */
  archive: SkillId[];
  siphoned: SiphonRecord[];
  /** Open Hunt objectives in this fight: the named carrier and the pattern to take from it. */
  hunts?: HuntTarget[];
  /** Set-piece rules in force (combat/rules.ts). */
  rules?: FightRuleState[];
}

export interface FightRuleState {
  rule: FightRule;
  /** The round whose start sets it off next. */
  nextRound: number;
  /** Tiles it will hit then (debris, flood). */
  marked: Vec[];
}

export interface HuntTarget {
  unitId: UnitId;
  skillId: SkillId;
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
  /** Socketed artifact. */
  artifact?: string;
  /** Extra turns for this unit's summons (the ship's fabricator). */
  summonTurns?: number;
  /** Items carried (item skill -> charges). */
  items?: Record<SkillId, number>;
}

export interface CombatSetup {
  map: GridMap;
  units: UnitSpawn[];
  seed: number;
  /** Skill patterns the crew already knows. Default: none. */
  archive?: SkillId[];
  /** Ambush: this unit takes the first turn (and keeps first place in the order). */
  opener?: UnitId;
  /** Ambush: these units start Surprised and lose their first turn. */
  surprised?: UnitId[];
  /** Open Hunt objectives: carriers whose named pattern is wanted even if already known. */
  hunts?: HuntTarget[];
  /** Set-piece rules for this fight. */
  rules?: FightRule[];
}

// ---------------------------------------------------------------------------
// Commands (input) and events (output)
// ---------------------------------------------------------------------------

export type Command =
  | { type: 'move'; unitId: UnitId; to: Vec }
  /** `option`: for Neural Siphon, which of the target's skills to capture (default: best new one). */
  | { type: 'useSkill'; unitId: UnitId; skillId: SkillId; target: Vec; option?: SkillId }
  | { type: 'endTurn'; unitId: UnitId };

export type CombatEvent =
  | { type: 'combatStarted'; order: UnitId[]; initiative: Record<UnitId, number> }
  | { type: 'roundStarted'; round: number }
  | { type: 'turnStarted'; unitId: UnitId; round: number }
  | { type: 'turnSkipped'; unitId: UnitId; reason: 'stunned' | 'surprised' }
  | { type: 'turnEnded'; unitId: UnitId }
  | { type: 'moved'; unitId: UnitId; path: Vec[] }
  | { type: 'forcedMove'; unitId: UnitId; from: Vec; to: Vec }
  | { type: 'teleported'; unitId: UnitId; from: Vec; to: Vec }
  | { type: 'dashed'; unitId: UnitId; movement: number }
  | { type: 'skillUsed'; unitId: UnitId; skillId: SkillId; target: Vec; tiles: Vec[] }
  /** A telegraphed skill (or siphon channel) starts; it resolves at the caster's next turn. */
  | { type: 'windup'; unitId: UnitId; skillId: SkillId; target: Vec; targetUnitId: UnitId | null; tiles: Vec[] }
  | { type: 'interrupted'; unitId: UnitId; skillId: SkillId; reason: InterruptReason }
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
      /** A near miss that still deals the skill's lowest damage (no riders). */
      graze?: boolean;
    }
  /** `skillId` names the skill, or the prop whose burst forced the save (`propId` set). */
  | { type: 'saveRoll'; targetId: UnitId; skillId: SkillId; propId?: PropId; save: SaveKind; natural: number; total: number; dc: number; success: boolean }
  | { type: 'damaged'; unitId: UnitId; hpLost: number; shieldLost: number; damageType: DamageType; sourceId: UnitId | null }
  | { type: 'healed'; unitId: UnitId; amount: number }
  | { type: 'shielded'; unitId: UnitId; amount: number }
  | { type: 'statusApplied'; unitId: UnitId; status: StatusId; turns: number }
  | { type: 'statusRemoved'; unitId: UnitId; status: StatusId; reason: 'expired' | 'cleansed' | 'stripped' | 'consumed' }
  /** A status combo went off (content COMBOS). */
  | { type: 'combo'; unitId: UnitId; combo: string; sourceId: UnitId | null }
  | { type: 'surfaceCreated'; surface: SurfaceId; tiles: Vec[] }
  /** A set-piece rule went off (`tiles`: where; empty for a room-wide pulse). */
  | { type: 'hazard'; name: string; kind: FightRule['kind']; tiles: Vec[] }
  /** A set-piece rule marked where it strikes next, and when. */
  | { type: 'hazardMarked'; name: string; kind: FightRule['kind']; tiles: Vec[]; round: number }
  | { type: 'downed'; unitId: UnitId }
  | { type: 'killed'; unitId: UnitId; byId: UnitId | null }
  | { type: 'revived'; unitId: UnitId; hp: number }
  /** An artifact's trigger fired (its effects follow as their own events). */
  | { type: 'artifactTriggered'; unitId: UnitId; artifactId: string }
  | { type: 'summoned'; unitId: UnitId; ownerId: UnitId; summonId: SummonId; pos: Vec; turns: number }
  /** A summon leaves the field: its time ran out, its caster went down, or a new cast replaced it. */
  | { type: 'unsummoned'; unitId: UnitId; reason: 'expired' | 'ownerDown' | 'replaced' | 'spent' }
  /** A corpse rises on the caster's side (`unitId` is the new unit, `corpseId` the body). */
  | { type: 'raised'; unitId: UnitId; corpseId: UnitId; ownerId: UnitId; pos: Vec; turns: number }
  /** A corpse is used up by a skill (burst, harvested). */
  | { type: 'corpseSpent'; corpseId: UnitId; pos: Vec }
  | { type: 'siphoned'; unitId: UnitId; targetId: UnitId; templateId: string; skillId: SkillId; isNew: boolean }
  | { type: 'echoGained'; unitId: UnitId; skillId: SkillId; replaced: SkillId | null }
  // Environment
  | { type: 'fell'; unitId: UnitId; at: Vec; survived: boolean }
  | { type: 'propDamaged'; pos: Vec; propId: PropId; amount: number; hpLeft: number }
  | { type: 'propDestroyed'; pos: Vec; propId: PropId }
  /** A unit walked (or was moved) into a closed door: it is open from now on. */
  | { type: 'doorOpened'; pos: Vec }
  | { type: 'burst'; pos: Vec; propId: PropId; tiles: Vec[]; element: Element | null }
  | { type: 'interacted'; unitId: UnitId; pos: Vec; propId: PropId; verb: string }
  | { type: 'surfaceReaction'; reaction: 'ignite' | 'electrify' | 'quench' | 'boil'; tiles: Vec[] }
  | { type: 'combatEnded'; outcome: CombatOutcome };
