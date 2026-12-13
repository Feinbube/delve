/**
 * Data-definition types shared by content and rules.
 *
 * Design rule: crew and hostiles are built from the SAME definitions. An enemy is a
 * stat block plus a skill bar of ordinary SkillDefs, so anything an enemy can do is a
 * skill the crew can capture (see docs/DESIGN.md, "Skill capture").
 */

export type SkillId = string;
export type StatusId = string;
export type SurfaceId = string;
export type PropId = string;
export type TemplateId = string;
export type CrewId = string;

export type Faction = 'crew' | 'hostile';

/** Professions. A crew member can equip skills of their discipline plus 'any'. */
export type Discipline = 'vanguard' | 'marksman' | 'engineer' | 'medic' | 'psion' | 'biomancer' | 'necrotech';
export const DISCIPLINES: readonly Discipline[] = ['vanguard', 'marksman', 'engineer', 'medic', 'psion', 'biomancer', 'necrotech'];

/**
 * - kinetic: standard.
 * - energy:  deals double damage to shields.
 * - thermal: standard.
 * - toxic / psionic: bypass shields entirely.
 */
export type DamageType = 'kinetic' | 'energy' | 'thermal' | 'toxic' | 'psionic';
export type SaveKind = 'body' | 'reflex' | 'mind';
export type Affinity = 'resist' | 'vulnerable' | 'immune';

export interface UnitStats {
  maxHp: number;
  /** Shield capacity. Shields absorb damage before HP and fully recharge between fights. */
  maxShield: number;
  /** Armour class: attack rolls must meet or beat it. */
  defense: number;
  /** Movement per turn in tiles (diagonals cost 1.5). */
  speed: number;
  initiative: number;
  /** Added to d20 attack rolls. */
  accuracy: number;
  /** Added to scaling damage/healing; save DCs are 10 + power. */
  power: number;
  saves: Record<SaveKind, number>;
  affinities?: Partial<Record<DamageType, Affinity>>;
}

/** A flat stat bonus from a tree node, an implant or a level. */
export interface StatBonus {
  maxHp?: number;
  maxShield?: number;
  defense?: number;
  speed?: number;
  initiative?: number;
  accuracy?: number;
  power?: number;
  saves?: Partial<Record<SaveKind, number>>;
  /** Resistances (or weaknesses). The strongest one for a damage type wins. */
  affinities?: Partial<Record<DamageType, Affinity>>;
}

// ---------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------

/**
 * Skill category. Skill bars have 8 open slots (at most one elite); the category tells
 * players and the AI what a skill is for. 'universal' skills (dash, shove, interact,
 * stabilise) are innate and never slotted.
 */
/** 'item': a consumable carried with charges (content/supplies.ts), not on the bar. */
export type SkillSlot = 'weapon' | 'heal' | 'utility' | 'elite' | 'universal' | 'item';

/** BG3-style action economy. */
export type ActionCost = 'action' | 'bonus';

export type AreaDef =
  /** All tiles within `radius` (octile) of the area's centre. */
  | { shape: 'circle'; radius: number }
  /** 90° cone from the caster towards the target point. */
  | { shape: 'cone'; length: number }
  /** Straight line from the caster towards the target point; stops at walls. */
  | { shape: 'line'; length: number };

export type TargetingDef =
  /** Centred on the caster (area optional). */
  | { kind: 'self'; area?: AreaDef }
  /** A unit. 'ally' includes the caster; 'downedAlly' targets incapacitated allies. */
  | { kind: 'unit'; who: 'enemy' | 'ally' | 'any' | 'downedAlly'; area?: AreaDef }
  /**
   * A ground tile. `corpse`: the tile (or, with an area, a tile in it) must hold a corpse
   * nobody has used yet. `ownSummon`: the tile must hold one of the caster's own summons.
   */
  | { kind: 'tile'; area?: AreaDef; requireEmpty?: boolean; corpse?: boolean; ownSummon?: boolean };

export type ResolutionDef =
  /** d20 + accuracy (+ bonus) vs Defense; nat 20 crits (double dice), nat 1 misses. */
  | { kind: 'attack'; accuracy?: number }
  /** Target rolls d20 + save vs 10 + caster power (+ dcBonus). */
  | { kind: 'save'; save: SaveKind; dcBonus?: number; onSave: 'half' | 'negate' }
  /** Always applies. */
  | { kind: 'auto' };

/**
 * Extra damage when the target is in a given state: a status (Burning, Poisoned...),
 * 'wounded' (below half HP), 'casting' (winding up or channelling) or 'shielded'.
 */
export interface DamageBonus {
  when: StatusId | 'wounded' | 'casting' | 'shielded';
  dice: string;
}

