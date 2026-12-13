/**
 * Read-only rules queries shared by the engine, the AI and the UI. If the UI shows a
 * hit chance, it comes from here — the same numbers the resolution code uses.
 */
import { comboFor, getArtifact, getProp, getSkill, getStatus, getSurface, type ArtifactDef, type BearerCondition } from '../content';
import { angleBetween, chebyshev, line, MELEE, octile, stepToward, vecEq, vecKey, vecSub, type Vec } from '../geometry';
import { hasLineOfSight, isBehindCover } from '../grid/los';
import { elevationAt, inBounds, isWalkable, propAt, surfaceAt, tileInfo, type GridMap } from '../grid/map';
import { floodFill, type PathNode } from '../grid/path';
import type { ComboDef, DamageBonus, DamageType, SaveKind, SkillDef, SkillId, SkillSlot, StatusFlag } from '../types';
import type { CombatState, CombatUnit, UnitId } from './state';
import { minDice } from '../dice';

// ---------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------

export function getUnit(state: CombatState, id: UnitId): CombatUnit {
  const unit = state.units.find((u) => u.id === id);
  if (!unit) throw new Error(`Unknown unit ${id}`);
  return unit;
}

export function activeUnit(state: CombatState): CombatUnit | undefined {
  const id = state.order[state.turnIndex];
  return id === undefined ? undefined : state.units.find((u) => u.id === id);
}

export const isActive = (u: CombatUnit): boolean => u.state === 'active';
export const areFoes = (a: CombatUnit, b: CombatUnit): boolean => a.faction !== b.faction;

/** Units that physically occupy their tile (the dead are cleared away). */
export function unitAt(state: CombatState, p: Vec): CombatUnit | undefined {
  return state.units.find((u) => u.state !== 'dead' && vecEq(u.pos, p));
}

/** A body a skill can still use: a slain hostile (never a summon) nobody raised or burst yet. */
export const isCorpse = (u: CombatUnit): boolean => u.state === 'dead' && !u.summon && !u.spent && u.tier !== 'crew';

/** Unused corpses lying on these tiles (the most recent body on a tile first). */
export function corpsesOn(state: CombatState, tiles: Vec[]): CombatUnit[] {
  const keys = new Set(tiles.map(vecKey));
  const out: CombatUnit[] = [];
  const taken = new Set<string>();
  for (let i = state.units.length - 1; i >= 0; i--) {
    const u = state.units[i]!;
    const key = vecKey(u.pos);
    if (!isCorpse(u) || !keys.has(key) || taken.has(key)) continue;
    taken.add(key);
    out.push(u);
  }
  return out;
}

/** An attack a summon can make on command: a plain, instant strike at one foe. */
export function commandAttack(skill: SkillDef): boolean {
  return skill.targeting.kind === 'unit' && skill.targeting.who === 'enemy' && !skill.windup && skill.slot !== 'item' && skill.effects.some((e) => e.type === 'damage');
}

export function foesOf(state: CombatState, unit: CombatUnit): CombatUnit[] {
  return state.units.filter((u) => isActive(u) && areFoes(u, unit));
}

export function alliesOf(state: CombatState, unit: CombatUnit): CombatUnit[] {
  return state.units.filter((u) => isActive(u) && !areFoes(u, unit));
}

export function hasFlag(unit: CombatUnit, flag: StatusFlag): boolean {
  return unit.statuses.some((s) => getStatus(s.id).flags?.includes(flag));
}

export function hasStatus(unit: CombatUnit, statusId: string): boolean {
  return unit.statuses.some((s) => s.id === statusId);
}

type ModStat = 'defense' | 'accuracy' | 'speed' | 'power';

/** Base stat plus status modifiers. */
export function stat(unit: CombatUnit, key: ModStat): number {
  let value = unit.stats[key];
  for (const s of unit.statuses) value += getStatus(s.id).modifiers?.[key] ?? 0;
  for (const t of artifactOf(unit)?.triggers ?? []) {
    if (t.on === 'while' && t.stat === key && bearerMeets(unit, t.when)) value += t.amount;
  }
  if (key === 'speed') {
    if (hasFlag(unit, 'rooted')) return 0;
    return Math.max(0, value);
  }
  return value;
}

