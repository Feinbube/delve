/**
 * Utility AI. Hostiles have no special powers: they pick from the same skills, through
 * the same commands, with the same odds the player sees. The same AI can also drive
 * crew units (auto-battle, balance simulations).
 *
 * Each call returns the next command(s) for the active unit:
 *   1. Score every (standing tile x usable skill x target) plan by expected value.
 *   2. If the best plan is worth it, return [move?, useSkill].
 *   3. Otherwise advance towards the nearest foe (dashing if nothing else to do), then end turn.
 */
import { getEnemy, getProp, getSkill, getStatus, getSummon, getSurface, isSummonId } from '../content';
import { averageDice } from '../dice';
import { chebyshev, DIRS8, MELEE, octile, vecEq, vecKey, type Vec } from '../geometry';
import { isBehindCover } from '../grid/los';
import { propAt, surfaceAt } from '../grid/map';
import { floodFill, pathTo } from '../grid/path';
import { connectedSurface, elementOf } from './environment';
import {
  activeUnit,
  affectedUnits,
  areaTiles,
  areFoes,
  attackContext,
  circleArea,
  critChance,
  foesOf,
  hasFlag,
  hazardPenalty,
  hasStatus,
  hitChance,
  comboOn,
  commandAttack,
  corpsesOn,
  damageBonuses,
  interruptsCast,
  isActive,
  isHarmful,
  movementRange,
  wantedSkills,
  predictForcedMove,
  provokers,
  saveBonus,
  saveFailChance,
  SIPHON_HP_THRESHOLD,
  skillBlocker,
  stat,
  survivesFall,
  targetBlocker,
  telegraphedTiles,
  unitAt,
  validTargets,
} from './queries';
import type { Command, CombatState, CombatUnit } from './state';
import type { BurstDef, DamageType, EffectDef, Element, SkillDef } from '../types';

export interface AiPlan {
  commands: Command[];
  score: number;
  label: string;
}

/** Value of a status on a unit, from the caster's point of view (positive = good for caster). */
const STATUS_VALUE: Record<string, number> = {
  stunned: 12,
  suppressed: 5,
  exposed: 4,
  rooted: 4,
  burning: 4,
  corroded: 5,
  chilled: 3,
  shocked: 4,
  overclocked: 5,
  fortified: 4,
  regenerating: 5,
  bleeding: 4,
  poisoned: 5,
  hexed: 5,
  irradiated: 5,
  weakened: 5,
  blinded: 6,
  slowed: 3,
  marked: 4,
  dazed: 6,
  frozen: 6,
  hasted: 4,
  empowered: 6,
  focused: 5,
  barrier: 5,
  evasive: 6,
  enraged: 5,
};

/** Rough threat of a unit — prioritise healers, elites and damage dealers. */
/**
 * A foe worth keeping alive: it carries a pattern the crew lacks and someone on the
 * caster's side has Neural Siphon slotted. Killing it would throw the pattern away.
 */
/** Cost of risking a capture target's life: more than splash damage on its friends is worth. */
const SPARE_PENALTY = 60;

function wantsCapture(state: CombatState, caster: CombatUnit, target: CombatUnit): boolean {
  // Past round 12 a capture that has not happened is not worth a stalemate.
  if (state.round > 12 || !areFoes(caster, target) || wantedSkills(state, target).length === 0) return false;
  const allies = state.units.filter((u) => isActive(u) && !areFoes(u, caster));
  if (!allies.some((u) => u.skills.includes('siphon'))) return false;
  if (target.tier !== 'elite' && target.tier !== 'boss') return true;
  // Elites and bosses must be held: only spare one if somebody can stun or root it.
  return isHeld(target) || allies.some((u) => u.skills.some((id) => getSkill(id).effects.some(holds)));
}

/** Stunned or rooted (by any status with those flags): an elite can be siphoned. */
function isHeld(unit: CombatUnit): boolean {
  return hasFlag(unit, 'stunned') || hasFlag(unit, 'rooted');
}

function holds(e: SkillDef['effects'][number]): boolean {
  if (e.type !== 'applyStatus') return false;
  const flags = getStatus(e.status).flags ?? [];
  return flags.includes('stunned') || flags.includes('rooted');
}

/**
 * A siphon holder with a capture target in reach (held, if it must be) keeps its bonus
 * action for the siphon instead of spending it on something else.
 */