export type EffectDef =
  | {
      type: 'damage';
      dice: string;
      damageType: DamageType;
      scaling?: boolean;
      bonus?: DamageBonus;
      /** The caster heals this fraction of the HP damage dealt. */
      drain?: number;
    }
  | { type: 'heal'; dice: string; scaling?: boolean }
  | { type: 'shield'; dice: string; scaling?: boolean }
  | { type: 'applyStatus'; status: StatusId; duration: number }
  | { type: 'cleanse' }
  /** Forced movement away from / towards the skill's origin. Blocked movement deals 1d6 impact. */
  | { type: 'push'; distance: number }
  | { type: 'pull'; distance: number }
  /** Per cast: the caster appears on the target tile. Not movement — no opportunity attacks. */
  | { type: 'teleport' }
  /** Per cast: paint a surface on every tile of the area (or just the target tile). */
  | { type: 'createSurface'; surface: SurfaceId; duration: number | null }
  /** Per cast: gain extra movement equal to speed. */
  | { type: 'dash' }
  /** Raise a downed ally. */
  | { type: 'revive'; dice: string }
  /** Neural Siphon: channel on a weakened foe; see combat/queries.ts#siphonBlocker. */
  | { type: 'siphon' }
  /** Operate an interactive prop (valve, pump) on the target tile. */
  | { type: 'interact' }
  /** Remove a status from the target (after earlier effects used it for a bonus). */
  | { type: 'consume'; status: StatusId }
  /** Remove every buff from the target. */
  | { type: 'strip' }
  /** Caster and target trade places. Not movement: no opportunity attacks. */
  | { type: 'swap' }
  /**
   * Per cast: call `count` (default 1) summoned units onto the target tile and the free
   * tiles around it. They fight on the caster's side for `duration` of their own turns,
   * collapse when the caster goes down, and a new cast replaces the last pack.
   */
  | { type: 'summon'; summon: SummonId; duration: number; count?: number }
  /**
   * After the skill resolves against its targets: each of the caster's summons that can
   * reach the target unit with an attack from where it stands strikes it at once, free.
   */
  | { type: 'command' }
  /**
   * Per cast: every unused corpse on the skill's tiles rises on the caster's side for
   * `duration` of its own turns, at half its HP, with its own (non-elite) skills. The
   * caster keeps at most `limit` risen from this skill; raising more crumbles the oldest.
   */
  | { type: 'raise'; duration: number; limit: number }
  /** Per cast: the corpse on the target tile is used up (it cannot be raised or used again). */
  | { type: 'consumeCorpse' }
  /** Per cast: the caster's own summon on the target tile is spent (it leaves the field). */
  | { type: 'consumeSummon' };

export interface SkillDef {
  id: SkillId;
  /**
   * A companion (pet, drone, minion): whoever has this skill on their bar starts every fight
   * with its summon beside them, for free. Using the skill calls it back if it fell.
   */
  companion?: boolean;
  name: string;
  description: string;
  slot: SkillSlot;
  discipline: Discipline | 'any';
  cost: ActionCost;
  /** Usable once every N of the user's turns (0/1 = every turn). */
  cooldown: number;
  /** Max range in tiles (octile). Use MELEE (1.5) for adjacent. Ignored for 'self'. */
  range: number;
  targeting: TargetingDef;
  /** Which units inside an area are affected. Default: enemies for harmful, allies for helpful. */
  affects?: 'enemies' | 'allies' | 'all';
  resolution: ResolutionDef;
  effects: EffectDef[];
  /** Applied once to the caster after resolving, regardless of hits. */
  selfEffects?: EffectDef[];
  /** Repeat resolution against each target this many times (bursts, multi-hits). */
  hits?: number;
  /** Used for opportunity attacks (reaction) when an adjacent foe walks away. */
  reactionAttack?: boolean;
  /** Line of sight required to the target point (default true). */
  requiresSight?: boolean;
  /**
   * Telegraphed: using it ends the caster's turn and fixes the target; it resolves at the
   * start of the caster's next turn unless interrupted (stunned, downed, moved by force).
   * Every elite skill has a wind-up.
   */
  windup?: boolean;
  /** Can this skill be captured with a siphon? Universal skills never are. */
  capturable: boolean;
  tags: string[];
}

// ---------------------------------------------------------------------------
// Statuses & surfaces
// ---------------------------------------------------------------------------

export type StatusFlag =
  /** Loses its turn; attackers have advantage. */
  | 'stunned'
  /** Cannot move (speed 0). */
  | 'rooted'
  /** Attackers have advantage. */
  | 'exposed'
  /** Own attacks have disadvantage; cannot take reactions. */
  | 'suppressed'
  /** Loses its next turn (ambushed). Unlike stunned, grants no advantage. */
  | 'surprised'
  /** Attacks against it have disadvantage. */
  | 'evasive';

