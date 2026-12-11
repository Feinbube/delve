import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  applyResult,
  BELT_CHARGES,
  createNewMeta,
  endFight,
  extract,
  getEnemy,
  getSkill,
  moveParty,
  normalizeMeta,
  RESTOCK,
  setBeltSlot,
  skillBlocker,
  startExpedition,
  startFight,
  STARTING_SUPPLIES,
  SUPPLY_SKILLS,
  validateContent,
  type MetaState,
} from '../src/core';
import { arena, giveTurn, spawn } from './helpers';

const ROOM = ['..........', '..........', '..........', '..........', '..........'];

describe('supplies', () => {
  it('are item skills: not capturable, no cooldown, valid content', () => {
    expect(validateContent()).toEqual([]);
    for (const s of SUPPLY_SKILLS) {
      expect(s.slot).toBe('item');
      expect(s.capturable).toBe(false);
      expect(s.cooldown).toBe(0);
    }
  });

  it('spend a charge per use and cannot be used once spent', () => {
    const state = arena(ROOM, [{ ...spawn('a', 'crew', { x: 1, y: 2 }, ['pistol']), items: { hand_grenade: 1 } }, spawn('b', 'hostile', { x: 5, y: 2 }, ['pistol'])]);
    const a = state.units.find((u) => u.id === 'a')!;
    expect(a.skills).toContain('hand_grenade');
    expect(a.charges).toEqual({ hand_grenade: 1 });
    giveTurn(state, 'a');
    expect(skillBlocker(state, a, 'hand_grenade')).toBeNull();
    applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: 'hand_grenade', target: { x: 5, y: 2 } });
    expect(a.charges!.hand_grenade).toBe(0);
    giveTurn(state, 'a');
    expect(skillBlocker(state, a, 'hand_grenade')).toBe('None left');
  });

  it('pack belts from the ship stores at launch and bring the rest home', () => {
    const meta = createNewMeta();
    expect(meta.inventory.supplies).toEqual(STARTING_SUPPLIES);
    const before = { ...meta.inventory.supplies };
    const party = meta.roster.map((m) => m.id);
    const exp = startExpedition(meta, 'shakedown', party);
    let packed = 0;
    for (const c of exp.crew) {
      const m = meta.roster.find((x) => x.id === c.id)!;
      for (const [item, n] of Object.entries(c.belt ?? {})) {
        expect(m.belt).toContain(item);
        expect(n).toBeLessThanOrEqual(BELT_CHARGES);
        packed += n;
      }
    }
    expect(packed).toBeGreaterThan(0);
    const total = (s: Record<string, number>) => Object.values(s).reduce((a, b) => a + b, 0);
    expect(total(meta.inventory.supplies)).toBe(total(before) - packed);
    // Use one charge, then extract: the rest comes home with the restock.
    const carrier = exp.crew.find((c) => c.belt && Object.keys(c.belt).length > 0)!;
    const [item] = Object.keys(carrier.belt!);
    carrier.belt![item!]! -= 1;
    exp.crew.forEach((c) => (c.pos = { ...exp.airlock }));
    extract(exp);
    const result = applyResult(meta, exp);
    expect(total(meta.inventory.supplies)).toBe(total(before) - 1 + total(RESTOCK));
    expect(total(result.supplies)).toBe(packed - 1 + total(RESTOCK));
  });

  it('are lost with the crew on a wipe', () => {
    const meta = createNewMeta();
    const before = Object.values(meta.inventory.supplies).reduce((a, b) => a + b, 0);
    const exp = startExpedition(meta, 'shakedown', meta.roster.map((m) => m.id));
    const packed = exp.crew.reduce((n, c) => n + Object.values(c.belt ?? {}).reduce((a, b) => a + b, 0), 0);
    exp.phase = 'wiped';
    applyResult(meta, exp);
    expect(Object.values(meta.inventory.supplies).reduce((a, b) => a + b, 0)).toBe(before - packed);
  });

  it('go into fights and come out with what is left', () => {
    const meta = createNewMeta();
    const exp = startExpedition(meta, 'firebug_nest', meta.roster.map((m) => m.id));
    const c = exp.crew.find((x) => x.belt?.hand_grenade)!;
    startFight(exp, [0]);
    const unit = exp.combat!.units.find((u) => u.id === c.id)!;
    expect(unit.charges?.hand_grenade).toBe(c.belt!.hand_grenade);
    unit.charges!.hand_grenade = 0;
    exp.combat!.outcome = 'victory';
    for (const u of exp.combat!.units) if (u.faction === 'hostile') u.state = 'dead';
    endFight(exp);
    expect(c.belt!.hand_grenade).toBeUndefined();
  });

  it('hostiles carry their own and use the same rules', () => {
    expect(getEnemy('scav_thug').items).toEqual({ hand_grenade: 1 });
    const meta = createNewMeta();
    const exp = startExpedition(meta, 'the_bruiser', meta.roster.map((m) => m.id));
    const thug = exp.hostiles.find((h) => h.template === 'scav_thug')!;
    expect(thug.charges).toEqual({ hand_grenade: 1 });
    startFight(exp, [thug.group]);
    const unit = exp.combat!.units.find((u) => u.id === thug.id)!;
    expect(unit.skills).toContain('hand_grenade');
    expect(unit.charges).toEqual({ hand_grenade: 1 });
  });

  it('caches on the site go onto the belt of whoever walks there', () => {
    const meta = createNewMeta();
    const exp = startExpedition(meta, 'cold_medbay', meta.roster.map((m) => m.id));
    expect(exp.caches!.length).toBeGreaterThan(0);
    for (const h of exp.hostiles) h.alive = false;
    for (const g of exp.groups) g.defeated = true;
    const cache = exp.caches![0]!;
    const leader = exp.crew[0]!;
    const had = leader.belt?.[cache.item] ?? 0;
    for (let i = 0; i < 20 && !cache.taken; i++) moveParty(exp, leader.id, cache.pos, true);
    expect(cache.taken).toBe(true);
    expect(leader.belt![cache.item]).toBe(had + cache.count);
  });

  it('belt slots take items only, one kind per belt', () => {
    const meta = createNewMeta();
    const id = meta.roster[0]!.id;
    setBeltSlot(meta, id, 0, 'emp_grenade');
    setBeltSlot(meta, id, 1, 'emp_grenade');
    expect(meta.roster[0]!.belt).toEqual([null, 'emp_grenade']);
    expect(() => setBeltSlot(meta, id, 0, 'pistol')).toThrow();
    expect(() => setBeltSlot(meta, id, 2, 'stim_shot')).toThrow();
    expect(getSkill('emp_grenade').slot).toBe('item');
  });

  it('older saves get a new ship stores and default belts', () => {
    const meta = createNewMeta();
    delete (meta.inventory as Partial<MetaState['inventory']>).supplies;
    for (const m of meta.roster) delete (m as { belt?: unknown }).belt;
    normalizeMeta(meta);
    expect(meta.inventory.supplies).toEqual(STARTING_SUPPLIES);
    for (const m of meta.roster) expect(m.belt.length).toBeGreaterThan(0);
  });
});