function captureWindow(state: CombatState, unit: CombatUnit): boolean {
  if (!unit.skills.includes('siphon') || !unit.economy.bonus) return false;
  return foesOf(state, unit).some(
    (f) =>
      wantsCapture(state, unit, f) &&
      ((f.tier !== 'elite' && f.tier !== 'boss') || isHeld(f)) &&
      octile(f.pos, unit.pos) <= unit.economy.movement + 2,
  );
}

function threatOf(unit: CombatUnit): number {
  const tierWeight = { crew: 1.2, minion: 0.7, standard: 1, elite: 1.4, boss: 1.6 }[unit.tier];
  const healer = unit.skills.some((id) => getSkill(id).effects.some((e) => e.type === 'heal' && getSkill(id).slot !== 'universal' && getSkill(id).slot !== 'item'));
  return tierWeight * (healer ? 1.25 : 1);
}

function expectedDamage(
  caster: CombatUnit,
  target: CombatUnit,
  effect: Extract<EffectDef, { type: 'damage' }>,
  critP: number,
): number {
  const combo = comboOn(target, effect);
  // A combo's stun or daze is worth about a hit's worth of damage on top.
  const comboValue = combo ? (combo.bonus ? averageDice(combo.bonus) : 0) + (combo.applies ? 4 : 0) : 0;
  const dice = averageDice(effect.dice) + comboValue + damageBonuses(caster, target, effect).reduce((sum, b) => sum + averageDice(b.dice), 0);
  let dmg = dice * (1 + critP * 0.5) + (effect.scaling ? stat(caster, 'power') : 0);
  const affinity = target.stats.affinities?.[effect.damageType];
  if (affinity === 'immune') return 0;
  if (affinity === 'resist') dmg /= 2;
  if (affinity === 'vulnerable') dmg *= 2;
  if (effect.damageType === 'energy' && target.shield > 0) dmg += Math.min(target.shield, dmg) * 0.5;
  return dmg;
}

