/**
 * Exploring a site: starting a contract, moving the party under fog of war, picking up
 * objectives, med-gel and extraction. Fights start when a hostile sees the crew.
 */
import { DISCIPLINE_DEFS, getContract, getEnemy, type ContractId } from '../content';
import { chebyshev, vecEq, vecKey, type Vec } from '../geometry';
import { isClosedDoor, isWalkable, openDoor } from '../grid/map';
import { floodFill, pathTo } from '../grid/path';
import { createRng } from '../rng';
import { addBonus, barSkills, crewStats } from '../progression/crew';
import { beltCharges, contractMedgel, expeditionPerks, shipCrewBonuses } from '../progression/ship';
import { effectiveThreat } from '../progression/board';
import { wantedOn } from '../progression/hunting';
import { getMember, type MetaState } from '../progression/meta';
import type { CrewId, EnemyTier, SkillId, UnitStats } from '../types';
import { engage, finishFight } from './fight';
import { collectBeats, reachBeats, sightBeats } from './story';
import { CAPTAIN_ID } from '../progression/captain';
import { generateSite } from './mapgen';
import type { ExpeditionState, ExploreEvent, HostileRoute } from './state';
import { liveHostiles, reveal, spotter } from './vision';

/**
 * Contract scaling by threat (1-7). Rank-and-file hostiles are tougher on site than in
 * their template and hit harder as the threat rises; elites and bosses are already built
 * as set pieces and grow less.
 */
export function scaleHostile(stats: UnitStats, threat: number, rank: EnemyTier = 'standard'): UnitStats {
  const s = structuredClone(stats);
  const set = rank === 'elite' || rank === 'boss';
  s.maxHp = Math.round(stats.maxHp * (set ? 1 + 0.1 * threat : 1 + 0.25 * threat));
  s.maxShield = Math.round(stats.maxShield * (1 + 0.05 * (threat - 1)));
  s.power += threat - 1;
  s.accuracy += threat - 1;
  // From threat 3 up, hostiles are also harder to hit and to break (+1 per two threat).
  const tough = Math.floor((threat - 1) / 2);
  s.defense += tough;
  s.saves = { body: s.saves.body + tough, reflex: s.saves.reflex + tough, mind: s.saves.mind + tough };
  return s;
}

