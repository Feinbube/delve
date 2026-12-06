import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  decide,
  getUnit,
  isBehindCover,
  isWalkable,
  mapFromAscii,
  movementRange,
  placeProp,
  SHOCK_TURNS,
  validateCommand,
  type CombatEvent,
  type CombatState,
  type GridMap,
  type UnitSpawn,
} from '../src/core';
import { createCombat } from '../src/core';
import { giveTurn, OPEN_ROOM, spawn } from './helpers';

const WIDE = ['############', '#..........#', '#..........#', '#..........#', '#..........#', '#..........#', '############'];

function setup(rows: string[], units: UnitSpawn[], dress: (map: GridMap) => void = () => {}, seed = 1): CombatState {
  const map = mapFromAscii(rows);
  dress(map);
  return createCombat({ map, units, seed }).state;
}

const paint = (map: GridMap, tiles: [number, number][], surface: string) => {
  for (const [x, y] of tiles) map.surfaces[`${x},${y}`] = { surface, turnsLeft: null };
};

const ofType = <T extends CombatEvent['type']>(events: CombatEvent[], type: T) =>
  events.filter((e): e is Extract<CombatEvent, { type: T }> => e.type === type);

const ace = (pos: { x: number; y: number }, skills: string[]) => spawn('a', 'crew', pos, skills, { accuracy: 100, power: 20 });

describe('props', () => {
  it('block movement and give cover', () => {
    const state = setup(OPEN_ROOM, [spawn('a', 'crew', { x: 1, y: 1 }, []), spawn('b', 'hostile', { x: 8, y: 4 }, [])], (m) =>
      placeProp(m, { x: 4, y: 2 }, 'fuel_cell'),
    );
    expect(isWalkable(state.map, { x: 4, y: 2 })).toBe(false);
    expect(isBehindCover(state.map, { x: 1, y: 2 }, { x: 5, y: 2 })).toBe(true);
    giveTurn(state, 'a');
    expect(movementRange(state, getUnit(state, 'a')).has('4,2')).toBe(false);
  });

  it('can be shot: a fuel cell explodes, burns everything nearby and leaves fire', () => {
    const state = setup(
      WIDE,
      [ace({ x: 1, y: 3 }, ['rail_rifle']), spawn('b', 'hostile', { x: 7, y: 3 }, [], { maxHp: 80 }), spawn('c', 'hostile', { x: 10, y: 5 }, [])],
      (m) => placeProp(m, { x: 6, y: 3 }, 'fuel_cell'),
    );
    giveTurn(state, 'a');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'rail_rifle', target: { x: 6, y: 3 } });
    expect(ofType(events, 'propDestroyed')).toHaveLength(1);
    expect(ofType(events, 'burst')[0]).toMatchObject({ propId: 'fuel_cell', element: 'thermal' });
    expect(events).toContainEqual(expect.objectContaining({ type: 'damaged', unitId: 'b', damageType: 'thermal' }));
    expect(ofType(events, 'damaged').some((e) => e.unitId === 'c')).toBe(false);
    expect(state.map.props['6,3']).toBeUndefined();
    expect(isWalkable(state.map, { x: 6, y: 3 })).toBe(true);
    expect(state.map.surfaces['6,3']?.surface).toBe('fire');
  });

  it('chain: one explosion sets off the next, in order', () => {
    const state = setup(WIDE, [ace({ x: 1, y: 3 }, ['rail_rifle']), spawn('b', 'hostile', { x: 10, y: 1 }, [])], (m) => {
      placeProp(m, { x: 4, y: 3 }, 'fuel_cell');
      placeProp(m, { x: 6, y: 3 }, 'fuel_cell');
      placeProp(m, { x: 8, y: 3 }, 'fuel_cell');
    });
    giveTurn(state, 'a');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'rail_rifle', target: { x: 4, y: 3 } });
    expect(ofType(events, 'burst').map((e) => e.pos.x)).toEqual([4, 6, 8]);
    expect(Object.keys(state.map.props)).toEqual([]);
  });

  it('thermal damage sets off a fuel cell whatever its HP; area attacks catch props', () => {
    const state = setup(WIDE, [ace({ x: 1, y: 3 }, ['incendiary_grenade']), spawn('b', 'hostile', { x: 10, y: 1 }, [])], (m) =>
      placeProp(m, { x: 5, y: 3 }, 'fuel_cell'),
    );
    giveTurn(state, 'a');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'incendiary_grenade', target: { x: 4, y: 3 } });
    expect(ofType(events, 'burst')).toHaveLength(1);
  });

  it('valves are operated once with a bonus action', () => {
    const state = setup(OPEN_ROOM, [spawn('a', 'crew', { x: 3, y: 2 }, []), spawn('b', 'hostile', { x: 8, y: 4 }, [])], (m) =>
      placeProp(m, { x: 4, y: 2 }, 'coolant_valve'),
    );
    giveTurn(state, 'a');
    expect(validateCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'interact', target: { x: 5, y: 2 } })).toMatch(/Nothing|range/);
    const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'interact', target: { x: 4, y: 2 } });
    expect(ofType(events, 'interacted')[0]).toMatchObject({ verb: 'Open valve' });
    expect(state.map.surfaces['3,2']?.surface).toBe('coolant');
    expect(getUnit(state, 'a').economy.bonus).toBe(false);
    giveTurn(state, 'a');
    expect(validateCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'interact', target: { x: 4, y: 2 } })).toMatch(/used/);
  });
});

