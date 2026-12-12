import { describe, expect, it } from 'vitest';
import {
  applyResult,
  autoSpend,
  BAR_SIZE,
  boardContracts,
  contractStatus,
  createNewMeta,
  crewStats,
  getContract,
  getMember,
  getNode,
  implantSockets,
  installImplant,
  isCurrentSave,
  levelOf,
  levelProgress,
  newCrewMember,
  nodeStatus,
  partySize,
  previewResult,
  respec,
  setBarSlot,
  treeView,
  skillPoints,
  startExpedition,
  STARTER_SKILLS,
  unlockNode,
  validateBar,
  validateContent,
  XP_THRESHOLDS,
  type ExpeditionState,
  type MetaState,
} from '../src/core';

/** A finished expedition that brought home the given objectives. */
function finished(meta: MetaState, contractId: string, objectives: string[], phase: 'extracted' | 'wiped' = 'extracted'): ExpeditionState {
  const exp = startExpedition(meta, contractId, meta.roster.slice(0, partySize(meta)).map((m) => m.id));
  exp.haul.objectives = objectives;
  exp.phase = phase;
  return exp;
}

describe('a new save', () => {
  it('starts with Rook and Sabine at level 1, four starting skills each and a valid bar', () => {
    const meta = createNewMeta();
    expect(isCurrentSave(meta)).toBe(true);
    expect(isCurrentSave({ version: 1 })).toBe(false);
    expect(meta.roster.map((m) => m.id)).toEqual(['rook', 'sabine']);
    for (const m of meta.roster) {
      expect(levelOf(m.xp)).toBe(1);
      expect(m.nodes).toHaveLength(4);
      expect(m.bar).toHaveLength(BAR_SIZE);
      expect(validateBar(m)).toEqual([]);
      expect(m.bar.filter(Boolean)).toHaveLength(4);
    }
    expect(meta.known).toEqual(STARTER_SKILLS);
    expect(partySize(meta)).toBe(3);
  });

  it('round-trips through JSON', () => {
    const meta = createNewMeta();
    expect(JSON.parse(JSON.stringify(meta))).toEqual(meta);
  });

  it('passes content validation (every tree key can be found on some contract)', () => {
    expect(validateContent()).toEqual([]);
  });
});

describe('levels', () => {
  it('turns XP into levels, skill points, HP, power and sockets', () => {
    const rook = createNewMeta().roster[0]!;
    const base = crewStats(rook);
    expect(skillPoints(rook)).toBe(0);
    expect(implantSockets(rook)).toBe(0);
    rook.xp = XP_THRESHOLDS[3]!; // level 4
    expect(levelOf(rook.xp)).toBe(4);
    expect(skillPoints(rook)).toBe(6);
    expect(implantSockets(rook)).toBe(1);
    const stats = crewStats(rook);
    expect(stats.maxHp).toBe(base.maxHp + 6);
    expect(stats.power).toBe(base.power + 1);
    expect(levelProgress(rook.xp + 10)).toEqual({ level: 4, into: 10, needed: XP_THRESHOLDS[4]! - XP_THRESHOLDS[3]! });
    rook.xp = 99_999;
    expect(levelOf(rook.xp)).toBe(12);
    expect(levelProgress(rook.xp).needed).toBe(0);
  });
});

