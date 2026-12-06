import type { Vec } from '../geometry';
import { vecKey } from '../geometry';
import type { SurfaceId } from '../types';
import { invalidateSightCache } from './los';

/**
 * Static terrain of a combat room.
 * - floor:    walkable, open.
 * - wall:     blocks movement and line of sight.
 * - cover:    crates/consoles. Blocks movement, not sight; grants half cover.
 * - platform: raised walkable deck. High ground: +2 to hit downwards, -2 upwards.
 */
export type TileKind = 'floor' | 'wall' | 'cover' | 'platform';

export interface TileInfo {
  walkable: boolean;
  blocksSight: boolean;
  cover: boolean;
  elevation: number;
}

export const TILE_INFO: Record<TileKind, TileInfo> = {
  floor: { walkable: true, blocksSight: false, cover: false, elevation: 0 },
  wall: { walkable: false, blocksSight: true, cover: false, elevation: 0 },
  cover: { walkable: false, blocksSight: false, cover: true, elevation: 0 },
  platform: { walkable: true, blocksSight: false, cover: false, elevation: 1 },
};

/** A dynamic ground effect (fire, toxic pools, smoke). `turnsLeft: null` = permanent. */
export interface SurfaceInstance {
  surface: SurfaceId;
  turnsLeft: number | null;
}

export interface GridMap {
  width: number;
  height: number;
  /** Row-major: index = y * width + x. */
  tiles: TileKind[];
  /** Keyed by vecKey. */
  surfaces: Record<string, SurfaceInstance>;
}

export function createMap(width: number, height: number, fill: TileKind = 'floor'): GridMap {
  return { width, height, tiles: new Array<TileKind>(width * height).fill(fill), surfaces: {} };
}

/** Build a map from ASCII rows: '.' floor, '#' wall, 'c' cover, '^' platform. Handy for tests. */
export function mapFromAscii(rows: string[]): GridMap {
  const height = rows.length;
  const width = Math.max(...rows.map((r) => r.length));
  const map = createMap(width, height);
  const legend: Record<string, TileKind> = { '.': 'floor', '#': 'wall', c: 'cover', '^': 'platform' };
  rows.forEach((row, y) => {
    for (let x = 0; x < width; x++) setTile(map, { x, y }, legend[row[x] ?? '#'] ?? 'floor');
  });
  return map;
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

export function isWalkable(map: GridMap, p: Vec): boolean {
  return tileInfo(map, p).walkable;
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
