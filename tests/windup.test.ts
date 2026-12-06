import { describe, expect, it } from 'vitest';
import {
  activeUnit,
  applyCommand,
  castTiles,
  createCombat,
  decide,
  getUnit,
  mapFromAscii,
  telegraphedTiles,
  vecKey,
} from '../src/core';
import { giveTurn, OPEN_ROOM, passUntil, spawn } from './helpers';

const WIDE = ['############', '#..........#', '#..........#', '#..........#', '#..........#', '#..........#', '############'];

function slamSetup(seed = 1) {
  const { state } = createCombat({
    map: mapFromAscii(WIDE),
    units: [
      spawn('w', 'hostile', { x: 5, y: 3 }, ['shock_maul', 'seismic_slam'], { saves: { body: -30, reflex: 0, mind: 0 } }),
      spawn('a', 'crew', { x: 6, y: 3 }, ['rail_rifle', 'shock_maul'], { saves: { body: -30, reflex: 0, mind: 0 } }),
      spawn('b', 'crew', { x: 4, y: 3 }, ['rail_rifle', 'kinetic_wave'], { saves: { body: -30, reflex: 0, mind: 0 } }),
    ],
    seed,
  });
  giveTurn(state, 'w');
  return state;
}

describe('wind-ups', () => {
  it('ends the turn, telegraphs the area and fires at the start of the next turn', () => {
    const state = slamSetup();
    const events = applyCommand(state, { type: 'useSkill', unitId: 'w', skillId: 'seismic_slam', target: { x: 5, y: 3 } });
    expect(events.map((e) => e.type)).toEqual(expect.arrayContaining(['windup', 'turnEnded']));
    expect(events.some((e) => e.type === 'damaged')).toBe(false);
    const w = getUnit(state, 'w');
    expect(w.casting?.skillId).toBe('seismic_slam');
    expect(castTiles(state, w).map(vecKey)).toContain('6,3');
    expect(telegraphedTiles(state, getUnit(state, 'a')).has('6,3')).toBe(true);

    // 'a' walks out; 'b' stays in the area.
    passUntil(state, 'a');
    applyCommand(state, { type: 'move', unitId: 'a', to: { x: 9, y: 3 } });
    const later = passUntil(state, 'w');
    const hit = later.filter((e) => e.type === 'damaged').map((e) => (e.type === 'damaged' ? e.unitId : ''));
    expect(hit).toContain('b');
    expect(hit).not.toContain('a');
    expect(getUnit(state, 'w').casting).toBeNull();
  });

  it('is interrupted by a shove', () => {
    const state = slamSetup();
    applyCommand(state, { type: 'useSkill', unitId: 'w', skillId: 'seismic_slam', target: { x: 5, y: 3 } });
    passUntil(state, 'a');
    const shove = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'shove', target: { x: 5, y: 3 } });
    expect(shove.find((e) => e.type === 'interrupted')).toMatchObject({ unitId: 'w', skillId: 'seismic_slam', reason: 'moved' });
    const later = passUntil(state, 'w');
    expect(later.some((e) => e.type === 'skillUsed' && e.skillId === 'seismic_slam')).toBe(false);
  });

  it('unit-targeted wind-ups follow the target and fizzle out of sight', () => {
    const map = [
      '##########',
      '#........#',
      '#....#...#',
      '#....#...#',
      '#........#',
      '##########',
    ];
    const { state } = createCombat({
      map: mapFromAscii(map),
      units: [
        spawn('s', 'hostile', { x: 2, y: 2 }, ['rail_rifle', 'deadeye']),
        spawn('a', 'crew', { x: 7, y: 1 }, ['rail_rifle']),
      ],
      seed: 2,
    });
    giveTurn(state, 's');
    applyCommand(state, { type: 'useSkill', unitId: 's', skillId: 'deadeye', target: { x: 7, y: 1 } });
    expect(getUnit(state, 's').casting?.targetUnitId).toBe('a');
    passUntil(state, 'a');
    applyCommand(state, { type: 'move', unitId: 'a', to: { x: 7, y: 3 } });
    const later = passUntil(state, 's');
    expect(later.find((e) => e.type === 'interrupted')).toMatchObject({ unitId: 's', reason: 'targetLost' });
  });

  it('the AI walks out of a telegraphed area', () => {
    const state = slamSetup();
    applyCommand(state, { type: 'useSkill', unitId: 'w', skillId: 'seismic_slam', target: { x: 5, y: 3 } });
    passUntil(state, 'a');
    // 'a' has nothing better to do than get clear (or shove the caster, which also works).
    const unit = getUnit(state, 'a');
    for (let i = 0; i < 6 && activeUnit(state)?.id === 'a'; i++) {
      const cmds = decide(state);
      for (const cmd of cmds) applyCommand(state, cmd);
    }
    const stillCasting = getUnit(state, 'w').casting !== null;
    if (stillCasting) expect(telegraphedTiles(state, unit).has(vecKey(unit.pos))).toBe(false);
  });
});

describe('ambush', () => {
  it('the opener acts first and surprised units lose their first turn', () => {
    const { state, events } = createCombat({
      map: mapFromAscii(OPEN_ROOM),
      units: [
        spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle'], { initiative: -20 }),
        spawn('b', 'hostile', { x: 6, y: 1 }, ['shock_maul'], { initiative: 20 }),
        spawn('c', 'hostile', { x: 6, y: 3 }, ['shock_maul'], { initiative: 20 }),
      ],
      seed: 4,
      opener: 'a',
      surprised: ['b', 'c'],
    });
    expect(state.order[0]).toBe('a');
    expect(activeUnit(state)?.id).toBe('a');
    expect(events.some((e) => e.type === 'turnStarted' && e.unitId === 'a')).toBe(true);
    const after = applyCommand(state, { type: 'endTurn', unitId: 'a' });
    const skipped = after.filter((e) => e.type === 'turnSkipped').map((e) => (e.type === 'turnSkipped' ? `${e.unitId}:${e.reason}` : ''));
    expect(skipped).toEqual(['b:surprised', 'c:surprised']);
    expect(activeUnit(state)?.id).toBe('a');
    expect(getUnit(state, 'b').statuses).toEqual([]);
  });
});
