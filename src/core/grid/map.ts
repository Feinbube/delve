import type { Vec } from '../geometry';
import { vecKey } from '../geometry';
import { getProp } from '../content';
import type { PropId, SurfaceId } from '../types';
import { invalidateSightCache } from './los';

/**
 * Static terrain of a combat room.
 * - floor:    walkable, open.
 * - wall:     blocks movement and line of sight.
 * - cover:    crates/consoles. Blocks movement, not sight; grants half cover.
 * - platform: raised walkable deck. High ground: +2 to hit downwards, -2 upwards.
 * - void:     a hull breach. Blocks movement, not sight. Units forced into it fall.
 */
export type TileKind = 'floor' | 'wall' | 'cover' | 'platform' | 'void';

export interface TileInfo {
  walkable: boolean;
  blocksSight: boolean;
  cover: boolean;
  elevation: number;
  /** Forced movement into this tile is a fall. */
  chasm: boolean;
}

export const TILE_INFO: Record<TileKind, TileInfo> = {
  floor: { walkable: true, blocksSight: false, cover: false, elevation: 0, chasm: false },
  wall: { walkable: false, blocksSight: true, cover: false, elevation: 0, chasm: false },
  cover: { walkable: false, blocksSight: false, cover: true, elevation: 0, chasm: false },
  platform: { walkable: true, blocksSight: false, cover: false, elevation: 1, chasm: false },
  void: { walkable: false, blocksSight: false, cover: false, elevation: 0, chasm: true },
};

/**
 * A dynamic ground effect (fire, toxic pools, smoke). `turnsLeft: null` = permanent.
 * `under` is the surface this one temporarily overlays (an electrified coolant pool
 * reverts to coolant when the charge runs out).
 */
export interface SurfaceInstance {
  surface: SurfaceId;
  turnsLeft: number | null;
  under?: SurfaceInstance;
}

/** A placed environmental object (fuel cell, valve...). See content/props.ts. */
export interface PropInstance {
  prop: PropId;
  /** Remaining HP; null = indestructible. */
  hp: number | null;
  /** One-use interaction already spent. */
  used?: boolean;
}

/** A bulkhead door on a floor tile. Closed doors block sight; walking into one opens it. */
export interface DoorState {
  open: boolean;
}

export interface GridMap {
  width: number;
  height: number;
  /** Row-major: index = y * width + x. */
  tiles: TileKind[];
  /** Keyed by vecKey. */
  surfaces: Record<string, SurfaceInstance>;
  /** Keyed by vecKey. Props block movement and never share a tile with a unit or surface. */
  props: Record<string, PropInstance>;
  /** Keyed by vecKey. Doors sit on floor tiles (missing on maps without doors). */
  doors?: Record<string, DoorState>;
}

export function createMap(width: number, height: number, fill: TileKind = 'floor'): GridMap {
  return { width, height, tiles: new Array<TileKind>(width * height).fill(fill), surfaces: {}, props: {} };
}

/**
 * Build a map from ASCII rows: '.' floor, '#' wall, 'c' cover, '^' platform, '_' void,
 * 'D' a closed door on floor. Handy for tests.
 */
export function mapFromAscii(rows: string[]): GridMap {
  const height = rows.length;
  const width = Math.max(...rows.map((r) => r.length));
  const map = createMap(width, height);
  const legend: Record<string, TileKind> = { '.': 'floor', '#': 'wall', c: 'cover', '^': 'platform', _: 'void', D: 'floor' };
  rows.forEach((row, y) => {
    for (let x = 0; x < width; x++) {
      setTile(map, { x, y }, legend[row[x] ?? '#'] ?? 'floor');
      if (row[x] === 'D') (map.doors ??= {})[`${x},${y}`] = { open: false };
    }
  });
  return map;
}

export function doorAt(map: GridMap, p: Vec): DoorState | undefined {
  return map.doors?.[vecKey(p)];
}

export function isClosedDoor(map: GridMap, p: Vec): boolean {
  const door = map.doors?.[vecKey(p)];
  return door !== undefined && !door.open;
}

/**
 * Open the door on this tile, if there is a closed one, together with the closed door
 * tiles next to it (a double door opens as one). Returns true if it opened.
 */
export function openDoor(map: GridMap, p: Vec): boolean {
  const door = map.doors?.[vecKey(p)];
  if (!door || door.open) return false;
  const stack = [p];
  door.open = true;
  while (stack.length > 0) {
    const q = stack.pop()!;
    for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      const n = { x: q.x + d.x, y: q.y + d.y };
      const next = map.doors![vecKey(n)];
      if (next && !next.open) {
        next.open = true;
        stack.push(n);
      }
    }
  }
  invalidateSightCache(map);
  return true;
}

/** Place a prop at full HP on a walkable, empty tile. */
export function placeProp(map: GridMap, p: Vec, prop: PropId): void {
  if (!isWalkable(map, p)) throw new Error(`Cannot place ${prop} at ${vecKey(p)}`);
  delete map.surfaces[vecKey(p)];
  map.props[vecKey(p)] = { prop, hp: getProp(prop).hp };
}

export function propAt(map: GridMap, p: Vec): PropInstance | undefined {
  return map.props[vecKey(p)];
}

export function inBounds(map: GridMap, p: Vec): boolean {
  return p.x >= 0 && p.y >= 0 && p.x < map.width && p.y < map.height;
}

export function getTile(map: GridMap, p: Vec): TileKind {
  if (!inBounds(map, p)) return 'wall';
  return map.tiles[p.y * map.width + p.x] ?? 'wall';
}

export function setTile(map: GridMap, p: Vec, kind: TileKind): void {
  if (!inBounds(map, p)) return;
  map.tiles[p.y * map.width + p.x] = kind;
  invalidateSightCache(map);
}

export function tileInfo(map: GridMap, p: Vec): TileInfo {
  return TILE_INFO[getTile(map, p)];
}

/** Walkable terrain with no prop on it. */
export function isWalkable(map: GridMap, p: Vec): boolean {
  return tileInfo(map, p).walkable && map.props[vecKey(p)] === undefined;
}

/** Grants half cover: cover tiles and props that are built for it. */
export function providesCover(map: GridMap, p: Vec): boolean {
  if (tileInfo(map, p).cover) return true;
  const prop = map.props[vecKey(p)];
  return prop !== undefined && getProp(prop.prop).cover;
}

export function elevationAt(map: GridMap, p: Vec): number {
  return tileInfo(map, p).elevation;
}

export function surfaceAt(map: GridMap, p: Vec): SurfaceInstance | undefined {
  return map.surfaces[vecKey(p)];
}

export function allTiles(map: GridMap): Vec[] {
  const out: Vec[] = [];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) out.push({ x, y });
  return out;
}
