/**
 * State mutation: applying damage, statuses, forced movement and whole skills.
 * Every change is mirrored by a CombatEvent so clients can animate and log it.
 */
import { getSkill, getStatus, getSummon, getSurface, type ArtifactEffect } from '../content';
import { rollD20, rollDice } from '../dice';
import { chebyshev, DIRS8, vecKey, type Vec } from '../geometry';
import { hasLineOfSight } from '../grid/los';
import { isWalkable, openDoor, surfaceAt } from '../grid/map';
import type { DamageType, EffectDef, SkillDef, SkillId, StatusId } from '../types';
import { applyElement, damageProp, elementOf, fall, operateProp, paintSurface } from './environment';
import {
  affectedUnits,
  alliesOf,
  areaTiles,
  areFoes,
  artifactOf,
  bearerMeets,
  attackContext,
  autoFailsSave,
  bestCaptureOption,
  damageablePropAt,
  comboOn,
  commandAttack,
  corpsesOn,
  damageBonuses,
  hasLastStand,
  getUnit,
  GRAZE_MARGIN,
  grazeDamage,
  isActive,
  newSkillsOn,
  predictForcedMove,
  saveBonus,
  saveDC,
  stat,
  targetBlocker,
  unitAt,
} from './queries';
import type { CombatEvent, CombatState, CombatUnit, InterruptReason, UnitId } from './state';

type Events = CombatEvent[];

// ---------------------------------------------------------------------------
// Primitive effects
// ---------------------------------------------------------------------------

export function dealDamage(
  state: CombatState,
  target: CombatUnit,
  rawAmount: number,
  damageType: DamageType,
  sourceId: string | null,
  events: Events,
): number {
  if (!isActive(target)) return 0;
  let amount = rawAmount;
  const affinity = target.stats.affinities?.[damageType];
  if (affinity === 'immune') amount = 0;
  else if (affinity === 'resist') amount = Math.floor(amount / 2);
  else if (affinity === 'vulnerable') amount *= 2;

  let shieldLost = 0;
  if (damageType !== 'toxic' && damageType !== 'psionic' && target.shield > 0 && amount > 0) {
    // Energy damage is twice as effective against shields.
    const mult = damageType === 'energy' ? 2 : 1;
    shieldLost = Math.min(target.shield, amount * mult);
    target.shield -= shieldLost;
    amount -= Math.ceil(shieldLost / mult);
  }
  let hpLost = Math.min(target.hp, Math.max(0, amount));
  const lastStand = hpLost > 0 && hpLost >= target.hp && hasLastStand(target);
  if (lastStand) hpLost = target.hp - 1;
  target.hp -= hpLost;
  events.push({ type: 'damaged', unitId: target.id, hpLost, shieldLost, damageType, sourceId });
  if (lastStand) {
    target.lastStandUsed = true;
    events.push({ type: 'artifactTriggered', unitId: target.id, artifactId: target.artifact! });
  }
  if (target.hp <= 0) incapacitate(state, target, sourceId, events);
  // Fire and current spread through what the target is standing in.
  const element = elementOf(damageType);
  if (element && rawAmount > 0) applyElement(state, [target.pos], element, sourceId, events);
  return hpLost;
}

/** Break a wind-up or siphon channel in progress. */
export function interruptCast(unit: CombatUnit, reason: InterruptReason, events: Events): void {
  if (!unit.casting) return;
  events.push({ type: 'interrupted', unitId: unit.id, skillId: unit.casting.skillId, reason });
  unit.casting = null;
}

