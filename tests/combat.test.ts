import { describe, expect, it } from 'vitest';
import {
  activeUnit,
  applyCommand,
  attackContext,
  createCombat,
  getSkill,
  getUnit,
  GRAZE_MARGIN,
  grazeChance,
  grazeDamage,
  hitChance,
  mapFromAscii,
  validateCommand,
  type CombatEvent,
} from '../src/core';
import { arena, giveTurn, OPEN_ROOM, spawn } from './helpers';

const types = (events: CombatEvent[]) => events.map((e) => e.type);

describe('combat setup', () => {
  it('rolls initiative deterministically and starts the first turn', () => {
    const make = () =>
      createCombat({
        map: mapFromAscii(OPEN_ROOM),
        units: [spawn('a', 'crew', { x: 1, y: 1 }, ['shock_maul']), spawn('b', 'hostile', { x: 8, y: 4 }, ['shock_maul'])],
        seed: 99,
      });
    const one = make();
    const two = make();
    expect(one.state.order).toEqual(two.state.order);
    expect(types(one.events)).toContain('turnStarted');
    const first = activeUnit(one.state)!;
    expect(first.economy).toMatchObject({ action: true, bonus: true, reaction: true, movement: 6 });
  });

  it('gives crew and hostiles their universal skills', () => {
    const state = arena(OPEN_ROOM, [spawn('a', 'crew', { x: 1, y: 1 }, ['shock_maul']), spawn('b', 'hostile', { x: 8, y: 4 }, ['shock_maul'])]);
    expect(getUnit(state, 'a').skills).toEqual(['shock_maul', 'dash', 'shove', 'interact', 'stabilize']);
    expect(getUnit(state, 'b').skills).toEqual(['shock_maul', 'dash', 'shove', 'interact']);
  });
});

describe('movement', () => {
  const setup = () => {
    const state = arena(OPEN_ROOM, [spawn('a', 'crew', { x: 1, y: 1 }, ['shock_maul']), spawn('b', 'hostile', { x: 8, y: 4 }, ['shock_maul'])]);
    giveTurn(state, 'a');
    return state;
  };

  it('spends movement along the path', () => {
    const state = setup();
    applyCommand(state, { type: 'move', unitId: 'a', to: { x: 4, y: 1 } });
    const a = getUnit(state, 'a');
    expect(a.pos).toEqual({ x: 4, y: 1 });
    expect(a.economy.movement).toBe(3);
  });

  it('rejects moves beyond range or onto occupied tiles', () => {
    const state = setup();
    expect(validateCommand(state, { type: 'move', unitId: 'a', to: { x: 8, y: 1 } })).toMatch(/range/);
    expect(validateCommand(state, { type: 'move', unitId: 'a', to: { x: 8, y: 4 } })).toMatch(/occupied/);
    expect(validateCommand(state, { type: 'move', unitId: 'b', to: { x: 7, y: 4 } })).toMatch(/turn/);
  });

  it('dash adds a second move', () => {
    const state = setup();
    applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'dash', target: { x: 1, y: 1 } });
    expect(getUnit(state, 'a').economy.movement).toBe(12);
  });
});

describe('action economy and cooldowns', () => {
  it('allows one action and one bonus action per turn', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle', 'quickdraw']),
      spawn('b', 'hostile', { x: 8, y: 1 }, ['shock_maul'], { maxHp: 500 }),
    ]);
    giveTurn(state, 'a');
    applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'rail_rifle', target: { x: 8, y: 1 } });
    expect(validateCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'rail_rifle', target: { x: 8, y: 1 } })).toMatch(/No action/);
    expect(validateCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'quickdraw', target: { x: 6, y: 1 } })).toMatch(/No unit/);
    applyCommand(state, { type: 'move', unitId: 'a', to: { x: 3, y: 1 } });
    expect(validateCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'quickdraw', target: { x: 8, y: 1 } })).toBeNull();
  });

  it('cooldown N makes a skill usable once every N turns', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 1, y: 1 }, ['target_paint']), // cooldown 3
      spawn('b', 'hostile', { x: 8, y: 1 }, ['shock_maul'], { maxHp: 500 }),
    ]);
    giveTurn(state, 'a');
    applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'target_paint', target: { x: 8, y: 1 } });
    const a = getUnit(state, 'a');
    expect(a.cooldowns['target_paint']).toBe(3);
    // Pass turns until it is a's turn again; the cooldown ticks down at each of a's turn starts.
    const usableOnTurn: boolean[] = [];
    for (let i = 0; i < 3; i++) {
      applyCommand(state, { type: 'endTurn', unitId: 'a' });
      while (activeUnit(state)!.id !== 'a') applyCommand(state, { type: 'endTurn', unitId: activeUnit(state)!.id });
      usableOnTurn.push((a.cooldowns['target_paint'] ?? 0) === 0);
    }
    expect(usableOnTurn).toEqual([false, false, true]);
  });
});

