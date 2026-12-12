import { describe, expect, it } from 'vitest';
import {
  applyResult,
  beltCharges,
  benchXpShare,
  boardContracts,
  CONTRACTS,
  CORE_TIERS,
  CORE_V_SHIELD,
  FINALE,
  createNewMeta,
  ENEMIES,
  expeditionPerks,
  getContract,
  getModule,
  grantReward,
  MODULES,
  partySize,
  restock,
  shipCrewBonuses,
  startExpedition,
  XP_THRESHOLDS,
  levelOf,
} from '../src/core';

describe('M5 campaign', () => {
  it('two new factions field a full roster: minions, standards, elites and a boss', () => {
    for (const faction of ['ironmark', 'lattice'] as const) {
      const list = ENEMIES.filter((e) => e.faction === faction);
      expect(list.length, faction).toBeGreaterThanOrEqual(7);
      for (const tier of ['minion', 'standard', 'elite', 'boss'] as const) expect(list.some((e) => e.tier === tier), `${faction} ${tier}`).toBe(true);
      expect(CONTRACTS.some((c) => c.faction === faction), `${faction} contracts`).toBe(true);
    }
  });

  it('The Curator’s Archive pays the Core Mk V, which opens tier 5', () => {
    expect(CORE_TIERS.at(-1)).toMatchObject({ tier: 5, party: 6 });
    const t5 = CONTRACTS.filter((c) => c.tier === 5);
    expect(t5.length).toBeGreaterThanOrEqual(6);
    const meta = createNewMeta();
    meta.ship.core = 4;
    for (const m of meta.roster) m.xp = XP_THRESHOLDS[10]!;
    expect(boardContracts(meta).filter((e) => e.contract.tier === 5).every((e) => !e.status.available)).toBe(true);
    const exp = startExpedition(meta, 'curators_archive', meta.roster.slice(0, partySize(meta)).map((m) => m.id), 0);
    exp.haul.objectives = getContract('curators_archive').objectives.filter((o) => o.primary).map((o) => o.id);
    exp.phase = 'extracted';
    applyResult(meta, exp);
    expect(meta.ship.core).toBe(5);
    // Every crew member gets a standing shield from the new core.
    expect(shipCrewBonuses(meta)).toContainEqual({ maxShield: CORE_V_SHIELD });
  });

  it('the finale needs the blockade, the last vault and the last hymn', () => {
    expect(FINALE).toBe('gate_heart');
    const finale = getContract(FINALE);
    expect(finale.requires.contracts).toEqual(expect.arrayContaining(['company_blockade', 'vault_of_stars', 'last_hymn']));
    expect(finale.groups.at(-1)!.members.some((m) => typeof m !== 'string' && m.template === 'the_architect')).toBe(true);
    expect(Math.max(...CONTRACTS.map((c) => c.threat))).toBe(finale.threat);
  });

  it('crew level to 12', () => {
    expect(XP_THRESHOLDS).toHaveLength(12);
    expect(levelOf(XP_THRESHOLDS[11]!)).toBe(12);
  });
});

describe('M5 ship upgrades', () => {
  it('every Mk II module upgrades a base module and is paid by some contract', () => {
    const paid = new Set(CONTRACTS.flatMap((c) => c.objectives.flatMap((o) => o.rewards.flatMap((r) => (r.kind === 'module' ? [r.module] : [])))));
    for (const m of MODULES) {
      expect(paid.has(m.id), `${m.id} is paid by a contract`).toBe(true);
      if (m.upgrades) expect(getModule(m.upgrades).upgrades, `${m.id} upgrades a base module`).toBeUndefined();
    }
    expect(MODULES.filter((m) => m.upgrades).length).toBeGreaterThanOrEqual(6);
  });

  it('a Mk II reward brings its base module too', () => {
    const meta = createNewMeta();
    grantReward(meta, { kind: 'module', module: 'med_bay_2' });
    expect(meta.ship.modules).toEqual(expect.arrayContaining(['med_bay', 'med_bay_2']));
    expect(expeditionPerks(meta).downedHp).toBe(0.5);
  });

  it('the sensor suite Mk II maps the site on arrival', () => {
    const meta = createNewMeta();
    grantReward(meta, { kind: 'module', module: 'sensor_suite_2' });
    expect(expeditionPerks(meta)).toMatchObject({ vision: 3, layout: true });
    const exp = startExpedition(meta, 'shakedown', meta.roster.map((m) => m.id), 0);
    expect(exp.explored.every((v) => v === 1)).toBe(true);
  });

  it('the machine shop restocks more, the shuttle bay packs a bigger belt', () => {
    const meta = createNewMeta();
    const before = restock(meta);
    const belt = beltCharges(meta);
    grantReward(meta, { kind: 'module', module: 'machine_shop' });
    grantReward(meta, { kind: 'module', module: 'shuttle_bay' });
    expect(restock(meta)['shield_cell'] ?? 0).toBe((before['shield_cell'] ?? 0) + 1);
    expect(beltCharges(meta)).toBe(belt + 1);
  });

  it('the training deck Mk II trains the crew who stayed aboard', () => {
    const meta = createNewMeta();
    grantReward(meta, { kind: 'module', module: 'training_deck_2' });
    expect(benchXpShare(meta)).toBe(0.5);
    // Recruit a third who stays home.
    const party = meta.roster.map((m) => m.id);
    meta.roster.push({ ...meta.roster[0]!, id: 'kaia', xp: 0 });
    const exp = startExpedition(meta, 'shakedown', party, 0);
    exp.haul.objectives = getContract('shakedown').objectives.filter((o) => o.primary).map((o) => o.id);
    exp.phase = 'extracted';
    const result = applyResult(meta, exp);
    expect(result.benchXp).toBe(Math.floor(result.xp * 0.5));
    expect(meta.roster.find((m) => m.id === 'kaia')!.xp).toBe(result.benchXp);
  });

  it('escape pods bring home kill XP from a wipe', () => {
    const meta = createNewMeta();
    grantReward(meta, { kind: 'module', module: 'escape_pods' });
    const exp = startExpedition(meta, 'shakedown', meta.roster.map((m) => m.id), 0);
    exp.killXp = 40;
    exp.phase = 'wiped';
    const xp0 = meta.roster[0]!.xp;
    const result = applyResult(meta, exp);
    expect(result.xp).toBeGreaterThan(0);
    expect(meta.roster[0]!.xp).toBe(xp0 + result.xp);
  });
});