export function startExpedition(meta: MetaState, contractId: ContractId, party: CrewId[], seed = 0): ExpeditionState {
  const contract = getContract(contractId);
  if (party.length === 0) throw new Error('Pick at least one crew member');
  const site = generateSite(contract);
  const stores = meta.inventory.supplies;
  const charges = beltCharges(meta);
  const crew = party.map((id, i) => {
    const m = getMember(meta, id);
    // Pack the belt from the ship's stores: up to BELT_CHARGES (3 with a Shuttle Bay) of each kind asked for.
    const belt: Record<SkillId, number> = {};
    for (const item of m.belt ?? []) {
      if (!item) continue;
      const take = Math.min(charges, stores[item] ?? 0);
      if (take <= 0) continue;
      stores[item] = (stores[item] ?? 0) - take;
      belt[item] = take;
    }
    const stats = crewStats(m);
    for (const bonus of shipCrewBonuses(meta)) addBonus(stats, bonus);
    return {
      id: m.id,
      name: m.name,
      discipline: m.discipline,
      glyph: DISCIPLINE_DEFS[m.discipline].glyph,
      pos: { ...site.spawn[i]! },
      hp: stats.maxHp,
      stats,
      skills: barSkills(m.bar),
      ...(m.artifact ? { artifact: m.artifact } : {}),
      ...(Object.keys(belt).length > 0 ? { belt } : {}),
    };
  });
  const counts = new Map<string, number>();
  for (const g of site.groups) for (const m of g.members) counts.set(m.template, (counts.get(m.template) ?? 0) + 1);
  const seen = new Map<string, number>();
  let n = 0;
  const hostiles = site.groups.flatMap((g) =>
    g.members.map((m, i) => {
      const t = getEnemy(m.template);
      const k = (seen.get(t.id) ?? 0) + 1;
      seen.set(t.id, k);
      // Prologue chapters are lessons: hostiles come at their template's stats, unscaled.
      const stats = contract.prologue ? structuredClone(t.stats) : scaleHostile(t.stats, effectiveThreat(meta, contract), t.tier);
      n += 1;
      return {
        id: `h${n}`,
        template: t.id,
        name: m.name ?? ((counts.get(t.id) ?? 0) > 1 ? `${t.name} ${String.fromCharCode(64 + k)}` : t.name),
        tier: t.tier,
        glyph: t.glyph,
        key: m.key ?? null,
        group: g.id,
        pos: { ...m.pos },
        hp: stats.maxHp,
        stats,
        skills: [...t.skills],
        ...(t.items ? { charges: { ...t.items } } : {}),
        alive: true,
        ...(g.routes && g.routes[i]!.length > 1 ? { route: { kind: 'patrol' as const, tiles: g.routes[i]!.map((p) => ({ ...p })), at: 0, dir: 1 as const } } : {}),
      };
    }),
  );
  const medgel = contractMedgel(meta);
  const exp: ExpeditionState = {
    contractId,
    map: site.map,
    rooms: site.rooms,
    zone: site.zone,
    airlock: site.airlock,
    crew,
    perks: expeditionPerks(meta),
    hostiles,
    groups: site.groups.map((g) => ({ id: g.id, room: g.room, defeated: false })),
    objectives: site.objectives.map((o) => ({ id: o.id, pos: o.pos, done: false })),
    caches: site.caches.map((c) => ({ ...c, pos: { ...c.pos }, taken: false })),
    explored: new Array<number>(site.map.width * site.map.height).fill(0),
    known: [...meta.known],
    ...(meta.choices ? { choices: { ...meta.choices } } : {}),
    traces: { ...(meta.traces ?? {}) },
    haul: { objectives: [], patterns: [] },
    killXp: 0,
    medgel,
    phase: 'explore',
    combat: null,
    fightGroups: [],
    rng: createRng(contract.site.seed * 7919 + seed),
    stats: { fights: 0, rounds: 0, ambushes: 0 },
    clock: 0,
    sneaking: false,
  };
  addWanted(meta, exp);
  if (site.marks?.length) exp.marks = site.marks.map((pos) => ({ pos: { ...pos }, reached: false }));
  if (meta.captain && party.includes(CAPTAIN_ID)) exp.captain = { origin: meta.captain.origin, career: meta.captain.career, break: meta.captain.break, companion: meta.captain.companion };
  // Sensor Suite Mk II: the layout is known before anyone steps off the ramp.
  if (exp.perks?.layout) exp.explored.fill(1);
  reveal(exp);
  return exp;
}

/**
 * A replayed contract hides a wanted elite (progression/hunting.ts): it joins a middle group
 * that does not talk first, on a free tile beside it.
 */
function addWanted(meta: MetaState, exp: ExpeditionState): void {
  const contract = getContract(exp.contractId);
  const wanted = wantedOn(meta, contract);
  if (!wanted) return;
  const groups = contract.groups.map((g, i) => ({ g, i })).filter(({ g, i }) => !g.parley && exp.hostiles.some((h) => h.group === i));
  const home = groups[Math.floor(groups.length / 2)];
  if (!home) return;
  const anchor = exp.hostiles.find((h) => h.group === home.i)!;
  const taken = new Set([...exp.hostiles.map((h) => vecKey(h.pos)), ...exp.crew.map((c) => vecKey(c.pos))]);
  const spot = [...floodFill(exp.map, anchor.pos, { budget: 4 }).values()].sort((a, b) => a.cost - b.cost).find((n) => !taken.has(vecKey(n.pos)));
  if (!spot) return;
  const t = getEnemy(wanted.template);
  const stats = scaleHostile(t.stats, effectiveThreat(meta, contract), t.tier);
  exp.hostiles.push({
    id: `h${exp.hostiles.length + 1}`,
    template: t.id,
    name: wanted.name,
    tier: t.tier,
    glyph: t.glyph,
    key: 'wanted',
    group: home.i,
    pos: { ...spot.pos },
    hp: stats.maxHp,
    stats,
    skills: [...t.skills],
    ...(t.items ? { charges: { ...t.items } } : {}),
    alive: true,
  });
  exp.wanted = { name: wanted.name, skill: wanted.skill };
}