function incapacitate(state: CombatState, unit: CombatUnit, byId: string | null, events: Events): void {
  interruptCast(unit, 'downed', events);
  unit.hp = 0;
  unit.statuses = [];
  // Crew go down and can be raised; hostiles and every summon are destroyed.
  if (unit.faction === 'crew' && !unit.summon) {
    unit.state = 'downed';
    events.push({ type: 'downed', unitId: unit.id });
  } else {
    unit.state = 'dead';
    events.push({ type: 'killed', unitId: unit.id, byId });
  }
  // Summons collapse with their caster.
  for (const u of state.units) if (u.summon?.ownerId === unit.id && u.state !== 'dead') dismissSummon(u, 'ownerDown', events);
  // On-kill artifacts (summons are not trophies).
  const killer = byId ? state.units.find((u) => u.id === byId) : undefined;
  if (killer && !unit.summon && areFoes(killer, unit) && isActive(killer)) fireArtifact(state, killer, 'kill', events);
}

// ---------------------------------------------------------------------------
// Artifacts
// ---------------------------------------------------------------------------

/** Fire the bearer's artifact triggers of this kind (fight start, turn start, kill, crit). */
export function fireArtifact(state: CombatState, unit: CombatUnit, on: 'fightStart' | 'turnStart' | 'kill' | 'crit', events: Events): void {
  const artifact = artifactOf(unit);
  if (!artifact || !isActive(unit)) return;
  for (const t of artifact.triggers) {
    if (t.on !== on) continue;
    if (t.on === 'turnStart' && t.when && !bearerMeets(unit, t.when)) continue;
    if (!('effect' in t)) continue;
    events.push({ type: 'artifactTriggered', unitId: unit.id, artifactId: artifact.id });
    applyArtifactEffect(state, unit, t.effect, events);
  }
}

function applyArtifactEffect(state: CombatState, unit: CombatUnit, effect: ArtifactEffect, events: Events): void {
  if (effect.type === 'heal') {
    heal(unit, rollDice(state.rng, effect.dice), events);
    return;
  }
  const radius = effect.allies;
  const targets = radius === undefined ? [unit] : [unit, ...alliesOf(state, unit).filter((a) => a.id !== unit.id && isActive(a) && chebyshev(a.pos, unit.pos) <= radius)];
  for (const t of targets) applyStatus(t, effect.status, effect.duration, unit.id, events);
}

// ---------------------------------------------------------------------------
// Summons
// ---------------------------------------------------------------------------

/** Take a summon off the field (it stays in `units` as dead, so ids never repeat). */
export function dismissSummon(unit: CombatUnit, reason: 'expired' | 'ownerDown' | 'replaced' | 'spent', events: Events): void {
  interruptCast(unit, 'downed', events);
  unit.state = 'dead';
  unit.statuses = [];
  events.push({ type: 'unsummoned', unitId: unit.id, reason });
}

/** Free tiles for a pack: the target first, then outward rings around it (deterministic). */
function summonTiles(state: CombatState, target: Vec, count: number): Vec[] {
  const free = (p: Vec) => isWalkable(state.map, p) && !state.units.some((u) => u.state !== 'dead' && u.pos.x === p.x && u.pos.y === p.y);
  const out: Vec[] = [];
  const seen = new Set<string>();
  let frontier: Vec[] = [target];
  for (let ring = 0; ring <= 2 && out.length < count; ring++) {
    const next: Vec[] = [];
    for (const p of frontier) {
      const key = vecKey(p);
      if (seen.has(key)) continue;
      seen.add(key);
      if (free(p) && hasLineOfSight(state.map, target, p) && out.length < count) out.push(p);
      for (const d of DIRS8) next.push({ x: p.x + d.x, y: p.y + d.y });
    }
    frontier = next.filter((p) => chebyshev(p, target) === ring + 1);
  }
  return out;
}

/**
 * Call a skill's summons onto the field. They join the caster's side, take their turns
 * right after the caster, and replace any pack the caster called with this skill before.
 */
