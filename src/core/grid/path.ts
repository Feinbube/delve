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
  const open = new MinHeap();
  open.push(startKey, 0);
  const closed = new Set<string>();

  while (open.size > 0) {
    const currentKey = open.pop()!;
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
      if (closed.has(nextKey)) continue;
      const w = weight.get(currentKey)! + (diagonal ? DIAGONAL_COST : 1) + penalty(next);
      const known = weight.get(nextKey);
      if (known === undefined || w < known) {
        nodes.set(nextKey, { pos: next, cost, prev: currentKey });
        weight.set(nextKey, w);
        open.push(nextKey, w);
      }
    }
  }
  return nodes;
}

/** Binary min-heap of keys by weight (stale entries are skipped by the caller). */
class MinHeap {
  private keys: string[] = [];
  private weights: number[] = [];

  get size(): number {
    return this.keys.length;
  }

  push(key: string, weight: number): void {
    this.keys.push(key);
    this.weights.push(weight);
    let i = this.keys.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.weights[parent]! <= this.weights[i]!) break;
      this.swap(i, parent);
      i = parent;
    }
  }

  pop(): string | undefined {
    if (this.keys.length === 0) return undefined;
    const top = this.keys[0];
    const lastKey = this.keys.pop()!;
    const lastWeight = this.weights.pop()!;
    if (this.keys.length > 0) {
      this.keys[0] = lastKey;
      this.weights[0] = lastWeight;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < this.keys.length && this.weights[l]! < this.weights[m]!) m = l;
        if (r < this.keys.length && this.weights[r]! < this.weights[m]!) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }

  private swap(a: number, b: number): void {
    [this.keys[a], this.keys[b]] = [this.keys[b]!, this.keys[a]!];
    [this.weights[a], this.weights[b]] = [this.weights[b]!, this.weights[a]!];
  }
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