/** Expected value of `skill` hitting `target`, for `caster` standing at `from`. */
function valueAgainst(state: CombatState, caster: CombatUnit, target: CombatUnit, skill: SkillDef, from: Vec, origin: Vec): number {
  const foe = areFoes(caster, target);
  let applyP = 1; // chance the main effects land
  let partialP = 0; // chance of a half-damage save
  let critP = 0;
  if (skill.resolution.kind === 'attack') {
    const ctx = attackContext(state, caster, target, skill, from);
    applyP = hitChance(ctx);
    critP = critChance(ctx);
  } else if (skill.resolution.kind === 'save') {
    applyP = saveFailChance(caster, target, skill);
    partialP = skill.resolution.onSave === 'half' ? 1 - applyP : 0;
  }
  const hits = skill.hits ?? 1;

  let value = 0;
  const effectiveHp = target.hp + (target.shield > 0 ? target.shield : 0);
  const capture = wantsCapture(state, caster, target);
  // Breaking a foe's wind-up or siphon channel is worth a lot (Guild Wars interrupts).
  if (foe && target.casting && skill.effects.some(interruptsCast)) {
    const cast = getSkill(target.casting.skillId);
    value += (cast.slot === 'elite' || target.casting.skillId === 'siphon' ? 18 : 10) * applyP;
  }
  for (const effect of skill.effects) {
    switch (effect.type) {
      case 'damage': {
        const dmg = expectedDamage(caster, target, effect, critP) * (applyP + partialP * 0.5) * hits;
        const kills = foe && dmg >= effectiveHp;
        if (capture) {
          // Wear it down for the siphon: no damage once it is weak enough, and no likely kills.
          const onHit = expectedDamage(caster, target, effect, 0) * hits;
          if (target.hp < target.stats.maxHp * SIPHON_HP_THRESHOLD || onHit * 1.5 >= effectiveHp) {
            value -= SPARE_PENALTY;
            break;
          }
        }
        // Dropping a summoner also collapses its summons.
        const killBonus = kills ? 10 + target.hp * 0.5 + packWorth(state, target) : 0;
        value += (foe ? 1 : -1.5) * (Math.min(dmg, effectiveHp) * threatOf(target) + killBonus);
        if (foe && effect.drain) value += Math.min(dmg * effect.drain, caster.stats.maxHp - caster.hp) * 0.8;
        break;
      }
      case 'consume':
        if (foe && hasStatus(target, effect.status)) value -= (STATUS_VALUE[effect.status] ?? 3) * 0.5;
        break;
      case 'strip': {
        const buffs = target.statuses.filter((s) => getStatus(s.id).kind === 'buff').length;
        value += (foe ? 4 : -4) * buffs * applyP;
        break;
      }
      case 'swap':
        value += foe ? 0.5 : -1;
        break;
      case 'heal': {
        if (foe || target.state !== 'active') break;
        const missing = target.stats.maxHp - target.hp;
        const urgency = target.hp < target.stats.maxHp * 0.5 ? 1.4 : 0.8;
        value += Math.min(averageDice(effect.dice) + (effect.scaling ? stat(caster, 'power') : 0), missing) * urgency;
        break;
      }
      case 'shield': {
        if (foe) break;
        const room = target.stats.maxShield - target.shield;
        value += Math.min(averageDice(effect.dice) + (effect.scaling ? stat(caster, 'power') : 0), room) * 0.8;
        break;
      }
      case 'applyStatus': {
        const def = getStatus(effect.status);
        if (hasStatus(target, effect.status)) break;
        const base = STATUS_VALUE[effect.status] ?? 3;
        const good = (def.kind === 'debuff') === foe;
        // A damage tick can finish off a weakened capture target.
        if (capture && def.tick && !def.tick.heal && target.hp < target.stats.maxHp * SIPHON_HP_THRESHOLD) {
          value -= SPARE_PENALTY / 2;
          break;
        }
        value += (good ? 1 : -1) * base * applyP * threatOf(target);
        // Elites and bosses must be held still before they can be siphoned.
        if (capture && holds(effect) && (target.tier === 'elite' || target.tier === 'boss')) {
          value += (target.hp < target.stats.maxHp * SIPHON_HP_THRESHOLD ? 30 : 6) * applyP;
        }
        break;
      }
      case 'cleanse': {
        const debuffs = target.statuses.filter((s) => getStatus(s.id).kind === 'debuff').length;
        if (!foe) value += debuffs * 4;
        break;
      }
      case 'push':
      case 'pull': {
        if (!foe) {
          value -= 2;
          break;
        }
        const landing = predictForcedMove(state, target, origin, effect.distance, effect.type);
        if (capture && (landing.blocked || landing.falls)) {
          value -= SPARE_PENALTY; // a slam into a wall or a drop into space could kill it
          break;
        }
        let gain = 0.25;
        if (landing.falls) gain = survivesFall(target) ? 9 : 15 + target.hp * threatOf(target);
        else if (landing.blocked) gain = 3.5;
        const surface = surfaceAt(state.map, landing.pos);
        if (surface && getSurface(surface.surface).applies) gain += 6;
        value += gain * applyP;
        break;
      }
      case 'revive':
        if (!foe && target.state === 'downed') value += 25;
        break;
      case 'siphon': {
        // A capture is a delayed kill plus a pattern; only new patterns make it worth the channel.
        const fresh = wantedSkills(state, target).length > 0;
        value += (8 + target.hp * threatOf(target)) * 0.6 + (fresh ? 25 : 0);
        break;
      }
      default:
        break;
    }
  }
  return value;
}

// ---------------------------------------------------------------------------
// Environment: what blowing things up and setting things alight is worth
// ---------------------------------------------------------------------------

/** Per-decision memo of environment values (the state does not change while planning). */
interface EnvContext {
  caster: CombatUnit;
  /** Foes the caster's side wants alive for a siphon. */
  spare: Set<string>;
  active: boolean;
  props: Map<string, number>;
  slicks: Map<string, number>;
  /** Tiles foes' wind-ups will hit. */
  danger: Set<string>;
}

function makeEnvContext(state: CombatState, caster: CombatUnit): EnvContext {
  const reactive = Object.values(state.map.surfaces).some((s) => {
    const def = getSurface(s.surface);
    return def.flammable || def.conductive || s.surface === 'fire';
  });
  return {
    caster,
    spare: new Set(foesOf(state, caster).filter((f) => wantsCapture(state, caster, f)).map((f) => f.id)),
    active: reactive || Object.keys(state.map.props).length > 0,
    props: new Map(),
    slicks: new Map(),
    danger: telegraphedTiles(state, caster),
  };
}

