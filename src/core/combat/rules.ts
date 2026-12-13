/**
 * Set-piece fight rules: a room that fights back. Each rule goes off at the start of a round,
 * every `every` rounds, and always shows where (marked tiles) or when (a countdown) one round
 * or more ahead, so the player can step out of the way.
 */
import { rollDice } from '../dice';
import { chebyshev, DIRS8, vecAdd, vecEq, vecKey, type Vec } from '../geometry';
import { isWalkable, surfaceAt } from '../grid/map';
import { nextInt, shuffle } from '../rng';
import type { FightRule, SurfaceId } from '../types';
import { paintSurface } from './environment';
import { isActive, unitAt } from './queries';
import { dealDamage } from './resolve';
import type { CombatEvent, CombatState, FightRuleState } from './state';

/** Start the fight's rules: the first marks go down at once. */
export function startRules(state: CombatState, rules: readonly FightRule[], events: CombatEvent[]): void {
  if (rules.length === 0) return;
  state.rules = rules.map((rule) => ({ rule: structuredClone(rule), nextRound: state.round + Math.max(1, rule.every), marked: [] }));
  for (const rs of state.rules) mark(state, rs, events);
}

/** Called at the start of every round: set off the rules whose round it is, then mark the next. */
export function runRules(state: CombatState, events: CombatEvent[]): void {
  for (const rs of state.rules ?? []) {
    if (state.outcome !== 'ongoing') return;
    if (state.round < rs.nextRound) continue;
    fire(state, rs, events);
    rs.nextRound = state.round + Math.max(1, rs.rule.every);
    mark(state, rs, events);
  }
}

/** Rounds until the rule goes off next (1 = at the start of the next round). */
export function roundsUntil(state: CombatState, rs: FightRuleState): number {
  return Math.max(0, rs.nextRound - state.round);
}

/** Every tile marked by a rule, for the HUD. */
export function markedTiles(state: CombatState): { tiles: Vec[]; kind: FightRule['kind']; name: string; rounds: number }[] {
  return (state.rules ?? [])
    .filter((rs) => rs.marked.length > 0)
    .map((rs) => ({ tiles: rs.marked, kind: rs.rule.kind, name: rs.rule.name, rounds: roundsUntil(state, rs) }));
}

function fire(state: CombatState, rs: FightRuleState, events: CombatEvent[]): void {
  const rule = rs.rule;
  if (rule.kind === 'debris') {
    events.push({ type: 'hazard', name: rule.name, kind: rule.kind, tiles: rs.marked.map((p) => ({ ...p })) });
    for (const p of rs.marked) {
      const u = unitAt(state, p);
      if (u && isActive(u)) dealDamage(state, u, rollDice(state.rng, rule.dice), 'kinetic', null, events);
    }
  } else if (rule.kind === 'overload') {
    const hit = state.units.filter(isActive);
    events.push({ type: 'hazard', name: rule.name, kind: rule.kind, tiles: hit.map((u) => ({ ...u.pos })) });
    for (const u of hit) dealDamage(state, u, rollDice(state.rng, rule.dice), rule.damageType, null, events);
  } else {
    events.push({ type: 'hazard', name: rule.name, kind: rule.kind, tiles: rs.marked.map((p) => ({ ...p })) });
    paintSurface(state, rs.marked, rule.surface, rule.duration, null, events);
  }
}

function mark(state: CombatState, rs: FightRuleState, events: CombatEvent[]): void {
  const rule = rs.rule;
  if (rule.kind === 'debris') rs.marked = debrisTiles(state, rule.tiles);
  else if (rule.kind === 'flood') rs.marked = floodTiles(state, rule.surface, rule.tiles);
  else rs.marked = [];
  events.push({ type: 'hazardMarked', name: rule.name, kind: rule.kind, tiles: rs.marked.map((p) => ({ ...p })), round: rs.nextRound });
}

const open = (state: CombatState, p: Vec): boolean => isWalkable(state.map, p);

/** Tiles under or beside the fighters: crew and hostiles alike. */
function debrisTiles(state: CombatState, count: number): Vec[] {
  const fighters = state.units.filter((u) => isActive(u) && !u.summon);
  const out: Vec[] = [];
  for (let tries = 0; out.length < count && tries < count * 6 && fighters.length > 0; tries++) {
    const u = fighters[nextInt(state.rng, 0, fighters.length - 1)]!;
    const options = [u.pos, ...DIRS8.map((d) => vecAdd(u.pos, d))].filter((p) => open(state, p) && !out.some((o) => vecEq(o, p)));
    if (options.length === 0) continue;
    out.push({ ...options[nextInt(state.rng, 0, options.length - 1)]! });
  }
  return out;
}

/** Open tiles next to the surface (seeded beside a hostile if there is none yet), nearest the fight first. */
function floodTiles(state: CombatState, surface: SurfaceId, count: number): Vec[] {
  const fighters = state.units.filter((u) => isActive(u) && !u.summon);
  if (fighters.length === 0) return [];
  const near = (p: Vec) => Math.min(...fighters.map((u) => chebyshev(u.pos, p)));
  const frontier = new Map<string, Vec>();
  for (const key of Object.keys(state.map.surfaces)) {
    if (state.map.surfaces[key]!.surface !== surface) continue;
    const [x, y] = key.split(',').map(Number) as [number, number];
    if (near({ x, y }) > 6) continue;
    for (const d of DIRS8) {
      const p = vecAdd({ x, y }, d);
      if (open(state, p) && surfaceAt(state.map, p)?.surface !== surface) frontier.set(vecKey(p), p);
    }
  }
  if (frontier.size === 0) {
    const hostiles = fighters.filter((u) => u.faction === 'hostile');
    const seedUnit = (hostiles.length ? hostiles : fighters)[nextInt(state.rng, 0, (hostiles.length ? hostiles : fighters).length - 1)]!;
    for (const p of [seedUnit.pos, ...DIRS8.map((d) => vecAdd(seedUnit.pos, d))]) if (open(state, p)) frontier.set(vecKey(p), p);
  }
  const tiles = shuffle(state.rng, [...frontier.values()]);
  tiles.sort((a, b) => near(a) - near(b));
  return tiles.slice(0, count).map((p) => ({ ...p }));
}
