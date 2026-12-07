import { describe, expect, it } from 'vitest';
import {
  activeUnit,
  applyCommand,
  bestCaptureOption,
  createCombat,
  getUnit,
  huntSkill,
  mapFromAscii,
  newSkillsOn,
  wantedSkills,
  siphonConditions,
  validateCommand,
  type CombatState,
} from '../src/core';
import { arena, giveTurn, OPEN_ROOM, passUntil, spawn } from './helpers';

const siphonAt = (state: CombatState, x: number, y: number, option?: string) =>
  applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'siphon', target: { x, y }, ...(option ? { option } : {}) });

function duel(hp: number, opts: { seed?: number; archive?: string[]; tier?: 'standard' | 'elite' | 'boss' } = {}) {
  const thug = spawn('b', 'hostile', { x: 3, y: 1 }, ['shock_maul', 'mag_tether'], { maxHp: 20 }, hp);
  if (opts.tier) thug.tier = opts.tier;
  const { state } = createCombat({
    map: mapFromAscii(OPEN_ROOM),
    units: [
      spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle', 'siphon']),
      thug,
      spawn('c', 'hostile', { x: 8, y: 4 }, ['shock_maul']),
    ],
    seed: opts.seed ?? 1,
    archive: opts.archive ?? [],
  });
  giveTurn(state, 'a');
  return state;
}

describe('siphon conditions', () => {
  it('needs the target below half HP and within 2 tiles', () => {
    expect(validateCommand(duel(10), { type: 'useSkill', unitId: 'a', skillId: 'siphon', target: { x: 3, y: 1 } })).toMatch(/healthy/);
    expect(validateCommand(duel(9), { type: 'useSkill', unitId: 'a', skillId: 'siphon', target: { x: 3, y: 1 } })).toBeNull();
    const far = duel(2);
    getUnit(far, 'b').pos = { x: 4, y: 1 };
    expect(validateCommand(far, { type: 'useSkill', unitId: 'a', skillId: 'siphon', target: { x: 4, y: 1 } })).toMatch(/range/);
  });

  it('needs elites and bosses Stunned or Rooted', () => {
    const elite = duel(5, { tier: 'elite' });
    expect(validateCommand(elite, { type: 'useSkill', unitId: 'a', skillId: 'siphon', target: { x: 3, y: 1 } })).toMatch(/Stunned or Rooted/);
    expect(siphonConditions(getUnit(elite, 'b')).map((c) => c.met)).toEqual([true, true, false]);
    getUnit(elite, 'b').statuses.push({ id: 'rooted', turnsLeft: 1, sourceId: null });
    expect(validateCommand(elite, { type: 'useSkill', unitId: 'a', skillId: 'siphon', target: { x: 3, y: 1 } })).toBeNull();
  });

  it('is a slotted skill, not an innate one', () => {
    const state = arena(OPEN_ROOM, [spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle']), spawn('b', 'hostile', { x: 2, y: 1 }, ['shock_maul'], {}, 1)]);
    giveTurn(state, 'a');
    expect(validateCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'siphon', target: { x: 2, y: 1 } })).toMatch(/not on this unit/i);
  });
});

