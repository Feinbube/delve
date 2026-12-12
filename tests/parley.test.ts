import { describe, expect, it } from 'vitest';
import {
  ambushBlocker,
  autopilot,
  chooseParley,
  createNewMeta,
  getContract,
  getParley,
  hostileSees,
  isWalkable,
  newCrewMember,
  parleyBlocker,
  pendingParley,
  preferredParley,
  startExpedition,
  wait,
  watchingHostiles,
  type CrewId,
  type ExpeditionState,
  type Vec,
} from '../src/core';

function launch(contractId: string, recruits: CrewId[] = []): ExpeditionState {
  const meta = createNewMeta();
  for (const id of recruits) meta.roster.push(newCrewMember(id));
  return startExpedition(meta, contractId, meta.roster.map((m) => m.id).slice(0, 3));
}

/** The group with a parley in this contract. */
function parleyGroup(contractId: string): number {
  return getContract(contractId).groups.findIndex((g) => g.parley);
}

/**
 * Keep only `group` (and `extra`), stop its patrol, put the crew where it can see them and
 * let a tick pass so it notices.
 */
function faceGroup(exp: ExpeditionState, group: number, extra: number[] = []): void {
  const keep = [group, ...extra];
  for (const h of exp.hostiles) if (!keep.includes(h.group)) h.alive = false;
  for (const g of exp.groups) if (!keep.includes(g.id)) g.defeated = true;
  for (const h of exp.hostiles) delete h.route;
  const watcher = exp.hostiles.find((h) => h.alive && h.group === group)!;
  const free = (p: Vec) => isWalkable(exp.map, p) && !exp.hostiles.some((h) => h.alive && h.pos.x === p.x && h.pos.y === p.y);
  for (let r = 3; r <= 5; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const spot = { x: watcher.pos.x + dx, y: watcher.pos.y + dy };
        if (!free(spot) || !hostileSees(exp, watcher, spot)) continue;
        const near = [spot, ...[-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => ({ x: spot.x + x, y: spot.y + y })))].filter(free);
        const unique = near.filter((p, i) => near.findIndex((q) => q.x === p.x && q.y === p.y) === i);
        if (unique.length < exp.crew.length) continue;
        exp.crew.forEach((c, i) => (c.pos = unique[i]!));
        wait(exp, 1);
        return;
      }
    }
  }
  throw new Error('no spot in sight of the group');
}

