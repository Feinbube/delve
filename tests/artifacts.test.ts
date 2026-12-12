import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  ARTIFACTS,
  BREAKS,
  createNewMeta,
  damageBonuses,
  equipArtifact,
  getSkill,
  getUnit,
  grantReward,
  normalizeMeta,
  stat,
  startExpedition,
  startFight,
  CONTRACTS,
  type CombatEvent,
  type MetaState,
  type UnitSpawn,
} from '../src/core';
import { arena, giveTurn, OPEN_ROOM, passUntil, spawn } from './helpers';

const bearing = (artifact: string, s: UnitSpawn): UnitSpawn => ({ ...s, artifact });
const triggered = (events: CombatEvent[], id: string) => events.filter((e) => e.type === 'artifactTriggered' && e.unitId === id).length;

describe('artifacts in combat', () => {
  it('damage bonus: extra dice against a target in the right condition', () => {
    const state = arena(OPEN_ROOM, [bearing('ember_charm', spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle'])), spawn('b', 'hostile', { x: 5, y: 1 }, ['shock_maul'])]);
    const a = getUnit(state, 'a');
    const b = getUnit(state, 'b');
    const rifle = getSkill('rail_rifle').effects.find((e) => e.type === 'damage')!;
    if (rifle.type !== 'damage') throw new Error('rail rifle deals damage');
    expect(damageBonuses(a, b, rifle)).toEqual([]);
    b.statuses.push({ id: 'burning', turnsLeft: 2, sourceId: 'a' });
    expect(damageBonuses(a, b, rifle)).toEqual([{ when: 'burning', dice: '1d4' }]);
  });

  it('while: a stat bonus only while the bearer meets the condition', () => {
    const state = arena(OPEN_ROOM, [bearing('grit_totem', spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle'], { defense: 12, maxHp: 30 })), spawn('b', 'hostile', { x: 5, y: 1 }, ['shock_maul'])]);
    const a = getUnit(state, 'a');
    expect(stat(a, 'defense')).toBe(12);
    a.hp = 10;
    expect(stat(a, 'defense')).toBe(14);
  });

  it('fight start: the bearer opens the fight buffed', () => {
    const state = arena(OPEN_ROOM, [bearing('ambush_lens', spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle'])), spawn('b', 'hostile', { x: 5, y: 1 }, ['shock_maul'])]);
    expect(getUnit(state, 'a').statuses.some((s) => s.id === 'focused')).toBe(true);
  });

  it('turn start: Regen Moss heals only while wounded', () => {
    const state = arena(OPEN_ROOM, [
      bearing('regen_moss', spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle'], { maxHp: 30 }, 10)),
      spawn('b', 'hostile', { x: 8, y: 4 }, ['shock_maul']),
    ]);
    const a = getUnit(state, 'a');
    giveTurn(state, 'b');
    const events = [...applyCommand(state, { type: 'endTurn', unitId: 'b' }), ...passUntil(state, 'a')];
    expect(triggered(events, 'a')).toBe(1);
    expect(a.hp).toBeGreaterThan(10);
  });

  it('kill: Blood Idol heals the bearer when it destroys a foe', () => {
    const state = arena(OPEN_ROOM, [
      bearing('blood_idol', spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle'], { accuracy: 40, maxHp: 30 }, 5)),
      spawn('b', 'hostile', { x: 5, y: 1 }, ['shock_maul'], {}, 1),
      spawn('c', 'hostile', { x: 8, y: 4 }, ['shock_maul']),
    ]);
    giveTurn(state, 'a');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'rail_rifle', target: { x: 5, y: 1 } });
    expect(getUnit(state, 'b').state).toBe('dead');
    expect(triggered(events, 'a')).toBe(1);
    expect(getUnit(state, 'a').hp).toBeGreaterThan(5);
  });

  it('kill effects can reach allies nearby (War Drum)', () => {
    const state = arena(OPEN_ROOM, [
      bearing('war_drum', spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle'], { accuracy: 40 })),
      spawn('ally', 'crew', { x: 3, y: 2 }, ['rail_rifle']),
      spawn('far', 'crew', { x: 8, y: 4 }, ['rail_rifle']),
      spawn('b', 'hostile', { x: 5, y: 1 }, ['shock_maul'], {}, 1),
      spawn('c', 'hostile', { x: 8, y: 1 }, ['shock_maul']),
    ]);
    giveTurn(state, 'a');
    applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'rail_rifle', target: { x: 5, y: 1 } });
    const focused = (id: string) => getUnit(state, id).statuses.some((s) => s.id === 'focused');
    expect([focused('a'), focused('ally'), focused('far')]).toEqual([true, true, false]);
  });

  it('last stand: once per fight, a killing blow leaves the bearer at 1 HP', () => {
    const state = arena(OPEN_ROOM, [
      bearing('phoenix_cell', spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle'], {}, 3)),
      spawn('b', 'hostile', { x: 2, y: 1 }, ['shock_maul'], { accuracy: 40, power: 20 }),
    ]);
    const a = getUnit(state, 'a');
    giveTurn(state, 'b');
    const first = applyCommand(state, { type: 'useSkill', unitId: 'b', skillId: 'shock_maul', target: a.pos });
    expect(a.hp).toBe(1);
    expect(a.state).toBe('active');
    expect(triggered(first, 'a')).toBe(1);
    giveTurn(state, 'b');
    applyCommand(state, { type: 'useSkill', unitId: 'b', skillId: 'shock_maul', target: a.pos });
    expect(a.state).toBe('downed');
  });
});

describe('artifacts on the ship', () => {
  it('rewards go to the inventory and sockets swap freely', () => {
    const meta: MetaState = createNewMeta();
    grantReward(meta, { kind: 'artifact', artifact: 'ember_charm' });
    grantReward(meta, { kind: 'artifact', artifact: 'grit_totem' });
    const id = meta.roster[0]!.id;
    equipArtifact(meta, id, 'ember_charm');
    expect(meta.roster[0]!.artifact).toBe('ember_charm');
    equipArtifact(meta, id, 'grit_totem');
    expect(meta.roster[0]!.artifact).toBe('grit_totem');
    expect(meta.inventory.artifacts).toEqual(['ember_charm']);
    equipArtifact(meta, id, null);
    expect(meta.inventory.artifacts.sort()).toEqual(['ember_charm', 'grit_totem']);
    expect(() => equipArtifact(meta, id, 'phoenix_cell')).toThrow();
  });

  it('older saves get an empty socket and inventory', () => {
    const meta = createNewMeta() as unknown as { inventory: Record<string, unknown>; roster: Record<string, unknown>[] };
    delete meta.inventory.artifacts;
    delete meta.roster[0]!.artifact;
    const fixed = normalizeMeta(meta as unknown as MetaState);
    expect(fixed.inventory.artifacts).toEqual([]);
    expect(fixed.roster[0]!.artifact).toBeNull();
  });

  it('the socketed artifact comes along into fights', () => {
    const meta = createNewMeta();
    grantReward(meta, { kind: 'artifact', artifact: 'aegis_shard' });
    const lead = meta.roster[0]!.id;
    equipArtifact(meta, lead, 'aegis_shard');
    const exp = startExpedition(meta, 'shakedown', meta.roster.map((m) => m.id), 3);
    startFight(exp, [exp.hostiles[0]!.group]);
    const unit = exp.combat!.units.find((u) => u.id === lead)!;
    expect(unit.artifact).toBe('aegis_shard');
    expect(unit.statuses.some((s) => s.id === 'barrier')).toBe(true);
  });

  it('every artifact is paid out by some contract (keepsakes come from the life path)', () => {
    const paid = new Set(CONTRACTS.flatMap((c) => c.objectives.flatMap((o) => o.rewards.flatMap((r) => (r.kind === 'artifact' ? [r.artifact] : [])))));
    for (const b of BREAKS) paid.add(b.keepsake);
    expect(ARTIFACTS.map((a) => a.id).filter((id) => !paid.has(id))).toEqual([]);
  });
});