export interface StatusDef {
  id: StatusId;
  name: string;
  description: string;
  kind: 'buff' | 'debuff';
  modifiers?: Partial<Pick<UnitStats, 'defense' | 'accuracy' | 'speed' | 'power'>>;
  flags?: StatusFlag[];
  /** Resolved at the start of the bearer's turn. */
  tick?: { dice: string; damageType?: DamageType; heal?: boolean };
}

/**
 * A status combo: damage of one type on a target with a set-up status sets it off. Works the
 * same for crew and hostiles. Only skill damage (not status ticks or grazes) triggers one.
 */
export interface ComboDef {
  id: string;
  name: string;
  description: string;
  /** The set-up status on the target; the combo uses it up. */
  status: StatusId;
  damageType: DamageType;
  /** Extra dice of the same damage type. */
  bonus?: string;
  /** Status the combo leaves behind. */
  applies?: { status: StatusId; duration: number };
}

export interface SurfaceDef {
  id: SurfaceId;
  name: string;
  description: string;
  /** Status applied when a unit enters the tile or starts its turn on it. */
  applies?: { status: StatusId; duration: number };
  /** Attacks against units standing here have disadvantage. */
  obscures?: boolean;
  /** Ignites (the whole connected slick) when touched by thermal damage or fire. */
  flammable?: boolean;
  /** Carries energy damage through the whole connected pool; boils into steam on heat. */
  conductive?: boolean;
  /** Purely presentational hint for clients. */
  color: string;
}

// ---------------------------------------------------------------------------
// Environment: props and reactions
// ---------------------------------------------------------------------------

/**
 * Elements drive chain reactions between damage, surfaces and props:
 * thermal ignites fuel slicks and boils coolant; energy electrifies coolant pools;
 * cold (coolant) quenches fire into steam.
 */
export type Element = 'thermal' | 'energy' | 'cold';

/** An area effect with no caster: prop explosions, spills and discharges. */
export interface BurstDef {
  radius: number;
  damage?: { dice: string; damageType: DamageType };
  /** Units in the area save against this; success halves damage and negates the status. */
  save?: { save: SaveKind; dc: number };
  status?: { status: StatusId; duration: number };
  surface?: { surface: SurfaceId; duration: number | null };
  element?: Element;
}

export interface PropDef {
  id: PropId;
  name: string;
  description: string;
  /** null = indestructible. */
  hp: number | null;
  /** Grants half cover like a crate. Every prop blocks movement. */
  cover: boolean;
  /** Damage types that set it off at once, whatever its HP. */
  volatile?: DamageType[];
  /** Triggered when destroyed. */
  burst?: BurstDef;
  /** One-use bonus-action interaction. */
  interaction?: { verb: string; burst: BurstDef };
  /** Presentational hint for clients. */
  color: string;
}

// ---------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------

export type EnemyTier = 'minion' | 'standard' | 'elite' | 'boss';
/**
 * A set-piece fight's own rule, run by the combat engine at the start of rounds. Every
 * rule is shown a round ahead: marked tiles on the floor, or a countdown.
 * - debris: the ceiling comes down on `tiles` marked tiles near the fighters every `every` rounds.
 * - overload: every `every` rounds a pulse hits everyone in the room.
 * - flood: a surface spreads to `tiles` marked tiles next to it every `every` rounds.
 */
export type FightRule =
  | { kind: 'debris'; name: string; every: number; tiles: number; dice: string }
  | { kind: 'overload'; name: string; every: number; dice: string; damageType: DamageType }
  | { kind: 'flood'; name: string; every: number; tiles: number; surface: SurfaceId; duration: number };

export type EnemyFaction = 'scavengers' | 'synthetics' | 'xenos' | 'cult' | 'hollow' | 'ironmark' | 'lattice';

export type SummonId = string;

/** A unit that only exists when a skill calls it (drones, turrets, broodlings, thralls). */
export interface SummonDef {
  id: SummonId;
  name: string;
  glyph: string;
  description: string;
  /** How much the AI values having one on the field (1 = a skitterling). */
  threat: number;
  stats: UnitStats;
  /** Its own skills; mobile summons also get Dash. */
  skills: SkillId[];
}

export interface EnemyTemplate {
  id: TemplateId;
  name: string;
  faction: EnemyFaction;
  tier: EnemyTier;
  /** Encounter budget cost. */
  threat: number;
  stats: UnitStats;
  skills: SkillId[];
  /** Items it carries into a fight: item skill -> charges. */
  items?: Record<SkillId, number>;
  glyph: string;
  description: string;
}
