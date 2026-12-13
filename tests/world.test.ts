import { describe, expect, it } from 'vitest';
import {
  DISCIPLINES,
  applyResult,
  boardContracts,
  CONTRACTS,
  CORE_TIERS,
  createNewMeta,
  ENEMIES,
  getContract,
  getSkill,
  partySize,
  SKILLS,
  startExpedition,
  TREES,
  unlockNode,
  getMember,
  XP_THRESHOLDS,
  effectiveThreat,
  normalizeMeta,
  levelOf,
  type MetaState,
} from '../src/core';

const voidSkills = SKILLS.filter((s) => s.tags.includes('void'));

describe('void skills and the Hollow (2f)', () => {
  it('has 21 void skills, three per class, each behind a void rune on its class tree', () => {
    expect(voidSkills.length).toBe(DISCIPLINES.length * 3);
    for (const skill of voidSkills) {
      const node = TREES.flatMap((t) => t.nodes).find((n) => n.grants.kind === 'skill' && n.grants.skill === skill.id);
      expect(node, skill.id).toBeDefined();
      expect(node!.key?.kind, skill.id).toBe('rune');
      expect(node!.discipline, skill.id).toBe(skill.discipline);
    }
  });

  it('the Hollow fight with void skills, and every void skill has a Hollow carrier', () => {
    const hollow = ENEMIES.filter((e) => e.faction === 'hollow');
    expect(hollow.length).toBeGreaterThanOrEqual(7);
    expect(hollow.some((e) => e.tier === 'boss')).toBe(true);
    const carried = new Set(hollow.flatMap((e) => e.skills));
    for (const skill of voidSkills) expect(carried.has(skill.id), skill.id).toBe(true);
  });

  it('void skills cannot be siphoned: runes are the only way in', () => {
    for (const skill of voidSkills) expect(getSkill(skill.id).capturable, skill.id).toBe(false);
  });
});

describe('weapons and psi techniques', () => {
  it('pays every schematic weapon on some contract (16 in all), and no enemy carries one', () => {
    const paid = new Set(CONTRACTS.flatMap((c) => c.objectives.flatMap((o) => o.rewards.flatMap((r) => (r.kind === 'schematic' ? [r.skill] : [])))));
    expect(paid.size).toBeGreaterThanOrEqual(16);
    // The Flamer is the one schematic a foe (the Firebug) also carries.
    const schematics = SKILLS.filter((s) => s.tags.includes('schematic'));
    for (const skill of schematics) {
      expect(skill.capturable, skill.id).toBe(false);
      expect(ENEMIES.some((e) => e.skills.includes(skill.id)), skill.id).toBe(false);
      expect(CONTRACTS.some((c) => c.objectives.some((o) => o.rewards.some((r) => r.kind === 'schematic' && r.skill === skill.id))), skill.id).toBe(true);
    }
  });

  it('has 25 psi nodes, six of them skills', () => {
    const psi = TREES.flatMap((t) => t.nodes).filter((n) => n.key?.kind === 'psi');
    expect(psi.length).toBe(25);
    expect(psi.filter((n) => n.grants.kind === 'skill').length).toBe(6);
  });
});