// ---------------------------------------------------------------------------
// Moving and time
// ---------------------------------------------------------------------------

/**
 * Exploration time passes in ticks: each step the crew takes is one tick (two while
 * sneaking: careful steps are slow), and hostiles with a route take one step per tick.
 */
export interface MovePlan {
  /** Per crew member, the tiles to walk (excluding the start). */
  paths: Record<CrewId, Vec[]>;
  /** Tick (0-based) at which a hostile would spot the crew, or null. */
  spottedAt: number | null;
  /** Tick at which someone walks into a closed door: the walk stops there. */
  doorAt: number | null;
  /** Can the leader get there at all? */
  reachable: boolean;
}

function canWalk(exp: ExpeditionState, p: Vec): boolean {
  return isWalkable(exp.map, p) && !exp.hostiles.some((h) => h.alive && vecEq(h.pos, p));
}

/**
 * A path around hostiles; failing that, one through hostiles on the move (a patrol in a
 * corridor walks on, so the walk stops beside it or gets spotted on the way).
 */
function pathFor(exp: ExpeditionState, from: Vec, to: Vec): Vec[] | null {
  if (vecEq(from, to)) return [];
  const around = pathTo(floodFill(exp.map, from, { budget: Infinity, canPass: (p) => canWalk(exp, p) }), to);
  if (around) return around;
  const still = (p: Vec) => isWalkable(exp.map, p) && !exp.hostiles.some((h) => h.alive && !h.route && !exp.groups[h.group]!.calm && vecEq(h.pos, p));
  return pathTo(floodFill(exp.map, from, { budget: Infinity, canPass: still }), to);
}

/** A hostile the crew can't walk past (a group that stood down lets the crew squeeze by). */
function hostileOn(exp: ExpeditionState, p: Vec): boolean {
  return exp.hostiles.some((h) => h.alive && !exp.groups[h.group]!.calm && vecEq(h.pos, p));
}

/** Hostile ticks per crew step: patrols get two steps while the crew sneaks. */
function ticksPerStep(exp: ExpeditionState): number {
  return exp.sneaking ? 2 : 1;
}

/**
 * Where routed hostiles would step on the next tick: one tile along the route, turning at
 * a patrol's ends, waiting while the crew stands in the way. Hostiles pass each other (a
 * fight spreads them out). Works on `pos`/`route` copies so a move plan can look ahead
 * without touching the expedition.
 */
interface Walker {
  id: string;
  pos: Vec;
  route?: HostileRoute;
}

function stepWalkers(walkers: Walker[], blocked: (p: Vec) => boolean): { id: string; to: Vec }[] {
  const moves: { id: string; to: Vec }[] = [];
  for (const w of walkers) {
    const r = w.route;
    if (!r) continue;
    let next = r.at + r.dir;
    if (next < 0 || next >= r.tiles.length) {
      if (r.kind === 'investigate') {
        delete w.route;
        continue;
      }
      r.dir = r.dir === 1 ? -1 : 1;
      next = r.at + r.dir;
      if (next < 0 || next >= r.tiles.length) continue;
    }
    const to = r.tiles[next]!;
    if (blocked(to)) continue;
    w.pos = { ...to };
    r.at = next;
    moves.push({ id: w.id, to: { ...to } });
    if (r.kind === 'investigate' && r.at === r.tiles.length - 1) delete w.route;
  }
  return moves;
}

/** Copies of the hostiles that are on the move (for look-ahead). */
function walkerCopies(exp: ExpeditionState): Walker[] {
  return liveHostiles(exp)
    .filter((h) => h.route)
    .map((h) => ({ id: h.id, pos: { ...h.pos }, route: structuredClone(h.route) }));
}

/** One tick for the hostiles on the move. Returns their steps; doors they walk into open. */
function advanceHostiles(exp: ExpeditionState, crewAt: Vec[]): { moves: { id: string; to: Vec }[]; doors: ExploreEvent[] } {
  // Groups that stood down still walk home (see goHome in parley.ts).
  const walkers = liveHostiles(exp);
  const crewKeys = new Set(crewAt.map(vecKey));
  const moves = stepWalkers(walkers, (p) => crewKeys.has(vecKey(p)) || !isWalkable(exp.map, p));
  const doors: ExploreEvent[] = [];
  for (const m of moves) if (openDoor(exp.map, m.to)) doors.push({ type: 'doorOpened', pos: { ...m.to }, by: m.id });
  return { moves, doors };
}

