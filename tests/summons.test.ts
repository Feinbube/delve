import { describe, expect, it } from 'vitest';
import { activeUnit, applyCommand, capturableSkills, decide, getUnit, playAiTurn, siphonBlocker, type CombatState } from '../src/core';
import { arena, giveTurn, OPEN_ROOM, passUntil, spawn } from './helpers';

const summonsOf = (state: CombatState, ownerId: string) => state.units.filter((u) => u.summon?.ownerId === ownerId);
const live = (state: CombatState, ownerId: string) => summonsOf(state, ownerId).filter((u) => u.state === 'active');

function withTurret(): CombatState {
  const state = arena(OPEN_ROOM, [
    spawn('eng', 'crew', { x: 1, y: 1 }, ['deploy_turret', 'arc_caster']),
    spawn('foe', 'hostile', { x: 8, y: 4 }, ['shock_maul'], { maxHp: 200 }),
    spawn('foe2', 'hostile', { x: 8, y: 1 }, ['shock_maul'], { maxHp: 200 }),
  ]);
  giveTurn(state, 'eng');
  return state;
}

describe('summons', () => {
  it('calls a unit onto the caster\'s side, acting right after the caster', () => {
    const state = withTurret();
    const events = applyCommand(state, { type: 'useSkill', unitId: 'eng', skillId: 'deploy_turret', target: { x: 3, y: 2 } });
    const [turret] = summonsOf(state, 'eng');
    expect(turret).toMatchObject({ faction: 'crew', sourceId: 'autoturret', pos: { x: 3, y: 2 }, hp: 12, shield: 6, state: 'active' });
    expect(turret!.summon).toEqual({ ownerId: 'eng', skillId: 'deploy_turret', turnsLeft: 3 });
    expect(events).toContainEqual({ type: 'summoned', unitId: turret!.id, ownerId: 'eng', summonId: 'autoturret', pos: { x: 3, y: 2 }, turns: 3 });
    expect(state.order[state.order.indexOf('eng') + 1]).toBe(turret!.id);
    applyCommand(state, { type: 'endTurn', unitId: 'eng' });
    expect(activeUnit(state)?.id).toBe(turret!.id);
  });

  it('needs an empty walkable tile', () => {
    const state = withTurret();
    expect(() => applyCommand(state, { type: 'useSkill', unitId: 'eng', skillId: 'deploy_turret', target: { x: 0, y: 0 } })).toThrow();
  });

  it('leaves after its turns run out', () => {
    const state = withTurret();
    applyCommand(state, { type: 'useSkill', unitId: 'eng', skillId: 'deploy_turret', target: { x: 3, y: 2 } });
    const id = summonsOf(state, 'eng')[0]!.id;
    const events = [];
    for (let turn = 0; turn < 3; turn++) {
      events.push(...passUntil(state, id));
      events.push(...applyCommand(state, { type: 'endTurn', unitId: id }));
    }
    expect(getUnit(state, id).state).toBe('dead');
    expect(events).toContainEqual({ type: 'unsummoned', unitId: id, reason: 'expired' });
  });

  it('collapses when its caster goes down', () => {
    const state = withTurret();
    applyCommand(state, { type: 'useSkill', unitId: 'eng', skillId: 'deploy_turret', target: { x: 3, y: 2 } });
    const eng = getUnit(state, 'eng');
    const foe = getUnit(state, 'foe');
    foe.pos = { x: 2, y: 1 };
    foe.stats.accuracy = 40;
    eng.hp = 1;
    giveTurn(state, 'foe');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'foe', skillId: 'shock_maul', target: eng.pos });
    expect(eng.state).toBe('downed');
    expect(live(state, 'eng')).toEqual([]);
    expect(events.some((e) => e.type === 'unsummoned' && e.reason === 'ownerDown')).toBe(true);
  });

  it('a new cast replaces the old pack', () => {
    const state = withTurret();
    applyCommand(state, { type: 'useSkill', unitId: 'eng', skillId: 'deploy_turret', target: { x: 3, y: 2 } });
    const first = summonsOf(state, 'eng')[0]!.id;
    giveTurn(state, 'eng');
    getUnit(state, 'eng').cooldowns = {};
    const events = applyCommand(state, { type: 'useSkill', unitId: 'eng', skillId: 'deploy_turret', target: { x: 3, y: 3 } });
    expect(events).toContainEqual({ type: 'unsummoned', unitId: first, reason: 'replaced' });
    expect(live(state, 'eng').map((u) => u.pos)).toEqual([{ x: 3, y: 3 }]);
  });

  it('packs spread onto free tiles around the target', () => {
    const state = arena(OPEN_ROOM, [spawn('mom', 'hostile', { x: 5, y: 2 }, ['spawn_brood']), spawn('c', 'crew', { x: 1, y: 1 }, ['shock_maul'])]);
    giveTurn(state, 'mom');
    applyCommand(state, { type: 'useSkill', unitId: 'mom', skillId: 'spawn_brood', target: { x: 4, y: 2 } });
    const brood = live(state, 'mom');
    expect(brood).toHaveLength(2);
    expect(brood[0]!.pos).toEqual({ x: 4, y: 2 });
    expect(brood.every((u) => u.faction === 'hostile' && u.sourceId === 'skitterling')).toBe(true);
    expect(new Set(brood.map((u) => `${u.pos.x},${u.pos.y}`)).size).toBe(2);
  });

  it('summons never decide a fight', () => {
    const state = arena(OPEN_ROOM, [
      spawn('mom', 'hostile', { x: 5, y: 2 }, ['spawn_brood'], { maxHp: 10 }),
      spawn('c', 'crew', { x: 1, y: 1 }, ['rail_rifle'], { accuracy: 40 }),
    ]);
    giveTurn(state, 'mom');
    applyCommand(state, { type: 'useSkill', unitId: 'mom', skillId: 'spawn_brood', target: { x: 4, y: 2 } });
    getUnit(state, 'mom').hp = 1;
    giveTurn(state, 'c');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'c', skillId: 'rail_rifle', target: { x: 5, y: 2 } });
    expect(state.outcome).toBe('victory');
    expect(events.filter((e) => e.type === 'unsummoned')).toHaveLength(2);
  });

  it('carries nothing to siphon', () => {
    const state = withTurret();
    applyCommand(state, { type: 'useSkill', unitId: 'eng', skillId: 'deploy_turret', target: { x: 3, y: 2 } });
    const turret = summonsOf(state, 'eng')[0]!;
    expect(capturableSkills(turret)).toEqual([]);
    expect(siphonBlocker(turret)).toBe('No skills to siphon');
  });

  it('the AI calls summons and summons fight on their own', () => {
    const state = arena(OPEN_ROOM, [
      spawn('mom', 'hostile', { x: 8, y: 4 }, ['spawn_brood']),
      spawn('c', 'crew', { x: 1, y: 1 }, ['shock_maul'], { maxHp: 200 }),
    ]);
    giveTurn(state, 'mom');
    const plan = decide(state);
    expect(plan.some((cmd) => cmd.type === 'useSkill' && cmd.skillId === 'spawn_brood')).toBe(true);
    playAiTurn(state);
    const brood = live(state, 'mom');
    expect(brood.length).toBeGreaterThan(0);
    // The brood takes its turns (moves or claws) without a player.
    expect(activeUnit(state)?.summon).toBeDefined();
    const before = { ...brood[0]!.pos };
    const events = playAiTurn(state);
    expect(events.some((e) => (e.type === 'moved' && e.unitId === brood[0]!.id) || e.type === 'attackRoll') || before.x !== brood[0]!.pos.x).toBe(true);
  });
});