describe('tier 4 (2f)', () => {
  it('Gate Station Kestrel pays the Core Mk IV, which opens tier 4 and a party of six', () => {
    expect(CORE_TIERS.find((t) => t.tier === 4)).toMatchObject({ tier: 4, party: 6 });
    const meta = createNewMeta();
    meta.ship.core = 3;
    for (const m of meta.roster) m.xp = XP_THRESHOLDS[8]!;
    const t4 = CONTRACTS.filter((c) => c.tier === 4);
    expect(t4.length).toBeGreaterThanOrEqual(7);
    expect(boardContracts(meta).filter((e) => e.contract.tier === 4).every((e) => !e.status.available)).toBe(true);

    const exp = startExpedition(meta, 'gate_station', meta.roster.map((m) => m.id), 0);
    exp.haul.objectives = ['core'];
    exp.phase = 'extracted';
    applyResult(meta, exp);
    expect(meta.ship.core).toBe(4);
    expect(partySize(meta)).toBe(6);
    // The chain still needs the contract before it.
    const status = boardContracts(meta).find((e) => e.contract.id === 'drowned_gate')!.status;
    expect(status.available).toBe(true);
    expect(boardContracts(meta).find((e) => e.contract.id === 'regent_hull')?.status.available ?? false).toBe(false);
  });

  it('the endgame chain runs Gate Station → Drowned Gate → Regent → Hollow King', () => {
    expect(getContract('drowned_gate').requires.contracts).toEqual(['gate_station']);
    expect(getContract('regent_hull').requires.contracts).toEqual(['drowned_gate']);
    expect(getContract('hollow_throne').requires.contracts).toEqual(['regent_hull']);
    expect(getContract('hollow_throne').groups.at(-1)!.members.some((m) => typeof m !== 'string' && m.template === 'hollow_king')).toBe(true);
  });

  it('a party of six starts on six separate tiles', () => {
    const meta = createNewMeta();
    meta.ship.core = 4;
    for (const id of ['taro', 'mireille', 'vestari', 'kaia']) meta.roster.push({ ...structuredClone(getMember(meta, 'rook')), id, name: id, discipline: 'vanguard', secondary: null });
    for (const contract of CONTRACTS.filter((c) => c.tier === 4)) {
      const exp = startExpedition(meta, contract.id, meta.roster.slice(0, 6).map((m) => m.id), 0);
      const tiles = new Set(exp.crew.map((c) => `${c.pos.x},${c.pos.y}`));
      expect(tiles.size, contract.id).toBe(6);
    }
  });

  it('void runes from the Hollow unlock the new void nodes', () => {
    const meta = createNewMeta();
    const sabine = getMember(meta, 'sabine');
    sabine.xp = XP_THRESHOLDS[5]!;
    meta.inventory.runes = 3;
    unlockNode(meta, 'sabine', 'mar.null');
    unlockNode(meta, 'sabine', 'mar.rift');
    expect(meta.inventory.runes).toBe(1);
    expect(sabine.nodes).toEqual(expect.arrayContaining(['mar.null', 'mar.rift']));
  });
});

describe('difficulty (2g)', () => {
  it('shifts every contract one threat down (story) or up (veteran), never below 1', () => {
    const meta = createNewMeta();
    expect(meta.difficulty).toBe('standard');
    const den = getContract('warlords_den');
    const shakedown = getContract('shakedown');
    expect(effectiveThreat(meta, den)).toBe(den.threat);
    meta.difficulty = 'veteran';
    expect(effectiveThreat(meta, den)).toBe(den.threat + 1);
    meta.difficulty = 'story';
    expect(effectiveThreat(meta, den)).toBe(den.threat - 1);
    expect(effectiveThreat(meta, shakedown)).toBe(Math.max(1, shakedown.threat - 1));
  });

  it('veteran hostiles are tougher on site', () => {
    const standard = createNewMeta();
    const veteran = createNewMeta();
    veteran.difficulty = 'veteran';
    const a = startExpedition(standard, 'warlords_den', ['rook', 'sabine'], 0);
    const b = startExpedition(veteran, 'warlords_den', ['rook', 'sabine'], 0);
    expect(b.hostiles.reduce((n, h) => n + h.stats.maxHp, 0)).toBeGreaterThan(a.hostiles.reduce((n, h) => n + h.stats.maxHp, 0));
    expect(b.hostiles[0]!.stats.power).toBe(a.hostiles[0]!.stats.power + 1);
  });

  it('old saves get the standard difficulty', () => {
    const meta = createNewMeta() as Partial<MetaState>;
    delete meta.difficulty;
    expect(normalizeMeta(meta as MetaState).difficulty).toBe('standard');
  });

  it('old saves keep every crew level on the steeper XP curve', () => {
    const old = [0, 100, 1500, 2325, 4050, 5000]; // levels 1, 1, 6, 7 (half way), 10, 10
    const meta = createNewMeta() as Partial<MetaState>;
    delete meta.difficulty;
    const crew = meta.roster!.slice(0, 2);
    const levels = old.map((xp) => {
      crew[0]!.xp = xp;
      crew[1]!.xp = xp;
      const copy = normalizeMeta(structuredClone(meta) as MetaState);
      return [levelOf(copy.roster[0]!.xp), copy.roster[0]!.xp];
    });
    expect(levels.map((l) => l[0])).toEqual([1, 1, 6, 7, 10, 10]);
    expect(levels[3]![1]).toBe((XP_THRESHOLDS[6]! + XP_THRESHOLDS[7]!) / 2);
    expect(levels[5]![1]).toBe(XP_THRESHOLDS[9]! + 950);
    // A save that already has a difficulty is on the current curve: its XP stays.
    const current = createNewMeta();
    current.roster[0]!.xp = 2325;
    expect(normalizeMeta(current).roster[0]!.xp).toBe(2325);
  });
});
