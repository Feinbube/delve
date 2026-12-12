import { describe, expect, it } from 'vitest';
import {
  ambush,
  ambushBlocker,
  autopilot,
  autoResolve,
  chebyshev,
  completeHunts,
  CONTRACTS,
  createNewMeta,
  endFight,
  extract,
  extractBlocker,
  floodFill,
  generateSite,
  getContract,
  getMember,
  hasLineOfSight,
  hasStatus,
  hostileSees,
  isExplored,
  isWalkable,
  getEnemy,
  moveParty,
  octile,
  scaleHostile,
  planMove,
  setBarSlot,
  SIGHT_RANGE,
  startExpedition,
  startFight,
  useMedgel,
  vecKey,
  VISION_RANGE,
  watchingHostiles,
  invalidateSightCache,
  type ExpeditionState,
  type ExploreEvent,
  type Vec,
} from '../src/core';

function launch(contractId: string, seed = 0): ExpeditionState {
  const meta = createNewMeta();
  return startExpedition(meta, contractId, meta.roster.map((m) => m.id), seed);
}

/** Open every door (tests about sight without doors in the way). */
function openDoors(exp: ExpeditionState): void {
  for (const d of Object.values(exp.map.doors ?? {})) d.open = true;
  invalidateSightCache(exp.map);
}

/** Keep walking towards `to` (doors stop a walk) until there, in a fight, or stuck. */
function walk(exp: ExpeditionState, id: string, to: Vec): ExploreEvent[] {
  const events: ExploreEvent[] = [];
  for (let i = 0; i < 20 && exp.phase === 'explore'; i++) {
    const step = moveParty(exp, id, to);
    events.push(...step);
    if (step.length === 0 || vecKey(exp.crew.find((c) => c.id === id)!.pos) === vecKey(to)) break;
  }
  return events;
}

/** Remove every hostile, so the crew can walk anywhere in peace. */
function clearSite(exp: ExpeditionState): void {
  for (const h of exp.hostiles) h.alive = false;
  for (const g of exp.groups) g.defeated = true;
}