describe('skill trees', () => {
  it('needs the parent, a free point and the key', () => {
    const meta = createNewMeta();
    const rook = getMember(meta, 'rook');
    const heavy = getNode('van.heavy');
    expect(nodeStatus(meta, rook, heavy).state).toBe('locked');
    expect(nodeStatus(meta, rook, heavy).missing.join()).toMatch(/skill point/);
    rook.xp = XP_THRESHOLDS[2]!; // level 3: 4 points
    expect(nodeStatus(meta, rook, heavy).state).toBe('available');
    unlockNode(meta, 'rook', 'van.heavy'); // passives cost 2
    expect(crewStats(rook).accuracy).toBe(crewStats({ ...rook, nodes: rook.nodes.filter((n) => n !== 'van.heavy') }).accuracy + 1);
    expect(skillPoints(rook)).toBe(2);

    // Mag Tether needs its pattern, which only comes from The Bruiser.
    const tether = nodeStatus(meta, rook, getNode('van.tether'));
    expect(tether.state).toBe('locked');
    expect(tether.missing.join()).toMatch(/Pattern: Mag Tether from The Bruiser/);
    meta.known.push('mag_tether');
    unlockNode(meta, 'rook', 'van.tether');
    expect(rook.nodes).toContain('van.tether');

    // Pounce needs Mag Tether first and another point.
    expect(nodeStatus(meta, rook, getNode('van.pounce')).missing.join()).toMatch(/skill point|Pattern/);
    expect(() => unlockNode(meta, 'rook', 'van.pounce')).toThrow();
  });

  it('uses up runes and psi points', () => {
    const meta = createNewMeta();
    const rook = getMember(meta, 'rook');
    rook.xp = XP_THRESHOLDS[9]!;
    meta.known.push('mag_tether');
    meta.inventory.runes = 1;
    meta.inventory.psi = 1;
    unlockNode(meta, 'rook', 'van.tether');
    unlockNode(meta, 'rook', 'van.horizon');
    expect(meta.inventory.runes).toBe(0);
    unlockNode(meta, 'rook', 'van.capacitor');
    unlockNode(meta, 'rook', 'van.dampener');
    expect(meta.inventory.psi).toBe(0);
    expect(nodeStatus(meta, rook, getNode('van.horizon')).state).toBe('unlocked');
  });

  it('respec refunds the points but not the keys', () => {
    const meta = createNewMeta();
    const rook = getMember(meta, 'rook');
    rook.xp = XP_THRESHOLDS[9]!;
    meta.known.push('mag_tether', 'flamer');
    meta.inventory.runes = 1;
    unlockNode(meta, 'rook', 'van.tether');
    unlockNode(meta, 'rook', 'van.horizon');
    unlockNode(meta, 'rook', 'van.flamer');
    setBarSlot(rook, 7, 'event_horizon');
    const before = skillPoints(rook);
    respec(meta, 'rook');
    expect(skillPoints(rook)).toBe(before + 3);
    expect(rook.nodes.every((id) => getNode(id).start)).toBe(true);
    expect(rook.bar).not.toContain('event_horizon');
    expect(validateBar(rook)).toEqual([]);
    expect(meta.inventory.runes).toBe(0);
    expect(nodeStatus(meta, rook, getNode('van.flamer')).state).toBe('available');
  });

  it('refuses nodes from another class tree', () => {
    const meta = createNewMeta();
    getMember(meta, 'sabine').xp = XP_THRESHOLDS[5]!;
    expect(() => unlockNode(meta, 'sabine', 'van.heavy')).toThrow(/Only for Vanguards/);
  });

  it('autoSpend picks available nodes and fills the bar', () => {
    const meta = createNewMeta();
    const rook = getMember(meta, 'rook');
    rook.xp = XP_THRESHOLDS[4]!;
    meta.known.push('flamer');
    const got = autoSpend(meta, 'rook');
    expect(got[0]).toBe('van.flamer');
    expect(treeView(meta, rook).filter((e) => e.status.state === 'available')).toEqual([]);
    expect(rook.bar).toContain('flamer');
    expect(validateBar(rook)).toEqual([]);
  });
});

describe('the skill bar', () => {
  it('holds only unlocked skills, one elite, no duplicates and at least one weapon', () => {
    const meta = createNewMeta();
    const rook = getMember(meta, 'rook');
    expect(() => setBarSlot(rook, 4, 'seismic_slam')).toThrow(/not unlocked/);
    setBarSlot(rook, 4, 'siphon');
    expect(validateBar(rook)).toEqual([]);
    // Moving a skill clears its old slot.
    setBarSlot(rook, 5, 'siphon');
    expect(rook.bar[4]).toBeNull();
    expect(rook.bar[5]).toBe('siphon');
    const noWeapon = rook.bar.map((id) => (id === 'shock_maul' || id === 'breach_shotgun' ? null : id));
    expect(validateBar(rook, noWeapon).join()).toMatch(/weapon/);
    expect(validateBar(rook, [...rook.bar, null]).join()).toMatch(/8 slots/);
    expect(validateBar(rook, rook.bar.map((id, i) => (i === 6 ? 'shock_maul' : id))).join()).toMatch(/twice/);
  });

  it('a second elite replaces the first', () => {
    const meta = createNewMeta();
    meta.roster.push(newCrewMember('vestari'));
    const ves = getMember(meta, 'vestari');
    ves.nodes.push('psi.singularity', 'psi.shriek'); // as if unlocked
    setBarSlot(ves, 5, 'singularity');
    setBarSlot(ves, 6, 'brood_shriek');
    expect(ves.bar[5]).toBeNull();
    expect(ves.bar[6]).toBe('brood_shriek');
    expect(validateBar(ves)).toEqual([]);
    expect(validateBar(ves, ves.bar.map((id, i) => (i === 5 ? 'singularity' : id))).join()).toMatch(/one elite/);
  });
});