export function summonUnits(state: CombatState, caster: CombatUnit, skill: SkillDef, effect: Extract<EffectDef, { type: 'summon' }>, target: Vec, events: Events): UnitId[] {
  for (const u of state.units) {
    if (u.summon?.ownerId === caster.id && u.summon.skillId === skill.id && u.state !== 'dead') dismissSummon(u, 'replaced', events);
  }
  const def = getSummon(effect.summon);
  const turns = effect.duration + (caster.summonTurns ?? 0);
  const ids: UnitId[] = [];
  let at = state.order.indexOf(caster.id) + 1;
  for (const pos of summonTiles(state, target, effect.count ?? 1)) {
    const id = `${caster.id}~${def.id}~${state.units.length}`;
    const unit: CombatUnit = {
      id,
      name: def.name,
      faction: caster.faction,
      sourceId: def.id,
      tier: 'minion',
      glyph: def.glyph,
      pos: { ...pos },
      hp: def.stats.maxHp,
      shield: def.stats.maxShield,
      stats: structuredClone(def.stats),
      skills: [...def.skills, ...(def.stats.speed > 0 ? ['dash'] : [])],
      echo: null,
      casting: null,
      cooldowns: {},
      statuses: [],
      state: 'active',
      economy: { action: false, bonus: false, reaction: true, movement: 0 },
      summon: { ownerId: caster.id, skillId: skill.id, turnsLeft: turns },
    };
    state.units.push(unit);
    state.order.splice(at, 0, id);
    if (at <= state.turnIndex) state.turnIndex += 1;
    at += 1;
    ids.push(id);
    events.push({ type: 'summoned', unitId: id, ownerId: caster.id, summonId: def.id, pos: { ...pos }, turns });
    applySurfaceAt(state, unit, events);
  }
  return ids;
}

/** Skills a risen corpse keeps: its own, minus elites, items, captures and anything that calls more bodies. */
function risenSkills(corpse: CombatUnit): SkillId[] {
  const keep = corpse.skills.filter((id) => {
    const s = getSkill(id);
    if (s.slot === 'universal' || s.slot === 'item' || s.slot === 'elite') return false;
    return !s.effects.some((e) => e.type === 'summon' || e.type === 'siphon' || e.type === 'raise');
  });
  return [...keep, ...(corpse.stats.speed > 0 ? ['dash'] : [])];
}

/**
 * Raise every unused corpse on `tiles` for the caster: each rises on (or beside) its body
 * at half its HP with its own skills, takes its turns right after the caster, and counts
 * as one of the caster's summons. Past the skill's limit, the oldest risen crumble.
 */
export function raiseCorpses(state: CombatState, caster: CombatUnit, skill: SkillDef, effect: Extract<EffectDef, { type: 'raise' }>, tiles: Vec[], events: Events): UnitId[] {
  const ids: UnitId[] = [];
  const turns = effect.duration + (caster.summonTurns ?? 0);
  let at = state.order.indexOf(caster.id) + 1;
  for (const corpse of corpsesOn(state, tiles)) {
    const mine = state.units.filter((u) => u.summon?.ownerId === caster.id && u.summon.skillId === skill.id && u.state !== 'dead');
    for (let i = 0; i <= mine.length - effect.limit; i++) dismissSummon(mine[i]!, 'replaced', events);
    const pos = summonTiles(state, corpse.pos, 1)[0];
    if (!pos) continue;
    corpse.spent = true;
    const maxHp = Math.ceil(corpse.stats.maxHp / 2);
    const id = `${caster.id}~risen~${state.units.length}`;
    const unit: CombatUnit = {
      id,
      name: `Risen ${corpse.name}`,
      faction: caster.faction,
      sourceId: corpse.sourceId,
      tier: 'minion',
      glyph: corpse.glyph,
      pos: { ...pos },
      hp: maxHp,
      shield: 0,
      stats: { ...structuredClone(corpse.stats), maxHp, maxShield: 0 },
      skills: risenSkills(corpse),
      echo: null,
      casting: null,
      cooldowns: {},
      statuses: [],
      state: 'active',
      economy: { action: false, bonus: false, reaction: true, movement: 0 },
      summon: { ownerId: caster.id, skillId: skill.id, turnsLeft: turns },
    };
    state.units.push(unit);
    state.order.splice(at, 0, id);
    if (at <= state.turnIndex) state.turnIndex += 1;
    at += 1;
    ids.push(id);
    events.push({ type: 'raised', unitId: id, corpseId: corpse.id, ownerId: caster.id, pos: { ...pos }, turns });
    applySurfaceAt(state, unit, events);
  }
  return ids;
}

