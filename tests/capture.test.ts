import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  bestCaptureOption,
  capturePercent,
  createCombat,
  createNewMeta,
  enterRoom,
  finishCombat,
  getUnit,
  mapFromAscii,
  newSkillsOn,
  nextRooms,
  startRun,
  validateCommand,
  type CombatState,
} from '../src/core';
import { arena, giveTurn, OPEN_ROOM, spawn } from './helpers';

const siphonAt = (state: CombatState, x: number, y: number, option?: string) =>
  applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'siphon', target: { x, y }, ...(option ? { option } : {}) });

function duel(hp: number, opts: { seed?: number; archive?: string[]; tier?: 'standard' | 'elite' | 'boss' } = {}) {
  const thug = spawn('b', 'hostile', { x: 3, y: 1 }, ['shock_maul', 'mag_tether'], { maxHp: 20 }, hp);
  if (opts.tier) thug.tier = opts.tier;
  const { state } = createCombat({
    map: mapFromAscii(OPEN_ROOM),
    units: [spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle']), thug, spawn('c', 'hostile', { x: 8, y: 4 }, ['shock_maul'])],
    seed: opts.seed ?? 1,
    archive: opts.archive ?? [],
  });
  giveTurn(state, 'a');
  return state;
}

describe('capture chance', () => {
  it('rises from 0% at 75% HP to 100% at 25% HP', () => {
    const at = (hp: number) => capturePercent(getUnit(duel(hp), 'b'));
    expect(at(20)).toBe(0);
    expect(at(15)).toBe(0);
    expect(at(10)).toBe(50);
    expect(at(5)).toBe(100);
    expect(at(1)).toBe(100);
  });

  it('is easier on stunned or rooted foes and harder on elites and bosses', () => {
    const stunned = duel(10);
    getUnit(stunned, 'b').statuses.push({ id: 'rooted', turnsLeft: 1, sourceId: null });
    expect(capturePercent(getUnit(stunned, 'b'))).toBe(75);
    expect(capturePercent(getUnit(duel(10, { tier: 'elite' }), 'b'))).toBe(35);
    expect(capturePercent(getUnit(duel(10, { tier: 'boss' }), 'b'))).toBe(25);
    expect(capturePercent(getUnit(duel(5, { tier: 'boss' }), 'b'))).toBe(75);
  });

  it('cannot be attempted on healthy foes or out of range', () => {
    expect(validateCommand(duel(20), { type: 'useSkill', unitId: 'a', skillId: 'siphon', target: { x: 3, y: 1 } })).toMatch(/healthy/);
    const far = duel(2);
    getUnit(far, 'b').pos = { x: 4, y: 1 };
    expect(validateCommand(far, { type: 'useSkill', unitId: 'a', skillId: 'siphon', target: { x: 4, y: 1 } })).toMatch(/range/);
  });
});

describe('siphoning', () => {
  it('kills the target, records the skill and grants it as an echo for the fight', () => {
    const state = duel(4);
    const events = siphonAt(state, 3, 1);
    expect(events.find((e) => e.type === 'siphonAttempt')).toMatchObject({ chance: 100, success: true });
    expect(getUnit(state, 'b').state).toBe('dead');
    // Default pick: a new weapon before a utility.
    expect(state.siphoned).toEqual([{ by: 'a', templateId: 'scav_thug', skillId: 'shock_maul', isNew: true }]);
    const a = getUnit(state, 'a');
    expect(a.echo).toBe('shock_maul');
    expect(a.skills).toContain('shock_maul');
    expect(events.map((e) => e.type)).toContain('echoGained');
  });

  it('captures the chosen skill and rejects options the target does not carry', () => {
    const state = duel(4);
    expect(validateCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'siphon', target: { x: 3, y: 1 }, option: 'rail_rifle' })).toMatch(/carry/);
    siphonAt(state, 3, 1, 'mag_tether');
    expect(state.siphoned[0]).toMatchObject({ skillId: 'mag_tether', isNew: true });
    // The echo is usable right away (next action).
    const a = getUnit(state, 'a');
    a.economy.action = true;
    expect(validateCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'mag_tether', target: { x: 8, y: 4 } })).not.toMatch(/not on this unit/i);
  });

  it('knows which skills are new', () => {
    const state = duel(4, { archive: ['shock_maul'] });
    const b = getUnit(state, 'b');
    expect(newSkillsOn(state, b)).toEqual(['mag_tether']);
    expect(bestCaptureOption(state, b)).toBe('mag_tether');
    siphonAt(state, 3, 1, 'shock_maul');
    expect(state.siphoned[0]).toMatchObject({ skillId: 'shock_maul', isNew: false });
  });

  it('a later capture replaces the echo', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle']),
      spawn('b', 'hostile', { x: 2, y: 1 }, ['shock_maul'], {}, 1),
      spawn('c', 'hostile', { x: 1, y: 2 }, ['mag_tether'], {}, 1),
      spawn('d', 'hostile', { x: 8, y: 4 }, ['shock_maul']),
    ]);
    giveTurn(state, 'a');
    siphonAt(state, 2, 1);
    giveTurn(state, 'a');
    const events = siphonAt(state, 1, 2);
    expect(events.find((e) => e.type === 'echoGained')).toMatchObject({ skillId: 'mag_tether', replaced: 'shock_maul' });
    expect(getUnit(state, 'a').skills).not.toContain('shock_maul');
  });

  it('failure leaves the foe alive and backlashes the siphoner', () => {
    let failures = 0;
    let successes = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const state = duel(10, { seed }); // 50%
      const events = siphonAt(state, 3, 1);
      const attempt = events.find((e) => e.type === 'siphonAttempt');
      if (attempt?.type !== 'siphonAttempt') throw new Error('no attempt');
      expect(attempt.chance).toBe(50);
      expect(attempt.success).toBe(attempt.roll <= 50);
      if (attempt.success) {
        successes++;
        expect(getUnit(state, 'b').state).toBe('dead');
      } else {
        failures++;
        expect(getUnit(state, 'b').state).toBe('active');
        expect(events).toContainEqual(expect.objectContaining({ type: 'damaged', unitId: 'a', damageType: 'psionic' }));
        expect(state.siphoned).toEqual([]);
      }
    }
    expect(failures).toBeGreaterThan(5);
    expect(successes).toBeGreaterThan(5);
  });
});

describe('imprinting on a run', () => {
  it('imprints new captures automatically after the fight', () => {
    const meta = createNewMeta();
    const run = startRun(meta, ['rook'], 3);
    const room = nextRooms(run).find((r) => r.kind === 'combat')!;
    enterRoom(run, room.id);
    const combat = run.combat!;
    expect(combat.archive).toEqual(run.knownSkills);
    const known = run.knownSkills[0]!;
    combat.siphoned.push(
      { by: 'rook', templateId: 'scav_thug', skillId: 'mag_tether', isNew: true },
      { by: 'rook', templateId: 'scav_thug', skillId: known, isNew: false },
    );
    combat.outcome = 'victory';
    finishCombat(run);
    expect(run.phase).toBe('map');
    expect(run.pendingImprints).toEqual(['mag_tether']);
    expect(run.imprints).toEqual([{ skillId: 'mag_tether', from: 'scav_thug', by: 'rook' }]);
    expect(run.knownSkills).toContain('mag_tether');
    expect(run.log.at(-1)).toMatch(/imprinted Mag Tether/);
  });
});