export function saveBonus(unit: CombatUnit, save: SaveKind): number {
  return unit.stats.saves[save];
}

export function reactionSkill(unit: CombatUnit): SkillDef | undefined {
  for (const id of unit.skills) {
    const skill = getSkill(id);
    if (skill.reactionAttack) return skill;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Movement
// ---------------------------------------------------------------------------

/** Can `foe` take an opportunity attack against `mover` right now? */
export function canMakeOpportunityAttack(state: CombatState, foe: CombatUnit, mover: CombatUnit): boolean {
  return (
    !holdsReaction(state, foe, mover) &&
    isActive(foe) &&
    areFoes(foe, mover) &&
    foe.economy.reaction &&
    !hasFlag(foe, 'suppressed') &&
    !hasFlag(foe, 'stunned') &&
    reactionSkill(foe) !== undefined
  );
}

/**
 * Crew with a siphon among them hold their reaction against a weakened pattern carrier,
 * so an automatic hit never kills a capture.
 */
export function holdsReaction(state: CombatState, attacker: CombatUnit, target: CombatUnit): boolean {
  return (
    attacker.faction === 'crew' &&
    target.hp < target.stats.maxHp * SIPHON_HP_THRESHOLD &&
    wantedSkills(state, target).length > 0 &&
    state.units.some((u) => u.faction === 'crew' && isActive(u) && u.skills.includes('siphon'))
  );
}

/** Foes whose opportunity attack a walk along `path` (starting at the unit) would provoke. */
export function provokers(state: CombatState, unit: CombatUnit, path: Vec[]): CombatUnit[] {
  const steps = [unit.pos, ...path];
  return state.units.filter((foe) => {
    if (!canMakeOpportunityAttack(state, foe, unit)) return false;
    for (let i = 0; i < steps.length - 1; i++) {
      if (chebyshev(foe.pos, steps[i]!) <= 1 && chebyshev(foe.pos, steps[i + 1]!) > 1) return true;
    }
    return false;
  });
}

/** Tiles with a harmful (or flammable) surface are given a pathing penalty so routes avoid them. */
export function hazardPenalty(state: CombatState, p: Vec): number {
  const surface = surfaceAt(state.map, p);
  if (!surface) return 0;
  const def = getSurface(surface.surface);
  return def.applies ? 4 : def.flammable ? 1 : 0;
}

/** All tiles the unit can reach with its remaining movement (keyed by vecKey). */
export function movementRange(state: CombatState, unit: CombatUnit, budget = unit.economy.movement): Map<string, PathNode> {
  return floodFill(state.map, unit.pos, {
    budget,
    canPass: (p) => {
      const occupant = unitAt(state, p);
      return !occupant || !areFoes(occupant, unit) || occupant.state !== 'active';
    },
    penalty: (p) => hazardPenalty(state, p),
  });
}

export interface ForcedMovePrediction {
  /** Final tile (the chasm tile itself when the unit goes over the edge). */
  pos: Vec;
  path: Vec[];
  /** A push that slammed into a wall, prop or unit (1d6 impact). */
  blocked: boolean;
  /** Forced over the edge of a hull breach. See resolve.ts#fall for who survives. */
  falls: boolean;
}

/**
 * Where forced movement would leave a unit, without changing anything. Push moves
 * away from `origin`, pull towards it; a push that hits a wall/unit is `blocked`.
 */
export function predictForcedMove(
  state: CombatState,
  unit: CombatUnit,
  origin: Vec,
  distance: number,
  mode: 'push' | 'pull',
): ForcedMovePrediction {
  let pos = { ...unit.pos };
  const path: Vec[] = [];
  if (vecEq(pos, origin)) return { pos, path, blocked: false, falls: false };
  const free = (p: Vec) => {
    const occupant = unitAt(state, p);
    return isWalkable(state.map, p) && (!occupant || occupant.id === unit.id);
  };
  const open = (p: Vec) => isWalkable(state.map, p) || tileInfo(state.map, p).chasm;
  for (let i = 0; i < distance; i++) {
    const dir = mode === 'push' ? stepToward(origin, pos) : stepToward(pos, origin);
    const next = { x: pos.x + dir.x, y: pos.y + dir.y };
    if (mode === 'pull' && vecEq(next, origin)) break;
    const cornerOk = dir.x === 0 || dir.y === 0 || (open({ x: pos.x + dir.x, y: pos.y }) && open({ x: pos.x, y: pos.y + dir.y }));
    if (cornerOk && tileInfo(state.map, next).chasm && !propAt(state.map, next)) {
      path.push(next);
      return { pos: next, path, blocked: false, falls: true };
    }
    if (!free(next) || !cornerOk) return { pos, path, blocked: mode === 'push', falls: false };
    pos = next;
    path.push(next);
  }
  return { pos, path, blocked: false, falls: false };
}

/** Crew and bosses catch the ledge; everything else is lost to the void. */
export function survivesFall(unit: CombatUnit): boolean {
  return unit.faction === 'crew' || unit.tier === 'boss';
}

/** Destinations the unit may end its move on (reachable and unoccupied). */
export function moveDestinations(state: CombatState, unit: CombatUnit): Vec[] {
  const out: Vec[] = [];
  for (const node of movementRange(state, unit).values()) {
    if (node.cost > 0 && !unitAt(state, node.pos)) out.push(node.pos);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Skills: availability, targets, areas
// ---------------------------------------------------------------------------

export function isHarmful(skill: SkillDef): boolean {
  if (skill.targeting.kind === 'unit' && skill.targeting.who === 'enemy') return true;
  return skill.effects.some(
    (e) =>
      e.type === 'damage' ||
      e.type === 'push' ||
      e.type === 'pull' ||
      e.type === 'strip' ||
      (e.type === 'applyStatus' && getStatus(e.status).kind === 'debuff'),
  );
}

/** Does a conditional damage bonus apply to this target right now? */
export function bonusApplies(target: CombatUnit, bonus: DamageBonus): boolean {
  switch (bonus.when) {
    case 'wounded':
      return target.hp < target.stats.maxHp * 0.5;
    case 'casting':
      return target.casting !== null;
    case 'shielded':
      return target.shield > 0;
    default:
      return hasStatus(target, bonus.when);
  }
}

/** Player-facing label for a damage bonus condition. */
/** Damage bonuses that apply to one damage effect: the skill's own, then the caster's artifact. */
/**
 * The status combo a damage effect would set off on the target right now. A skill with its own
 * bonus against that status (Shatter Strike on Frozen) already is the combo, so none on top.
 */
export function comboOn(target: CombatUnit, effect: { damageType: DamageType; bonus?: DamageBonus }): ComboDef | null {
  const combo = comboFor(target.statuses.map((s) => s.id), effect.damageType);
  return combo && effect.bonus?.when !== combo.status ? combo : null;
}

export function damageBonuses(caster: CombatUnit, target: CombatUnit, effect: { bonus?: DamageBonus }): DamageBonus[] {
  const out: DamageBonus[] = [];
  if (effect.bonus && bonusApplies(target, effect.bonus)) out.push(effect.bonus);
  for (const t of artifactOf(caster)?.triggers ?? []) if (t.on === 'damage' && bonusApplies(target, t.bonus)) out.push(t.bonus);
  return out;
}

// ---------------------------------------------------------------------------
// Artifacts
// ---------------------------------------------------------------------------

export function artifactOf(unit: CombatUnit): ArtifactDef | null {
  return unit.artifact ? getArtifact(unit.artifact) : null;
}

export function bearerMeets(unit: CombatUnit, when: BearerCondition): boolean {
  switch (when) {
    case 'wounded':
      return unit.hp < unit.stats.maxHp * 0.5;
    case 'unhurt':
      return unit.hp >= unit.stats.maxHp;
    case 'shielded':
      return unit.shield > 0;
  }
}

/** Has an unspent once-per-fight last stand. */
export function hasLastStand(unit: CombatUnit): boolean {
  return !unit.lastStandUsed && (artifactOf(unit)?.triggers.some((t) => t.on === 'lastStand') ?? false);
}

export function bonusLabel(bonus: DamageBonus): string {
  if (bonus.when === 'wounded') return 'below half HP';
  if (bonus.when === 'casting') return 'winding up';
  if (bonus.when === 'shielded') return 'shielded';
  return getStatus(bonus.when).name;
}

/** Why the unit cannot use this skill right now (ignoring targets), or null if it can. */
export function skillBlocker(state: CombatState, unit: CombatUnit, skillId: SkillId): string | null {
  if (state.outcome !== 'ongoing') return 'Combat is over';
  if (!unit.skills.includes(skillId)) return 'Skill not on this unit';
  if (!isActive(unit)) return 'Unit is incapacitated';
  const skill = getSkill(skillId);
  if (skill.cost === 'action' && !unit.economy.action) return 'No action left';
  if (skill.cost === 'bonus' && !unit.economy.bonus) return 'No bonus action left';
  const cd = unit.cooldowns[skillId] ?? 0;
  if (cd > 0) return `On cooldown (${cd})`;
  if (skill.slot === 'item' && (unit.charges?.[skillId] ?? 0) <= 0) return 'None left';
  return null;
}

const hasEffect = (skill: SkillDef, type: SkillDef['effects'][number]['type']): boolean => skill.effects.some((e) => e.type === type);

/** Weapons and other damaging enemy-targeted skills can be fired at props (fuel cells, power nodes...). */
export function canTargetProps(skill: SkillDef): boolean {
  return skill.targeting.kind === 'unit' && skill.targeting.who === 'enemy' && hasEffect(skill, 'damage');
}

/** A prop that can still be damaged. */
export function damageablePropAt(map: GridMap, p: Vec): boolean {
  const prop = propAt(map, p);
  return prop !== undefined && prop.hp !== null;
}

/** Why `target` is not a legal target for the skill cast from `from`, or null if it is. */
export function targetBlocker(state: CombatState, unit: CombatUnit, skill: SkillDef, target: Vec, from: Vec = unit.pos): string | null {
  const t = skill.targeting;
  if (t.kind === 'self') return vecEq(target, from) ? null : 'Self-targeted skill';
  if (!inBounds(state.map, target)) return 'Out of bounds';
  if (octile(from, target) > skill.range) return 'Out of range';
  if (skill.requiresSight !== false && !hasLineOfSight(state.map, from, target)) return 'No line of sight';
  const area = t.area;
  if (area && (area.shape === 'cone' || area.shape === 'line') && vecEq(target, from)) return 'Needs a direction';

  if (t.kind === 'tile') {
    if (hasEffect(skill, 'interact')) {
      const prop = propAt(state.map, target);
      if (!prop || !getProp(prop.prop).interaction) return 'Nothing to operate there';
      if (prop.used) return 'Already used';
      return null;
    }
    if (!isWalkable(state.map, target) && tileInfo(state.map, target).blocksSight) return 'Cannot target a wall';
    if (t.corpse && corpsesOn(state, t.area ? areaTiles(state, skill, target, from) : [target]).length === 0) return t.area ? 'No corpse in the area' : 'Needs a corpse';
    if (t.ownSummon) {
      const own = unitAt(state, target);
      if (!own || own.summon?.ownerId !== unit.id || !isActive(own)) return 'Needs one of your summons';
    }
    if (t.requireEmpty) {
      if (!isWalkable(state.map, target)) return 'Tile is not walkable';
      const occupant = unitAt(state, target);
      if (occupant && occupant.id !== unit.id) return 'Tile is occupied';
      if (vecEq(target, from)) return 'Already there';
    }
    return null;
  }

  const occupant = unitAt(state, target);
  if (!occupant) {
    if (canTargetProps(skill) && damageablePropAt(state.map, target)) return null;
    return 'No unit there';
  }
  if (t.who === 'downedAlly') {
    if (areFoes(occupant, unit) || occupant.state !== 'downed') return 'Needs a downed ally';
    return null;
  }
  if (!isActive(occupant)) return 'Target is incapacitated';
  if (t.who === 'enemy' && !areFoes(occupant, unit)) return 'Needs an enemy';
  if (t.who === 'ally' && areFoes(occupant, unit)) return 'Needs an ally';
  if (hasEffect(skill, 'siphon')) {
    const problem = siphonBlocker(occupant);
    if (problem) return problem;
  }
  return null;
}

/** Candidate target tiles for a skill cast from `from` (cheap superset, then filtered). */
export function validTargets(state: CombatState, unit: CombatUnit, skill: SkillDef, from: Vec = unit.pos): Vec[] {
  if (skill.targeting.kind === 'self') return [from];
  const out: Vec[] = [];
  if (skill.targeting.kind === 'unit') {
    for (const u of state.units) {
      if (u.state === 'dead') continue;
      if (targetBlocker(state, unit, skill, u.pos, from) === null) out.push(u.pos);
    }
    if (canTargetProps(skill)) {
      for (const key of Object.keys(state.map.props)) {
        const [x, y] = key.split(',').map(Number) as [number, number];
        const p = { x, y };
        if (targetBlocker(state, unit, skill, p, from) === null) out.push(p);
      }
    }
    return out;
  }
  if (hasEffect(skill, 'interact')) {
    return Object.keys(state.map.props)
      .map((key) => {
        const [x, y] = key.split(',').map(Number) as [number, number];
        return { x, y };
      })
      .filter((p) => targetBlocker(state, unit, skill, p, from) === null);
  }
  const r = Math.ceil(skill.range);
  for (let y = from.y - r; y <= from.y + r; y++) {
    for (let x = from.x - r; x <= from.x + r; x++) {
      const p = { x, y };
      if (targetBlocker(state, unit, skill, p, from) === null) out.push(p);
    }
  }
  return out;
}

function box(map: GridMap, c: Vec, r: number): Vec[] {
  const out: Vec[] = [];
  const ri = Math.ceil(r);
  for (let y = Math.max(0, c.y - ri); y <= Math.min(map.height - 1, c.y + ri); y++) {
    for (let x = Math.max(0, c.x - ri); x <= Math.min(map.width - 1, c.x + ri); x++) out.push({ x, y });
  }
  return out;
}

/** Tiles within `radius` of `center` that the blast can reach (not walls, in sight of the centre). */
export function circleArea(map: GridMap, center: Vec, radius: number): Vec[] {
  return box(map, center, radius).filter(
    (p) => octile(center, p) <= radius && !tileInfo(map, p).blocksSight && hasLineOfSight(map, center, p),
  );
}

/** Tiles covered by the skill's area (or just the target tile). */
export function areaTiles(state: CombatState, skill: SkillDef, target: Vec, from: Vec): Vec[] {
  const area = skill.targeting.area;
  if (!area) return [target];
  const map = state.map;
  const passable = (p: Vec) => inBounds(map, p) && !tileInfo(map, p).blocksSight;

  if (area.shape === 'circle') {
    return circleArea(map, skill.targeting.kind === 'self' ? from : target, area.radius);
  }
  if (area.shape === 'cone') {
    const dir = vecSub(target, from);
    return box(map, from, area.length).filter((p) => {
      if (vecEq(p, from) || !passable(p) || octile(from, p) > area.length) return false;
      if (angleBetween(vecSub(p, from), dir) > Math.PI / 4 + 1e-6) return false;
      return hasLineOfSight(map, from, p);
    });
  }
  // line: extend from `from` through `target` to the full length, stopping at walls.
  const dx = target.x - from.x;
  const dy = target.y - from.y;
  const scale = area.length / Math.max(Math.abs(dx), Math.abs(dy), 1);
  const end = { x: from.x + Math.round(dx * scale), y: from.y + Math.round(dy * scale) };
  const out: Vec[] = [];
  for (const p of line(from, end).slice(1)) {
    if (!passable(p) || octile(from, p) > area.length) break;
    out.push(p);
  }
  return out;
}

/** Units a cast would affect. */
export function affectedUnits(state: CombatState, unit: CombatUnit, skill: SkillDef, target: Vec, from: Vec): CombatUnit[] {
  const t = skill.targeting;
  if (!t.area) {
    if (t.kind === 'self') return [unit];
    if (t.kind === 'tile') return [];
    const occupant = unitAt(state, target);
    return occupant ? [occupant] : [];
  }
  const tiles = new Set(areaTiles(state, skill, target, from).map(vecKey));
  const affects = skill.affects ?? (isHarmful(skill) ? 'enemies' : 'allies');
  return state.units.filter((u) => {
    if (!isActive(u) || !tiles.has(vecKey(u.id === unit.id ? from : u.pos))) return false;
    if (u.id === unit.id && isHarmful(skill)) return false; // never blast yourself
    if (affects === 'enemies') return areFoes(u, unit);
    if (affects === 'allies') return !areFoes(u, unit);
    return true;
  });
}

// ---------------------------------------------------------------------------
// Odds — shared by resolution, AI and UI
// ---------------------------------------------------------------------------

export interface AttackContext {
  bonus: number;
  defense: number;
  /** +1 advantage, -1 disadvantage, 0 neither (they cancel out). */
  advantage: number;
  notes: string[];
}

export function attackContext(
  state: CombatState,
  attacker: CombatUnit,
  target: CombatUnit,
  skill: SkillDef,
  from: Vec = attacker.pos,
): AttackContext {
  const notes: string[] = [];
  const skillAcc = skill.resolution.kind === 'attack' ? (skill.resolution.accuracy ?? 0) : 0;
  let bonus = stat(attacker, 'accuracy') + skillAcc;
  let defense = stat(target, 'defense');

  const elevDiff = elevationAt(state.map, from) - elevationAt(state.map, target.pos);
  if (elevDiff > 0) {
    bonus += 2;
    notes.push('high ground +2');
  } else if (elevDiff < 0) {
    bonus -= 2;
    notes.push('low ground -2');
  }
  const melee = octile(from, target.pos) <= MELEE;
  if (!melee && isBehindCover(state.map, from, target.pos)) {
    defense += 2;
    notes.push('cover +2 DEF');
  }

  let adv = false;
  let dis = false;
  if (hasFlag(target, 'exposed')) {
    adv = true;
    notes.push('target exposed');
  }
  if (hasFlag(target, 'evasive')) {
    dis = true;
    notes.push('target evasive');
  }
  const surface = surfaceAt(state.map, target.pos);
  if (surface && getSurface(surface.surface).obscures) {
    dis = true;
    notes.push('target obscured');
  }
  if (hasFlag(attacker, 'suppressed')) {
    dis = true;
    notes.push('suppressed');
  }
  if (skill.range > MELEE) {
    const threatened = foesOf(state, attacker).some((f) => chebyshev(f.pos, from) <= 1);
    if (threatened) {
      dis = true;
      notes.push('ranged in melee');
    }
  }
  return { bonus, defense, advantage: (adv ? 1 : 0) - (dis ? 1 : 0), notes };
}

/** Probability that an attack hits (nat 20 always hits, nat 1 always misses). */
export function hitChance(ctx: AttackContext): number {
  const need = ctx.defense - ctx.bonus; // d20 roll needed
  const p = Math.min(0.95, Math.max(0.05, (21 - need) / 20));
  if (ctx.advantage > 0) return 1 - (1 - p) * (1 - p);
  if (ctx.advantage < 0) return p * p;
  return p;
}

/** A miss by this much or less (not a natural 1) still grazes: the skill's lowest damage. */
export const GRAZE_MARGIN = 2;

/** Probability that an attack grazes: misses, but by no more than GRAZE_MARGIN. */
export function grazeChance(ctx: AttackContext): number {
  const withGraze = hitChance({ ...ctx, defense: ctx.defense - GRAZE_MARGIN });
  return Math.max(0, withGraze - hitChance(ctx));
}

/** Damage a graze deals with this skill: its first damage effect at its lowest roll (0 if none). */
export function grazeDamage(caster: CombatUnit, skill: SkillDef): number {
  const effect = skill.effects.find((e) => e.type === 'damage');
  if (!effect || effect.type !== 'damage') return 0;
  return Math.max(1, minDice(effect.dice) + (effect.scaling ? stat(caster, 'power') : 0));
}

export function critChance(ctx: AttackContext): number {
  const p = 0.05;
  if (ctx.advantage > 0) return 1 - (1 - p) * (1 - p);
  if (ctx.advantage < 0) return p * p;
  return p;
}

export function saveDC(caster: CombatUnit, skill: SkillDef): number {
  const bonus = skill.resolution.kind === 'save' ? (skill.resolution.dcBonus ?? 0) : 0;
  return 10 + stat(caster, 'power') + bonus;
}

/** Stunned units automatically fail Body and Reflex saves. */
export function autoFailsSave(target: CombatUnit, save: SaveKind): boolean {
  return hasFlag(target, 'stunned') && (save === 'body' || save === 'reflex');
}

/** Probability that the target FAILS its save. */
export function saveFailChance(caster: CombatUnit, target: CombatUnit, skill: SkillDef): number {
  if (skill.resolution.kind !== 'save') return 1;
  if (autoFailsSave(target, skill.resolution.save)) return 1;
  const need = saveDC(caster, skill) - saveBonus(target, skill.resolution.save);
  const success = Math.min(1, Math.max(0, (21 - need) / 20));
  return 1 - success;
}

// ---------------------------------------------------------------------------
// Skill capture (Neural Siphon)
// ---------------------------------------------------------------------------

/** Skills a siphon could rip out of this unit. */
export function capturableSkills(unit: CombatUnit): SkillId[] {
  // A summon is a projection of its caster's skill: nothing to rip out of it.
  if (unit.summon) return [];
  return unit.skills.filter((id) => getSkill(id).capturable);
}

/** Captured skills the crew does not know yet (not archived, not siphoned earlier this fight). */
export function newSkillsOn(state: CombatState, unit: CombatUnit): SkillId[] {
  const known = new Set([...state.archive, ...state.siphoned.map((s) => s.skillId)]);
  return capturableSkills(unit).filter((id) => !known.has(id));
}

/**
 * Skills on `unit` worth a siphon: new patterns, plus the pattern an open Hunt names it
 * for (wanted even when the ship knows it: bringing it home completes the Hunt).
 */
export function wantedSkills(state: CombatState, unit: CombatUnit): SkillId[] {
  const out = newSkillsOn(state, unit);
  const hunt = huntSkill(state, unit);
  if (hunt && !out.includes(hunt)) out.unshift(hunt);
  return out;
}

/** The pattern an open Hunt wants from this unit, if it is a named carrier. */
export function huntSkill(state: CombatState, unit: CombatUnit): SkillId | null {
  const hunt = (state.hunts ?? []).find((h) => h.unitId === unit.id);
  if (!hunt || !capturableSkills(unit).includes(hunt.skillId) || state.siphoned.some((s) => s.skillId === hunt.skillId)) return null;
  return hunt.skillId;
}

/** Below this share of max HP a foe can be siphoned. */
export const SIPHON_HP_THRESHOLD = 0.5;

export interface SiphonCondition {
  label: string;
  met: boolean;
}

/**
 * What a siphon on `target` needs, each marked met or not (shown in tooltips).
 * Range (2 tiles) is checked like any other skill range.
 */
export function siphonConditions(target: CombatUnit): SiphonCondition[] {
  const out: SiphonCondition[] = [
    { label: 'Carries a skill to take', met: capturableSkills(target).length > 0 },
    { label: 'Below half HP', met: target.hp < target.stats.maxHp * SIPHON_HP_THRESHOLD },
  ];
  if (target.tier === 'elite' || target.tier === 'boss') {
    out.push({ label: 'Stunned or Rooted (elites and bosses)', met: hasFlag(target, 'stunned') || hasFlag(target, 'rooted') });
  }
  return out;
}

/** Why `target` cannot be siphoned right now, or null if it can. */
export function siphonBlocker(target: CombatUnit): string | null {
  if (capturableSkills(target).length === 0) return 'No skills to siphon';
  if (target.hp >= target.stats.maxHp * SIPHON_HP_THRESHOLD) return 'Too healthy to siphon: get it below half HP';
  if ((target.tier === 'elite' || target.tier === 'boss') && !hasFlag(target, 'stunned') && !hasFlag(target, 'rooted')) {
    return 'Elites and bosses must be Stunned or Rooted first';
  }
  return null;
}

/** Is someone channelling a siphon on this unit? Returns the caster. */
export function siphonedBy(state: CombatState, target: CombatUnit): CombatUnit | undefined {
  return state.units.find((u) => u.casting?.skillId === 'siphon' && u.casting.targetUnitId === target.id && isActive(u));
}

// ---------------------------------------------------------------------------
// Telegraphs (wind-ups)
// ---------------------------------------------------------------------------

/** Tiles a cast will hit when it resolves (unit-targeted casts follow their target). */
export function castTiles(state: CombatState, caster: CombatUnit): Vec[] {
  const cast = caster.casting;
  if (!cast) return [];
  if (cast.targetUnitId) {
    const target = state.units.find((u) => u.id === cast.targetUnitId);
    if (!target || target.state === 'dead') return [];
    if (!getSkill(cast.skillId).targeting.area) return [target.pos];
    return areaTiles(state, getSkill(cast.skillId), target.pos, cast.from);
  }
  return cast.tiles;
}

/** Tiles threatened by harmful casts of `unit`'s foes (the AI steps out of these). */
export function telegraphedTiles(state: CombatState, unit: CombatUnit): Set<string> {
  const out = new Set<string>();
  for (const foe of foesOf(state, unit)) {
    if (!foe.casting || foe.casting.skillId === 'siphon' || !isHarmful(getSkill(foe.casting.skillId))) continue;
    for (const p of castTiles(state, foe)) out.add(vecKey(p));
  }
  // Falling debris marked by a set-piece rule hurts anyone standing there.
  for (const rs of state.rules ?? []) if (rs.rule.kind === 'debris') for (const p of rs.marked) out.add(vecKey(p));
  return out;
}

/** Would this effect on a casting unit break its cast? */
export function interruptsCast(effect: SkillDef['effects'][number]): boolean {
  if (effect.type === 'push' || effect.type === 'pull' || effect.type === 'swap') return true;
  if (effect.type === 'applyStatus') {
    const flags = getStatus(effect.status).flags ?? [];
    return flags.includes('stunned') || flags.includes('surprised');
  }
  return false;
}

const CAPTURE_PRIORITY: Record<SkillSlot, number> = { elite: 0, weapon: 1, utility: 2, heal: 3, universal: 4, item: 5 };

/** Default pick when the player does not choose: the rarest new skill, else any capturable one. */
export function bestCaptureOption(state: CombatState, target: CombatUnit): SkillId | null {
  const order = (ids: SkillId[]) => [...ids].sort((a, b) => CAPTURE_PRIORITY[getSkill(a).slot] - CAPTURE_PRIORITY[getSkill(b).slot]);
  return huntSkill(state, target) ?? order(newSkillsOn(state, target))[0] ?? order(capturableSkills(target))[0] ?? null;
}
