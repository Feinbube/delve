import { describe, expect, it } from 'vitest';
import {
  activeUnit,
  applyCommand,
  createCombat,
  autopilot,
  autoSpend,
  CONTRACTS,
  createNewMeta,
  decide,
  getUnit,
  mapFromAscii,
  newCrewMember,
  SKILLS,
  startExpedition,
  startFight,
  unrecruited,
  validateCommand,
  XP_THRESHOLDS,
} from '../src/core';
import { arena, giveTurn, OPEN_ROOM, spawn } from './helpers';

describe('AI', () => {
  it('attacks a foe in reach', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 1, y: 1 }, ['shock_maul']),
      spawn('b', 'hostile', { x: 5, y: 1 }, ['rail_rifle']),
    ]);
    giveTurn(state, 'b');
    const commands = decide(state);
    expect(commands.at(-1)).toMatchObject({ type: 'useSkill', skillId: 'rail_rifle', target: { x: 1, y: 1 } });
  });

  it('heals a badly wounded ally', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 1, y: 1 }, ['shock_maul']),
      spawn('medic', 'hostile', { x: 7, y: 3 }, ['triage']),
      spawn('hurt', 'hostile', { x: 8, y: 4 }, ['shock_maul'], {}, 5),
    ]);
    giveTurn(state, 'medic');
    const commands = decide(state);
    expect(commands.at(-1)).toMatchObject({ type: 'useSkill', skillId: 'triage', target: { x: 8, y: 4 } });
  });

  it('closes distance when nothing is in range', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 1, y: 1 }, ['shock_maul']),
      spawn('b', 'hostile', { x: 8, y: 4 }, ['shock_maul'], { speed: 3 }),
    ]);
    giveTurn(state, 'b');
    const [first] = decide(state);
    // Too far to walk into reach this turn: dash first.
    expect(first).toMatchObject({ type: 'useSkill', skillId: 'dash' });
  });

  it('crew AI stabilises downed allies and siphons weak foes', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle']),
      spawn('m', 'crew', { x: 1, y: 2 }, ['rail_rifle'], {}, 0),
      spawn('b', 'hostile', { x: 8, y: 4 }, ['shock_maul']),
    ]);
    giveTurn(state, 'a');
    expect(decide(state).at(-1)).toMatchObject({ skillId: 'stabilize' });

    // A badly wounded foe carrying a skill the crew lacks: a sure capture beats a shot.
    const weak = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle', 'siphon']),
      spawn('b', 'hostile', { x: 2, y: 3 }, ['shock_maul'], {}, 5),
      spawn('c', 'hostile', { x: 8, y: 4 }, ['shock_maul']),
    ]);
    giveTurn(weak, 'a');
    expect(decide(weak).at(-1)).toMatchObject({ skillId: 'siphon', target: { x: 2, y: 3 } });

    // Nothing new to learn: just shoot it.
    const known = createCombat({
      map: mapFromAscii(OPEN_ROOM),
      units: [
        spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle', 'siphon']),
        spawn('b', 'hostile', { x: 2, y: 3 }, ['shock_maul'], {}, 5),
        spawn('c', 'hostile', { x: 8, y: 4 }, ['shock_maul']),
      ],
      seed: 1,
      archive: ['shock_maul'],
    }).state;
    giveTurn(known, 'a');
    expect(decide(known).at(-1)).not.toMatchObject({ skillId: 'siphon' });
  });

  it('interrupts a telegraphed elite attack when it can', () => {
    const state = arena(OPEN_ROOM, [
      spawn('a', 'crew', { x: 2, y: 2 }, ['rail_rifle', 'stasis_lock']),
      spawn('w', 'hostile', { x: 6, y: 2 }, ['shock_maul', 'seismic_slam'], { maxHp: 60, saves: { body: 0, reflex: 0, mind: -30 } }),
    ]);
    giveTurn(state, 'w');
    applyCommand(state, { type: 'useSkill', unitId: 'w', skillId: 'seismic_slam', target: { x: 6, y: 2 } });
    giveTurn(state, 'a');
    expect(decide(state).at(-1)).toMatchObject({ skillId: 'stasis_lock', target: { x: 6, y: 2 } });
  });
});

describe('AI vs AI fuzzing', () => {
  /** A veteran crew of five with every class, so all kinds of skills get exercised. */
  function veterans() {
    const meta = createNewMeta();
    meta.ship.core = 3;
    meta.known = SKILLS.map((s) => s.id);
    meta.inventory.runes = 20;
    meta.inventory.psi = 20;
    for (const id of unrecruited(meta)) meta.roster.push(newCrewMember(id));
    for (const m of meta.roster) {
      m.xp = XP_THRESHOLDS[XP_THRESHOLDS.length - 1]!;
      autoSpend(meta, m.id);
    }
    return meta;
  }

  it('every contract plays out to an extraction or a wipe without illegal commands', () => {
    const meta = veterans();
    const party = meta.roster.slice(0, 5).map((m) => m.id);
    for (const contract of CONTRACTS) {
      const exp = startExpedition(meta, contract.id, party, 1);
      const phase = autopilot(exp);
      expect(['extracted', 'wiped'], contract.id).toContain(phase);
      expect(exp.stats.fights, contract.id).toBeGreaterThan(0);
    }
  }, 240_000);

  it('only ever proposes legal first commands', () => {
    const meta = veterans();
    const party = meta.roster.slice(0, 5).map((m) => m.id);
    for (const contract of CONTRACTS) {
      const exp = startExpedition(meta, contract.id, party, 2);
      for (const group of exp.groups) {
        const fork = structuredClone(exp);
        startFight(fork, [group.id]);
        const state = fork.combat!;
        const [cmd] = decide(state);
        expect(cmd, contract.id).toBeDefined();
        expect(validateCommand(state, cmd!), contract.id).toBeNull();
        expect(getUnit(state, activeUnit(state)!.id)).toBeDefined();
      }
    }
  }, 60_000);
});
