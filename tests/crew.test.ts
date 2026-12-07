import { describe, expect, it } from 'vitest';
import {
  applyResult,
  CONTRACTS,
  createNewMeta,
  CREW,
  getMember,
  getNode,
  nodeStatus,
  respec,
  secondaryBlocker,
  setBarSlot,
  setSecondary,
  skillPoints,
  startExpedition,
  STARTING_ROSTER,
  unlockedSkills,
  unlockNode,
  XP_THRESHOLDS,
  type MetaState,
} from '../src/core';

function rookAt(level: number): MetaState {
  const meta = createNewMeta();
  getMember(meta, 'rook').xp = XP_THRESHOLDS[level - 1]!;
  return meta;
}

describe('secondary class (PRG-16)', () => {
  it('opens at level 4 and must differ from the primary class', () => {
    const meta = rookAt(3);
    const rook = getMember(meta, 'rook');
    expect(secondaryBlocker(rook, 'medic')).toMatch(/level 4/);
    expect(() => setSecondary(meta, 'rook', 'medic')).toThrow();
    rook.xp = XP_THRESHOLDS[3]!;
    expect(secondaryBlocker(rook, 'vanguard')).toMatch(/already/);
    setSecondary(meta, 'rook', 'medic');
    expect(rook.secondary).toBe('medic');
  });

  it('unlocks the other class\'s skills for points, but not its passives', () => {
    const meta = rookAt(4);
    const rook = getMember(meta, 'rook');
    const needle = getNode('med.needle');
    expect(nodeStatus(meta, rook, needle).missing.join()).toMatch(/secondary class/);
    setSecondary(meta, 'rook', 'medic');
    const points = skillPoints(rook);
    expect(nodeStatus(meta, rook, needle).state).toBe('available');
    unlockNode(meta, 'rook', 'med.needle'); // a starting node, but not free for a secondary
    expect(skillPoints(rook)).toBe(points - 1);
    expect(unlockedSkills(rook)).toContain('needle_pistol');
    setBarSlot(rook, 7, 'needle_pistol');
    expect(rook.bar[7]).toBe('needle_pistol');

    unlockNode(meta, 'rook', 'med.jab');
    const passive = nodeStatus(meta, rook, getNode('med.toxicology'));
    expect(passive.state).toBe('locked');
    expect(passive.missing.join()).toMatch(/passives need Medic as the primary class/);
  });

  it('switching or respeccing refunds the secondary nodes and clears them from the bar', () => {
    const meta = rookAt(5);
    const rook = getMember(meta, 'rook');
    const points = skillPoints(rook);
    setSecondary(meta, 'rook', 'medic');
    unlockNode(meta, 'rook', 'med.needle');
    setBarSlot(rook, 7, 'needle_pistol');
    setSecondary(meta, 'rook', 'psion');
    expect(rook.nodes.some((id) => id.startsWith('med.'))).toBe(false);
    expect(rook.bar).not.toContain('needle_pistol');
    expect(skillPoints(rook)).toBe(points);

    unlockNode(meta, 'rook', 'psi.spike');
    respec(meta, 'rook');
    expect(rook.nodes.every((id) => id.startsWith('van.'))).toBe(true);
    expect(rook.secondary).toBe('psion');
  });
});

describe('recruits', () => {
  it('every crew member can join: starting roster or a rescue contract', () => {
    const rescued = new Set(CONTRACTS.flatMap((c) => c.objectives.flatMap((o) => o.rewards.flatMap((r) => (r.kind === 'recruit' ? [r.crew] : [])))));
    expect(CREW.length).toBeGreaterThanOrEqual(12);
    for (const c of CREW) expect(STARTING_ROSTER.includes(c.id) || rescued.has(c.id), c.id).toBe(true);
  });

  it('join at the level of the least experienced crew member', () => {
    const meta = createNewMeta();
    getMember(meta, 'rook').xp = 900;
    getMember(meta, 'sabine').xp = 400;
    const exp = startExpedition(meta, 'distress_beacon', ['rook', 'sabine'], 0);
    exp.haul.objectives = ['taro'];
    exp.phase = 'extracted';
    const result = applyResult(meta, exp);
    expect(getMember(meta, 'taro').xp).toBe(400);
    expect(getMember(meta, 'rook').xp).toBe(900 + result.xp);
    expect(getMember(meta, 'taro').secondary).toBeNull();
  });
});