/**
 * A pack command: each of the caster's summons that can strike the unit on `target` from
 * where it stands does so now with its first ready attack. Costs the summons nothing.
 */
export function commandSummons(state: CombatState, caster: CombatUnit, target: Vec, events: Events): void {
  for (const u of [...state.units]) {
    if (u.summon?.ownerId !== caster.id || !isActive(u)) continue;
    const foe = unitAt(state, target);
    if (!foe || !isActive(foe) || !areFoes(foe, u)) return;
    const attack = u.skills.map(getSkill).find((s) => commandAttack(s) && (u.cooldowns[s.id] ?? 0) === 0 && targetBlocker(state, u, s, foe.pos) === null);
    if (attack) resolveSkill(state, u, attack, { ...foe.pos }, { ...u.pos }, events);
  }
}

/** End of a summon's own turn (or a skipped one): count down, and leave when time is up. */
export function tickSummon(unit: CombatUnit, events: Events): void {
  if (!unit.summon || unit.state === 'dead') return;
  unit.summon.turnsLeft -= 1;
  if (unit.summon.turnsLeft <= 0) dismissSummon(unit, 'expired', events);
}

export function heal(target: CombatUnit, amount: number, events: Events): void {
  if (!isActive(target)) return;
  const healed = Math.min(amount, target.stats.maxHp - target.hp);
  target.hp += healed;
  events.push({ type: 'healed', unitId: target.id, amount: healed });
}

export function restoreShield(target: CombatUnit, amount: number, events: Events): void {
  if (!isActive(target)) return;
  const gained = Math.min(amount, Math.max(0, target.stats.maxShield - target.shield));
  target.shield += gained;
  events.push({ type: 'shielded', unitId: target.id, amount: gained });
}

export function applyStatus(target: CombatUnit, status: StatusId, turns: number, sourceId: string | null, events: Events): void {
  if (!isActive(target)) return;
  const existing = target.statuses.find((s) => s.id === status);
  if (existing) existing.turnsLeft = Math.max(existing.turnsLeft, turns);
  else target.statuses.push({ id: status, turnsLeft: turns, sourceId });
  events.push({ type: 'statusApplied', unitId: target.id, status, turns });
  const flags = getStatus(status).flags ?? [];
  if (flags.includes('stunned') || flags.includes('surprised')) interruptCast(target, 'stunned', events);
}

export function cleanse(target: CombatUnit, events: Events): void {
  removeStatuses(target, (id) => getStatus(id).kind === 'debuff', 'cleansed', events);
}

/** Strip every buff (enemy-side dispel). */
export function strip(target: CombatUnit, events: Events): void {
  removeStatuses(target, (id) => getStatus(id).kind === 'buff', 'stripped', events);
}

function removeStatuses(target: CombatUnit, match: (id: StatusId) => boolean, reason: 'cleansed' | 'stripped' | 'consumed', events: Events): void {
  const removed = target.statuses.filter((s) => match(s.id));
  target.statuses = target.statuses.filter((s) => !match(s.id));
  for (const s of removed) events.push({ type: 'statusRemoved', unitId: target.id, status: s.id, reason });
}

/** Caster and target trade places (no opportunity attacks; breaks the target's wind-up). */
function swapPlaces(state: CombatState, caster: CombatUnit, target: CombatUnit, events: Events): void {
  if (target.id === caster.id || !isActive(target)) return;
  if (areFoes(caster, target)) interruptCast(target, 'moved', events);
  const a = { ...caster.pos };
  const b = { ...target.pos };
  caster.pos = { ...b };
  target.pos = { ...a };
  events.push({ type: 'teleported', unitId: caster.id, from: a, to: { ...b } });
  events.push({ type: 'teleported', unitId: target.id, from: b, to: { ...a } });
  applySurfaceAt(state, caster, events);
  applySurfaceAt(state, target, events);
}