describe('surface reactions', () => {
  const slick: [number, number][] = [[3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3], [9, 3]];

  it('thermal damage ignites the whole connected fuel slick', () => {
    const state = setup(
      WIDE,
      [ace({ x: 1, y: 1 }, ['incendiary_grenade']), spawn('b', 'hostile', { x: 9, y: 3 }, [], { maxHp: 80 }), spawn('c', 'hostile', { x: 10, y: 5 }, [])],
      (m) => paint(m, slick, 'oil'),
    );
    giveTurn(state, 'a');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'incendiary_grenade', target: { x: 3, y: 3 } });
    const ignite = ofType(events, 'surfaceReaction').find((e) => e.reaction === 'ignite');
    expect(ignite?.tiles.length).toBe(slick.length);
    expect(state.map.surfaces['9,3']?.surface).toBe('fire');
    expect(events).toContainEqual(expect.objectContaining({ type: 'damaged', unitId: 'b', damageType: 'thermal' }));
    expect(getUnit(state, 'b').statuses.map((s) => s.id)).toContain('burning');
  });

  it('a burning slick sets off fuel cells beside it', () => {
    const state = setup(WIDE, [ace({ x: 1, y: 1 }, ['incendiary_grenade']), spawn('b', 'hostile', { x: 10, y: 5 }, [])], (m) => {
      paint(m, slick, 'oil');
      placeProp(m, { x: 9, y: 2 }, 'fuel_cell');
    });
    giveTurn(state, 'a');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'incendiary_grenade', target: { x: 3, y: 3 } });
    const order = events.map((e) => e.type);
    expect(order.indexOf('burst')).toBeGreaterThan(order.indexOf('surfaceReaction'));
  });

  it('energy damage electrifies a coolant pool, which reverts after the charge fades', () => {
    const pool: [number, number][] = [[5, 2], [5, 3], [6, 3], [7, 3], [7, 4]];
    const state = setup(
      WIDE,
      [
        ace({ x: 1, y: 3 }, ['arc_caster']),
        spawn('b', 'hostile', { x: 5, y: 3 }, [], { maxHp: 80 }),
        spawn('c', 'hostile', { x: 7, y: 4 }, [], { maxHp: 80 }),
      ],
      (m) => paint(m, pool, 'coolant'),
    );
    giveTurn(state, 'a');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'arc_caster', target: { x: 5, y: 3 } });
    expect(ofType(events, 'surfaceReaction')[0]).toMatchObject({ reaction: 'electrify' });
    expect(state.map.surfaces['7,4']).toMatchObject({ surface: 'shock', turnsLeft: SHOCK_TURNS, under: { surface: 'coolant' } });
    expect(events).toContainEqual(expect.objectContaining({ type: 'damaged', unitId: 'c', damageType: 'energy' }));
    expect(getUnit(state, 'c').statuses.map((s) => s.id)).toContain('shocked');

    const start = state.round;
    for (let i = 0; i < 30 && state.round < start + SHOCK_TURNS + 1; i++) {
      const active = state.order[state.turnIndex]!;
      applyCommand(state, { type: 'endTurn', unitId: active });
    }
    expect(state.map.surfaces['7,4']?.surface).toBe('coolant');
  });

  it('coolant quenches fire into steam', () => {
    const state = setup(WIDE, [ace({ x: 1, y: 1 }, ['cryo_canister']), spawn('b', 'hostile', { x: 10, y: 5 }, [])], (m) =>
      paint(m, [[5, 3], [6, 3]], 'fire'),
    );
    giveTurn(state, 'a');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'cryo_canister', target: { x: 5, y: 3 } });
    expect(ofType(events, 'surfaceReaction')[0]).toMatchObject({ reaction: 'quench' });
    expect(state.map.surfaces['5,3']?.surface).toBe('steam');
  });
});

