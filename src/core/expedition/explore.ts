/**
 * Exploring a site: starting a contract, moving the party under fog of war, picking up
 * objectives, med-gel and extraction. Fights start when a hostile sees the crew.
 */
import { DISCIPLINE_DEFS, getContract, getEnemy, type ContractId } from '../content';
import { chebyshev, vecEq, vecKey, type Vec } from '../geometry';
import { isWalkable } from '../grid/map';
import { floodFill, pathTo } from '../grid/path';
import { createRng } from '../rng';
import { addBonus, barSkills, crewStats } from '../progression/crew';
import { contractMedgel, expeditionPerks, shipCrewBonuses } from '../progression/ship';
import { effectiveThreat } from '../progression/board';
import { getMember, type MetaState } from '../progression/meta';
import type { CrewId, EnemyTier, UnitStats } from '../types';
import { finishFight, startFight } from './fight';
import { generateSite } from './mapgen';
import type { ExpeditionState, ExploreEvent } from './state';
import { reveal, spotter } from './vision';

/**
 * Contract scaling by threat (1-7). Rank-and-file hostiles are tougher on site than in
 * their template and hit harder as the threat rises; elites and bosses are already built
 * as set pieces and grow less.
 */
export function scaleHostile(stats: UnitStats, threat: number, rank: EnemyTier = 'standard'): UnitStats {
  const s = structuredClone(stats);
  const set = rank === 'elite' || rank === 'boss';
  s.maxHp = Math.round(stats.maxHp * (set ? 1 + 0.1 * threat : 1.2 + 0.15 * threat));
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
  const crew = party.map((id, i) => {
    const m = getMember(meta, id);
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
    };
  });
  const counts = new Map<string, number>();
  for (const g of site.groups) for (const m of g.members) counts.set(m.template, (counts.get(m.template) ?? 0) + 1);
  const seen = new Map<string, number>();
  let n = 0;
  const hostiles = site.groups.flatMap((g) =>
    g.members.map((m) => {
      const t = getEnemy(m.template);
      const k = (seen.get(t.id) ?? 0) + 1;
      seen.set(t.id, k);
      const stats = scaleHostile(t.stats, effectiveThreat(meta, contract), t.tier);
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
        alive: true,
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
    explored: new Array<number>(site.map.width * site.map.height).fill(0),
    known: [...meta.known],
    haul: { objectives: [], patterns: [] },
    killXp: 0,
    medgel,
    phase: 'explore',
    combat: null,
    fightGroups: [],
    rng: createRng(contract.site.seed * 7919 + seed),
    stats: { fights: 0, rounds: 0, ambushes: 0 },
  };
  reveal(exp);
  return exp;
}

// ---------------------------------------------------------------------------
// Moving
// ---------------------------------------------------------------------------

export interface MovePlan {
  /** Per crew member, the tiles to walk (excluding the start). */
  paths: Record<CrewId, Vec[]>;
  /** Tick (0-based) at which a hostile would spot the crew, or null. */
  spottedAt: number | null;
  /** Can the leader get there at all? */
  reachable: boolean;
}

function canWalk(exp: ExpeditionState, p: Vec): boolean {
  return isWalkable(exp.map, p) && !exp.hostiles.some((h) => h.alive && vecEq(h.pos, p));
}

function pathFor(exp: ExpeditionState, from: Vec, to: Vec): Vec[] | null {
  if (vecEq(from, to)) return [];
  const field = floodFill(exp.map, from, { budget: Infinity, canPass: (p) => canWalk(exp, p) });
  return pathTo(field, to);
}

/**
 * Plan a move: the leader walks to `to`; unless `solo`, the others fan out on the
 * nearest free tiles around it. Also simulates the walk to find where the crew would
 * first be spotted (so the UI can warn before you commit).
 */
export function planMove(exp: ExpeditionState, leaderId: CrewId, to: Vec, solo = false): MovePlan {
  const leader = exp.crew.find((c) => c.id === leaderId);
  if (!leader || exp.phase !== 'explore') return { paths: {}, spottedAt: null, reachable: false };
  const leaderPath = canWalk(exp, to) ? pathFor(exp, leader.pos, to) : null;
  if (!leaderPath) return { paths: {}, spottedAt: null, reachable: false };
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
  return { paths, spottedAt: simulate(exp, paths).spottedAt, reachable: true };
}

function simulate(exp: ExpeditionState, paths: Record<CrewId, Vec[]>): { ticks: number; spottedAt: number | null } {
  const ticks = Math.max(0, ...Object.values(paths).map((p) => p.length));
  const pos = new Map(exp.crew.map((c) => [c.id, c.pos]));
  for (let t = 0; t < ticks; t++) {
    for (const [id, path] of Object.entries(paths)) if (path[t]) pos.set(id, path[t]!);
    if (spotter(exp, [...pos].map(([id, p]) => ({ id, pos: p })))) return { ticks, spottedAt: t };
  }
  return { ticks, spottedAt: null };
}

/** Pick up any objective a crew member stands on. */
function collect(exp: ExpeditionState): ExploreEvent[] {
  const events: ExploreEvent[] = [];
  for (const o of exp.objectives) {
    if (o.done || !o.pos) continue;
    const by = exp.crew.find((c) => vecEq(c.pos, o.pos!));
    if (!by) continue;
    o.done = true;
    exp.haul.objectives.push(o.id);
    events.push({ type: 'collected', objectiveId: o.id, by: by.id });
  }
  return events;
}

/**
 * Walk the party (or one crew member) to `to`, one tick at a time. Stops when a hostile
 * spots someone: a fight starts on the spot.
 */
export function moveParty(exp: ExpeditionState, leaderId: CrewId, to: Vec, solo = false): ExploreEvent[] {
  const plan = planMove(exp, leaderId, to, solo);
  if (!plan.reachable) return [];
  const events: ExploreEvent[] = [];
  const ticks = Math.max(0, ...Object.values(plan.paths).map((p) => p.length));
  for (let t = 0; t < ticks; t++) {
    const moves: { id: CrewId; to: Vec }[] = [];
    for (const c of exp.crew) {
      const step = plan.paths[c.id]?.[t];
      if (!step) continue;
      c.pos = { ...step };
      moves.push({ id: c.id, to: { ...step } });
    }
    events.push({ type: 'stepped', moves });
    reveal(exp);
    events.push(...collect(exp));
    const seen = spotter(exp, exp.crew);
    if (seen) {
      // Two crew may share a tile mid-walk; settle them before the fight.
      separate(exp);
      events.push({ type: 'spotted', hostileId: seen.hostile.id, crewId: seen.crewId }, startFight(exp, [seen.hostile.group]));
      return events;
    }
  }
  separate(exp);
  return events;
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
  if (exp.phase !== 'explore') return 'Not while fighting';
  if (!exp.crew.some((c) => chebyshev(c.pos, exp.airlock) <= 1)) return 'Get someone to the airlock';
  return null;
}

export function extract(exp: ExpeditionState): ExploreEvent[] {
  const problem = extractBlocker(exp);
  if (problem) throw new Error(problem);
  exp.phase = 'extracted';
  return [{ type: 'extracted' }];
}