/**
 * Plan a move: the leader walks to `to`; unless `solo`, the others fan out on the
 * nearest free tiles around it. Also simulates the walk (hostiles on patrol included) to
 * find where the crew would first be spotted, and where a door would stop it, so the UI
 * can warn before you commit.
 */
export function planMove(exp: ExpeditionState, leaderId: CrewId, to: Vec, solo = false): MovePlan {
  const leader = exp.crew.find((c) => c.id === leaderId);
  const none: MovePlan = { paths: {}, spottedAt: null, doorAt: null, reachable: false };
  if (!leader || exp.phase !== 'explore') return none;
  const leaderPath = canWalk(exp, to) ? pathFor(exp, leader.pos, to) : null;
  if (!leaderPath) return none;
  const paths: Record<CrewId, Vec[]> = { [leader.id]: leaderPath };
  if (!solo) {
    const taken = new Set([vecKey(to)]);
    const around = [...floodFill(exp.map, to, { budget: 4, canPass: (p) => canWalk(exp, p) }).values()]
      .sort((a, b) => a.cost - b.cost)
      .map((n) => n.pos);
    const followers = exp.crew.filter((c) => c.id !== leader.id).sort((a, b) => chebyshev(a.pos, to) - chebyshev(b.pos, to));
    for (const f of followers) {
      const spot = around.find((p) => !taken.has(vecKey(p)));
      if (!spot) continue;
      const path = pathFor(exp, f.pos, spot);
      if (!path) continue;
      taken.add(vecKey(spot));
      paths[f.id] = path;
    }
  }
  return { paths, ...simulate(exp, paths), reachable: true };
}

function simulate(exp: ExpeditionState, paths: Record<CrewId, Vec[]>): { spottedAt: number | null; doorAt: number | null } {
  const ticks = Math.max(0, ...Object.values(paths).map((p) => p.length));
  const pos = new Map(exp.crew.map((c) => [c.id, c.pos]));
  const walkers = walkerCopies(exp);
  const at = new Map(walkers.map((w) => [w.id, w.pos]));
  const crewNow = () => [...pos].map(([id, p]) => ({ id, pos: p }));
  for (let t = 0; t < ticks; t++) {
    let door = false;
    if (Object.values(paths).some((path) => path[t] && [...at.values()].some((h) => vecEq(h, path[t]!)))) break;
    for (const [id, path] of Object.entries(paths)) {
      const step = path[t];
      if (!step) continue;
      pos.set(id, step);
      if (isClosedDoor(exp.map, step)) door = true;
    }
    if (spotter(exp, crewNow(), at)) return { spottedAt: t, doorAt: null };
    for (let k = 0; k < ticksPerStep(exp); k++) {
      const crewKeys = new Set([...pos.values()].map(vecKey));
      for (const m of stepWalkers(walkers, (p) => crewKeys.has(vecKey(p)) || !isWalkable(exp.map, p))) at.set(m.id, m.to);
      if (spotter(exp, crewNow(), at)) return { spottedAt: t, doorAt: null };
    }
    if (door) return { spottedAt: null, doorAt: t };
  }
  return { spottedAt: null, doorAt: null };
}

/** Pick up any objective or supply cache a crew member stands on, and tick off walk-here marks. */
function collect(exp: ExpeditionState): ExploreEvent[] {
  const events: ExploreEvent[] = [];
  for (const o of exp.objectives) {
    if (o.done || !o.pos) continue;
    const by = exp.crew.find((c) => vecEq(c.pos, o.pos!));
    if (!by) continue;
    o.done = true;
    exp.haul.objectives.push(o.id);
    events.push({ type: 'collected', objectiveId: o.id, by: by.id }, ...collectBeats(exp, o.id));
  }
  (exp.marks ?? []).forEach((mark, i) => {
    if (mark.reached) return;
    const by = exp.crew.find((c) => chebyshev(c.pos, mark.pos) <= 1);
    if (!by) return;
    mark.reached = true;
    events.push({ type: 'reached', mark: i, by: by.id }, ...reachBeats(exp, i));
  });
  for (const cache of exp.caches ?? []) {
    if (cache.taken) continue;
    const by = exp.crew.find((c) => vecEq(c.pos, cache.pos));
    if (!by) continue;
    cache.taken = true;
    by.belt = { ...by.belt, [cache.item]: (by.belt?.[cache.item] ?? 0) + cache.count };
    events.push({ type: 'supplied', crewId: by.id, item: cache.item, count: cache.count });
  }
  return events;
}

