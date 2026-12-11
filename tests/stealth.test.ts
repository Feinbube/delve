import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  createNewMeta,
  hasLineOfSight,
  hostileSees,
  isClosedDoor,
  moveParty,
  NOISE_RANGE,
  planMove,
  setSneaking,
  SIGHT_RANGE,
  SNEAK_SIGHT,
  startExpedition,
  startFight,
  vecKey,
  visibleTiles,
  wait,
  watchingHostiles,
  type ExpeditionState,
  type Vec,
} from '../src/core';
import { arena, giveTurn, spawn } from './helpers';

function launch(contractId: string, seed = 0): ExpeditionState {
  const meta = createNewMeta();
  return startExpedition(meta, contractId, meta.roster.map((m) => m.id), seed);
}

/** Remove every hostile except the groups in `keep`. */
function clearExcept(exp: ExpeditionState, keep: number[] = []): void {
  for (const h of exp.hostiles) if (!keep.includes(h.group)) h.alive = false;
  for (const g of exp.groups) if (!keep.includes(g.id)) g.defeated = true;
}

const doorTiles = (exp: ExpeditionState): Vec[] =>
  Object.keys(exp.map.doors ?? {}).map((k) => {
    const [x, y] = k.split(',').map(Number) as [number, number];
    return { x, y };
  });

describe('doors', () => {
  it('every site has bulkhead doors, in pairs across corridor mouths', () => {
    const exp = launch('cold_medbay');
    const doors = doorTiles(exp);
    expect(doors.length).toBeGreaterThanOrEqual(2);
    for (const d of doors) {
      expect(exp.zone[d.y * exp.map.width + d.x]).toBe(-1);
      expect(doors.filter((o) => Math.abs(o.x - d.x) + Math.abs(o.y - d.y) === 1).length).toBeGreaterThanOrEqual(1);
    }
  });

  it('a closed door blocks sight; walking into it opens it and the walk stops there', () => {
    const exp = launch('cold_medbay');
    clearExcept(exp);
    // A door the crew can reach, and a goal well past it.
    const door = doorTiles(exp).sort((a, b) => Math.abs(a.x - exp.airlock.x) + Math.abs(a.y - exp.airlock.y) - (Math.abs(b.x - exp.airlock.x) + Math.abs(b.y - exp.airlock.y)))[0]!;
    const plan = planMove(exp, 'rook', door);
    expect(plan.reachable).toBe(true);
    expect(plan.doorAt).not.toBeNull();
    const seenBefore = visibleTiles(exp).size;
    const events = moveParty(exp, 'rook', door);
    expect(events.some((e) => e.type === 'doorOpened')).toBe(true);
    expect(isClosedDoor(exp.map, door)).toBe(false);
    // Walks end at the first door: nobody went further than the door's tick.
    const steps = events.filter((e) => e.type === 'stepped').length;
    expect(steps).toBe(plan.doorAt! + 1);
    expect(seenBefore).toBeGreaterThan(0);
  });

  it('in a fight, walking through a door opens it and lets sight through', () => {
    const state = arena(
      [
        '#########',
        '#...#...#',
        '#...D...#',
        '#...#...#',
        '#########',
      ],
      [spawn('a', 'crew', { x: 2, y: 2 }, ['shock_maul']), spawn('b', 'hostile', { x: 6, y: 2 }, ['shock_maul'])],
    );
    expect(hasLineOfSight(state.map, { x: 2, y: 2 }, { x: 6, y: 2 })).toBe(false);
    giveTurn(state, 'a');
    const events = applyCommand(state, { type: 'move', unitId: 'a', to: { x: 4, y: 2 } });
    expect(events).toContainEqual({ type: 'doorOpened', pos: { x: 4, y: 2 } });
    expect(hasLineOfSight(state.map, { x: 2, y: 2 }, { x: 6, y: 2 })).toBe(true);
  });
});

