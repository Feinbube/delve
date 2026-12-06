import { describe, expect, it } from 'vitest';
import {
  activeUnit,
  autoResolve,
  createCombat,
  createRng,
  decide,
  ENEMIES,
  enemySpawns,
  generateRoomLayout,
  getUnit,
  pickEnemies,
  threatBudget,
  validateCommand,
  type EnemyFaction,
  type UnitSpawn,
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
      spawn('a', 'crew', { x: 1, y: 1 }, ['rail_rifle']),
      spawn('b', 'hostile', { x: 2, y: 3 }, ['shock_maul'], {}, 5),
      spawn('c', 'hostile', { x: 8, y: 4 }, ['shock_maul']),
    ]);
    giveTurn(weak, 'a');
    expect(decide(weak).at(-1)).toMatchObject({ skillId: 'siphon', target: { x: 2, y: 3 } });
  });
});

describe('AI vs AI fuzzing', () => {
  const factions: EnemyFaction[] = ['scavengers', 'synthetics', 'xenos', 'cult'];
  const party = (pos: { x: number; y: number }[]): UnitSpawn[] => [
    spawn('van', 'crew', pos[0]!, ['shock_maul', 'breach_shotgun', 'adrenal_surge', 'bulwark', 'mag_tether', 'seismic_slam'], {
      maxHp: 36,
      maxShield: 10,
      defense: 15,
      speed: 5,
      accuracy: 5,
      power: 3,
    }),
    spawn('mrk', 'crew', pos[1]!, ['rail_rifle', 'quickdraw', 'field_dressing', 'target_paint', 'suppressing_fire', 'deadeye'], {
      maxHp: 27,
      maxShield: 6,
      defense: 13,
      accuracy: 6,
      power: 3,
    }),
    spawn('eng', 'crew', pos[2]!, ['arc_caster', 'rivet_driver', 'shield_projector', 'frag_grenade', 'incendiary_grenade', 'smoke_canister'], {
      maxHp: 28,
      maxShield: 8,
      accuracy: 5,
      power: 3,
    }),
    spawn('med', 'crew', pos[3]!, ['needle_pistol', 'sedative_jab', 'triage', 'combat_stim', 'purge_protocol', 'nanite_cloud'], {
      maxHp: 28,
      maxShield: 6,
      accuracy: 5,
      power: 3,
    }),
    spawn('psi', 'crew', pos[4]!, ['mind_spike', 'kinetic_wave', 'psychic_mending', 'phase_step', 'stasis_lock', 'singularity'], {
      maxHp: 24,
      maxShield: 6,
      accuracy: 5,
      power: 4,
    }),
  ];

  it('every faction and room kind plays out to a result without illegal commands', () => {
    let fights = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const faction = factions[seed % factions.length]!;
      const kind = (['combat', 'elite', 'boss'] as const)[seed % 3]!;
      const rng = createRng(seed);
      const layout = generateRoomLayout(rng);
      const hostiles = enemySpawns(rng, pickEnemies(rng, faction, kind, threatBudget(1 + (seed % 3), kind, seed % 4)), layout.hostileSpawns, 1);
      const { state } = createCombat({ seed, map: layout.map, units: [...party(layout.crewSpawns.slice(0, 5)), ...hostiles] });
      autoResolve(state, 600);
      expect(['victory', 'defeat']).toContain(state.outcome);
      fights++;
    }
    expect(fights).toBe(24);
  }, 30_000);

  it('only ever proposes legal first commands', () => {
    for (let seed = 100; seed < 112; seed++) {
      const rng = createRng(seed);
      const layout = generateRoomLayout(rng);
      const hostiles = enemySpawns(rng, ENEMIES.filter((e) => e.tier !== 'boss').slice(seed % 10, (seed % 10) + 4), layout.hostileSpawns, 2);
      const { state } = createCombat({ seed, map: layout.map, units: [...party(layout.crewSpawns.slice(0, 5)), ...hostiles] });
      const [cmd] = decide(state);
      expect(cmd).toBeDefined();
      expect(validateCommand(state, cmd!)).toBeNull();
      expect(getUnit(state, activeUnit(state)!.id)).toBeDefined();
    }
  });
});
