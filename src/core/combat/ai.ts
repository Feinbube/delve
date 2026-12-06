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
import { getSkill, getStatus, getSurface } from '../content';
import { averageDice } from '../dice';
import { chebyshev, MELEE, octile, vecEq, vecKey, type Vec } from '../geometry';
import { isBehindCover } from '../grid/los';
import { surfaceAt } from '../grid/map';
import { floodFill, pathTo } from '../grid/path';
import {
  activeUnit,
  affectedUnits,
  areFoes,
  attackContext,
  critChance,
  foesOf,
  hasStatus,
  hitChance,
  isActive,
  isHarmful,
  movementRange,
  predictForcedMove,
  provokers,
  saveFailChance,
  skillBlocker,
  stat,
  targetBlocker,
  unitAt,
  validTargets,
} from './queries';
import type { Command, CombatState, CombatUnit } from './state';
import type { EffectDef, SkillDef } from '../types';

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
  overclocked: 5,
  fortified: 4,
  regenerating: 5,
};

/** Rough threat of a unit — prioritise healers, elites and damage dealers. */
function threatOf(unit: CombatUnit): number {
  const tierWeight = { crew: 1.2, minion: 0.7, standard: 1, elite: 1.4, boss: 1.6 }[unit.tier];
  const healer = unit.skills.some((id) => getSkill(id).effects.some((e) => e.type === 'heal' && getSkill(id).slot !== 'universal'));
  return tierWeight * (healer ? 1.25 : 1);
}

function expectedDamage(
  caster: CombatUnit,
  target: CombatUnit,
  effect: Extract<EffectDef, { type: 'damage' }>,
  critP: number,
): number {
  let dmg = averageDice(effect.dice) * (1 + critP * 0.5) + (effect.scaling ? stat(caster, 'power') : 0);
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
  for (const effect of skill.effects) {
    switch (effect.type) {
      case 'damage': {
        const dmg = expectedDamage(caster, target, effect, critP) * (applyP + partialP * 0.5) * hits;
        const killBonus = foe && dmg >= effectiveHp ? 10 + target.hp * 0.5 : 0;
        value += (foe ? 1 : -1.5) * (Math.min(dmg, effectiveHp) * threatOf(target) + killBonus);
        break;
      }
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
        value += (good ? 1 : -1) * base * applyP * threatOf(target);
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
        let gain = 0.25;
        if (landing.blocked) gain = 3.5;
        const surface = surfaceAt(state.map, landing.pos);
        if (surface && getSurface(surface.surface).applies) gain += 6;
        value += gain * applyP;
        break;
      }
      case 'revive':
        if (!foe && target.state === 'downed') value += 25;
        break;
      case 'siphon':
        // Executing is always good; crew AI also values the capture itself.
        value += 12 + target.hp + (caster.faction === 'crew' ? 6 : 0);
        break;
      default:
        break;
    }
  }
  return value;
}

/** Positional score of standing on `pos` at the end of an action. */
function positionValue(state: CombatState, unit: CombatUnit, pos: Vec, rangedBias: boolean): number {
  let value = 0;
  const surface = surfaceAt(state.map, pos);
  if (surface && getSurface(surface.surface).applies) value -= 6;
  if (surface && getSurface(surface.surface).obscures) value += 1.5;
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
function candidateTargets(state: CombatState, unit: CombatUnit, skill: SkillDef, from: Vec): Vec[] {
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
  return out;
}

function scoreSkillFrom(state: CombatState, unit: CombatUnit, skill: SkillDef, from: Vec): { target: Vec; value: number } | null {
  let best: { target: Vec; value: number } | null = null;
  const harmful = isHarmful(skill);
  const teleports = skill.effects.some((e) => e.type === 'teleport');
  const surface = skill.effects.find((e) => e.type === 'createSurface');
  const ranged = isRanged(unit);
  for (const target of candidateTargets(state, unit, skill, from)) {
    let value = 0;
    if (teleports) {
      // Mobility: melee units want to close in, ranged units want a safer spot.
      value += positionValue(state, unit, target, ranged) - positionValue(state, unit, from, ranged);
      if (!ranged) value += (nearestFoeDistance(state, unit, from) - nearestFoeDistance(state, unit, target)) * 0.8;
    }
    const origin = skill.targeting.area?.shape === 'circle' && skill.targeting.kind !== 'self' ? target : from;
    for (const t of affectedUnits(state, unit, skill, target, from)) value += valueAgainst(state, unit, t, skill, from, origin);
    if (surface?.type === 'createSurface' && getSurface(surface.surface).obscures) {
      // Smoke is worth it when it shelters allies.
      value += affectedUnits(state, unit, { ...skill, affects: 'allies' }, target, from).length * 2;
    }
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
  for (const spot of standing) {
    const moveCost = spot.cost === 0 ? 0 : spot.cost * 0.15 + provokers(state, unit, pathTo(range, spot.pos) ?? []).length * 4;
    const posValue = positionValue(state, unit, spot.pos, ranged);
    for (const skill of usable) {
      const scored = scoreSkillFrom(state, unit, skill, spot.pos);
      if (!scored) continue;
      // Bonus actions are "free" relative to actions: nudge them up so units use both.
      const economyBias = skill.cost === 'bonus' ? 0.5 : 0;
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
  let best: { pos: Vec; score: number } | null = null;
  for (const node of movementRange(state, unit).values()) {
    if (node.cost > 0 && unitAt(state, node.pos)) continue;
    const d = dist.get(vecKey(node.pos)) ?? Infinity;
    const score = -d + positionValue(state, unit, node.pos, false) * 0.5 - node.cost * 0.01;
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
  if (advance && nearestFoe > MELEE) return [advance];
  return [endTurn];
}