/**
 * Entering a tile (or starting a turn there): a closed door on it opens, and the surface
 * under `unit` applies.
 */
export function applySurfaceAt(state: CombatState, unit: CombatUnit, events: Events): void {
  if (openDoor(state.map, unit.pos)) events.push({ type: 'doorOpened', pos: { ...unit.pos } });
  const surface = surfaceAt(state.map, unit.pos);
  if (!surface) return;
  const def = getSurface(surface.surface);
  if (def.applies) applyStatus(unit, def.applies.status, def.applies.duration, null, events);
}

/**
 * Push (away from origin) or pull (towards origin). Blocked pushes slam the target
 * into the obstacle for 1d6 kinetic. Forced movement never provokes reactions.
 */
export function forcedMove(
  state: CombatState,
  unit: CombatUnit,
  origin: Vec,
  distance: number,
  mode: 'push' | 'pull',
  sourceId: string | null,
  events: Events,
): void {
  if (!isActive(unit)) return;
  interruptCast(unit, 'moved', events);
  const from = { ...unit.pos };
  const { path, blocked, falls } = predictForcedMove(state, unit, origin, distance, mode);
  const steps = falls ? path.slice(0, -1) : path;
  for (const step of steps) {
    unit.pos = { ...step };
    applySurfaceAt(state, unit, events);
  }
  if (steps.length > 0) events.push({ type: 'forcedMove', unitId: unit.id, from, to: { ...unit.pos } });
  if (falls && isActive(unit)) fall(state, unit, path[path.length - 1]!, sourceId, events);
  if (blocked) dealDamage(state, unit, rollDice(state.rng, '1d6'), 'kinetic', sourceId, events);
}

// ---------------------------------------------------------------------------
// Neural Siphon
// ---------------------------------------------------------------------------

/**
 * The end of a siphon channel that was not interrupted: certain success. The target
 * dies, the pattern is recorded for the haul, and the siphoner can use the skill for
 * the rest of the fight (its "echo").
 */
export function completeSiphon(state: CombatState, caster: CombatUnit, target: CombatUnit, option: SkillId | undefined, events: Events): void {
  const skillId = option ?? bestCaptureOption(state, target);
  if (!skillId) return;
  const isNew = newSkillsOn(state, target).includes(skillId);
  state.siphoned.push({ by: caster.id, templateId: target.sourceId, skillId, isNew });
  events.push({ type: 'siphoned', unitId: caster.id, targetId: target.id, templateId: target.sourceId, skillId, isNew });
  interruptCast(target, 'downed', events);
  target.hp = 0;
  target.state = 'dead';
  target.statuses = [];
  events.push({ type: 'killed', unitId: target.id, byId: caster.id });

  if (!caster.skills.includes(skillId)) {
    const replaced = caster.echo;
    if (replaced) caster.skills = caster.skills.filter((id) => id !== replaced);
    caster.skills.push(skillId);
    caster.echo = skillId;
    caster.cooldowns[skillId] = 0;
    events.push({ type: 'echoGained', unitId: caster.id, skillId, replaced });
  }
}

// ---------------------------------------------------------------------------
// Wind-ups
// ---------------------------------------------------------------------------

function startCast(state: CombatState, caster: CombatUnit, skill: SkillDef, target: Vec, events: Events, option?: SkillId): void {
  const from = { ...caster.pos };
  const occupant = skill.targeting.kind === 'unit' ? unitAt(state, target) : undefined;
  const tiles = areaTiles(state, skill, target, from);
  caster.casting = { skillId: skill.id, target: { ...target }, targetUnitId: occupant?.id ?? null, tiles, from, ...(option ? { option } : {}) };
  events.push({ type: 'windup', unitId: caster.id, skillId: skill.id, target: { ...target }, targetUnitId: occupant?.id ?? null, tiles });
  // The siphon tether holds the target in place for the channel.
  if (occupant && skill.effects.some((e) => e.type === 'siphon')) applyStatus(occupant, 'rooted', 1, caster.id, events);
}