describe('siphon channel', () => {
  it('roots the target, ends the turn and succeeds for certain at the start of the next turn', () => {
    const state = duel(4);
    const start = siphonAt(state, 3, 1);
    expect(start.map((e) => e.type)).toContain('windup');
    expect(getUnit(state, 'a').casting).toMatchObject({ skillId: 'siphon', targetUnitId: 'b' });
    expect(getUnit(state, 'b').statuses.map((s) => s.id)).toContain('rooted');
    expect(activeUnit(state)?.id).not.toBe('a');
    expect(getUnit(state, 'b').state).toBe('active');

    const later = passUntil(state, 'a');
    expect(later.find((e) => e.type === 'siphoned')).toMatchObject({ unitId: 'a', targetId: 'b', skillId: 'shock_maul', isNew: true });
    expect(getUnit(state, 'b').state).toBe('dead');
    expect(state.siphoned).toEqual([{ by: 'a', templateId: 'scav_thug', skillId: 'shock_maul', isNew: true }]);
    const a = getUnit(state, 'a');
    expect(a.echo).toBe('shock_maul');
    expect(a.casting).toBeNull();
    // The caster still gets its turn after the capture.
    expect(activeUnit(state)?.id).toBe('a');
    expect(a.economy.action).toBe(true);
  });

  it('breaks when the siphoner is stunned before it completes', () => {
    const { state } = createCombat({
      map: mapFromAscii(OPEN_ROOM),
      units: [
        spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle', 'siphon'], { saves: { body: 0, reflex: 0, mind: -30 } }),
        spawn('b', 'hostile', { x: 3, y: 1 }, ['shock_maul', 'mag_tether'], { maxHp: 20 }, 4),
        spawn('c', 'hostile', { x: 6, y: 3 }, ['stasis_lock']),
      ],
      seed: 3,
    });
    giveTurn(state, 'a');
    siphonAt(state, 3, 1);
    passUntil(state, 'c');
    const stun = applyCommand(state, { type: 'useSkill', unitId: 'c', skillId: 'stasis_lock', target: { x: 1, y: 1 } });
    expect(stun.find((e) => e.type === 'interrupted')).toMatchObject({ unitId: 'a', skillId: 'siphon', reason: 'stunned' });
    expect(getUnit(state, 'a').casting).toBeNull();
    passUntil(state, 'b');
    expect(state.siphoned).toEqual([]);
    expect(getUnit(state, 'b').state).toBe('active');
  });

  it('loses the pattern if the target dies first', () => {
    const state = duel(4);
    siphonAt(state, 3, 1);
    const b = getUnit(state, 'b');
    b.hp = 0;
    b.state = 'dead';
    const events = passUntil(state, 'a');
    expect(events.find((e) => e.type === 'interrupted')).toMatchObject({ unitId: 'a', reason: 'targetLost' });
    expect(state.siphoned).toEqual([]);
  });

  it('captures the chosen skill and rejects options the target does not carry', () => {
    const state = duel(4);
    expect(validateCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'siphon', target: { x: 3, y: 1 }, option: 'rail_rifle' })).toMatch(/carry/);
    siphonAt(state, 3, 1, 'mag_tether');
    passUntil(state, 'a');
    expect(state.siphoned[0]).toMatchObject({ skillId: 'mag_tether', isNew: true });
    expect(validateCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'mag_tether', target: { x: 8, y: 4 } })).not.toMatch(/not on this unit/i);
  });

  it('knows which skills are new', () => {
    const state = duel(4, { archive: ['shock_maul'] });
    const b = getUnit(state, 'b');
    expect(newSkillsOn(state, b)).toEqual(['mag_tether']);
    expect(bestCaptureOption(state, b)).toBe('mag_tether');
    siphonAt(state, 3, 1, 'shock_maul');
    passUntil(state, 'a');
    expect(state.siphoned[0]).toMatchObject({ skillId: 'shock_maul', isNew: false });
  });

  it('a Hunt carrier is wanted even when its pattern is known, and its pattern comes first', () => {
    const { state } = createCombat({
      map: mapFromAscii(OPEN_ROOM),
      units: [spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle', 'siphon']), spawn('b', 'hostile', { x: 3, y: 1 }, ['shock_maul', 'mag_tether'], { maxHp: 20 }, 4)],
      seed: 1,
      archive: ['shock_maul', 'mag_tether'],
      hunts: [{ unitId: 'b', skillId: 'shock_maul' }],
    });
    const b = getUnit(state, 'b');
    expect(newSkillsOn(state, b)).toEqual([]);
    expect(wantedSkills(state, b)).toEqual(['shock_maul']);
    expect(huntSkill(state, b)).toBe('shock_maul');
    expect(bestCaptureOption(state, b)).toBe('shock_maul');
    giveTurn(state, 'a');
    siphonAt(state, 3, 1);
    passUntil(state, 'a');
    expect(state.siphoned[0]).toMatchObject({ skillId: 'shock_maul', isNew: false });
    expect(huntSkill(state, b)).toBeNull();
  });

  it('a later capture replaces the echo', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle', 'siphon']),
      spawn('b', 'hostile', { x: 2, y: 1 }, ['shock_maul'], {}, 1),
      spawn('c', 'hostile', { x: 1, y: 2 }, ['mag_tether'], {}, 1),
      spawn('d', 'hostile', { x: 8, y: 4 }, ['shock_maul']),
    ]);
    giveTurn(state, 'a');
    siphonAt(state, 2, 1);
    passUntil(state, 'a');
    siphonAt(state, 1, 2);
    const events = passUntil(state, 'a');
    expect(events.find((e) => e.type === 'echoGained')).toMatchObject({ skillId: 'mag_tether', replaced: 'shock_maul' });
    expect(getUnit(state, 'a').skills).not.toContain('shock_maul');
  });
});