/** If a hostile sees the crew now, settle the crew and start the fight. */
function checkSpotted(exp: ExpeditionState, events: ExploreEvent[]): boolean {
  const seen = spotter(exp, exp.crew);
  if (!seen) return false;
  // Two crew may share a tile mid-walk; settle them before the fight.
  separate(exp);
  events.push(...engage(exp, seen));
  return true;
}

/** Share of max HP each crew member gets back per tick of exploration (at least 1 HP). */
export const REGEN_PER_TICK = 0.05;

/** HP a crew member recovers on one tick out of combat. */
export function regenPerTick(maxHp: number): number {
  return Math.max(1, Math.round(maxHp * REGEN_PER_TICK));
}

/** Wounds close on their own only up to this share of max HP: past it, med-gel and medics. */
export const REGEN_CAP = 0.5;

/** The HP that walking it off reaches: half of max HP, rounded up. */
export function regenCap(maxHp: number, share = REGEN_CAP): number {
  return Math.ceil(maxHp * share);
}

/** Out of combat, wounds close on their own: every tick heals each crew member a little, up to half HP. */
function recover(exp: ExpeditionState): void {
  for (const c of exp.crew) {
    const cap = regenCap(c.stats.maxHp, exp.perks?.regenCap);
    if (c.hp < cap) c.hp = Math.min(cap, c.hp + regenPerTick(c.stats.maxHp));
  }
}

/** One `recovered` event for the HP gained since `before` (crew id -> HP), if any. */
function recoveredSince(exp: ExpeditionState, before: Map<CrewId, number>): ExploreEvent[] {
  const amounts = exp.crew.map((c) => ({ crewId: c.id, amount: c.hp - (before.get(c.id) ?? c.hp) })).filter((a) => a.amount > 0);
  return amounts.length > 0 ? [{ type: 'recovered', amounts }] : [];
}

const hpNow = (exp: ExpeditionState) => new Map(exp.crew.map((c) => [c.id, c.hp]));

/** Hostile ticks after a crew step (or while waiting). Returns true if a fight started. */
function hostileTicks(exp: ExpeditionState, events: ExploreEvent[], crewMoves: { id: CrewId; to: Vec }[]): boolean {
  for (let k = 0; k < ticksPerStep(exp); k++) {
    const { moves, doors } = advanceHostiles(
      exp,
      exp.crew.map((c) => c.pos),
    );
    exp.clock = (exp.clock ?? 0) + 1;
    recover(exp);
    if (k === 0 && crewMoves.length > 0) events.push({ type: 'stepped', moves: crewMoves, ...(moves.length ? { hostiles: moves } : {}) });
    else if (moves.length > 0) events.push({ type: 'stepped', moves: [], hostiles: moves });
    events.push(...doors);
    if (doors.length > 0) {
      reveal(exp);
      events.push(...sightBeats(exp));
    }
    if (checkSpotted(exp, events)) return true;
  }
  return false;
}

/**
 * Walk the party (or one crew member) to `to`, one tick at a time. Stops when a hostile
 * spots someone (a fight starts on the spot) or right after someone opens a closed door,
 * so you see the room before you walk in.
 */
export function moveParty(exp: ExpeditionState, leaderId: CrewId, to: Vec, solo = false): ExploreEvent[] {
  const before = hpNow(exp);
  const events = walkParty(exp, leaderId, to, solo);
  return [...events, ...recoveredSince(exp, before)];
}

