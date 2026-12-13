/**
 * Combat engine: turn flow and the command interface.
 *
 *   const { state, events } = createCombat(setup);
 *   const error = validateCommand(state, cmd);   // null when legal
 *   const events = applyCommand(state, cmd);     // mutates state, returns what happened
 *
 * Players, the AI, replays and tests all drive combat through the same three commands.
 */
import { getSkill, getStatus, isCompanionSkill, UNIVERSAL_SKILLS_CREW, UNIVERSAL_SKILLS_HOSTILE } from '../content';
import { rollD20, rollDice } from '../dice';
import { chebyshev, vecEq, vecKey, type Vec } from '../geometry';
import { pathCost, pathTo } from '../grid/path';
import { createRng } from '../rng';
import { expireSurface } from './environment';
import { runRules, startRules } from './rules';
import {
  activeUnit,
  canMakeOpportunityAttack,
  capturableSkills,
  getUnit,
  hasFlag,
  isActive,
  movementRange,
  reactionSkill,
  skillBlocker,
  stat,
  targetBlocker,
  unitAt,
} from './queries';
import { applySurfaceAt, dealDamage, executeSkill, fireArtifact, heal, resolveAgainst, resolveCast, summonUnits, tickSummon } from './resolve';
import type { Command, CombatEvent, CombatSetup, CombatState, CombatUnit } from './state';

export function createCombat(setup: CombatSetup): { state: CombatState; events: CombatEvent[] } {
  const rng = createRng(setup.seed);
  const units: CombatUnit[] = setup.units.map((s) => {
    const universal = s.faction === 'crew' ? UNIVERSAL_SKILLS_CREW : UNIVERSAL_SKILLS_HOSTILE;
    return {
      id: s.id,
      name: s.name,
      faction: s.faction,
      sourceId: s.sourceId,
      tier: s.tier,
      glyph: s.glyph,
      pos: { ...s.pos },
      hp: Math.min(s.hp ?? s.stats.maxHp, s.stats.maxHp),
      shield: s.stats.maxShield,
      stats: structuredClone(s.stats),
      skills: [...s.skills, ...universal.filter((u) => !s.skills.includes(u)), ...Object.keys(s.items ?? {}).filter((id) => !s.skills.includes(id))],
      ...(s.items && Object.keys(s.items).length > 0 ? { charges: { ...s.items } } : {}),
      echo: null,
      casting: null,
      cooldowns: {},
      statuses: [],
      state: (s.hp ?? s.stats.maxHp) > 0 ? 'active' : 'downed',
      economy: { action: false, bonus: false, reaction: true, movement: 0 },
      ...(s.artifact ? { artifact: s.artifact } : {}),
      ...(s.summonTurns ? { summonTurns: s.summonTurns } : {}),
    };
  });

  const ids = new Set<string>();
  for (const u of units) {
    if (ids.has(u.id)) throw new Error(`Duplicate unit id ${u.id}`);
    ids.add(u.id);
  }

  const initiative: Record<string, number> = {};
  for (const u of units) initiative[u.id] = rollD20(rng) + u.stats.initiative;
  let order = units
    .map((u, index) => ({ u, index }))
    .sort(
      (a, b) =>
        initiative[b.u.id]! - initiative[a.u.id]! ||
        b.u.stats.initiative - a.u.stats.initiative ||
        (a.u.faction === 'crew' ? -1 : 0) - (b.u.faction === 'crew' ? -1 : 0) ||
        a.index - b.index,
    )
    .map(({ u }) => u.id);
  // Ambush: the ambusher acts first; the ambushed lose their first turn.
  if (setup.opener && ids.has(setup.opener)) order = [setup.opener, ...order.filter((id) => id !== setup.opener)];
  for (const id of setup.surprised ?? []) {
    const u = units.find((x) => x.id === id);
    if (u && u.state === 'active') u.statuses.push({ id: 'surprised', turnsLeft: 1, sourceId: setup.opener ?? null });
  }

  const state: CombatState = {
    map: structuredClone(setup.map),
    units,
    order,
    turnIndex: -1,
    round: 1,
    rng,
    outcome: 'ongoing',
    archive: [...(setup.archive ?? [])],
    hunts: [...(setup.hunts ?? [])],
    siphoned: [],
  };
  const events: CombatEvent[] = [
    { type: 'combatStarted', order: [...order], initiative },
    { type: 'roundStarted', round: 1 },
  ];
  callCompanions(state, events);
  startRules(state, setup.rules ?? [], events);
  for (const u of units) fireArtifact(state, u, 'fightStart', events);
  if (!checkOutcome(state, events)) advanceTurn(state, events);
  return { state, events };
}

/**
 * Companions: every unit with a companion skill on its bar starts the fight with its summon
 * on a free tile beside it. Free: no action, no cooldown. Downed units call nothing.
 */
