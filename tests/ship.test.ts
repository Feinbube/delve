import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  applyResult,
  ARTIFACTS,
  BREAKS,
  REPAIRS,
  BASE_MEDGEL,
  contractMedgel,
  CONTRACTS,
  createNewMeta,
  crewStats,
  expeditionPerks,
  finishFight,
  getUnit,
  IMPLANTS,
  MODULES,
  PLANTS,
  previewResult,
  startExpedition,
  startFight,
  visibleTiles,
  xpBonusPercent,
  type MetaState,
  type Reward,
} from '../src/core';
import { arena, giveTurn, OPEN_ROOM, spawn } from './helpers';

const paid = (match: (r: Reward) => boolean) => CONTRACTS.some((c) => c.objectives.some((o) => o.rewards.some(match)));

function metaWith(plants: string[], modules: string[]): MetaState {
  const meta = createNewMeta();
  meta.ship.plants = plants;
  meta.ship.modules = modules;
  return meta;
}

describe('collectibles are all on the board', () => {
  it('pays every implant, plant, module and artifact on some contract', () => {
    for (const i of IMPLANTS) expect(paid((r) => r.kind === 'implant' && r.implant === i.id), i.id).toBe(true);
    // The patch fern comes from the captain's first repair (the life path) instead.
    for (const p of PLANTS) expect(paid((r) => r.kind === 'plant' && r.plant === p.id) || REPAIRS.some((r) => r.plant === p.id), p.id).toBe(true);
    for (const m of MODULES) expect(paid((r) => r.kind === 'module' && r.module === m.id), m.id).toBe(true);
    for (const a of ARTIFACTS) expect(paid((r) => r.kind === 'artifact' && r.artifact === a.id) || BREAKS.some((b) => b.keepsake === a.id), a.id).toBe(true);
  });
});

describe('implants', () => {
  it('give resistances, and the stronger affinity wins', () => {
    const meta = createNewMeta();
    const m = meta.roster[0]!;
    expect(crewStats({ ...m, implants: ['thermal_lining'] }).affinities?.thermal).toBe('resist');
    const both = crewStats({ ...m, implants: ['ablative_plates', 'faraday_mesh'] });
    expect(both.affinities).toMatchObject({ kinetic: 'resist', energy: 'resist' });
    expect(both.speed).toBe(crewStats(m).speed - 1);
  });

  it('can trade one stat for another', () => {
    const meta = createNewMeta();
    const m = meta.roster[0]!;
    const base = crewStats(m);
    const muscle = crewStats({ ...m, implants: ['synthetic_muscle'] });
    expect(muscle.power - base.power).toBe(1);
    expect(muscle.speed - base.speed).toBe(1);
    expect(muscle.maxHp - base.maxHp).toBe(-4);
  });
});

describe('hydroponics', () => {
  it('adds med-gel, crew stats and XP', () => {
    const meta = metaWith(['lumen_vine', 'ghost_orchid', 'ironroot', 'memory_fern'], []);
    expect(contractMedgel(meta)).toBe(BASE_MEDGEL + 2);
    expect(xpBonusPercent(meta)).toBe(10);
    const exp = startExpedition(meta, 'firebug_nest', meta.roster.map((m) => m.id), 0);
    const member = meta.roster.find((m) => m.id === exp.crew[0]!.id)!;
    expect(exp.crew[0]!.stats.maxHp).toBe(crewStats(member).maxHp + 4);
    expect(exp.medgel).toBe(BASE_MEDGEL + 2);
  });
});

describe('ship modules', () => {
  it('med bay: +1 med-gel and downed crew get up with a quarter of their HP', () => {
    const meta = metaWith([], ['med_bay']);
    expect(contractMedgel(meta)).toBe(BASE_MEDGEL + 1);
    const exp = startExpedition(meta, 'firebug_nest', meta.roster.map((m) => m.id), 0);
    startFight(exp, [0]);
    const combat = exp.combat!;
    const fallen = exp.crew[0]!;
    getUnit(combat, fallen.id).state = 'downed';
    getUnit(combat, fallen.id).hp = 0;
    for (const u of combat.units) if (u.faction === 'hostile') u.state = 'dead';
    combat.outcome = 'victory';
    finishFight(exp);
    expect(fallen.hp).toBe(Math.floor(fallen.stats.maxHp / 4));
  });

  it('sensor suite: the crew see further', () => {
    const plain = createNewMeta();
    const sensors = metaWith([], ['sensor_suite']);
    const a = startExpedition(plain, 'warlords_den', plain.roster.map((m) => m.id), 0);
    const b = startExpedition(sensors, 'warlords_den', sensors.roster.map((m) => m.id), 0);
    expect(b.perks?.vision).toBe(2);
    expect(visibleTiles(b).size).toBeGreaterThan(visibleTiles(a).size);
  });

  it('fabricator: crew summons last a turn longer', () => {
    expect(expeditionPerks(metaWith([], ['fabricator'])).summonTurns).toBe(1);
    const state = arena(OPEN_ROOM, [
      { ...spawn('eng', 'crew', { x: 1, y: 1 }, ['deploy_turret']), summonTurns: 1 },
      spawn('foe', 'hostile', { x: 8, y: 4 }, ['shock_maul']),
    ]);
    giveTurn(state, 'eng');
    const events = applyCommand(state, { type: 'useSkill', unitId: 'eng', skillId: 'deploy_turret', target: { x: 3, y: 2 } });
    const turret = state.units.find((u) => u.summon?.ownerId === 'eng')!;
    expect(turret.summon?.turnsLeft).toBe(4);
    expect(events).toContainEqual(expect.objectContaining({ type: 'summoned', turns: 4 }));
  });

  it('armory: every crew member +1 accuracy on contracts', () => {
    const meta = metaWith([], ['armory']);
    const exp = startExpedition(meta, 'firebug_nest', meta.roster.map((m) => m.id), 0);
    const member = meta.roster.find((m) => m.id === exp.crew[0]!.id)!;
    expect(exp.crew[0]!.stats.accuracy).toBe(crewStats(member).accuracy + 1);
  });

  it('training deck and psi lab pay out when a contract is done', () => {
    const meta = metaWith(['memory_fern'], ['training_deck', 'psi_lab']);
    const exp = startExpedition(meta, 'shakedown', meta.roster.map((m) => m.id), 0);
    const plain = createNewMeta();
    const base = startExpedition(plain, 'shakedown', plain.roster.map((m) => m.id), 0);
    for (const e of [exp, base]) {
      e.haul.objectives = ['nav'];
      e.phase = 'extracted';
    }
    expect(previewResult(plain, base).xp).toBe(80);
    expect(previewResult(meta, exp).xp).toBe(100);
    const psi = meta.inventory.psi;
    const result = applyResult(meta, exp);
    expect(result.completed).toBe(true);
    // shakedown pays 1 psi itself; the lab adds one more.
    expect(meta.inventory.psi - psi).toBe(2);
  });

  it('modules are granted as rewards and kept in the save', () => {
    const meta = createNewMeta();
    expect(meta.ship.modules).toEqual([]);
    const contract = CONTRACTS.find((c) => c.objectives.some((o) => o.rewards.some((r) => r.kind === 'module')))!;
    expect(contract).toBeDefined();
    expect(JSON.parse(JSON.stringify(metaWith([], ['med_bay']))).ship.modules).toEqual(['med_bay']);
  });
});
