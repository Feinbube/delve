import {
  activeUnit,
  applyCommand,
  createCombat,
  getUnit,
  mapFromAscii,
  stat,
  type CombatEvent,
  type CombatState,
  type UnitSpawn,
  type UnitStats,
  type Vec,
} from '../src/core';

export function stats(overrides: Partial<UnitStats> = {}): UnitStats {
  return {
    maxHp: 30,
    maxShield: 0,
    defense: 12,
    speed: 6,
    initiative: 0,
    accuracy: 4,
    power: 2,
    saves: { body: 0, reflex: 0, mind: 0 },
    ...overrides,
  };
}

export function spawn(
  id: string,
  faction: 'crew' | 'hostile',
  pos: Vec,
  skills: string[],
  overrides: Partial<UnitStats> = {},
  hp?: number,
): UnitSpawn {
  return {
    id,
    name: id,
    faction,
    sourceId: faction === 'crew' ? id : 'scav_thug',
    tier: faction === 'crew' ? 'crew' : 'standard',
    glyph: id[0]!.toUpperCase(),
    pos,
    stats: stats(overrides),
    skills,
    ...(hp !== undefined ? { hp } : {}),
  };
}

export function arena(rows: string[], units: UnitSpawn[], seed = 1): CombatState {
  return createCombat({ map: mapFromAscii(rows), units, seed }).state;
}

/** Hand the turn to `unitId` with fresh resources (tests only — bypasses initiative). */
export function giveTurn(state: CombatState, unitId: string): void {
  state.turnIndex = state.order.indexOf(unitId);
  const unit = getUnit(state, unitId);
  unit.economy = { action: true, bonus: true, reaction: true, movement: stat(unit, 'speed') };
  if (activeUnit(state)?.id !== unitId) throw new Error('giveTurn failed');
}

/** End turns until it is `unitId`'s turn; returns everything that happened on the way. */
export function passUntil(state: CombatState, unitId: string): CombatEvent[] {
  const events: CombatEvent[] = [];
  for (let guard = 0; guard < 30 && state.outcome === 'ongoing'; guard++) {
    const current = activeUnit(state)!;
    if (current.id === unitId) break;
    events.push(...applyCommand(state, { type: 'endTurn', unitId: current.id }));
  }
  return events;
}

export const OPEN_ROOM = [
  '##########',
  '#........#',
  '#........#',
  '#........#',
  '#........#',
  '##########',
];