describe('parley', () => {
  it('a group that talks pauses the expedition instead of starting a fight', () => {
    const exp = launch('cold_medbay');
    const g = parleyGroup('cold_medbay');
    faceGroup(exp, g);
    expect(exp.phase).toBe('parley');
    expect(exp.combat).toBeNull();
    expect(exp.parley?.group).toBe(g);
    expect(pendingParley(exp)?.id).toBe('drone_scan');
    // The state still round-trips through JSON mid-parley.
    expect(JSON.parse(JSON.stringify(exp))).toEqual(exp);
  });

  it('options need their class, and say so', () => {
    const exp = launch('cold_medbay');
    faceGroup(exp, parleyGroup('cold_medbay'));
    const def = getParley('drone_scan');
    expect(parleyBlocker(exp, def.options[0]!)).toBe('Needs an Engineer in the party');
    expect(() => chooseParley(exp, 0)).toThrow();
    const fight = def.options.findIndex((o) => o.result === 'fight' && !o.requires);
    expect(parleyBlocker(exp, def.options[fight]!)).toBeNull();
    const origin = def.options.find((o) => o.requires?.origin)!;
    expect(parleyBlocker(exp, origin)).toMatch(/^Needs a captain from /);
  });

  it('fighting starts the fight with that group', () => {
    const exp = launch('cold_medbay');
    const g = parleyGroup('cold_medbay');
    faceGroup(exp, g);
    const events = chooseParley(exp, getParley('drone_scan').options.findIndex((o) => o.result === 'fight' && !o.requires));
    expect(events[0]).toMatchObject({ type: 'parleyed', result: 'fight' });
    expect(events.some((e) => e.type === 'fightStarted')).toBe(true);
    expect(exp.phase).toBe('combat');
    expect(exp.fightGroups).toContain(g);
    expect(exp.parley).toBeNull();
  });

  it('a stand-down leaves the group in place, blind to the crew until attacked', () => {
    const exp = launch('cold_medbay', ['taro']);
    expect(exp.crew.some((c) => c.id === 'taro')).toBe(true);
    const g = parleyGroup('cold_medbay');
    faceGroup(exp, g);
    const events = chooseParley(exp, 0);
    expect(events[0]).toMatchObject({ type: 'parleyed', result: 'standDown', speaker: 'taro' });
    expect(exp.phase).toBe('explore');
    expect(exp.groups[g]!.calm).toBe(true);
    expect(watchingHostiles(exp).some((h) => h.group === g)).toBe(false);
    wait(exp, 3);
    expect(exp.phase).toBe('explore');
    // The parley comes up once; attacking the group still works and ends the truce.
    expect(exp.groups[g]!.talked).toBe(true);
    const target = exp.hostiles.find((h) => h.alive && h.group === g)!;
    const options = exp.crew.flatMap((c) => c.skills.map((id) => ambushBlocker(exp, c.id, id, target.pos)));
    expect(options).toContain(null);
  });

  it('a patrol that stands down walks back to its post and stays there', () => {
    const exp = launch('dead_relay', ['taro']);
    const g = parleyGroup('dead_relay');
    const walkers = exp.hostiles.filter((h) => h.group === g && h.route && h.route.tiles.length > 4);
    expect(walkers.length).toBeGreaterThan(0);
    const posts = new Map(walkers.map((h) => [h.id, { ...h.route!.tiles[0]! }]));
    // Out on the beat, a few tiles from home.
    for (const h of walkers) {
      h.route!.at = 3;
      h.pos = { ...h.route!.tiles[3]! };
    }
    exp.parley = { group: g, parley: getContract('dead_relay').groups[g]!.parley!, crewId: exp.crew[0]!.id, hostileId: walkers[0]!.id };
    exp.phase = 'parley';
    const option = getParley(exp.parley.parley).options.findIndex((o) => o.result === 'standDown' && parleyBlocker(exp, o) === null);
    expect(option).toBeGreaterThanOrEqual(0);
    chooseParley(exp, option);
    expect(exp.groups[g]!.calm).toBe(true);
    wait(exp, 6);
    for (const h of walkers) {
      expect(h.pos).toEqual(posts.get(h.id));
      expect(h.route).toBeUndefined();
    }
  });

  it('deserters walk off before the fight; the leader stays', () => {
    const exp = launch('kaia_bounty');
    const g = parleyGroup('kaia_bounty');
    faceGroup(exp, g);
    expect(pendingParley(exp)?.id).toBe('kaia_collectors');
    const before = exp.hostiles.filter((h) => h.alive && h.group === g);
    const events = chooseParley(exp, 1);
    const said = events[0]!;
    expect(said.type === 'parleyed' && said.fled.length).toBe(before.length - 1);
    expect(exp.hostiles.filter((h) => h.fled).every((h) => !h.alive)).toBe(true);
    expect(exp.combat!.units.filter((u) => u.faction === 'hostile').map((u) => u.id)).toEqual([before[0]!.id]);
  });

  it('costs come off the belts and med-gel; gifts land on the speaker', () => {
    const exp = launch('the_bruiser');
    faceGroup(exp, parleyGroup('the_bruiser'));
    const stims = () => exp.crew.reduce((n, c) => n + (c.belt?.stim_shot ?? 0), 0);
    const had = stims();
    expect(had).toBeGreaterThan(0);
    chooseParley(exp, 0);
    expect(stims()).toBe(had - 1);
    expect(exp.phase).toBe('explore');

    const yard = launch('butchers_yard', ['dutch']);
    faceGroup(yard, parleyGroup('butchers_yard'));
    const events = chooseParley(yard, 0);
    expect(events[0]).toMatchObject({ type: 'parleyed', speaker: 'dutch', gift: { crewId: 'dutch', item: 'hand_grenade', count: 2 } });
    expect(yard.crew.find((c) => c.id === 'dutch')!.belt?.hand_grenade).toBeGreaterThanOrEqual(2);

    const den = launch('the_bruiser');
    faceGroup(den, parleyGroup('the_bruiser'));
    for (const c of den.crew) delete c.belt?.stim_shot;
    expect(parleyBlocker(den, getParley('rat_toll').options[0]!)).toBe('Needs 1 Stim Shot on a belt');
  });

  it('an ambush option surprises the group and lets the speaker act first', () => {
    const exp = launch('signal_chapel');
    const g = parleyGroup('signal_chapel');
    faceGroup(exp, g);
    const speaker = exp.crew[0]!;
    speaker.belt = { ...speaker.belt, stun_grenade: 1 };
    const events = chooseParley(exp, 1);
    expect(events.find((e) => e.type === 'fightStarted')).toMatchObject({ ambush: true });
    const combat = exp.combat!;
    const hostiles = combat.units.filter((u) => u.faction === 'hostile');
    expect(hostiles.every((u) => u.statuses.some((s) => s.id === 'surprised'))).toBe(true);
    expect(combat.units.find((u) => u.id === combat.order[combat.turnIndex])!.faction).toBe('crew');
  });

  it('the reveal option shares the whole map', () => {
    const exp = launch('cookhouse', ['mireille']);
    faceGroup(exp, parleyGroup('cookhouse'));
    expect(exp.explored.some((v) => v !== 1)).toBe(true);
    chooseParley(exp, 0);
    expect(exp.explored.every((v) => v === 1)).toBe(true);
  });

  it('the autopilot answers parleys and plays the contract out', () => {
    const exp = launch('cold_medbay', ['taro']);
    const g = parleyGroup('cold_medbay');
    faceGroup(exp, g, exp.groups.map((x) => x.id).filter((id) => id !== g));
    expect(exp.phase).toBe('parley');
    expect(preferredParley(exp)).toBe(0);
    const end = autopilot(exp);
    expect(['extracted', 'wiped']).toContain(end);
  }, 60_000);
});
