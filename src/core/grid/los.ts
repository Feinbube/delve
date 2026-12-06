import { line, type Vec } from '../geometry';
import { tileInfo, type GridMap } from './map';

function clear(map: GridMap, path: Vec[]): boolean {
  // Endpoints never block their own line.
  for (let i = 1; i < path.length - 1; i++) {
    if (tileInfo(map, path[i]!).blocksSight) return false;
  }
  return true;
}

/** Per-map memo. Terrain never changes mid-fight; setTile() clears it for editors/generators. */
const cache = new WeakMap<GridMap, Map<number, boolean>>();

export function invalidateSightCache(map: GridMap): void {
  cache.delete(map);
}

/**
 * Symmetric, slightly permissive line of sight: visible if the Bresenham line in
 * either direction is unobstructed. Units do not block sight.
 */
export function hasLineOfSight(map: GridMap, a: Vec, b: Vec): boolean {
  let memo = cache.get(map);
  if (!memo) {
    memo = new Map();
    cache.set(map, memo);
  }
  // Order-independent key (the test is symmetric).
  const ia = a.y * map.width + a.x;
  const ib = b.y * map.width + b.x;
  const size = map.width * map.height;
  const key = ia < ib ? ia * size + ib : ib * size + ia;
  const known = memo.get(key);
  if (known !== undefined) return known;
  const visible = clear(map, line(a, b)) || clear(map, line(b, a));
  memo.set(key, visible);
  return visible;
}

/**
 * Half cover: the target is behind a cover tile if the tile adjacent to it, on the
 * line towards the attacker, is cover. Adjacent (melee) attackers ignore cover.
 */
export function isBehindCover(map: GridMap, attacker: Vec, target: Vec): boolean {
  const path = line(target, attacker);
  if (path.length <= 2) return false;
  return tileInfo(map, path[1]!).cover;
}