describe('sneaking', () => {
  it('hostiles notice a sneaking crew only up close', () => {
    const exp = launch('cold_medbay');
    for (const d of Object.values(exp.map.doors ?? {})) d.open = true;
    const h = watchingHostiles(exp)[0]!;
    // A tile in plain sight, between the sneak range and the normal range.
    let spot: Vec | null = null;
    for (let dx = -SIGHT_RANGE; dx <= SIGHT_RANGE && !spot; dx++) {
      for (let dy = -SIGHT_RANGE; dy <= SIGHT_RANGE && !spot; dy++) {
        const p = { x: h.pos.x + dx, y: h.pos.y + dy };
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        if (d > SNEAK_SIGHT + 1 && hostileSees(exp, h, p)) spot = p;
      }
    }
    expect(spot).not.toBeNull();
    setSneaking(exp, true);
    expect(hostileSees(exp, h, spot!)).toBe(false);
    setSneaking(exp, false);
    expect(hostileSees(exp, h, spot!)).toBe(true);
  });
});

describe('patrols', () => {
  const patrolGroup = (exp: ExpeditionState) => exp.groups.find((g) => exp.hostiles.some((h) => h.group === g.id && h.route?.kind === 'patrol'))!;

  it('patrols walk their route one tile per tick, and twice per step while the crew sneaks', () => {
    const exp = launch('cold_medbay');
    const g = patrolGroup(exp);
    expect(g).toBeDefined();
    clearExcept(exp, [g.id]);
    const walker = exp.hostiles.find((h) => h.group === g.id && h.route)!;
    const route = walker.route!.tiles;
    wait(exp, 3);
    expect(walker.pos).toEqual(route[3]);
    expect(exp.clock).toBe(3);
    // Sneaking: one crew step is two ticks.
    setSneaking(exp, true);
    const crew = exp.crew[0]!;
    const next = [...[{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]].map((d) => ({ x: crew.pos.x + d.x, y: crew.pos.y + d.y })).find((p) => planMove(exp, crew.id, p, true).reachable)!;
    moveParty(exp, crew.id, next, true);
    expect(exp.clock).toBe(5);
    expect(walker.pos).toEqual(route[5]);
  });

  it('a patrol turns at the end of its route and comes back', () => {
    const exp = launch('cold_medbay');
    const g = patrolGroup(exp);
    clearExcept(exp, [g.id]);
    const walker = exp.hostiles.find((h) => h.group === g.id && h.route)!;
    const route = walker.route!.tiles;
    const events = wait(exp, route.length + 1);
    if (exp.phase === 'explore') {
      expect(walker.route!.dir).toBe(-1);
      expect(walker.pos).toEqual(route[route.length - 3]);
    } else {
      // The route came into the crew's view: the patrol found them.
      expect(events.some((e) => e.type === 'spotted')).toBe(true);
    }
  });
});

describe('noise', () => {
  it('a fight draws groups within earshot to come and look', () => {
    // The first contract and group whose fight someone else is close enough to hear.
    let exp = launch('baron_throne');
    let heard: number[] = [];
    search: for (const id of ['baron_throne', 'warlords_den', 'broodmother', 'voice_signal', 'regent_hull']) {
      for (let g = 1; g < 5; g++) {
        exp = launch(id);
        const started = startFight(exp, [g]);
        expect(started.type).toBe('fightStarted');
        heard = started.type === 'fightStarted' ? started.heard ?? [] : [];
        if (heard.length > 0) break search;
      }
    }
    expect(NOISE_RANGE).toBeGreaterThan(SIGHT_RANGE);
    expect(heard.length).toBeGreaterThan(0);
    expect(heard.some((id) => exp.fightGroups.includes(id))).toBe(false);
    for (const id of heard) {
      const members = exp.hostiles.filter((h) => h.group === id && h.alive);
      expect(members.some((h) => h.route?.kind === 'investigate')).toBe(true);
      const route = members.find((h) => h.route)!.route!;
      const end = route.tiles[route.tiles.length - 1]!;
      expect(Math.max(Math.abs(end.x - exp.crew[0]!.pos.x), Math.abs(end.y - exp.crew[0]!.pos.y))).toBeLessThanOrEqual(5);
    }
    // Groups in the fight stop patrolling.
    for (const h of exp.hostiles.filter((x) => exp.fightGroups.includes(x.group))) expect(h.route).toBeUndefined();
    expect(vecKey(exp.crew[0]!.pos)).toBeTruthy();
  });
});