describe('hull breaches', () => {
  const BREACH = ['#########', '#.......#', '#.......#', '#..___..#', '#.......#', '#########'];
  const noSave = { saves: { body: -100, reflex: 0, mind: 0 } };

  it('hostiles shoved into the void are gone', () => {
    const state = setup(BREACH, [
      spawn('a', 'crew', { x: 4, y: 1 }, []),
      spawn('b', 'hostile', { x: 4, y: 2 }, [], noSave),
      spawn('c', 'hostile', { x: 7, y: 4 }, []),
    ]);
    giveTurn(state, 'a');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'shove', target: { x: 4, y: 2 } });
    expect(ofType(events, 'fell')[0]).toMatchObject({ unitId: 'b', survived: false, at: { x: 4, y: 3 } });
    expect(getUnit(state, 'b').state).toBe('dead');
  });

  it('crew catch the ledge and take the hit', () => {
    const state = setup(BREACH, [
      spawn('m', 'crew', { x: 4, y: 2 }, [], { ...noSave, maxHp: 60 }),
      spawn('b', 'hostile', { x: 4, y: 1 }, []),
    ]);
    giveTurn(state, 'b');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'b', skillId: 'shove', target: { x: 4, y: 2 } });
    expect(ofType(events, 'fell')[0]).toMatchObject({ unitId: 'm', survived: true });
    const m = getUnit(state, 'm');
    expect(m.pos).toEqual({ x: 4, y: 2 });
    expect(m.hp).toBeLessThan(60);
    expect(m.state).toBe('active');
  });
});

describe('AI uses the environment', () => {
  it('shoots the fuel cell the crew are huddled around', () => {
    const state = setup(
      WIDE,
      [
        spawn('a', 'crew', { x: 4, y: 2 }, []),
        spawn('m', 'crew', { x: 4, y: 4 }, []),
        spawn('n', 'crew', { x: 3, y: 3 }, []),
        spawn('g', 'hostile', { x: 10, y: 3 }, ['rail_rifle']),
      ],
      (m) => placeProp(m, { x: 4, y: 3 }, 'fuel_cell'),
    );
    giveTurn(state, 'g');
    expect(decide(state).at(-1)).toMatchObject({ skillId: 'rail_rifle', target: { x: 4, y: 3 } });
  });

  it('shoves foes into the void', () => {
    const state = setup(
      ['#########', '#.......#', '#.......#', '#..___..#', '#.......#', '#########'],
      [spawn('a', 'crew', { x: 4, y: 1 }, ['shock_maul']), spawn('b', 'hostile', { x: 4, y: 2 }, ['shock_maul'])],
    );
    giveTurn(state, 'a');
    expect(decide(state)).toContainEqual(expect.objectContaining({ skillId: 'shove', target: { x: 4, y: 2 } }));
  });

  it('electrifies a pool full of foes', () => {
    const state = setup(
      WIDE,
      [
        spawn('a', 'crew', { x: 2, y: 3 }, ['arc_caster', 'rail_rifle']),
        spawn('b', 'hostile', { x: 7, y: 2 }, ['shock_maul']),
        spawn('c', 'hostile', { x: 7, y: 3 }, ['shock_maul']),
        spawn('d', 'hostile', { x: 8, y: 4 }, ['shock_maul']),
      ],
      (m) => paint(m, [[7, 2], [7, 3], [8, 3], [8, 4]], 'coolant'),
    );
    giveTurn(state, 'a');
    expect(decide(state).at(-1)).toMatchObject({ skillId: 'arc_caster' });
  });
});
