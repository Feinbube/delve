/**
 * State mutation: applying damage, statuses, forced movement and whole skills.
 * Every change is mirrored by a CombatEvent so clients can animate and log it.
 */
import { getSkill, getStatus, getSurface } from '../content';
import { rollD20, rollDice } from '../dice';
import { vecKey, type Vec } from '../geometry';
import { isWalkable, surfaceAt } from '../grid/map';
import type { DamageType, EffectDef, SkillDef, StatusId } from '../types';
import {
  affectedUnits,
  areaTiles,
  attackContext,
  autoFailsSave,
  isActive,
  predictForcedMove,
  saveBonus,
  saveDC,
  stat,
  unitAt,
} from './queries';
import type { CombatEvent, CombatState, CombatUnit } from './state';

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
): void {
  if (!isActive(target)) return;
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
  const hpLost = Math.min(target.hp, Math.max(0, amount));
  target.hp -= hpLost;
  events.push({ type: 'damaged', unitId: target.id, hpLost, shieldLost, damageType, sourceId });
  if (target.hp <= 0) incapacitate(state, target, sourceId, events);
}

function incapacitate(_state: CombatState, unit: CombatUnit, byId: string | null, events: Events): void {
  unit.hp = 0;
  unit.statuses = [];
  if (unit.faction === 'crew') {
    unit.state = 'downed';
    events.push({ type: 'downed', unitId: unit.id });
  } else {
    unit.state = 'dead';
    events.push({ type: 'killed', unitId: unit.id, byId });
  }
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
}

export function cleanse(target: CombatUnit, events: Events): void {
  const removed = target.statuses.filter((s) => getStatus(s.id).kind === 'debuff');
  target.statuses = target.statuses.filter((s) => getStatus(s.id).kind !== 'debuff');
  for (const s of removed) events.push({ type: 'statusRemoved', unitId: target.id, status: s.id, reason: 'cleansed' });
}

/** Apply the surface under `unit` (on entering a tile or starting a turn there). */
export function applySurfaceAt(state: CombatState, unit: CombatUnit, events: Events): void {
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
  const from = { ...unit.pos };
  const { path, blocked } = predictForcedMove(state, unit, origin, distance, mode);
  for (const step of path) {
    unit.pos = { ...step };
    applySurfaceAt(state, unit, events);
  }
  if (path.length > 0) events.push({ type: 'forcedMove', unitId: unit.id, from, to: { ...unit.pos } });
  if (blocked) dealDamage(state, unit, rollDice(state.rng, '1d6'), 'kinetic', sourceId, events);
}

// ---------------------------------------------------------------------------
// Skill execution
// ---------------------------------------------------------------------------

const PER_CAST = new Set<EffectDef['type']>(['teleport', 'createSurface', 'dash']);

function applyEffectToUnit(
  state: CombatState,
  caster: CombatUnit,
  target: CombatUnit,
  effect: EffectDef,
  origin: Vec,
  opts: { crit: boolean; halved: boolean; negateRiders: boolean },
  events: Events,
): void {
  const scale = (dice: string, scaling?: boolean) =>
    rollDice(state.rng, dice, opts.crit ? 2 : 1) + (scaling ? stat(caster, 'power') : 0);

  switch (effect.type) {
    case 'damage': {
      let amount = scale(effect.dice, effect.scaling);
      if (opts.halved) amount = Math.floor(amount / 2);
      dealDamage(state, target, amount, effect.damageType, caster.id, events);
      return;
    }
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
    case 'siphon': {
      state.siphoned.push({
        by: caster.id,
        templateId: target.sourceId,
        skills: target.skills.filter((id) => getSkill(id).capturable),
      });
      events.push({ type: 'siphoned', unitId: caster.id, targetId: target.id, templateId: target.sourceId });
      target.hp = 0;
      target.state = 'dead';
      target.statuses = [];
      events.push({ type: 'killed', unitId: target.id, byId: caster.id });
      return;
    }
    case 'teleport':
    case 'createSurface':
    case 'dash':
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
    });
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
    applyEffectToUnit(state, caster, target, effect, origin, { crit, halved, negateRiders }, events);
  }
}

/**
 * Execute a validated skill. Order: pay costs -> per-cast effects (teleport, dash) ->
 * per-target resolution (x hits) -> surfaces -> self effects.
 */
export function executeSkill(state: CombatState, caster: CombatUnit, skill: SkillDef, target: Vec, events: Events): void {
  if (skill.cost === 'action') caster.economy.action = false;
  else caster.economy.bonus = false;
  if (skill.cooldown > 0) caster.cooldowns[skill.id] = skill.cooldown;

  const from = { ...caster.pos };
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
    }
  }

  // Area origin for push/pull: circle centre (or the caster for self/cone/line/single target).
  const area = skill.targeting.area;
  const origin = area?.shape === 'circle' && skill.targeting.kind !== 'self' ? target : from;
  const targetsDowned = skill.targeting.kind === 'unit' && skill.targeting.who === 'downedAlly';
  for (const t of affectedUnits(state, caster, skill, target, from)) {
    for (let i = 0; i < (skill.hits ?? 1); i++) {
      if (!targetsDowned && !isActive(t)) break;
      resolveAgainst(state, caster, t, skill, origin, events);
    }
  }

  for (const effect of skill.effects) {
    if (effect.type !== 'createSurface') continue;
    const painted = tiles.filter((p) => isWalkable(state.map, p));
    for (const p of painted) state.map.surfaces[vecKey(p)] = { surface: effect.surface, turnsLeft: effect.duration };
    events.push({ type: 'surfaceCreated', surface: effect.surface, tiles: painted });
    for (const p of painted) {
      const occupant = unitAt(state, p);
      if (occupant && isActive(occupant)) applySurfaceAt(state, occupant, events);
    }
  }

  for (const effect of skill.selfEffects ?? []) {
    applyEffectToUnit(state, caster, caster, effect, from, { crit: false, halved: false, negateRiders: false }, events);
  }
}