/**
 * Resolve the caster's wind-up at the start of its turn. Unit-targeted casts follow the
 * target and fizzle if it died or left line of sight.
 */
export function resolveCast(state: CombatState, caster: CombatUnit, events: Events): void {
  const cast = caster.casting;
  if (!cast || !isActive(caster)) return;
  const skill = getSkill(cast.skillId);
  let target = cast.target;
  let targetUnit: CombatUnit | undefined;
  if (cast.targetUnitId) {
    targetUnit = getUnit(state, cast.targetUnitId);
    if (!isActive(targetUnit) || !hasLineOfSight(state.map, caster.pos, targetUnit.pos)) {
      interruptCast(caster, 'targetLost', events);
      return;
    }
    target = targetUnit.pos;
  }
  caster.casting = null;
  if (targetUnit && skill.effects.some((e) => e.type === 'siphon')) {
    events.push({ type: 'skillUsed', unitId: caster.id, skillId: skill.id, target: { ...target }, tiles: [{ ...target }] });
    completeSiphon(state, caster, targetUnit, cast.option, events);
    return;
  }
  resolveSkill(state, caster, skill, { ...target }, cast.from, events, cast.option);
}

// ---------------------------------------------------------------------------
// Skill execution
// ---------------------------------------------------------------------------

const PER_CAST = new Set<EffectDef['type']>(['teleport', 'createSurface', 'dash', 'interact', 'summon', 'command', 'raise', 'consumeCorpse', 'consumeSummon']);

interface EffectOptions {
  crit: boolean;
  halved: boolean;
  negateRiders: boolean;
  /** Neural Siphon: the skill to capture. */
  option?: SkillId;
}

function applyEffectToUnit(
  state: CombatState,
  caster: CombatUnit,
  target: CombatUnit,
  effect: EffectDef,
  origin: Vec,
  opts: EffectOptions,
  events: Events,
): void {
  const scale = (dice: string, scaling?: boolean) =>
    rollDice(state.rng, dice, opts.crit ? 2 : 1) + (scaling ? stat(caster, 'power') : 0);

  switch (effect.type) {
    case 'damage': {
      let amount = scale(effect.dice, effect.scaling);
      for (const bonus of damageBonuses(caster, target, effect)) amount += rollDice(state.rng, bonus.dice, opts.crit ? 2 : 1);
      const combo = comboOn(target, effect);
      if (combo) {
        if (combo.bonus) amount += rollDice(state.rng, combo.bonus, opts.crit ? 2 : 1);
        events.push({ type: 'combo', unitId: target.id, combo: combo.id, sourceId: caster.id });
        removeStatuses(target, (id) => id === combo.status, 'consumed', events);
      }
      if (opts.halved) amount = Math.floor(amount / 2);
      const lost = dealDamage(state, target, amount, effect.damageType, caster.id, events);
      if (combo?.applies && isActive(target)) applyStatus(target, combo.applies.status, combo.applies.duration, caster.id, events);
      if (effect.drain && lost > 0 && isActive(caster)) heal(caster, Math.max(1, Math.floor(lost * effect.drain)), events);
      return;
    }
    case 'consume':
      removeStatuses(target, (id) => id === effect.status, 'consumed', events);
      return;
    case 'strip':
      if (!opts.negateRiders) strip(target, events);
      return;
    case 'swap':
      if (!opts.negateRiders) swapPlaces(state, caster, target, events);
      return;
    case 'heal':
      heal(target, scale(effect.dice, effect.scaling), events);
      return;
    case 'shield':
      restoreShield(target, scale(effect.dice, effect.scaling), events);
      return;
    case 'applyStatus':
      if (!opts.negateRiders) applyStatus(target, effect.status, effect.duration, caster.id, events);
      return;
    case 'cleanse':
      cleanse(target, events);
      return;
    case 'push':
    case 'pull':
      if (!opts.negateRiders) forcedMove(state, target, origin, effect.distance, effect.type, caster.id, events);
      return;
    case 'revive':
      if (target.state === 'downed') {
        target.state = 'active';
        target.hp = Math.max(1, rollDice(state.rng, effect.dice));
        events.push({ type: 'revived', unitId: target.id, hp: target.hp });
      }
      return;
    case 'siphon':
      completeSiphon(state, caster, target, opts.option, events);
      return;
    case 'teleport':
    case 'createSurface':
    case 'dash':
    case 'interact':
    case 'summon':
    case 'command':
    case 'raise':
    case 'consumeCorpse':
    case 'consumeSummon':
      return; // per-cast, handled in executeSkill
  }
}

