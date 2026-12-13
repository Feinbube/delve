import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  createNewMeta,
  decide,
  DISCIPLINES,
  getMember,
  getSkill,
  getUnit,
  pairOf,
  PAIRS,
  setSecondary,
  targetBlocker,
  unlockedSkills,
  validateBar,
  XP_THRESHOLDS,
  type CombatState,
} from '../src/core';
import { arena, giveTurn, OPEN_ROOM, spawn } from './helpers';

const live = (state: CombatState, ownerId: string) => state.units.filter((u) => u.summon?.ownerId === ownerId && u.state === 'active');

/** A crew caster, a slain foe at (4,2) and a live one at (7,2). */
function graveyard(skills: string[]): CombatState {
  const state = arena(OPEN_ROOM, [
    spawn('nec', 'crew', { x: 1, y: 2 }, [...skills, 'leech_bolt'], { power: 0 }),
    spawn('dead', 'hostile', { x: 4, y: 2 }, ['shock_maul', 'hand_grenade', 'cleave']),
    spawn('foe', 'hostile', { x: 7, y: 2 }, ['shock_maul'], { maxHp: 300 }),
  ]);
  const dead = getUnit(state, 'dead');
  dead.hp = 0;
  dead.state = 'dead';
  giveTurn(state, 'nec');
  return state;
}

describe('the Necrotech: corpses', () => {
  it('Reanimate raises a slain foe on the caster\'s side, at half HP, with its own skills', () => {
    const state = graveyard(['raise_dead']);
    const events = applyCommand(state, { type: 'useSkill', unitId: 'nec', skillId: 'raise_dead', target: { x: 4, y: 2 } });
    const [risen] = live(state, 'nec');
    expect(risen).toMatchObject({ faction: 'crew', sourceId: 'scav_thug', name: 'Risen dead', hp: 15, pos: { x: 4, y: 2 } });
    expect(risen!.stats.maxHp).toBe(15);
    expect(risen!.skills).toContain('shock_maul');
    expect(risen!.skills).not.toContain('hand_grenade');
    expect(events.some((e) => e.type === 'raised' && e.corpseId === 'dead')).toBe(true);
    expect(getUnit(state, 'dead').spent).toBe(true);
    // A used body cannot be raised again.
    giveTurn(state, 'nec');
    state.units.find((u) => u.id === 'nec')!.cooldowns = {};
    expect(targetBlocker(state, getUnit(state, 'nec'), getSkill('raise_dead'), { x: 4, y: 2 })).toBe('Needs a corpse');
  });

  it('needs a corpse, and keeps at most two risen', () => {
    const state = graveyard(['raise_dead']);
    expect(() => applyCommand(state, { type: 'useSkill', unitId: 'nec', skillId: 'raise_dead', target: { x: 3, y: 2 } })).toThrow();
    for (const [i, x] of [3, 4, 5].entries()) {
      state.units.push({ ...structuredClone(getUnit(state, 'dead')), id: `body${i}`, pos: { x, y: 3 }, spent: false });
    }
    for (const x of [3, 4, 5]) {
      giveTurn(state, 'nec');
      getUnit(state, 'nec').cooldowns = {};
      applyCommand(state, { type: 'useSkill', unitId: 'nec', skillId: 'raise_dead', target: { x, y: 3 } });
    }
    expect(live(state, 'nec')).toHaveLength(2);
  });

  it('Corpse Burst blows a body up under its friends and uses it', () => {
    const state = graveyard(['corpse_burst']);
    const foe = getUnit(state, 'foe');
    foe.pos = { x: 5, y: 2 };
    const events = applyCommand(state, { type: 'useSkill', unitId: 'nec', skillId: 'corpse_burst', target: { x: 4, y: 2 } });
    expect(events.some((e) => e.type === 'damaged' && e.unitId === 'foe')).toBe(true);
    expect(events.some((e) => e.type === 'corpseSpent' && e.corpseId === 'dead')).toBe(true);
    expect(getUnit(state, 'dead').spent).toBe(true);
  });

  it('Sacrifice spends one of your own summons in a blast', () => {
    const state = arena(OPEN_ROOM, [
      spawn('nec', 'crew', { x: 1, y: 2 }, ['bone_thrall', 'sacrifice', 'leech_bolt']),
      spawn('foe', 'hostile', { x: 6, y: 2 }, ['shock_maul'], { maxHp: 300 }),
    ]);
    const [thrall] = live(state, 'nec');
    expect(thrall?.sourceId).toBe('rigged_corpse');
    thrall!.pos = { x: 5, y: 2 };
    giveTurn(state, 'nec');
    expect(() => applyCommand(state, { type: 'useSkill', unitId: 'nec', skillId: 'sacrifice', target: { x: 6, y: 2 } })).toThrow();
    const events = applyCommand(state, { type: 'useSkill', unitId: 'nec', skillId: 'sacrifice', target: { x: 5, y: 2 } });
    expect(events).toContainEqual({ type: 'unsummoned', unitId: thrall!.id, reason: 'spent' });
    expect(events.some((e) => e.type === 'damaged' && e.unitId === 'foe')).toBe(true);
  });

  it('a hostile Necrotech raises its own fallen, and the AI wants to', () => {
    const state = arena(OPEN_ROOM, [
      spawn('crew', 'crew', { x: 1, y: 2 }, ['rail_rifle'], { maxHp: 300 }),
      spawn('ally', 'hostile', { x: 5, y: 2 }, ['shock_maul']),
      spawn('necro', 'hostile', { x: 7, y: 2 }, ['raise_dead', 'leech_bolt']),
    ]);
    const ally = getUnit(state, 'ally');
    ally.hp = 0;
    ally.state = 'dead';
    giveTurn(state, 'necro');
    const plan = decide(state);
    expect(plan.some((c) => c.type === 'useSkill' && c.skillId === 'raise_dead')).toBe(true);
    for (const c of plan) applyCommand(state, c);
    expect(live(state, 'necro')[0]).toMatchObject({ faction: 'hostile', sourceId: 'scav_thug' });
  });
});