/** Value of `dmg` (+ optional status) landing on a unit, from the caster's side. */
function hurtValue(ctx: EnvContext, unit: CombatUnit, dmg: number, status: string | null, statusP: number): number {
  // Blowing up the room around a capture target throws the pattern away.
  if (ctx.spare.has(unit.id) && dmg > 0 && (unit.hp < unit.stats.maxHp * SIPHON_HP_THRESHOLD || dmg * 1.5 >= unit.hp)) return -SPARE_PENALTY;
  const v = Math.min(dmg, unit.hp + unit.shield) * threatOf(unit) + (dmg >= unit.hp ? 8 : 0) + (status ? (STATUS_VALUE[status] ?? 3) * statusP : 0);
  return areFoes(ctx.caster, unit) ? v : -1.5 * v;
}

function propDestroyedBy(prop: { prop: string; hp: number | null }, amount: number, type: DamageType): boolean {
  if (prop.hp === null) return false;
  return (getProp(prop.prop).volatile?.includes(type) ?? false) || amount >= prop.hp;
}

/** Expected value of a burst going off at `center` (including the chains it starts). */
function burstValue(state: CombatState, ctx: EnvContext, burst: BurstDef, center: Vec, seen: Set<string>): number {
  let value = 0;
  const tiles = circleArea(state.map, center, burst.radius);
  for (const p of tiles) {
    const u = unitAt(state, p);
    if (!u || !isActive(u)) continue;
    let fail = 1;
    if (burst.save) fail = 1 - Math.min(1, Math.max(0, (21 - (burst.save.dc - saveBonus(u, burst.save.save))) / 20));
    const dmg = burst.damage ? averageDice(burst.damage.dice) * (fail + (1 - fail) * 0.5) : 0;
    value += hurtValue(ctx, u, dmg, burst.status?.status ?? null, fail);
  }
  if (burst.damage) {
    const avg = averageDice(burst.damage.dice);
    for (const p of tiles) {
      const prop = propAt(state.map, p);
      if (prop && propDestroyedBy(prop, avg, burst.damage.damageType)) value += propValue(state, ctx, p, seen);
    }
  }
  const element: Element | null = burst.element ?? (burst.surface?.surface === 'fire' ? 'thermal' : burst.surface?.surface === 'coolant' ? 'cold' : null);
  if (element) value += elementValue(state, ctx, tiles, element, seen);
  return value;
}

/** Value of destroying the prop at `pos`. */
function propValue(state: CombatState, ctx: EnvContext, pos: Vec, seen: Set<string>): number {
  const key = vecKey(pos);
  if (seen.has(key)) return 0;
  const top = seen.size === 0;
  if (top && ctx.props.has(key)) return ctx.props.get(key)!;
  const prop = propAt(state.map, pos);
  const burst = prop ? getProp(prop.prop).burst : undefined;
  seen.add(key);
  const value = burst ? burstValue(state, ctx, burst, pos, seen) : 0;
  if (top) {
    ctx.props.set(key, value);
    seen.clear();
  }
  return value;
}

/** Value of setting off (thermal/energy) or quenching (cold) the surfaces on these tiles. */
function elementValue(state: CombatState, ctx: EnvContext, tiles: Vec[], element: Element, seen: Set<string>): number {
  if (!ctx.active) return 0;
  const map = state.map;
  if (element === 'cold') {
    let value = 0;
    for (const p of tiles) {
      const u = map.surfaces[vecKey(p)]?.surface === 'fire' ? unitAt(state, p) : undefined;
      if (u && isActive(u)) value += areFoes(ctx.caster, u) ? -2 : 4;
    }
    return value;
  }
  const matches = element === 'thermal' ? (id: string) => getSurface(id).flammable === true : (id: string) => id === 'coolant';
  let value = 0;
  for (const p of tiles) {
    const s = map.surfaces[vecKey(p)];
    if (!s || !matches(s.surface) || seen.has(`s${vecKey(p)}`)) continue;
    const slick = connectedSurface(map, [p], matches);
    for (const t of slick) seen.add(`s${vecKey(t)}`);
    value += slickValue(state, ctx, slick, element, seen);
  }
  return value;
}