/** Roll the skill's resolution against one target and apply its effects. */
export function resolveAgainst(
  state: CombatState,
  caster: CombatUnit,
  target: CombatUnit,
  skill: SkillDef,
  origin: Vec,
  events: Events,
  option?: SkillId,
): void {
  const effects = skill.effects.filter((e) => !PER_CAST.has(e.type));
  const res = skill.resolution;
  let crit = false;
  let halved = false;
  let negateRiders = false;

  if (res.kind === 'attack') {
    const ctx = attackContext(state, caster, target, skill);
    const rolls = [rollD20(state.rng)];
    if (ctx.advantage !== 0) rolls.push(rollD20(state.rng));
    const natural = ctx.advantage > 0 ? Math.max(...rolls) : ctx.advantage < 0 ? Math.min(...rolls) : rolls[0]!;
    const total = natural + ctx.bonus;
    crit = natural === 20;
    const hit = crit || (natural !== 1 && total >= ctx.defense);
    const graze = !hit && natural !== 1 && total >= ctx.defense - GRAZE_MARGIN && grazeDamage(caster, skill) > 0;
    events.push({
      type: 'attackRoll',
      attackerId: caster.id,
      targetId: target.id,
      skillId: skill.id,
      rolls,
      natural,
      total,
      defense: ctx.defense,
      advantage: ctx.advantage,
      hit,
      crit,
      ...(graze ? { graze: true } : {}),
    });
    if (graze) {
      const effect = skill.effects.find((e) => e.type === 'damage');
      if (effect?.type === 'damage') dealDamage(state, target, grazeDamage(caster, skill), effect.damageType, caster.id, events);
    }
    if (!hit) return;
  } else if (res.kind === 'save') {
    const dc = saveDC(caster, skill);
    const natural = rollD20(state.rng);
    const total = natural + saveBonus(target, res.save);
    const success = !autoFailsSave(target, res.save) && total >= dc;
    events.push({ type: 'saveRoll', targetId: target.id, skillId: skill.id, save: res.save, natural, total, dc, success });
    if (success) {
      if (res.onSave === 'negate') return;
      halved = true;
      negateRiders = true;
    }
  }

  for (const effect of effects) {
    if (!isActive(target) && effect.type !== 'revive') break;
    applyEffectToUnit(state, caster, target, effect, origin, { crit, halved, negateRiders, option }, events);
  }
  if (crit) fireArtifact(state, caster, 'crit', events);
}

/**
 * Execute a validated skill: pay its costs, then resolve it now, or start its wind-up.
 */
export function executeSkill(state: CombatState, caster: CombatUnit, skill: SkillDef, target: Vec, events: Events, option?: SkillId): void {
  if (skill.cost === 'action') caster.economy.action = false;
  else caster.economy.bonus = false;
  if (skill.cooldown > 0) caster.cooldowns[skill.id] = skill.cooldown;
  if (skill.slot === 'item' && caster.charges) caster.charges[skill.id] = Math.max(0, (caster.charges[skill.id] ?? 0) - 1);
  if (skill.windup) startCast(state, caster, skill, target, events, option);
  else resolveSkill(state, caster, skill, target, { ...caster.pos }, events, option);
}