describe('the Biomancer: the pack', () => {
  it('starts every fight with a Splice Wolf, and Pack Command makes it strike at once', () => {
    const state = arena(OPEN_ROOM, [
      spawn('bio', 'crew', { x: 1, y: 2 }, ['bonded_beast', 'pack_command', 'barbed_lash'], { power: 0 }),
      spawn('foe', 'hostile', { x: 6, y: 2 }, ['shock_maul'], { maxHp: 300, defense: 0 }),
    ]);
    const [wolf] = live(state, 'bio');
    expect(wolf?.sourceId).toBe('splice_wolf');
    wolf!.pos = { x: 5, y: 2 };
    giveTurn(state, 'bio');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'bio', skillId: 'pack_command', target: { x: 6, y: 2 } });
    expect(events.some((e) => e.type === 'statusApplied' && e.unitId === 'foe' && e.status === 'marked')).toBe(true);
    expect(events.some((e) => e.type === 'skillUsed' && e.unitId === wolf!.id)).toBe(true);
    // The wolf's own turn is untouched: it still acts after the biomancer.
    expect(getUnit(state, 'bio').economy.bonus).toBe(false);
  });

  it('a summon too far away does not strike', () => {
    const state = arena(OPEN_ROOM, [
      spawn('bio', 'crew', { x: 1, y: 1 }, ['bonded_beast', 'pack_command', 'barbed_lash']),
      spawn('foe', 'hostile', { x: 7, y: 4 }, ['shock_maul'], { maxHp: 300 }),
    ]);
    const [wolf] = live(state, 'bio');
    wolf!.pos = { x: 1, y: 2 };
    giveTurn(state, 'bio');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'bio', skillId: 'pack_command', target: { x: 7, y: 4 } });
    expect(events.some((e) => e.type === 'skillUsed' && e.unitId === wolf!.id)).toBe(false);
  });

  it('Snare Vines grows Overgrowth that tangles', () => {
    const state = arena(OPEN_ROOM, [
      spawn('bio', 'crew', { x: 1, y: 2 }, ['snare_vines', 'barbed_lash']),
      spawn('foe', 'hostile', { x: 5, y: 2 }, ['shock_maul'], { maxHp: 300 }),
    ]);
    giveTurn(state, 'bio');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'bio', skillId: 'snare_vines', target: { x: 5, y: 2 } });
    expect(events.some((e) => e.type === 'surfaceCreated' && e.surface === 'overgrowth')).toBe(true);
  });
});

describe('multiclassing: pair techniques', () => {
  it('every pair of classes has its own technique', () => {
    expect(PAIRS).toHaveLength((DISCIPLINES.length * (DISCIPLINES.length - 1)) / 2);
    for (const a of DISCIPLINES) {
      expect(pairOf(a, a)).toBeNull();
      expect(pairOf(a, null)).toBeNull();
      for (const b of DISCIPLINES) if (a !== b) expect(pairOf(a, b)).toBe(pairOf(b, a));
    }
    expect(new Set(PAIRS.map((p) => p.skill)).size).toBe(PAIRS.length);
  });

  it('taking a secondary class teaches the pairing\'s technique and records it; dropping it forgets', () => {
    const meta = createNewMeta();
    const rook = getMember(meta, 'rook');
    rook.xp = XP_THRESHOLDS[3]!;
    rook.bar = rook.bar.map((id, i) => (i >= 6 ? null : id));
    setSecondary(meta, 'rook', 'necrotech');
    expect(unlockedSkills(rook)).toContain('blood_oath');
    expect(rook.bar).toContain('blood_oath');
    expect(meta.pairs).toEqual(['blood_oath']);
    expect(validateBar(rook)).toEqual([]);
    setSecondary(meta, 'rook', 'medic');
    expect(unlockedSkills(rook)).not.toContain('blood_oath');
    expect(rook.bar).not.toContain('blood_oath');
    expect(meta.pairs).toEqual(['blood_oath', 'battle_triage']);
  });
});