describe('attacks and damage', () => {
  it('only deals damage on hits and grazes, and logs every roll', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const state = arena(
        OPEN_ROOM,
        [spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle']), spawn('b', 'hostile', { x: 8, y: 1 }, ['shock_maul'], { maxHp: 500 })],
        seed,
      );
      giveTurn(state, 'a');
      const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'rail_rifle', target: { x: 8, y: 1 } });
      const roll = events.find((e) => e.type === 'attackRoll');
      expect(roll).toBeDefined();
      const damaged = events.some((e) => e.type === 'damaged' && e.unitId === 'b');
      expect(damaged).toBe(roll!.type === 'attackRoll' && (roll!.hit || !!roll!.graze));
    }
  });

  it('applies cover, high ground and ranged-in-melee modifiers', () => {
    const state = arena(
      ['########', '#......#', '#^..c..#', '#......#', '########'],
      [
        spawn('a', 'crew', { x: 1, y: 2 }, ['rail_rifle']),
        spawn('b', 'hostile', { x: 5, y: 2 }, ['shock_maul']),
        spawn('c', 'hostile', { x: 2, y: 1 }, ['shock_maul']),
      ],
    );
    const a = getUnit(state, 'a');
    const b = getUnit(state, 'b');
    const ctx = attackContext(state, a, b, getSkill('rail_rifle'));
    expect(ctx.bonus).toBe(4 + 1 + 2); // accuracy + skill + high ground
    expect(ctx.defense).toBe(12 + 2); // defense + cover
    expect(ctx.advantage).toBe(-1); // c is adjacent: ranged attack in melee
    expect(hitChance(ctx)).toBeCloseTo(0.7 * 0.7); // need 7+ on the lower of two d20s
  });

  it('energy shreds shields; toxic and psionic bypass them', () => {
    const run = (skill: string) => {
      const state = arena(
        OPEN_ROOM,
        [spawn('a', 'crew', { x: 1, y: 1 }, [skill], { accuracy: 100 }), spawn('b', 'hostile', { x: 3, y: 1 }, ['shock_maul'], { maxShield: 50, defense: 1 })],
        5,
      );
      giveTurn(state, 'a');
      const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: skill, target: { x: 3, y: 1 } });
      return events.find((e) => e.type === 'damaged');
    };
    const energy = run('arc_caster');
    expect(energy).toMatchObject({ type: 'damaged', hpLost: 0 });
    expect(energy?.type === 'damaged' && energy.shieldLost % 2).toBe(0);
    const psionic = run('mind_spike');
    expect(psionic).toMatchObject({ type: 'damaged', shieldLost: 0 });
    expect(psionic?.type === 'damaged' && psionic.hpLost).toBeGreaterThan(0);
  });

  it('honours immunities', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 1, y: 1 }, ['needle_pistol'], { accuracy: 100 }),
      spawn('b', 'hostile', { x: 3, y: 1 }, ['shock_maul'], { affinities: { toxic: 'immune' }, defense: 1 }),
    ]);
    giveTurn(state, 'a');
    applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'needle_pistol', target: { x: 3, y: 1 } });
    expect(getUnit(state, 'b').hp).toBe(30);
  });
});

describe('reactions', () => {
  it('walking out of reach provokes an opportunity attack', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 2, y: 2 }, ['rail_rifle']),
      spawn('b', 'hostile', { x: 3, y: 2 }, ['shock_maul']),
    ]);
    giveTurn(state, 'a');
    const events = applyCommand(state, { type: 'move', unitId: 'a', to: { x: 1, y: 4 } });
    expect(types(events)).toContain('reactionAttack');
    expect(getUnit(state, 'b').economy.reaction).toBe(false);
  });

  it('teleporting does not provoke', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 2, y: 2 }, ['phase_step']),
      spawn('b', 'hostile', { x: 3, y: 2 }, ['shock_maul']),
    ]);
    giveTurn(state, 'a');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'phase_step', target: { x: 6, y: 4 } });
    expect(types(events)).not.toContain('reactionAttack');
    expect(getUnit(state, 'a').pos).toEqual({ x: 6, y: 4 });
  });

  it('crew with a siphon hold their reaction against a weakened pattern carrier', () => {
    const setup = (crewSkills: string[], hp: number) => {
      const state = arena(OPEN_ROOM, [
        spawn('a', 'crew', { x: 2, y: 2 }, crewSkills),
        spawn('b', 'hostile', { x: 3, y: 2 }, ['mag_tether'], { maxHp: 20 }, hp),
      ]);
      giveTurn(state, 'b');
      return types(applyCommand(state, { type: 'move', unitId: 'b', to: { x: 6, y: 4 } }));
    };
    expect(setup(['shock_maul', 'siphon'], 8)).not.toContain('reactionAttack');
    expect(setup(['shock_maul', 'siphon'], 15)).toContain('reactionAttack'); // still healthy
    expect(setup(['shock_maul'], 8)).toContain('reactionAttack'); // no siphon in the party
  });
});

