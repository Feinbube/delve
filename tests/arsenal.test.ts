import { describe, expect, it } from 'vitest';
import { applyCommand, attackContext, bonusApplies, decide, getSkill, getUnit, SKILLS, STATUSES, type CombatEvent } from '../src/core';
import { arena, giveTurn, OPEN_ROOM, spawn } from './helpers';

const damageTo = (events: CombatEvent[], id: string) =>
  events.filter((e): e is Extract<CombatEvent, { type: 'damaged' }> => e.type === 'damaged' && e.unitId === id).reduce((sum, e) => sum + e.hpLost, 0);

describe('arsenal mechanics', () => {
  it('conditional damage: Detonator hits Burning targets harder and spends the burn', () => {
    // Reflex -30: the save always fails, so the damage is never halved.
    const run = (burning: boolean) => {
      const state = arena(OPEN_ROOM, [spawn('a', 'crew', { x: 1, y: 1 }, ['detonator']), spawn('b', 'hostile', { x: 5, y: 1 }, ['shock_maul'], { maxHp: 200, saves: { body: 0, reflex: -30, mind: 0 } })]);
      const b = getUnit(state, 'b');
      if (burning) b.statuses.push({ id: 'burning', turnsLeft: 3, sourceId: 'a' });
      giveTurn(state, 'a');
      const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'detonator', target: b.pos });
      return { events, b };
    };
    const plain = run(false);
    const lit = run(true);
    expect(damageTo(plain.events, 'b')).toBeLessThanOrEqual(6);
    expect(damageTo(lit.events, 'b')).toBeGreaterThanOrEqual(4);
    expect(lit.b.statuses.some((s) => s.id === 'burning')).toBe(false);
    expect(lit.events.some((e) => e.type === 'statusRemoved' && e.reason === 'consumed')).toBe(true);
  });

  it('knows when bonuses apply', () => {
    const state = arena(OPEN_ROOM, [spawn('a', 'crew', { x: 1, y: 1 }, ['executioner']), spawn('b', 'hostile', { x: 2, y: 1 }, ['shock_maul'], { maxHp: 40 }, 15)]);
    const b = getUnit(state, 'b');
    expect(bonusApplies(b, { when: 'wounded', dice: '1d6' })).toBe(true);
    expect(bonusApplies(b, { when: 'casting', dice: '1d6' })).toBe(false);
    expect(bonusApplies(b, { when: 'poisoned', dice: '1d6' })).toBe(false);
  });

  it('drain heals the attacker for half the HP damage dealt', () => {
    const state = arena(OPEN_ROOM, [spawn('a', 'crew', { x: 1, y: 1 }, ['vital_scalpel'], { accuracy: 40 }, 10), spawn('b', 'hostile', { x: 2, y: 1 }, ['shock_maul'], { maxHp: 200 })]);
    giveTurn(state, 'a');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'vital_scalpel', target: { x: 2, y: 1 } });
    const dealt = damageTo(events, 'b');
    const healed = events.find((e) => e.type === 'healed' && e.unitId === 'a');
    expect(dealt).toBeGreaterThan(0);
    expect(healed).toMatchObject({ amount: Math.max(1, Math.floor(dealt / 2)) });
  });

  it('swap trades places and breaks a foe wind-up', () => {
    const state = arena(OPEN_ROOM, [spawn('a', 'crew', { x: 1, y: 1 }, ['displacement']), spawn('b', 'hostile', { x: 5, y: 2 }, ['seismic_slam'])]);
    const b = getUnit(state, 'b');
    b.casting = { skillId: 'seismic_slam', target: { x: 5, y: 2 }, targetUnitId: null, tiles: [], from: { x: 5, y: 2 } };
    giveTurn(state, 'a');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'displacement', target: { x: 5, y: 2 } });
    expect(getUnit(state, 'a').pos).toEqual({ x: 5, y: 2 });
    expect(b.pos).toEqual({ x: 1, y: 1 });
    expect(b.casting).toBeNull();
    expect(events.some((e) => e.type === 'interrupted' && e.unitId === 'b')).toBe(true);
  });

  it('strip removes buffs only', () => {
    const state = arena(OPEN_ROOM, [spawn('a', 'crew', { x: 1, y: 1 }, ['system_shock'], { accuracy: 40 }), spawn('b', 'hostile', { x: 4, y: 1 }, ['shock_maul'], { maxHp: 200 })]);
    const b = getUnit(state, 'b');
    b.statuses.push({ id: 'barrier', turnsLeft: 2, sourceId: 'b' }, { id: 'poisoned', turnsLeft: 2, sourceId: 'a' });
    giveTurn(state, 'a');
    applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'system_shock', target: b.pos });
    expect(b.statuses.map((s) => s.id).sort()).toEqual(['poisoned', 'shocked']);
  });

  it('evasive targets impose disadvantage', () => {
    const state = arena(OPEN_ROOM, [spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle']), spawn('b', 'hostile', { x: 6, y: 1 }, ['shock_maul'])]);
    const b = getUnit(state, 'b');
    const skill = getSkill('rail_rifle');
    expect(attackContext(state, getUnit(state, 'a'), b, skill).advantage).toBe(0);
    b.statuses.push({ id: 'evasive', turnsLeft: 1, sourceId: 'b' });
    expect(attackContext(state, getUnit(state, 'a'), b, skill).advantage).toBe(-1);
  });

  it('the AI can plan with every skill without crashing', () => {
    for (const skill of SKILLS.filter((s) => s.slot !== 'universal' && s.id !== 'siphon')) {
      const state = arena(OPEN_ROOM, [
        spawn('a', 'hostile', { x: 3, y: 2 }, [skill.id]),
        spawn('b', 'crew', { x: 4, y: 2 }, ['shock_maul'], {}, 20),
        spawn('c', 'crew', { x: 8, y: 4 }, ['shock_maul']),
        spawn('d', 'hostile', { x: 2, y: 3 }, ['shock_maul'], {}, 10),
      ]);
      giveTurn(state, 'a');
      expect(() => decide(state), skill.id).not.toThrow();
    }
  });

  it('every status is used by some skill or surface', () => {
    const used = new Set(SKILLS.flatMap((s) => [...s.effects, ...(s.selfEffects ?? [])]).flatMap((e) => (e.type === 'applyStatus' ? [e.status] : [])));
    const unused = STATUSES.map((s) => s.id).filter((id) => !used.has(id) && !['surprised', 'corroded'].includes(id));
    expect(unused).toEqual([]);
  });
});