function slickValue(state: CombatState, ctx: EnvContext, slick: Vec[], element: Element, seen: Set<string>): number {
  const memoKey = element + slick.map(vecKey).sort()[0];
  const cached = ctx.slicks.get(memoKey);
  if (cached !== undefined) return cached;
  const dmg = element === 'thermal' ? 3.5 : 4.5;
  const status = element === 'thermal' ? 'burning' : 'shocked';
  const type: DamageType = element === 'thermal' ? 'thermal' : 'energy';
  let value = 0;
  for (const p of slick) {
    const u = unitAt(state, p);
    if (u && isActive(u)) value += hurtValue(ctx, u, dmg, status, 1);
  }
  const near = new Set<string>();
  for (const p of slick) {
    for (const d of DIRS8) {
      const n = { x: p.x + d.x, y: p.y + d.y };
      const prop = propAt(state.map, n);
      if (prop && !near.has(vecKey(n)) && propDestroyedBy(prop, dmg, type)) near.add(vecKey(n));
    }
  }
  for (const key of near) {
    const [x, y] = key.split(',').map(Number) as [number, number];
    value += propValue(state, ctx, { x, y }, seen);
  }
  ctx.slicks.set(memoKey, value);
  return value;
}

/** Environmental value of a cast: props destroyed, slicks ignited, pools electrified, valves opened. */
function environmentValue(state: CombatState, ctx: EnvContext, unit: CombatUnit, skill: SkillDef, target: Vec, from: Vec): number {
  if (!ctx.active) return 0;
  let value = 0;
  const tiles = areaTiles(state, skill, target, from);
  const damage = skill.effects.filter((e): e is Extract<EffectDef, { type: 'damage' }> => e.type === 'damage');
  for (const p of tiles) {
    const prop = propAt(state.map, p);
    if (!prop || damage.length === 0) continue;
    const destroyed = damage.some((e) => propDestroyedBy(prop, (averageDice(e.dice) + (e.scaling ? stat(unit, 'power') : 0)) * (skill.hits ?? 1), e.damageType));
    if (destroyed) value += propValue(state, ctx, p, new Set());
  }
  const seen = new Set<string>();
  for (const e of damage) {
    const element = elementOf(e.damageType);
    if (!element) continue;
    // Area attacks touch every tile; single-target hits only what the victim stands in.
    const touched = skill.targeting.area ? tiles : unitAt(state, target) ? [target] : [];
    value += elementValue(state, ctx, touched, element, seen) * (skill.targeting.area ? 1 : 0.7);
  }
  for (const e of skill.effects) {
    if (e.type === 'createSurface') {
      const element = e.surface === 'fire' ? 'thermal' : e.surface === 'coolant' ? 'cold' : null;
      if (element) value += elementValue(state, ctx, tiles, element, seen);
    } else if (e.type === 'interact') {
      const prop = propAt(state.map, target);
      const interaction = prop ? getProp(prop.prop).interaction : undefined;
      if (interaction) value += burstValue(state, ctx, interaction.burst, target, new Set([vecKey(target)])) + interactionSetupValue(state, ctx, interaction.burst, target);
    }
  }
  return value;
}

/** Spilling fuel or coolant has no immediate effect; value it by who ends up standing in it. */
function interactionSetupValue(state: CombatState, ctx: EnvContext, burst: BurstDef, center: Vec): number {
  if (!burst.surface || burst.damage) return 0;
  let value = 0;
  for (const p of circleArea(state.map, center, burst.radius)) {
    const u = unitAt(state, p);
    if (u && isActive(u)) value += areFoes(ctx.caster, u) ? 2.5 : -2;
  }
  return value;
}

/** Positional score of standing on `pos` at the end of an action. */
function positionValue(state: CombatState, unit: CombatUnit, pos: Vec, rangedBias: boolean, danger: Set<string>): number {
  let value = 0;
  if (danger.has(vecKey(pos))) value -= 14;
  const surface = surfaceAt(state.map, pos);
  if (surface && getSurface(surface.surface).applies) value -= 6;
  if (surface && getSurface(surface.surface).obscures) value += 1.5;
  if (surface && getSurface(surface.surface).flammable) value -= 1.5;
  for (const d of DIRS8) {
    const prop = propAt(state.map, { x: pos.x + d.x, y: pos.y + d.y });
    if (prop && getProp(prop.prop).volatile) value -= 1;
  }
  for (const foe of foesOf(state, unit)) {
    const dist = chebyshev(foe.pos, pos);
    if (rangedBias && dist <= 1) value -= 3;
    if (isBehindCover(state.map, foe.pos, pos)) value += 1;
  }
  return value;
}

