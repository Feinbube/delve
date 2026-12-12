/**
 * The AI plays a whole contract: walk to each objective (and each Hunt carrier), fight
 * whatever spots the crew with the combat AI on both sides, patch up with med-gel, then
 * walk back to the airlock and extract. Used by the balance sim and the tests; players
 * can lean on the same combat AI with auto-battle.
 */
import { autoResolve } from '../combat/autoplay';
import type { CombatEvent } from '../combat/state';
import { getContract } from '../content';
import { chebyshev, DIRS8, octile, vecKey, type Vec } from '../geometry';
import { isWalkable } from '../grid/map';
import { floodFill, pathTo } from '../grid/path';
import { endFight, extract, extractBlocker, moveParty, useMedgel, wait } from './explore';
import { chooseParley, parleyBlocker, pendingParley } from './parley';
import { pendingSpoils, preferredSpoils, takeSpoils } from './spoils';
import type { ExpeditionState, ExploreEvent } from './state';

export interface AutopilotOptions {
  /** Stop after this many moves (safety valve). */
  maxMoves?: number;
  /** Go home as soon as the primary objective is done. */
  primaryOnly?: boolean;
  /** Sees every fight's combat events (the sim counts reactions, siphons, falls). */
  onCombatEvents?: (events: CombatEvent[]) => void;
  /** Sees every exploration event (fights starting, parleys, groups heard). */
  onExploreEvents?: (events: ExploreEvent[]) => void;
}

/** Where the crew wants to go next: the nearest open objective or Hunt carrier not in `skip`. */
function nextGoal(exp: ExpeditionState, primaryOnly: boolean, skip: Set<string>): Vec | null {
  const contract = getContract(exp.contractId);
  const leader = exp.crew[0]!;
  const goals: Vec[] = [];
  for (const o of exp.objectives) {
    if (o.done) continue;
    const def = contract.objectives.find((d) => d.id === o.id)!;
    if (primaryOnly && !def.primary) continue;
    if (o.pos) goals.push(o.pos);
    else if (def.kind === 'hunt') {
      // Only worth chasing if someone can siphon.
      if (!exp.crew.some((c) => c.skills.includes('siphon'))) continue;
      const carrier = exp.hostiles.find((h) => h.alive && h.key === def.carrier);
      if (!carrier) continue;
      const beside = DIRS8.map((d) => ({ x: carrier.pos.x + d.x, y: carrier.pos.y + d.y })).find(
        (p) => isWalkable(exp.map, p) && !exp.hostiles.some((h) => h.alive && h.pos.x === p.x && h.pos.y === p.y),
      );
      if (beside) goals.push(beside);
    }
  }
  const open = goals.filter((g) => !skip.has(vecKey(g)));
  if (open.length === 0) return null;
  const field = floodFill(exp.map, leader.pos, { budget: Infinity });
  const reachable = open.filter((g) => field.has(vecKey(g)));
  const pool = reachable.length > 0 ? reachable : open;
  return pool.reduce((best, g) => (octile(leader.pos, g) < octile(leader.pos, best) ? g : best));
}

/**
 * What the autopilot says in a parley: strike first if it can, else talk its way past
 * (spending med-gel only when it has plenty), else thin the group out, else fight.
 */