function walkParty(exp: ExpeditionState, leaderId: CrewId, to: Vec, solo: boolean): ExploreEvent[] {
  const plan = planMove(exp, leaderId, to, solo);
  if (!plan.reachable) return [];
  const events: ExploreEvent[] = [];
  const ticks = Math.max(0, ...Object.values(plan.paths).map((p) => p.length));
  for (let t = 0; t < ticks; t++) {
    // A hostile still stands in the way: stop short of it.
    if (exp.crew.some((c) => plan.paths[c.id]?.[t] && hostileOn(exp, plan.paths[c.id]![t]!))) break;
    const moves: { id: CrewId; to: Vec }[] = [];
    const doors: ExploreEvent[] = [];
    for (const c of exp.crew) {
      const step = plan.paths[c.id]?.[t];
      if (!step) continue;
      c.pos = { ...step };
      moves.push({ id: c.id, to: { ...step } });
      if (openDoor(exp.map, step)) doors.push({ type: 'doorOpened', pos: { ...step }, by: c.id });
    }
    reveal(exp);
    const picked = [...sightBeats(exp), ...collect(exp)];
    if (spotter(exp, exp.crew)) {
      events.push({ type: 'stepped', moves }, ...doors, ...picked);
      checkSpotted(exp, events);
      return events;
    }
    const before = events.length;
    if (hostileTicks(exp, events, moves)) {
      events.splice(before + 1, 0, ...doors, ...picked);
      return events;
    }
    events.splice(before + 1, 0, ...doors, ...picked);
    if (doors.length > 0) break;
  }
  separate(exp);
  return events;
}

/** Stand still for `ticks` ticks: hostiles on the move keep walking. */
export function wait(exp: ExpeditionState, ticks = 1): ExploreEvent[] {
  if (exp.phase !== 'explore') throw new Error('Not while fighting');
  const before = hpNow(exp);
  const events: ExploreEvent[] = [];
  for (let t = 0; t < ticks; t++) {
    if (hostileTicks(exp, events, [])) break;
  }
  return [...events, ...recoveredSince(exp, before)];
}

/** Sneak or walk. Sneaking: hostiles notice the crew only within SNEAK_SIGHT, but patrols move twice per step. */
export function setSneaking(exp: ExpeditionState, on: boolean): void {
  if (exp.phase !== 'explore') throw new Error('Not while fighting');
  exp.sneaking = on;
}

/** Move crew members who share a tile to the nearest free one. */
function separate(exp: ExpeditionState): void {
  const used = new Set<string>();
  for (const c of exp.crew) {
    if (!used.has(vecKey(c.pos))) {
      used.add(vecKey(c.pos));
      continue;
    }
    const free = [...floodFill(exp.map, c.pos, { budget: 6, canPass: (p) => canWalk(exp, p) }).values()]
      .sort((a, b) => a.cost - b.cost)
      .find((n) => !used.has(vecKey(n.pos)));
    if (free) c.pos = { ...free.pos };
    used.add(vecKey(c.pos));
  }
}

// ---------------------------------------------------------------------------
// Fights, med-gel, extraction
// ---------------------------------------------------------------------------

/** Call when the current fight's outcome is decided. */
export function endFight(exp: ExpeditionState): ExploreEvent[] {
  return finishFight(exp);
}

export function useMedgel(exp: ExpeditionState, crewId: CrewId): ExploreEvent[] {
  if (exp.phase !== 'explore') throw new Error('Med-gel only out of combat');
  if (exp.medgel <= 0) throw new Error('No med-gel left');
  const c = exp.crew.find((x) => x.id === crewId);
  if (!c) throw new Error(`Unknown crew ${crewId}`);
  const amount = Math.min(Math.floor(c.stats.maxHp / 2), c.stats.maxHp - c.hp);
  c.hp += amount;
  exp.medgel -= 1;
  return [{ type: 'healed', crewId, amount }];
}

/** Extraction needs a crew member at the airlock and no fight going on. */
export function extractBlocker(exp: ExpeditionState): string | null {
  if (exp.phase === 'parley') return 'Answer them first';
  if (exp.phase !== 'explore') return 'Not while fighting';
  if (exp.spoils?.offer) return 'Take your spoils first';
  if (!exp.crew.some((c) => chebyshev(c.pos, exp.airlock) <= 1)) return 'Get someone to the airlock';
  return null;
}

export function extract(exp: ExpeditionState): ExploreEvent[] {
  const problem = extractBlocker(exp);
  if (problem) throw new Error(problem);
  exp.phase = 'extracted';
  return [{ type: 'extracted' }];
}