describe('site generation', () => {
  it('is deterministic per contract', () => {
    const a = generateSite(getContract('warlords_den'));
    const b = generateSite(getContract('warlords_den'));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('connects every floor tile, objective and hostile to the airlock', { timeout: 60_000 }, () => {
    for (const contract of CONTRACTS) {
      const site = generateSite(contract);
      const field = floodFill(site.map, site.airlock, { budget: Infinity });
      for (let y = 0; y < site.map.height; y++) {
        for (let x = 0; x < site.map.width; x++) {
          if (isWalkable(site.map, { x, y })) expect(field.has(vecKey({ x, y })), `${contract.id} ${x},${y}`).toBe(true);
        }
      }
      for (const o of site.objectives) if (o.pos) expect(field.has(vecKey(o.pos)), `${contract.id} ${o.id}`).toBe(true);
      for (const g of site.groups) for (const m of g.members) expect(field.has(vecKey(m.pos)), contract.id).toBe(true);
      expect(site.rooms.length).toBe(contract.site.rooms);
    }
  });

  it('places every group and objective, and keeps the airlock out of sight', { timeout: 60_000 }, () => {
    for (const contract of CONTRACTS) {
      const exp = startExpedition(createNewMeta(), contract.id, ['rook', 'sabine']);
      expect(exp.groups.length).toBe(contract.groups.length);
      expect(exp.hostiles.length).toBe(contract.groups.reduce((n, g) => n + g.members.length, 0));
      expect(exp.objectives.length).toBe(contract.objectives.length);
      for (const h of exp.hostiles) {
        expect(hostileSees(exp, h, exp.airlock), `${contract.id} ${h.name}`).toBe(false);
        for (const c of exp.crew) expect(hostileSees(exp, h, c.pos), `${contract.id} ${h.name}`).toBe(false);
      }
      for (const def of contract.objectives) {
        if (def.kind === 'hunt') expect(exp.hostiles.some((h) => h.key === def.carrier), `${contract.id} ${def.id}`).toBe(true);
      }
    }
  });

  it('later contracts are bigger', () => {
    const size = (id: string) => {
      const s = generateSite(getContract(id));
      return s.map.width * s.map.height;
    };
    expect(size('voice_signal')).toBeGreaterThan(size('shakedown'));
  });
});

describe('exploring', () => {
  it('reveals the fog around the crew', () => {
    const exp = launch('shakedown');
    const leader = exp.crew[0]!;
    expect(isExplored(exp, leader.pos)).toBe(true);
    const far = exp.hostiles[exp.hostiles.length - 1]!.pos;
    expect(octile(far, leader.pos)).toBeGreaterThan(VISION_RANGE);
    expect(isExplored(exp, far)).toBe(false);
  });

  it('warns before a move that walks into sight, and starts the fight there', () => {
    const exp = launch('shakedown');
    openDoors(exp);
    const target = exp.hostiles[0]!;
    const near = [...floodFill(exp.map, target.pos, { budget: 2 }).values()].find((n) => n.cost > 0 && !exp.hostiles.some((h) => vecKey(h.pos) === vecKey(n.pos)))!.pos;
    const plan = planMove(exp, exp.crew[0]!.id, near);
    expect(plan.reachable).toBe(true);
    expect(plan.spottedAt).not.toBeNull();
    const events = moveParty(exp, exp.crew[0]!.id, near);
    expect(events.some((e) => e.type === 'spotted')).toBe(true);
    const started = events.find((e) => e.type === 'fightStarted');
    expect(started && started.type === 'fightStarted' && started.ambush).toBe(false);
    expect(exp.phase).toBe('combat');
    expect(exp.combat).not.toBeNull();
    // The fight happens where the crew was spotted: nobody is still standing at the goal.
    expect(exp.crew.some((c) => vecKey(c.pos) === vecKey(near))).toBe(false);
    // The crew can't wander off mid-fight.
    expect(moveParty(exp, exp.crew[0]!.id, exp.airlock)).toEqual([]);
    expect(extractBlocker(exp)).toMatch(/fighting/);
  });

  it('picks up objectives by walking onto them', () => {
    const exp = launch('shakedown');
    clearSite(exp);
    const nav = exp.objectives[0]!;
    const events = walk(exp, 'rook', nav.pos!);
    expect(events).toContainEqual({ type: 'collected', objectiveId: nav.id, by: 'rook' });
    expect(nav.done).toBe(true);
    expect(exp.haul.objectives).toEqual([nav.id]);
  });

  it('can split up: a solo move leaves the others behind', () => {
    const exp = launch('shakedown');
    clearSite(exp);
    const sabine = exp.crew.find((c) => c.id === 'sabine')!;
    const start = { ...sabine.pos };
    moveParty(exp, 'rook', exp.objectives[0]!.pos!, true);
    expect(sabine.pos).toEqual(start);
  });

  it('extracts only from the airlock', () => {
    const exp = launch('shakedown');
    expect(extractBlocker(exp)).toBeNull();
    clearSite(exp);
    moveParty(exp, 'rook', exp.objectives[0]!.pos!);
    expect(exp.crew.every((c) => chebyshev(c.pos, exp.airlock) > 1)).toBe(true);
    expect(extractBlocker(exp)).toMatch(/airlock/);
    expect(() => extract(exp)).toThrow();
    moveParty(exp, 'sabine', exp.airlock, true);
    expect(extract(exp)).toEqual([{ type: 'extracted' }]);
    expect(exp.phase).toBe('extracted');
  });

  it('med-gel heals half of max HP, out of combat only', () => {
    const exp = launch('shakedown');
    const rook = exp.crew[0]!;
    rook.hp = 1;
    const gel = exp.medgel;
    useMedgel(exp, 'rook');
    expect(rook.hp).toBe(1 + Math.floor(rook.stats.maxHp / 2));
    expect(exp.medgel).toBe(gel - 1);
    exp.medgel = 0;
    expect(() => useMedgel(exp, 'rook')).toThrow(/med-gel/);
  });
});

describe('fights on the site', () => {
  it('carry HP, kills and XP back into the expedition', () => {
    const exp = launch('shakedown');
    startFight(exp, [0]);
    expect(exp.fightGroups).toContain(0);
    autoResolve(exp.combat!);
    const outcome = exp.combat!.outcome;
    const events = endFight(exp);
    expect(events[0]).toMatchObject({ type: 'fightEnded', outcome });
    if (outcome === 'victory') {
      expect(exp.groups[0]!.defeated).toBe(true);
      expect(exp.killXp).toBeGreaterThan(0);
      for (const c of exp.crew) {
        expect(c.hp).toBeGreaterThanOrEqual(1);
        expect(c.hp).toBeLessThanOrEqual(c.stats.maxHp);
      }
      expect(exp.hostiles.filter((h) => h.group === 0).every((h) => !h.alive)).toBe(true);
      // Burning floors from the fight have burnt out.
      expect(Object.values(exp.map.surfaces).every((s) => s.turnsLeft === null)).toBe(true);
    } else {
      expect(exp.phase).toBe('wiped');
    }
  });

  it('tell the fight which hostiles are Hunt carriers, known pattern or not', () => {
    const exp = launch('the_bruiser');
    const knuckles = exp.hostiles.find((h) => h.key === 'knuckles')!;
    exp.known.push('mag_tether'); // already known: the Hunt still wants it
    startFight(exp, [knuckles.group]);
    expect(exp.combat!.hunts).toEqual([{ unitId: knuckles.id, skillId: 'mag_tether' }]);
  });

  it('scale hostiles by contract threat', () => {
    const rat = getEnemy('scav_rat').stats;
    const low = scaleHostile(rat, 1, 'standard');
    const high = scaleHostile(rat, 5, 'standard');
    expect(low.maxHp).toBeGreaterThan(rat.maxHp);
    expect(high.maxHp).toBeGreaterThan(low.maxHp);
    expect(low.power).toBe(rat.power);
    expect(high.power).toBe(rat.power + 4);
    expect(high.accuracy).toBe(rat.accuracy + 4);
    const boss = getEnemy('scrap_baron').stats;
    expect(scaleHostile(boss, 5, 'boss').maxHp / boss.maxHp).toBeLessThan(high.maxHp / rat.maxHp);
  });

  it('a lost fight wipes the crew', () => {
    const exp = launch('shakedown');
    startFight(exp, [0]);
    exp.combat!.outcome = 'defeat';
    endFight(exp);
    expect(exp.phase).toBe('wiped');
  });

  it('nearby groups join the fight', () => {
    const exp = launch('warlords_den');
    // Find two groups that stand close together.
    const pair = exp.groups.flatMap((a) =>
      exp.groups
        .filter((b) => b.id > a.id)
        .filter((b) => exp.hostiles.some((h) => h.group === a.id && exp.hostiles.some((o) => o.group === b.id && octile(h.pos, o.pos) <= 6)))
        .map((b) => [a.id, b.id]),
    )[0];
    if (!pair) return;
    startFight(exp, [pair[0]!]);
    expect(exp.fightGroups).toEqual(expect.arrayContaining(pair));
  });

  it('an ambush surprises the group and lets the ambusher act first', () => {
    const exp = launch('shakedown');
    const target = watchingHostiles(exp)[0]!;
    // A spot in rifle range with line of sight, but outside every hostile's sight.
    let spot: Vec | null = null;
    for (const n of floodFill(exp.map, target.pos, { budget: Infinity }).values()) {
      const d = octile(n.pos, target.pos);
      if (d <= SIGHT_RANGE || d > 10) continue;
      if (!hasLineOfSight(exp.map, n.pos, target.pos)) continue;
      if (watchingHostiles(exp).some((h) => hostileSees(exp, h, n.pos))) continue;
      spot = n.pos;
      break;
    }
    expect(spot).not.toBeNull();
    const sabine = exp.crew.find((c) => c.id === 'sabine')!;
    sabine.pos = spot!;
    expect(ambushBlocker(exp, 'sabine', 'rail_rifle', { x: 0, y: 0 })).toMatch(/No enemies/);
    expect(ambushBlocker(exp, 'sabine', 'rail_rifle', target.pos)).toBeNull();
    const { start, opening } = ambush(exp, 'sabine', 'rail_rifle', target.pos);
    expect(start).toMatchObject({ type: 'fightStarted', ambush: true });
    expect(opening.some((e) => e.type === 'skillUsed')).toBe(true);
    expect(exp.stats.ambushes).toBe(1);
    const combat = exp.combat!;
    for (const id of exp.hostiles.filter((h) => exp.fightGroups.includes(h.group)).map((h) => h.id)) {
      const unit = combat.units.find((u) => u.id === id)!;
      if (unit.state === 'active') expect(hasStatus(unit, 'surprised')).toBe(true);
    }
  });

  it('a Hunt completes when the pattern is siphoned, whoever carried it', () => {
    const exp = launch('the_bruiser');
    exp.haul.patterns.push('mag_tether');
    const events = completeHunts(exp);
    expect(events).toContainEqual({ type: 'collected', objectiveId: 'tether', by: null });
    expect(exp.haul.objectives).toContain('tether');
  });
});

describe('the autopilot', () => {
  it('plays the first contract to an extraction', () => {
    const exp = launch('shakedown');
    expect(autopilot(exp)).toBe('extracted');
    expect(exp.haul.objectives).toContain('nav');
  });

  it('captures a Hunt target when someone has Neural Siphon slotted', () => {
    let captured = 0;
    for (let seed = 0; seed < 6; seed++) {
      const meta = createNewMeta();
      setBarSlot(getMember(meta, 'rook'), 7, 'siphon');
      const exp = startExpedition(meta, 'the_bruiser', ['rook', 'sabine'], seed);
      autopilot(exp);
      if (exp.haul.patterns.includes('mag_tether')) captured++;
    }
    expect(captured).toBeGreaterThan(0);
  });

  it('walks up to an objective that hostiles wall in instead of giving up on it', () => {
    // Lacuna's rune vault sits in a corner behind two of its guards and a crate.
    const meta = createNewMeta();
    const exp = startExpedition(meta, 'lacuna', ['rook', 'sabine'], 0);
    const vault = exp.objectives.find((o) => o.id === 'vault')!.pos!;
    for (const h of exp.hostiles) if (chebyshev(h.pos, vault) > 5) h.alive = false;
    for (const o of exp.objectives) if (o.id !== 'vault') o.done = true;
    expect(planMove(exp, 'rook', vault).reachable).toBe(false);
    autopilot(exp);
    expect(exp.stats.fights).toBeGreaterThan(0);
  });

  it('expedition state survives a JSON round-trip mid-fight', () => {
    const exp = launch('firebug_nest');
    startFight(exp, [0]);
    const copy = JSON.parse(JSON.stringify(exp)) as ExpeditionState;
    expect(copy).toEqual(exp);
    autoResolve(exp.combat!);
    autoResolve(copy.combat!);
    expect(copy.combat).toEqual(exp.combat);
  });
});
