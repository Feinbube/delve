import { DIAGONAL_COST, DIRS8, keyToVec, vecKey, type Vec } from '../geometry';
import { isWalkable, type GridMap } from './map';

export interface PathNode {
  pos: Vec;
  cost: number;
  prev: string | null;
}

export interface PathOptions {
  /** Maximum movement to spend. Infinity = unbounded flood fill. */
  budget: number;
  /** Can the mover pass through this tile (e.g. not occupied by an enemy)? */
  canPass?: (p: Vec) => boolean;
  /** Extra cost for entering a tile (AI uses this to avoid hazards). Not charged to movement. */
  penalty?: (p: Vec) => number;
}

/**
 * Dijkstra flood fill over walkable tiles. Diagonal moves cost 1.5 and may not cut
 * wall/cover corners. Returns every tile reachable within the budget, keyed by vecKey.
 *
 * `cost` is real movement spent; when a penalty is supplied the search orders nodes by
 * cost + penalty, so the chosen route prefers safe tiles but `cost` stays truthful.
 */
export function floodFill(map: GridMap, start: Vec, opts: PathOptions): Map<string, PathNode> {
  const canPass = opts.canPass ?? (() => true);
  const penalty = opts.penalty ?? (() => 0);
  const nodes = new Map<string, PathNode>();
  const weight = new Map<string, number>();
  const startKey = vecKey(start);
  nodes.set(startKey, { pos: start, cost: 0, prev: null });
  weight.set(startKey, 0);
  const open: string[] = [startKey];
  const closed = new Set<string>();

  while (open.length > 0) {
    // Maps are small (~300 tiles); a linear scan beats a heap in clarity.
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (weight.get(open[i]!)! < weight.get(open[bestIdx]!)!) bestIdx = i;
    }
    const currentKey = open.splice(bestIdx, 1)[0]!;
    if (closed.has(currentKey)) continue;
    closed.add(currentKey);
    const current = nodes.get(currentKey)!;

    for (const d of DIRS8) {
      const next = { x: current.pos.x + d.x, y: current.pos.y + d.y };
      if (!isWalkable(map, next) || !canPass(next)) continue;
      const diagonal = d.x !== 0 && d.y !== 0;
      if (diagonal) {
        // No corner cutting.
        if (!isWalkable(map, { x: current.pos.x + d.x, y: current.pos.y })) continue;
        if (!isWalkable(map, { x: current.pos.x, y: current.pos.y + d.y })) continue;
      }
      const cost = current.cost + (diagonal ? DIAGONAL_COST : 1);
      if (cost > opts.budget) continue;
      const nextKey = vecKey(next);
      const w = weight.get(currentKey)! + (diagonal ? DIAGONAL_COST : 1) + penalty(next);
      const known = weight.get(nextKey);
      if (known === undefined || w < known) {
        nodes.set(nextKey, { pos: next, cost, prev: currentKey });
        weight.set(nextKey, w);
        open.push(nextKey);
      }
    }
  }
  return nodes;
}

/** Reconstruct the path (excluding the start tile) to `target` from a flood fill result. */
export function pathTo(nodes: Map<string, PathNode>, target: Vec): Vec[] | null {
  let key: string | null = vecKey(target);
  if (!nodes.has(key)) return null;
  const path: Vec[] = [];
  while (key !== null) {
    const node: PathNode = nodes.get(key)!;
    if (node.prev === null) break;
    path.push(keyToVec(key));
    key = node.prev;
  }
  return path.reverse();
}

/** Movement cost of a step-by-step path starting at `from`. */
export function pathCost(from: Vec, path: Vec[]): number {
  let cost = 0;
  let prev = from;
  for (const p of path) {
    cost += p.x !== prev.x && p.y !== prev.y ? DIAGONAL_COST : 1;
    prev = p;
  }
  return cost;
}