function callCompanions(state: CombatState, events: CombatEvent[]): void {
  for (const unit of [...state.units]) {
    if (!isActive(unit) || unit.summon) continue;
    for (const skillId of unit.skills) {
      if (!isCompanionSkill(skillId)) continue;
      const skill = getSkill(skillId);
      for (const effect of skill.effects) if (effect.type === 'summon') summonUnits(state, unit, skill, effect, unit.pos, events);
    }
  }
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

/** Returns a human-readable reason the command is illegal, or null if it is legal. */
export function validateCommand(state: CombatState, cmd: Command): string | null {
  if (state.outcome !== 'ongoing') return 'Combat is over';
  const current = activeUnit(state);
  if (!current || current.id !== cmd.unitId) return 'Not this unit\'s turn';

  switch (cmd.type) {
    case 'endTurn':
      return null;
    case 'move': {
      if (vecEq(cmd.to, current.pos)) return 'Already there';
      if (unitAt(state, cmd.to)) return 'Tile is occupied';
      const node = movementRange(state, current).get(vecKey(cmd.to));
      if (!node) return 'Out of movement range';
      return null;
    }
    case 'useSkill': {
      const blocked = skillBlocker(state, current, cmd.skillId);
      if (blocked) return blocked;
      const skill = getSkill(cmd.skillId);
      const targetProblem = targetBlocker(state, current, skill, cmd.target);
      if (targetProblem) return targetProblem;
      if (cmd.option !== undefined) {
        const target = unitAt(state, cmd.target);
        if (!skill.effects.some((e) => e.type === 'siphon') || !target) return 'This skill takes no option';
        if (!capturableSkills(target).includes(cmd.option)) return `${target.name} does not carry that skill`;
      }
      return null;
    }
  }
}

/** Apply a command. Throws if it is illegal — call validateCommand first for UI flows. */
export function applyCommand(state: CombatState, cmd: Command): CombatEvent[] {
  const error = validateCommand(state, cmd);
  if (error) throw new Error(`Illegal command ${cmd.type} for ${cmd.unitId}: ${error}`);
  const unit = getUnit(state, cmd.unitId);
  const events: CombatEvent[] = [];

  switch (cmd.type) {
    case 'move':
      moveUnit(state, unit, cmd.to, events);
      break;
    case 'useSkill':
      executeSkill(state, unit, getSkill(cmd.skillId), cmd.target, events, cmd.option);
      break;
    case 'endTurn':
      endTurn(state, unit, events);
      return events;
  }

  if (checkOutcome(state, events)) return events;
  // The acting unit may have been downed by a reaction or surface; hand the turn on.
  // Starting a wind-up also ends the turn.
  if (!isActive(unit) || unit.casting) endTurn(state, unit, events);
  return events;
}

// ---------------------------------------------------------------------------
// Movement and reactions
// ---------------------------------------------------------------------------

function moveUnit(state: CombatState, unit: CombatUnit, to: Vec, events: CombatEvent[]): void {
  const range = movementRange(state, unit);
  const path = pathTo(range, to);
  if (!path) throw new Error('No path');
  let segment: Vec[] = [];
  const flush = () => {
    if (segment.length > 0) events.push({ type: 'moved', unitId: unit.id, path: segment });
    segment = [];
  };

  for (const next of path) {
    const leaving = unit.pos;
    provokeOpportunityAttacks(state, unit, leaving, next, events, flush);
    if (!isActive(unit)) break;
    unit.economy.movement -= pathCost(leaving, [next]);
    unit.pos = { ...next };
    segment.push({ ...next });
    const before = events.length;
    applySurfaceAt(state, unit, events);
    if (events.length !== before) {
      // Surface effects interrupt the segment so clients can show them in place.
      const surfaceEvents = events.splice(before);
      flush();
      events.push(...surfaceEvents);
    }
  }
  flush();
  unit.economy.movement = Math.max(0, unit.economy.movement);
}

/** BG3-style opportunity attacks: leaving a foe's reach provokes its reaction attack. */
function provokeOpportunityAttacks(
  state: CombatState,
  mover: CombatUnit,
  from: Vec,
  to: Vec,
  events: CombatEvent[],
  beforeAttack: () => void,
): void {
  for (const foe of state.units) {
    if (!canMakeOpportunityAttack(state, foe, mover)) continue;
    if (chebyshev(foe.pos, from) > 1 || chebyshev(foe.pos, to) <= 1) continue;
    const skill = reactionSkill(foe)!;
    beforeAttack();
    foe.economy.reaction = false;
    events.push({ type: 'reactionAttack', unitId: foe.id, targetId: mover.id, skillId: skill.id });
    resolveAgainst(state, foe, mover, skill, foe.pos, events);
    if (!isActive(mover)) return;
  }
}

// ---------------------------------------------------------------------------
// Turn flow
// ---------------------------------------------------------------------------

function checkOutcome(state: CombatState, events: CombatEvent[]): boolean {
  if (state.outcome !== 'ongoing') return true;
  // Summons never hold a fight open on their own.
  const crewUp = state.units.some((u) => u.faction === 'crew' && !u.summon && isActive(u));
  const hostilesUp = state.units.some((u) => u.faction === 'hostile' && !u.summon && isActive(u));
  if (crewUp && hostilesUp) return false;
  state.outcome = crewUp ? 'victory' : 'defeat';
  events.push({ type: 'combatEnded', outcome: state.outcome });
  return true;
}

function countDownStatuses(unit: CombatUnit, events: CombatEvent[]): void {
  for (const s of unit.statuses) s.turnsLeft -= 1;
  const expired = unit.statuses.filter((s) => s.turnsLeft <= 0);
  unit.statuses = unit.statuses.filter((s) => s.turnsLeft > 0);
  for (const s of expired) events.push({ type: 'statusRemoved', unitId: unit.id, status: s.id, reason: 'expired' });
}

function endTurn(state: CombatState, unit: CombatUnit, events: CombatEvent[]): void {
  countDownStatuses(unit, events);
  unit.economy.action = false;
  unit.economy.bonus = false;
  unit.economy.movement = 0;
  events.push({ type: 'turnEnded', unitId: unit.id });
  tickSummon(unit, events);
  if (checkOutcome(state, events)) return;
  advanceTurn(state, events);
}

function tickSurfaces(state: CombatState): void {
  for (const [key, surface] of Object.entries(state.map.surfaces)) {
    if (surface.turnsLeft === null) continue;
    surface.turnsLeft -= 1;
    if (surface.turnsLeft <= 0) expireSurface(state.map, key, surface);
  }
}

/** Move to the next unit able to act and start its turn. Loops past skipped turns. */
function advanceTurn(state: CombatState, events: CombatEvent[]): void {
  for (let guard = 0; guard < state.order.length * 4 + 4; guard++) {
    state.turnIndex += 1;
    if (state.turnIndex >= state.order.length) {
      state.turnIndex = 0;
      state.round += 1;
      tickSurfaces(state);
      events.push({ type: 'roundStarted', round: state.round });
      runRules(state, events);
      if (checkOutcome(state, events)) return;
    }
    const unit = getUnit(state, state.order[state.turnIndex]!);
    if (!isActive(unit)) continue;
    if (startTurn(state, unit, events)) return;
    if (checkOutcome(state, events)) return;
  }
  throw new Error('advanceTurn: no unit could act');
}

/** Begin a unit's turn. Returns false if the turn was skipped (stunned / died to ticks). */
function startTurn(state: CombatState, unit: CombatUnit, events: CombatEvent[]): boolean {
  unit.economy = { action: true, bonus: true, reaction: true, movement: stat(unit, 'speed') };
  for (const id of Object.keys(unit.cooldowns)) {
    unit.cooldowns[id] = Math.max(0, (unit.cooldowns[id] ?? 0) - 1);
  }
  events.push({ type: 'turnStarted', unitId: unit.id, round: state.round });

  for (const s of [...unit.statuses]) {
    const tick = getStatus(s.id).tick;
    if (!tick || !isActive(unit)) continue;
    const amount = rollDice(state.rng, tick.dice);
    if (tick.heal) heal(unit, amount, events);
    else dealDamage(state, unit, amount, tick.damageType ?? 'kinetic', s.sourceId, events);
  }
  if (isActive(unit)) applySurfaceAt(state, unit, events);
  if (isActive(unit)) fireArtifact(state, unit, 'turnStart', events);

  if (!isActive(unit)) {
    events.push({ type: 'turnEnded', unitId: unit.id });
    return false;
  }
  // A wind-up from last turn goes off now (stuns, downs and shoves cancelled it already).
  if (unit.casting) {
    resolveCast(state, unit, events);
    if (checkOutcome(state, events)) return true;
    if (!isActive(unit)) {
      events.push({ type: 'turnEnded', unitId: unit.id });
      return false;
    }
  }
  const skip = hasFlag(unit, 'stunned') ? 'stunned' : hasFlag(unit, 'surprised') ? 'surprised' : null;
  if (skip) {
    events.push({ type: 'turnSkipped', unitId: unit.id, reason: skip });
    // Stunned turns still count down statuses (including the stun itself).
    countDownStatuses(unit, events);
    unit.economy = { action: false, bonus: false, reaction: false, movement: 0 };
    events.push({ type: 'turnEnded', unitId: unit.id });
    tickSummon(unit, events);
    return false;
  }
  return true;
}