describe('statuses and surfaces', () => {
  it('stunned units lose their turn and the stun wears off', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle'], { initiative: 50 }),
      spawn('b', 'hostile', { x: 8, y: 4 }, ['shock_maul']),
    ]);
    getUnit(state, 'b').statuses.push({ id: 'stunned', turnsLeft: 1, sourceId: null });
    const events = applyCommand(state, { type: 'endTurn', unitId: 'a' });
    expect(types(events)).toContain('turnSkipped');
    expect(getUnit(state, 'b').statuses).toHaveLength(0);
    expect(activeUnit(state)!.id).toBe('a');
  });

  it('burning ticks at turn start', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle'], { initiative: 50 }),
      spawn('b', 'hostile', { x: 8, y: 4 }, ['shock_maul']),
    ]);
    getUnit(state, 'b').statuses.push({ id: 'burning', turnsLeft: 2, sourceId: 'a' });
    applyCommand(state, { type: 'endTurn', unitId: 'a' });
    expect(getUnit(state, 'b').hp).toBeLessThan(30);
  });

  it('walking through fire sets you alight; pushes into walls hurt', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 1, y: 2 }, ['shock_maul'], { power: 100 }),
      spawn('b', 'hostile', { x: 2, y: 2 }, ['shock_maul'], { saves: { body: -100, reflex: 0, mind: 0 } }),
    ]);
    state.map.surfaces['3,2'] = { surface: 'fire', turnsLeft: null };
    giveTurn(state, 'a');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'shove', target: { x: 2, y: 2 } });
    const b = getUnit(state, 'b');
    expect(b.pos).toEqual({ x: 4, y: 2 });
    expect(b.statuses.map((s) => s.id)).toContain('burning');
    expect(types(events)).toContain('forcedMove');
  });

  it('area skills paint surfaces that hurt anyone standing in them', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 1, y: 1 }, ['incendiary_grenade']),
      spawn('b', 'hostile', { x: 6, y: 3 }, ['shock_maul'], { maxHp: 500 }),
    ]);
    giveTurn(state, 'a');
    applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'incendiary_grenade', target: { x: 6, y: 3 } });
    expect(state.map.surfaces['6,3']?.surface).toBe('fire');
    expect(state.map.surfaces['7,4']?.surface).toBe('fire');
    expect(getUnit(state, 'b').statuses.map((s) => s.id)).toContain('burning');
  });
});

describe('siphon, downs and outcomes', () => {
  it('crew go down instead of dying and can be stabilised', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 1, y: 1 }, ['shock_maul']),
      spawn('m', 'crew', { x: 2, y: 1 }, ['shock_maul'], {}, 0),
      spawn('b', 'hostile', { x: 8, y: 4 }, ['shock_maul']),
    ]);
    expect(getUnit(state, 'm').state).toBe('downed');
    giveTurn(state, 'a');
    applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'stabilize', target: { x: 2, y: 1 } });
    const m = getUnit(state, 'm');
    expect(m.state).toBe('active');
    expect(m.hp).toBeGreaterThanOrEqual(1);
  });

  it('ends in victory when every hostile falls', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 1, y: 1 }, ['shock_maul'], { accuracy: 100, power: 100 }),
      spawn('b', 'hostile', { x: 2, y: 1 }, ['shock_maul'], { defense: 1 }),
    ]);
    giveTurn(state, 'a');
    // nat 1 always misses, so retry across turns until it lands.
    for (let i = 0; i < 20 && state.outcome === 'ongoing'; i++) {
      giveTurn(state, 'a');
      applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'shock_maul', target: { x: 2, y: 1 } });
    }
    expect(state.outcome).toBe('victory');
    expect(validateCommand(state, { type: 'endTurn', unitId: 'a' })).toMatch(/over/);
  });
});

describe('grazes', () => {
  it('a miss by 2 or less deals the skill lowest damage, and nothing else', () => {
    let grazes = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const state = arena(OPEN_ROOM, [spawn('a', 'crew', { x: 2, y: 1 }, ['rail_rifle']), spawn('b', 'hostile', { x: 8, y: 1 }, [], { defense: 16 })], seed);
      giveTurn(state, 'a');
      const before = getUnit(state, 'b').hp;
      const events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'rail_rifle', target: { x: 8, y: 1 } });
      const roll = events.find((e) => e.type === 'attackRoll');
      if (!roll || roll.type !== 'attackRoll' || roll.hit) continue;
      const lost = before - getUnit(state, 'b').hp;
      if (roll.graze) {
        grazes++;
        expect(roll.natural).not.toBe(1);
        expect(roll.total).toBeGreaterThanOrEqual(roll.defense - GRAZE_MARGIN);
        expect(lost).toBe(grazeDamage(getUnit(state, 'a'), getSkill('rail_rifle')));
      } else {
        expect(roll.natural === 1 || roll.total < roll.defense - GRAZE_MARGIN).toBe(true);
        expect(lost).toBe(0);
      }
    }
    expect(grazes).toBeGreaterThan(0);
  });

  it('the preview shows the graze chance', () => {
    const ctx = { bonus: 4, defense: 16, advantage: 0, notes: [] };
    expect(hitChance(ctx)).toBeCloseTo(0.45);
    expect(grazeChance(ctx)).toBeCloseTo(0.1);
  });
});