describe('implants', () => {
  it('go into free sockets only', () => {
    const meta = createNewMeta();
    meta.inventory.implants.push('targeting_eye', 'subdermal_plating');
    expect(() => installImplant(meta, 'rook', 'targeting_eye')).toThrow(/socket/);
    const rook = getMember(meta, 'rook');
    rook.xp = XP_THRESHOLDS[2]!; // level 3: one socket
    const before = crewStats(rook).accuracy;
    installImplant(meta, 'rook', 'targeting_eye');
    expect(crewStats(rook).accuracy).toBe(before + 1);
    expect(meta.inventory.implants).toEqual(['subdermal_plating']);
    expect(() => installImplant(meta, 'rook', 'subdermal_plating')).toThrow(/socket/);
    expect(() => installImplant(meta, 'rook', 'neural_lace')).toThrow(/inventory/);
  });
});

describe('the bounty board', () => {
  it('offers contracts as their requirements are met', () => {
    const meta = createNewMeta();
    const offered = () => boardContracts(meta).filter((e) => e.status.available).map((e) => e.contract.id);
    expect(offered()).toEqual(['shakedown']);
    expect(contractStatus(meta, getContract('warlords_den')).missing.join()).toMatch(/Mk II/);
    meta.contracts.shakedown = { completed: true, collected: ['nav'], attempts: 1 };
    expect(offered()).toEqual(expect.arrayContaining(['firebug_nest', 'the_bruiser']));
    // Tier 3 stays hidden until the core can reach tier 2.
    expect(boardContracts(meta).some((e) => e.contract.tier === 3)).toBe(false);
  });
});

describe('results', () => {
  it('pays rewards once; a replay pays XP only', () => {
    const meta = createNewMeta();
    const result = applyResult(meta, finished(meta, 'shakedown', ['nav']));
    expect(result.completed).toBe(true);
    expect(meta.inventory.psi).toBe(1);
    expect(meta.contracts.shakedown).toEqual({ completed: true, collected: ['nav'], attempts: 1 });
    const xp = getMember(meta, 'rook').xp;
    expect(xp).toBe(result.xp);
    expect(xp).toBeGreaterThan(0);

    const replay = previewResult(meta, finished(meta, 'shakedown', ['nav']));
    expect(replay.objectives[0]!.paid).toBe(false);
    applyResult(meta, finished(meta, 'shakedown', ['nav']));
    expect(meta.inventory.psi).toBe(1);
    expect(getMember(meta, 'rook').xp).toBe(xp * 2);
  });

  it('recruits crew, upgrades the core and plants the garden', () => {
    const meta = createNewMeta();
    applyResult(meta, finished(meta, 'distress_beacon', ['taro', 'rune']));
    expect(meta.roster.map((m) => m.id)).toContain('taro');
    expect(meta.inventory.runes).toBe(1);
    applyResult(meta, finished(meta, 'reactor_heist', ['core']));
    expect(meta.ship.core).toBe(2);
    expect(partySize(meta)).toBe(4);
    applyResult(meta, finished(meta, 'hive_ship', ['vine']));
    expect(meta.ship.plants).toEqual(['lumen_vine']);
    expect(startExpedition(meta, 'shakedown', ['rook']).medgel).toBe(3);
  });

  it('a side objective alone does not complete the contract', () => {
    const meta = createNewMeta();
    const result = applyResult(meta, finished(meta, 'the_bruiser', ['plating']));
    expect(result.completed).toBe(false);
    expect(meta.inventory.implants).toEqual(['subdermal_plating']);
    expect(meta.contracts.the_bruiser!.completed).toBe(false);
  });

  it('a wipe brings nothing home', () => {
    const meta = createNewMeta();
    const exp = finished(meta, 'shakedown', ['nav'], 'wiped');
    exp.haul.patterns = ['flamer'];
    exp.killXp = 50;
    const result = applyResult(meta, exp);
    expect(result.xp).toBe(0);
    expect(meta.inventory.psi).toBe(0);
    expect(meta.known).not.toContain('flamer');
    expect(meta.stats.wipes).toBe(1);
    expect(meta.contracts.shakedown!.attempts).toBe(1);
  });

  it('counts level-ups and brings patterns home', () => {
    const meta = createNewMeta();
    const exp = finished(meta, 'the_bruiser', ['tether']);
    exp.haul.patterns = ['mag_tether'];
    exp.killXp = 80;
    const result = applyResult(meta, exp);
    expect(result.patterns).toEqual([{ skill: 'mag_tether', isNew: true }]);
    expect(meta.known).toContain('mag_tether');
    expect(result.levelUps.map((l) => l.crewId)).toEqual(['rook', 'sabine']);
    expect(levelOf(getMember(meta, 'rook').xp)).toBe(2);
  });
});
