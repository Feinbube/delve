import { describe, expect, it } from 'vitest';
import {
  applyResult,
  CONTRACTS,
  createNewMeta,
  endFight,
  extractBlocker,
  getSkill,
  isCompanionSkill,
  offerSpoils,
  pendingSpoils,
  regenCap,
  regenPerTick,
  SKILLS,
  SPOILS_LOOT,
  startExpedition,
  startFight,
  takeSpoils,
  TREES,
  ENEMIES,
  wait,
  type ExpeditionState,
  type MetaState,
} from '../src/core';
import { arena, OPEN_ROOM, spawn } from './helpers';

function launch(contractId = 'shakedown'): { meta: MetaState; exp: ExpeditionState } {
  const meta = createNewMeta();
  return { meta, exp: startExpedition(meta, contractId, meta.roster.map((m) => m.id)) };
}

/** Win a fight against group 0 on the spot (every hostile in it falls). */
function winFirstFight(exp: ExpeditionState): void {
  startFight(exp, [0]);
  for (const u of exp.combat!.units) if (u.faction === 'hostile') u.state = 'dead';
  exp.combat!.outcome = 'victory';
  endFight(exp);
}

describe('spoils after every won fight', () => {
  it('offer a pattern, loot or XP, and hold extraction until one is taken', () => {
    const { exp } = launch();
    const rat = exp.hostiles.find((h) => h.group === 0)!;
    rat.skills = ['flashbang', ...rat.skills];
    winFirstFight(exp);
    const offer = pendingSpoils(exp)!;
    expect(offer).not.toBeNull();
    expect(offer.patterns).toContain('flashbang');
    for (const id of offer.patterns) {
      expect(getSkill(id).capturable).toBe(true);
      expect(exp.known).not.toContain(id);
    }
    expect(Object.values(offer.loot).reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(SPOILS_LOOT);
    expect(offer.xp).toBeGreaterThan(0);
    expect(extractBlocker(exp)).toBe('Take your spoils first');
    expect(() => takeSpoils(exp, { kind: 'pattern', skill: 'deadeye' })).toThrow(/Not on offer/);
    takeSpoils(exp, { kind: 'pattern', skill: 'flashbang' });
    expect(pendingSpoils(exp)).toBeNull();
    expect(exp.spoils!.patterns).toEqual(['flashbang']);
    expect(extractBlocker(exp)).not.toBe('Take your spoils first');
  });

  it('never offer elite or boss patterns: those stay a siphon hunt', () => {
    const { exp } = launch();
    const rat = exp.hostiles.find((h) => h.group === 0)!;
    rat.skills = ['flashbang'];
    rat.tier = 'elite';
    for (const h of exp.hostiles) if (h !== rat) h.skills = [];
    winFirstFight(exp);
    expect(pendingSpoils(exp)!.patterns).toEqual([]);
  });

  it('loot goes onto the chosen belt right away', () => {
    const { exp } = launch();
    winFirstFight(exp);
    const offer = pendingSpoils(exp)!;
    const c = exp.crew[1]!;
    const before = { ...(c.belt ?? {}) };
    takeSpoils(exp, { kind: 'loot', crewId: c.id });
    for (const [item, n] of Object.entries(offer.loot)) expect(c.belt![item]).toBe((before[item] ?? 0) + n);
  });

  it('spoils are part of the haul: a wipe loses traces and XP', () => {
    const { meta, exp } = launch();
    const rat = exp.hostiles.find((h) => h.group === 0)!;
    rat.skills = ['flashbang'];
    winFirstFight(exp);
    takeSpoils(exp, { kind: 'pattern', skill: 'flashbang' });
    offerSpoils(exp, [rat.id], 20);
    takeSpoils(exp, { kind: 'xp' });
    expect(exp.spoils!.xp).toBe(10);
    const xpBefore = meta.roster.map((m) => m.xp);
    exp.phase = 'wiped';
    const result = applyResult(meta, exp);
    expect(meta.known).not.toContain('flashbang');
    expect(meta.traces?.flashbang ?? 0).toBe(0);
    expect(result.spoilsXp).toBe(0);
    meta.roster.forEach((m, i) => expect(m.xp).toBe(xpBefore[i]! + result.xp));
  });

  it('two traces of a skill make its pattern, across contracts', () => {
    const first = launch();
    const rat = first.exp.hostiles.find((h) => h.group === 0)!;
    rat.skills = ['flashbang'];
    winFirstFight(first.exp);
    takeSpoils(first.exp, { kind: 'pattern', skill: 'flashbang' });
    first.exp.phase = 'extracted';
    const r1 = applyResult(first.meta, first.exp);
    expect(r1.traces).toEqual([{ skill: 'flashbang', have: 1, learned: false }]);
    expect(first.meta.known).not.toContain('flashbang');
    expect(first.meta.traces?.flashbang).toBe(1);
    // A second contract: the second trace completes the pattern.
    const meta = first.meta;
    const exp = startExpedition(meta, 'shakedown', meta.roster.map((m) => m.id));
    const rat2 = exp.hostiles.find((h) => h.group === 0)!;
    rat2.skills = ['flashbang'];
    winFirstFight(exp);
    expect(pendingSpoils(exp)!.patterns).toContain('flashbang');
    takeSpoils(exp, { kind: 'pattern', skill: 'flashbang' });
    exp.phase = 'extracted';
    const r2 = applyResult(meta, exp);
    expect(r2.traces).toEqual([{ skill: 'flashbang', have: 2, learned: true }]);
    expect(r2.patterns).toContainEqual({ skill: 'flashbang', isNew: true });
    expect(meta.known).toContain('flashbang');
    expect(meta.traces?.flashbang).toBeUndefined();
  });

  it('an unclaimed offer merges into the next one', () => {
    const { exp } = launch();
    const ids = exp.hostiles.filter((h) => h.group === 0).map((h) => h.id);
    offerSpoils(exp, ids, 20);
    offerSpoils(exp, ids, 30);
    expect(pendingSpoils(exp)!.xp).toBe(25);
  });

  it('prologue chapters offer no spoils', () => {
    const prologue = CONTRACTS.find((c) => c.prologue)!;
    const { exp } = launch(prologue.id);
    offerSpoils(exp, exp.hostiles.map((h) => h.id), 10);
    expect(pendingSpoils(exp)).toBeNull();
  });
});

describe('healing out of combat', () => {
  it('wounds close a little on every tick of exploring, up to half HP', () => {
    const { exp } = launch();
    const rook = exp.crew[0]!;
    rook.hp = 1;
    const clock = exp.clock ?? 0;
    const events = wait(exp, 4);
    const ticks = (exp.clock ?? 0) - clock;
    expect(ticks).toBeGreaterThan(0);
    expect(rook.hp).toBe(Math.min(regenCap(rook.stats.maxHp), 1 + ticks * regenPerTick(rook.stats.maxHp)));
    expect(events).toContainEqual(expect.objectContaining({ type: 'recovered' }));
    for (let i = 0; i < 10; i++) wait(exp, 4);
    expect(rook.hp).toBe(regenCap(rook.stats.maxHp));
  });

  it('crew above half HP do not regenerate', () => {
    const { exp } = launch();
    const rook = exp.crew[0]!;
    rook.hp = rook.stats.maxHp - 2;
    wait(exp, 4);
    expect(rook.hp).toBe(rook.stats.maxHp - 2);
  });

  it('never heals past max HP', () => {
    const { exp } = launch();
    wait(exp, 3);
    for (const c of exp.crew) expect(c.hp).toBeLessThanOrEqual(c.stats.maxHp);
  });
});

describe('companions: pets, drones and minions', () => {
  it('start every fight beside their owner and stay until it ends', () => {
    const state = arena(OPEN_ROOM, [spawn('a', 'crew', { x: 2, y: 2 }, ['loyal_hound']), spawn('b', 'hostile', { x: 7, y: 3 }, ['bound_thrall'])]);
    const hound = state.units.find((u) => u.summon?.ownerId === 'a')!;
    expect(hound.sourceId).toBe('war_hound');
    expect(hound.faction).toBe('crew');
    expect(Math.max(Math.abs(hound.pos.x - 2), Math.abs(hound.pos.y - 2))).toBe(1);
    expect(hound.summon!.turnsLeft).toBeGreaterThan(50);
    // Hostiles play by the same rules.
    const thrall = state.units.find((u) => u.summon?.ownerId === 'b')!;
    expect(thrall.sourceId).toBe('faithful');
    expect(thrall.faction).toBe('hostile');
  });

  it('every class but the Vanguard has one (Biomancer and Necrotech start with theirs), and an enemy carries each', () => {
    const companions = SKILLS.filter((s) => s.companion);
    expect(companions.length).toBe(6);
    const carried = new Set(ENEMIES.flatMap((e) => e.skills));
    for (const s of companions) {
      expect(isCompanionSkill(s.id)).toBe(true);
      expect(carried.has(s.id), s.id).toBe(true);
      expect(TREES.find((t) => t.discipline === s.discipline)!.nodes.some((n) => n.grants.kind === 'skill' && n.grants.skill === s.id), s.id).toBe(true);
    }
  });
});