function isRanged(unit: CombatUnit): boolean {
  const weapons = unit.skills.map(getSkill).filter((s) => s.slot === 'weapon');
  return weapons.length > 0 && weapons.every((s) => s.range > MELEE);
}

function nearestFoeDistance(state: CombatState, unit: CombatUnit, pos: Vec): number {
  return Math.min(Infinity, ...foesOf(state, unit).map((f) => octile(f.pos, pos)));
}

/**
 * Target tiles worth evaluating. Unit-targeted and self skills use every legal target;
 * ground-targeted areas only need tiles that could catch a relevant unit.
 */
function candidateTargets(state: CombatState, unit: CombatUnit, skill: SkillDef, from: Vec, ctx: EnvContext): Vec[] {
  const t = skill.targeting;
  if (t.kind !== 'tile' || !t.area || skill.effects.some((e) => e.type === 'teleport')) {
    return validTargets(state, unit, skill, from);
  }
  const area = t.area;
  const relevant = state.units.filter((u) => isActive(u) && u.id !== unit.id);
  const seen = new Set<string>();
  const out: Vec[] = [];
  const consider = (p: Vec) => {
    const key = vecKey(p);
    if (seen.has(key)) return;
    seen.add(key);
    if (targetBlocker(state, unit, skill, p, from) === null) out.push(p);
  };
  for (const u of relevant) {
    if (area.shape === 'circle') {
      const r = Math.floor(area.radius);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) consider({ x: u.pos.x + dx, y: u.pos.y + dy });
    } else {
      consider(u.pos); // aim cones and lines at units
    }
  }
  if (ctx.active) {
    // Props and reactive surfaces are targets in their own right.
    const keys = [...Object.keys(state.map.props), ...Object.keys(state.map.surfaces)];
    for (const key of keys) {
      const [x, y] = key.split(',').map(Number) as [number, number];
      consider({ x, y });
    }
  }
  return out;
}

/** What a summon on the field is worth: more for tougher summons and more turns left. */
function summonWorth(threat: number): number {
  return 4 + threat * 2.5;
}

/** How much a summon on the field is worth by kind: a called summon, or a risen corpse (its template). */
function summonThreat(u: CombatUnit): number {
  return isSummonId(u.sourceId) ? getSummon(u.sourceId).threat : getEnemy(u.sourceId).threat;
}

/** A live summon's remaining worth. */
function liveWorth(u: CombatUnit): number {
  return summonWorth(summonThreat(u)) * Math.min(u.summon?.turnsLeft ?? 0, 3) / 3;
}

/**
 * Value of the minion skills: raising corpses (worth their template, less any risen that
 * would crumble), commanding the pack (each summon's own strike on the target), spending a
 * summon or a corpse (what it would still have been worth).
 */
function minionValue(state: CombatState, unit: CombatUnit, skill: SkillDef, target: Vec, from: Vec): number {
  let value = 0;
  for (const effect of skill.effects) {
    if (effect.type === 'raise') {
      const corpses = corpsesOn(state, skill.targeting.area ? areaTiles(state, skill, target, from) : [target]);
      if (corpses.length === 0 || foesOf(state, unit).length === 0) continue;
      for (const c of corpses) value += summonWorth(getEnemy(c.sourceId).threat) * 0.5 * Math.min(effect.duration, 3) / 3;
      const mine = state.units.filter((u) => u.summon?.ownerId === unit.id && u.summon.skillId === skill.id && isActive(u));
      for (const u of mine.slice(0, Math.max(0, mine.length + corpses.length - effect.limit))) value -= liveWorth(u) + 1;
    } else if (effect.type === 'command') {
      const foe = unitAt(state, target);
      if (!foe) continue;
      for (const u of state.units) {
        if (u.summon?.ownerId !== unit.id || !isActive(u)) continue;
        const attack = u.skills.map(getSkill).find((s) => commandAttack(s) && (u.cooldowns[s.id] ?? 0) === 0 && targetBlocker(state, u, s, foe.pos) === null);
        if (attack) value += valueAgainst(state, u, foe, attack, u.pos, u.pos);
      }
    } else if (effect.type === 'consumeSummon') {
      const own = unitAt(state, target);
      if (own?.summon) value -= liveWorth(own) + 1;
    } else if (effect.type === 'consumeCorpse') {
      value -= 1;
    }
  }
  return value;
}

