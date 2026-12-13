import { describe, expect, it } from 'vitest';
import { activeUnit, applyCommand, createCombat, getContract, mapFromAscii, markedTiles, roundsUntil, type CombatEvent, type CombatSetup, type FightRule, type UnitStats } from '../src/core';

const stats = (o: Partial<UnitStats> = {}): UnitStats => ({
  maxHp: 200, maxShield: 0, defense: 10, speed: 0, initiative: 0, accuracy: 0, power: 0,
  saves: { body: 0, reflex: 0, mind: 0 }, ...o,
} as UnitStats);

function setup(rules: FightRule[]): CombatSetup {
  return {
    map: mapFromAscii(['..........', '..........', '..........', '..........', '..........']),
    seed: 7,
    rules,
    units: [
      { id: 'a', name: 'A', faction: 'crew', sourceId: 'a', glyph: 'A', pos: { x: 1, y: 2 }, stats: stats(), skills: [] },
      { id: 'b', name: 'B', faction: 'hostile', sourceId: 'b', tier: 'standard', glyph: 'B', pos: { x: 8, y: 2 }, stats: stats(), skills: [] },
    ],
  } as CombatSetup;
}

/** End turns until the given round has started. */
function toRound(state: ReturnType<typeof createCombat>['state'], round: number) {
  const events: CombatEvent[] = [];
  while (state.round < round && state.outcome === 'ongoing') events.push(...applyCommand(state, { type: 'endTurn', unitId: activeUnit(state)!.id }));
  return events;
}

describe('set-piece fight rules', () => {
  it('overload counts down and then hits everyone', () => {
    const { state, events } = createCombat(setup([{ kind: 'overload', name: 'Surge', every: 2, dice: '2d4', damageType: 'energy' }]));
    expect(events.some((e) => e.type === 'hazardMarked' && e.round === 3)).toBe(true);
    expect(roundsUntil(state, state.rules![0]!)).toBe(2);
    const later = toRound(state, 3);
    expect(later.some((e) => e.type === 'hazard')).toBe(true);
    expect(state.units.every((u) => u.hp < 200)).toBe(true);
    expect(state.rules![0]!.nextRound).toBe(5);
  });

  it('debris marks tiles near the fighters ahead of time and hits only those tiles', () => {
    const { state } = createCombat(setup([{ kind: 'debris', name: 'Girders', every: 1, tiles: 3, dice: '10d1' }]));
    const marked = markedTiles(state)[0]!.tiles;
    expect(marked.length).toBe(3);
    for (const p of marked) expect(state.units.some((u) => Math.max(Math.abs(u.pos.x - p.x), Math.abs(u.pos.y - p.y)) <= 1)).toBe(true);
    const hitBefore = state.units.map((u) => marked.some((p) => p.x === u.pos.x && p.y === u.pos.y));
    toRound(state, 2);
    state.units.forEach((u, i) => expect(u.hp).toBe(hitBefore[i] ? 190 : 200));
  });

  it('a flood paints its surface and then creeps next to it', () => {
    const { state } = createCombat(setup([{ kind: 'flood', name: 'Bile', every: 1, tiles: 4, surface: 'coolant', duration: 6 }]));
    const first = markedTiles(state)[0]!.tiles;
    toRound(state, 2);
    for (const p of first) expect(state.map.surfaces[`${p.x},${p.y}`]?.surface).toBe('coolant');
    const next = markedTiles(state)[0]!.tiles;
    expect(next.length).toBeGreaterThan(0);
    for (const p of next) expect(state.map.surfaces[`${p.x},${p.y}`]?.surface).not.toBe('coolant');
  });

  it('is deterministic and stays plain data', () => {
    const a = createCombat(setup([{ kind: 'debris', name: 'G', every: 1, tiles: 4, dice: '1d6' }])).state;
    const b = createCombat(setup([{ kind: 'debris', name: 'G', every: 1, tiles: 4, dice: '1d6' }])).state;
    expect(a.rules).toEqual(b.rules);
    expect(JSON.parse(JSON.stringify(a.rules))).toEqual(a.rules);
  });

  it('the big set pieces carry a rule', () => {
    for (const id of ['reactor_heist', 'foundry_breach', 'broodmother', 'gate_station', 'drowned_gate', 'regent_hull', 'hollow_throne']) {
      expect(getContract(id).groups.some((g) => g.rule), id).toBe(true);
    }
  });
});