export function preferredParley(exp: ExpeditionState): number {
  const def = pendingParley(exp);
  if (!def) return -1;
  let best = -1;
  let bestScore = -Infinity;
  def.options.forEach((o, i) => {
    if (parleyBlocker(exp, o)) return;
    let score = o.result === 'ambush' ? 4 : o.result === 'standDown' ? 3 : o.desert ? 2 : 0;
    if (o.cost?.medgel && exp.medgel - o.cost.medgel < 1) score -= 3;
    if (o.cost?.item) score -= 0.5;
    if (o.reveal || o.gift) score += 0.5;
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best;
}

/** Pass exploration events on. The action runs whether or not anyone listens. */
function report(opts: AutopilotOptions, events: ExploreEvent[]): void {
  opts.onExploreEvents?.(events);
}

function fightIfNeeded(exp: ExpeditionState, opts: AutopilotOptions): void {
  for (let guard = 0; guard < 40 && (exp.phase === 'combat' || exp.phase === 'parley'); guard++) {
    if (exp.phase === 'parley') {
      report(opts, chooseParley(exp, preferredParley(exp)));
      continue;
    }
    if (!exp.combat) return;
    const events = autoResolve(exp.combat);
    opts.onCombatEvents?.(events);
    if (exp.combat.outcome === 'ongoing') {
      // Stalemate guard: call it a loss rather than spin forever.
      exp.combat.outcome = 'defeat';
    }
    report(opts, endFight(exp));
    claimSpoils(exp, opts);
  }
  // A parley that ended without a fight can leave a won fight's spoils on the table.
  claimSpoils(exp, opts);
}

/** Take a won fight's spoils (the autopilot's pick) once the crew is exploring again. */
function claimSpoils(exp: ExpeditionState, opts: AutopilotOptions): void {
  if (exp.phase === 'explore' && pendingSpoils(exp)) report(opts, takeSpoils(exp, preferredSpoils(exp)));
}

function patchUp(exp: ExpeditionState): void {
  for (const c of [...exp.crew].sort((a, b) => a.hp / a.stats.maxHp - b.hp / b.stats.maxHp)) {
    if (exp.medgel <= 0) return;
    if (c.hp < c.stats.maxHp * 0.45) useMedgel(exp, c.id);
  }
}

/**
 * The tile the leader can walk to (past no hostile) that is closest to `goal`, if it gets
 * closer; failing that, the tile just short of the first hostile standing in the way.
 */
function approach(exp: ExpeditionState, goal: Vec): Vec | null {
  const leader = exp.crew[0]!;
  const hostileAt = (p: Vec) => exp.hostiles.some((h) => h.alive && h.pos.x === p.x && h.pos.y === p.y);
  const field = floodFill(exp.map, leader.pos, { budget: Infinity, canPass: (p) => isWalkable(exp.map, p) && !hostileAt(p) });
  let best: Vec | null = null;
  let bestDist = octile(leader.pos, goal);
  for (const node of field.values()) {
    const d = octile(node.pos, goal);
    if (d < bestDist) {
      best = node.pos;
      bestDist = d;
    }
  }
  if (best) return best;
  const raw = pathTo(floodFill(exp.map, leader.pos, { budget: Infinity }), goal) ?? [];
  const blockedAt = raw.findIndex(hostileAt);
  return blockedAt > 0 ? raw[blockedAt - 1]! : null;
}

/** Play the contract to the end. Returns the final phase. */
export function autopilot(exp: ExpeditionState, opts: AutopilotOptions = {}): ExpeditionState['phase'] {
  const maxMoves = opts.maxMoves ?? 200;
  const primaryOnly = opts.primaryOnly ?? false;
  let waited = 0;
  // Goals the crew could not get to; tried again after the next fight changes the site.
  const skip = new Set<string>();
  for (let move = 0; move < maxMoves; move++) {
    const fights = exp.stats.fights;
    fightIfNeeded(exp, opts);
    if (exp.phase !== 'explore') return exp.phase;
    if (exp.stats.fights !== fights) skip.clear();
    patchUp(exp);
    const goal = nextGoal(exp, primaryOnly, skip) ?? exp.airlock;
    const leader = exp.crew[0]!;
    if (chebyshev(goal, exp.airlock) === 0 && extractBlocker(exp) === null) {
      extract(exp);
      return exp.phase;
    }
    const before = vecKey(leader.pos);
    report(opts, moveParty(exp, leader.id, goal));
    if (exp.phase === 'explore' && vecKey(leader.pos) === before) {
      // Hostiles wall the goal in (a guard on the vault): walk as close as we can get.
      const near = approach(exp, goal);
      if (near) report(opts, moveParty(exp, leader.id, near));
    }
    if (exp.phase === 'explore' && vecKey(leader.pos) === before && exp.hostiles.some((h) => h.alive && h.route) && waited < 12) {
      // A patrol stands in the way: let it walk on.
      waited++;
      report(opts, wait(exp, 3));
      continue;
    }
    if (exp.phase === 'explore' && vecKey(leader.pos) === before && chebyshev(goal, exp.airlock) > 0) {
      // Stuck: try the other goals first.
      skip.add(vecKey(goal));
      waited = 0;
      continue;
    }
    if (exp.phase === 'explore' && vecKey(leader.pos) === before) {
      // Stuck on the way out: head home.
      report(opts, moveParty(exp, leader.id, exp.airlock));
      if (extractBlocker(exp) === null) {
        extract(exp);
        return exp.phase;
      }
    }
  }
  fightIfNeeded(exp, opts);
  if (exp.phase === 'explore' && extractBlocker(exp) === null) extract(exp);
  return exp.phase;
}