/** The live summons `owner` keeps on the field, valued (they collapse if it goes down). */
function packWorth(state: CombatState, owner: CombatUnit): number {
  let worth = 0;
  for (const u of state.units) {
    if (u.summon?.ownerId !== owner.id || !isActive(u)) continue;
    worth += liveWorth(u);
  }
  return worth;
}

/**
 * Value of calling a summon onto `target`: its worth over its turns, less a pack it would
 * replace; melee summons want to land near foes, ranged ones away from them, and rooted
 * ones need foes in reach.
 */
function summonValue(state: CombatState, unit: CombatUnit, skill: SkillDef, effect: Extract<EffectDef, { type: 'summon' }>, target: Vec): number {
  const foes = foesOf(state, unit).filter(isActive);
  if (foes.length === 0) return 0;
  const def = getSummon(effect.summon);
  let value = summonWorth(def.threat) * (effect.count ?? 1) * Math.min(effect.duration, 3) / 3;
  for (const u of state.units) {
    if (u.summon?.ownerId !== unit.id || u.summon.skillId !== skill.id || !isActive(u)) continue;
    value -= summonWorth(def.threat) * Math.min(u.summon.turnsLeft, 3) / 3 + 1;
  }
  const near = Math.min(...foes.map((f) => octile(f.pos, target)));
  const weapons = def.skills.map(getSkill).filter((s) => isHarmful(s));
  const reach = Math.max(0, ...weapons.map((s) => s.range));
  if (def.stats.speed === 0) value *= near <= reach ? 1 : 0.3;
  else if (weapons.length > 0 && reach <= MELEE) value += Math.max(0, 4 - near) * 0.5;
  else value -= foes.filter((f) => chebyshev(f.pos, target) <= 1).length * 1.5;
  return value - hazardPenalty(state, target);
}

function scoreSkillFrom(state: CombatState, unit: CombatUnit, skill: SkillDef, from: Vec, ctx: EnvContext): { target: Vec; value: number } | null {
  let best: { target: Vec; value: number } | null = null;
  const harmful = isHarmful(skill);
  const teleports = skill.effects.some((e) => e.type === 'teleport');
  const surface = skill.effects.find((e) => e.type === 'createSurface');
  const summon = skill.effects.find((e): e is Extract<EffectDef, { type: 'summon' }> => e.type === 'summon');
  const ranged = isRanged(unit);
  for (const target of candidateTargets(state, unit, skill, from, ctx)) {
    let value = 0;
    if (teleports) {
      // Mobility: melee units want to close in, ranged units want a safer spot.
      value += positionValue(state, unit, target, ranged, ctx.danger) - positionValue(state, unit, from, ranged, ctx.danger);
      if (!ranged) value += (nearestFoeDistance(state, unit, from) - nearestFoeDistance(state, unit, target)) * 0.8;
    }
    const origin = skill.targeting.area?.shape === 'circle' && skill.targeting.kind !== 'self' ? target : from;
    for (const t of affectedUnits(state, unit, skill, target, from)) value += valueAgainst(state, unit, t, skill, from, origin);
    value += environmentValue(state, ctx, unit, skill, target, from);
    if (summon) value += summonValue(state, unit, skill, summon, target);
    value += minionValue(state, unit, skill, target, from);
    if (surface?.type === 'createSurface' && getSurface(surface.surface).obscures) {
      // Smoke is worth it when it shelters allies.
      value += affectedUnits(state, unit, { ...skill, affects: 'allies' }, target, from).length * 2;
    }
    // A wind-up lands a turn late and can be interrupted.
    if (skill.windup && skill.id !== 'siphon') value *= 0.8;
    if (value <= 0 || (harmful && value <= 0.5)) continue;
    if (!best || value > best.value) best = { target, value };
  }
  return best;
}