/**
 * Resolve a skill cast from `from`. Order: per-cast effects (teleport, dash, interact) ->
 * per-target resolution (x hits) -> props in the area -> surfaces -> elements (area
 * thermal/energy damage ignites slicks, electrifies pools) -> self effects.
 */
function resolveSkill(state: CombatState, caster: CombatUnit, skill: SkillDef, target: Vec, from: Vec, events: Events, option?: SkillId): void {
  const tiles = areaTiles(state, skill, target, from);
  events.push({ type: 'skillUsed', unitId: caster.id, skillId: skill.id, target: { ...target }, tiles });

  for (const effect of skill.effects) {
    if (effect.type === 'teleport') {
      caster.pos = { ...target };
      events.push({ type: 'teleported', unitId: caster.id, from, to: { ...target } });
      applySurfaceAt(state, caster, events);
    } else if (effect.type === 'dash') {
      const extra = stat(caster, 'speed');
      caster.economy.movement += extra;
      events.push({ type: 'dashed', unitId: caster.id, movement: extra });
    } else if (effect.type === 'interact') {
      operateProp(state, caster, target, events);
    } else if (effect.type === 'summon') {
      summonUnits(state, caster, skill, effect, target, events);
    } else if (effect.type === 'raise') {
      raiseCorpses(state, caster, skill, effect, skill.targeting.area ? tiles : [target], events);
    } else if (effect.type === 'consumeCorpse') {
      const corpse = corpsesOn(state, [target])[0];
      if (corpse) {
        corpse.spent = true;
        events.push({ type: 'corpseSpent', corpseId: corpse.id, pos: { ...corpse.pos } });
      }
    } else if (effect.type === 'consumeSummon') {
      const own = unitAt(state, target);
      if (own?.summon?.ownerId === caster.id && isActive(own)) dismissSummon(own, 'spent', events);
    }
  }

  // Area origin for push/pull: circle centre (or the caster for self/cone/line/single target).
  const area = skill.targeting.area;
  const origin = area?.shape === 'circle' && skill.targeting.kind !== 'self' ? target : from;
  const targetsDowned = skill.targeting.kind === 'unit' && skill.targeting.who === 'downedAlly';
  for (const t of affectedUnits(state, caster, skill, target, from)) {
    for (let i = 0; i < (skill.hits ?? 1); i++) {
      if (!targetsDowned && !isActive(t)) break;
      resolveAgainst(state, caster, t, skill, origin, events, option);
    }
  }

  // Props caught by the attack. They never dodge or save.
  const damage = skill.effects.filter((e): e is Extract<EffectDef, { type: 'damage' }> => e.type === 'damage');
  for (const p of tiles) {
    if (damage.length === 0 || !damageablePropAt(state.map, p)) continue;
    for (let i = 0; i < (skill.hits ?? 1); i++) {
      for (const e of damage) {
        const amount = rollDice(state.rng, e.dice) + (e.scaling ? stat(caster, 'power') : 0);
        damageProp(state, p, amount, e.damageType, caster.id, events);
      }
    }
  }

  for (const effect of skill.effects) {
    if (effect.type === 'createSurface') paintSurface(state, tiles, effect.surface, effect.duration, caster.id, events);
  }

  if (area) {
    for (const e of damage) {
      const element = elementOf(e.damageType);
      if (element) applyElement(state, tiles, element, caster.id, events);
    }
  }

  for (const effect of skill.selfEffects ?? []) {
    applyEffectToUnit(state, caster, caster, effect, from, { crit: false, halved: false, negateRiders: false }, events);
  }

  if (skill.effects.some((e) => e.type === 'command') && isActive(caster)) commandSummons(state, caster, target, events);
}
