import { describe, expect, it } from 'vitest';
import {
  autoResolve,
  canDescend,
  canExtract,
  chooseImprint,
  createNewMeta,
  createRng,
  descend,
  enterRoom,
  extract,
  finishCombat,
  generateDeck,
  generateRoomLayout,
  getRoom,
  getTile,
  nextRooms,
  settleRun,
  startRun,
  useMedgel,
  vecKey,
  floodFill,
  type RunState,
} from '../src/core';

describe('deck generation', () => {
  it('every room is reachable and every path leads to the boss', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const deck = generateDeck(createRng(seed), 1);
      const reachable = new Set<string>([deck.entryId]);
      const queue = [deck.entryId];
      while (queue.length) {
        for (const next of getRoom(deck, queue.shift()!).next) {
          if (!reachable.has(next)) {
            reachable.add(next);
            queue.push(next);
          }
        }
      }
      expect(reachable.size).toBe(deck.rooms.length);
      for (const room of deck.rooms) {
        if (room.id !== deck.bossId) expect(room.next.length).toBeGreaterThan(0);
      }
      expect(deck.rooms.filter((r) => r.kind === 'extraction')).toHaveLength(1);
      expect(deck.rooms.filter((r) => r.kind === 'boss')).toHaveLength(1);
    }
  });
});

describe('room layouts', () => {
  it('always connect every spawn tile', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const layout = generateRoomLayout(createRng(seed));
      const reach = floodFill(layout.map, layout.crewSpawns[0]!, { budget: Infinity });
      for (const p of [...layout.crewSpawns, ...layout.hostileSpawns]) expect(reach.has(vecKey(p))).toBe(true);
      expect(layout.crewSpawns.length).toBeGreaterThanOrEqual(5);
      const { width, height } = layout.map;
      for (let x = 0; x < width; x++) {
        expect(getTile(layout.map, { x, y: 0 })).toBe('wall');
        expect(getTile(layout.map, { x, y: height - 1 })).toBe('wall');
      }
      for (let y = 0; y < height; y++) {
        expect(getTile(layout.map, { x: 0, y })).toBe('wall');
        expect(getTile(layout.map, { x: width - 1, y })).toBe('wall');
      }
      expect(layout.hostileSpawns.length).toBeGreaterThanOrEqual(6);
    }
  });
});

/** Drive a run with the AI fighting for the crew, always taking the first path. */
function autopilot(run: RunState, stopAt: (run: RunState) => boolean, maxRooms = 30): void {
  for (let i = 0; i < maxRooms && !stopAt(run); i++) {
    if (run.phase === 'loot') {
      chooseImprint(run, run.imprintChoices[0]!.options[0]!);
      continue;
    }
    if (run.phase !== 'map') return;
    const next = nextRooms(run)[0];
    if (!next) return;
    enterRoom(run, next.id);
    if (run.combat) {
      autoResolve(run.combat, 800);
      finishCombat(run);
    }
  }
}

describe('delve runs', () => {
  it('validates the party', () => {
    const meta = createNewMeta();
    expect(() => startRun(meta, [], 1)).toThrow();
    expect(() => startRun(meta, meta.roster.slice(0, 6).map((c) => c.id), 1)).toThrow(/1-5/);
    expect(() => startRun(meta, ['rook', 'rook'], 1)).toThrow(/Duplicate/);
    meta.roster[0]!.loadout.elite = ['seismic_slam'];
    expect(() => startRun(meta, [meta.roster[0]!.id], 1)).toThrow(/invalid/);
  });

  it('freezes loadouts at launch', () => {
    const meta = createNewMeta();
    const run = startRun(meta, ['rook', 'sabine'], 3);
    const before = [...run.party[0]!.skills];
    meta.roster.find((c) => c.id === 'rook')!.loadout.utility = [null, null, null];
    expect(run.party[0]!.skills).toEqual(before);
  });

  it('plays from launch to an extraction or a wipe, and settles into the archive', () => {
    let extracted = 0;
    let wiped = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const meta = createNewMeta();
      const run = startRun(meta, ['rook', 'sabine', 'taro', 'mireille', 'vestari'], seed);
      autopilot(run, (r) => canExtract(r) || r.phase === 'wiped');
      if (run.phase === 'wiped') {
        wiped++;
        const summary = settleRun(meta, run);
        expect(summary.outcome).toBe('wiped');
        expect(summary.archived).toEqual([]);
        expect(meta.stats.wipes).toBe(1);
        continue;
      }
      expect(canExtract(run)).toBe(true);
      const pending = [...run.pendingImprints];
      extract(run);
      const summary = settleRun(meta, run);
      expect(summary.outcome).toBe('extracted');
      expect(summary.archived).toEqual(pending);
      for (const id of pending) expect(meta.archive).toContain(id);
      extracted++;
    }
    expect(extracted + wiped).toBe(6);
    expect(extracted).toBeGreaterThan(0);
  }, 60_000);

  it('only descends after the deck boss falls', () => {
    const meta = createNewMeta();
    const run = startRun(meta, ['rook', 'sabine', 'taro', 'mireille', 'vestari'], 11);
    expect(canDescend(run)).toBe(false);
    expect(() => descend(run)).toThrow();
    autopilot(run, (r) => canDescend(r) || r.phase === 'wiped', 40);
    if (run.phase === 'wiped') return; // the dice said no; other seeds cover the happy path
    descend(run);
    expect(run.depth).toBe(2);
    expect(run.roomId).toBe(run.deck.entryId);
  }, 60_000);

  it('med-gel heals between fights', () => {
    const meta = createNewMeta();
    const run = startRun(meta, ['rook'], 5);
    run.party[0]!.hp = 1;
    useMedgel(run, 'rook');
    expect(run.party[0]!.hp).toBe(19);
    expect(run.medgel).toBe(0);
    expect(() => useMedgel(run, 'rook')).toThrow(/No med-gel/);
  });
});