/** Plan the best skill use for the active unit, including a move to a better tile first. */
export function bestSkillPlan(state: CombatState, unit: CombatUnit): AiPlan | null {
  const usable = unit.skills
    .map(getSkill)
    .filter((s) => skillBlocker(state, unit, s.id) === null && s.id !== 'dash');
  if (usable.length === 0) return null;

  const range = movementRange(state, unit);
  const ranged = isRanged(unit);
  const standing: { pos: Vec; cost: number }[] = [];
  for (const node of range.values()) {
    if (node.cost === 0 || !unitAt(state, node.pos)) standing.push({ pos: node.pos, cost: node.cost });
  }

  let best: AiPlan | null = null;
  const ctx = makeEnvContext(state, unit);
  const keepBonus = captureWindow(state, unit);
  for (const spot of standing) {
    const moveCost = spot.cost === 0 ? 0 : spot.cost * 0.15 + provokers(state, unit, pathTo(range, spot.pos) ?? []).length * 4;
    const posValue = positionValue(state, unit, spot.pos, ranged, ctx.danger);
    for (const skill of usable) {
      const scored = scoreSkillFrom(state, unit, skill, spot.pos, ctx);
      if (!scored) continue;
      // Bonus actions are "free" relative to actions: nudge them up so units use both.
      const economyBias = skill.cost !== 'bonus' ? 0 : keepBonus && skill.id !== 'siphon' ? -15 : 0.5;
      const total = scored.value + posValue - moveCost + economyBias;
      if (total > (best?.score ?? 1)) {
        const commands: Command[] = [];
        if (!vecEq(spot.pos, unit.pos)) commands.push({ type: 'move', unitId: unit.id, to: spot.pos });
        commands.push({ type: 'useSkill', unitId: unit.id, skillId: skill.id, target: scored.target });
        best = { commands, score: total, label: `${skill.name}` };
      }
    }
  }
  return best;
}

/** Path distance from every tile to the nearest foe, for the given unit's movement rules. */
function distanceToFoes(state: CombatState, unit: CombatUnit): Map<string, number> {
  const dist = new Map<string, number>();
  for (const foe of foesOf(state, unit)) {
    const field = floodFill(state.map, foe.pos, {
      budget: Infinity,
      canPass: (p) => {
        const o = unitAt(state, p);
        return !o || o.id === unit.id || !areFoes(o, unit) || o.id === foe.id;
      },
    });
    for (const [key, node] of field) dist.set(key, Math.min(dist.get(key) ?? Infinity, node.cost));
  }
  return dist;
}

/** Where to walk when there is nothing to hit: as close to a foe as the path allows. */
function advancePlan(state: CombatState, unit: CombatUnit): Command | null {
  if (unit.economy.movement < 1) return null;
  const dist = distanceToFoes(state, unit);
  const danger = telegraphedTiles(state, unit);
  let best: { pos: Vec; score: number } | null = null;
  for (const node of movementRange(state, unit).values()) {
    if (node.cost > 0 && unitAt(state, node.pos)) continue;
    const d = dist.get(vecKey(node.pos)) ?? Infinity;
    const score = -d + positionValue(state, unit, node.pos, false, danger) * 0.5 - node.cost * 0.01;
    if (!best || score > best.score) best = { pos: node.pos, score };
  }
  if (!best || vecEq(best.pos, unit.pos)) return null;
  return { type: 'move', unitId: unit.id, to: best.pos };
}

/**
 * Decide what the active unit does next. Returns one or more commands to apply in
 * order; call again after applying them (outcomes are random, so re-plan each step).
 */
export function decide(state: CombatState): Command[] {
  const unit = activeUnit(state);
  if (!unit || !isActive(unit) || state.outcome !== 'ongoing') return [];
  const endTurn: Command = { type: 'endTurn', unitId: unit.id };

  const plan = bestSkillPlan(state, unit);
  if (plan) return plan.commands;

  // Nothing worth doing from here. Dash if the foes are out of walking reach.
  const nearestFoe = Math.min(...foesOf(state, unit).map((f) => octile(f.pos, unit.pos)));
  if (unit.economy.action && skillBlocker(state, unit, 'dash') === null && nearestFoe > unit.economy.movement + MELEE) {
    return [{ type: 'useSkill', unitId: unit.id, skillId: 'dash', target: unit.pos }];
  }
  const advance = advancePlan(state, unit);
  const threatened = telegraphedTiles(state, unit).has(vecKey(unit.pos));
  if (advance && (nearestFoe > MELEE || threatened)) return [advance];
  return [endTurn];
}
