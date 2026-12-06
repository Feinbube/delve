/**
 * Turning a room into a fight: procedural room layout, enemy selection by threat
 * budget, and depth scaling.
 */
import { ENEMIES } from '../content';
import type { UnitSpawn } from '../combat/state';
import { vecKey, type Vec } from '../geometry';
import { createMap, getTile, isWalkable, setTile, type GridMap, type TileKind } from '../grid/map';
import { floodFill } from '../grid/path';
import { chance, nextInt, pick, pickWeighted, shuffle, type RngState } from '../rng';
import type { EnemyFaction, EnemyTemplate, UnitStats } from '../types';
import type { Room } from './deck';

export const ROOM_WIDTH = 16;
export const ROOM_HEIGHT = 11;
const MAX_ENEMIES = 6;

export interface RoomLayout {
  map: GridMap;
  crewSpawns: Vec[];
  hostileSpawns: Vec[];
}

function fillRect(map: GridMap, x: number, y: number, w: number, h: number, kind: TileKind): void {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) setTile(map, { x: xx, y: yy }, kind);
}

function tryLayout(rng: RngState, width: number, height: number): RoomLayout | null {
  const map = createMap(width, height, 'floor');
  // Features never touch the outer bulkhead.
  const place = (p: Vec, kind: TileKind) => {
    if (p.x >= 1 && p.y >= 1 && p.x <= width - 2 && p.y <= height - 2) setTile(map, p, kind);
  };
  fillRect(map, 0, 0, width, 1, 'wall');
  fillRect(map, 0, height - 1, width, 1, 'wall');
  fillRect(map, 0, 0, 1, height, 'wall');
  fillRect(map, width - 1, 0, 1, height, 'wall');

  const midX0 = 4;
  const midX1 = width - 5;
  const randMid = () => ({ x: nextInt(rng, midX0, midX1), y: nextInt(rng, 1, height - 2) });

  // Raised decks for high-ground play.
  for (let i = 0, n = nextInt(rng, 1, 2); i < n; i++) {
    const p = randMid();
    const w = nextInt(rng, 2, 3);
    const hgt = nextInt(rng, 2, 3);
    for (let y = p.y; y < p.y + hgt; y++) for (let x = p.x; x < p.x + w; x++) place({ x, y }, 'platform');
  }
  // Bulkheads and pillars.
  for (let i = 0, n = nextInt(rng, 2, 4); i < n; i++) {
    const p = randMid();
    const horizontal = chance(rng, 0.5);
    const len = nextInt(rng, 1, 3);
    for (let k = 0; k < len; k++) place(horizontal ? { x: p.x + k, y: p.y } : { x: p.x, y: p.y + k }, 'wall');
  }
  // Crates and consoles for half cover — also near the spawn edges.
  for (let i = 0, n = nextInt(rng, 6, 10); i < n; i++) {
    const p = { x: nextInt(rng, 2, width - 3), y: nextInt(rng, 1, height - 2) };
    place(p, 'cover');
    if (chance(rng, 0.4)) place({ x: p.x, y: p.y + 1 }, 'cover');
  }
  // Environmental hazards: leaking plasma or sludge (permanent).
  for (let i = 0, n = nextInt(rng, 0, 2); i < n; i++) {
    const p = randMid();
    const surface = chance(rng, 0.5) ? 'fire' : 'toxic';
    for (const d of [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }]) {
      const t = { x: p.x + d.x, y: p.y + d.y };
      if (isWalkable(map, t)) map.surfaces[vecKey(t)] = { surface, turnsLeft: null };
    }
  }

  const zone = (x0: number, x1: number) => {
    const out: Vec[] = [];
    for (let x = x0; x <= x1; x++) {
      for (let y = 1; y < height - 1; y++) {
        const p = { x, y };
        if (getTile(map, p) !== 'wall' && !map.surfaces[vecKey(p)]) {
          if (getTile(map, p) === 'cover') setTile(map, p, 'floor');
          out.push(p);
        }
      }
    }
    return out;
  };
  const crewSpawns = zone(1, 2);
  const hostileSpawns = zone(width - 4, width - 2);

  // Every spawn must be able to reach every other, and most of the room must be open.
  const reach = floodFill(map, crewSpawns[0]!, { budget: Infinity });
  if (![...crewSpawns, ...hostileSpawns].every((p) => reach.has(vecKey(p)))) return null;
  const walkable = map.tiles.filter((t) => t === 'floor' || t === 'platform').length;
  if (reach.size < walkable * 0.9) return null;
  return { map, crewSpawns, hostileSpawns };
}

export function generateRoomLayout(rng: RngState, width = ROOM_WIDTH, height = ROOM_HEIGHT): RoomLayout {
  for (let attempt = 0; attempt < 30; attempt++) {
    const layout = tryLayout(rng, width, height);
    if (layout) return layout;
  }
  // Fallback: an empty hall always works.
  const map = createMap(width, height, 'floor');
  fillRect(map, 0, 0, width, 1, 'wall');
  fillRect(map, 0, height - 1, width, 1, 'wall');
  fillRect(map, 0, 0, 1, height, 'wall');
  fillRect(map, width - 1, 0, 1, height, 'wall');
  const col = (x: number) => Array.from({ length: height - 2 }, (_, i) => ({ x, y: i + 1 }));
  return { map, crewSpawns: [...col(1), ...col(2)], hostileSpawns: [...col(width - 2), ...col(width - 3)] };
}

/** Threat budget for a room. Deeper decks and a higher alert level field more foes. */
export function threatBudget(depth: number, kind: Room['kind'], alert: number): number {
  const base = 4 + depth * 2 + Math.floor(alert / 2);
  if (kind === 'elite') return base + 4;
  if (kind === 'boss') return base + 8;
  return base;
}

export function pickEnemies(rng: RngState, faction: EnemyFaction, kind: Room['kind'], budget: number): EnemyTemplate[] {
  const pool = ENEMIES.filter((e) => e.faction === faction);
  const chosen: EnemyTemplate[] = [];
  let remaining = budget;
  const lead = kind === 'boss' ? pool.find((e) => e.tier === 'boss') : kind === 'elite' ? pool.find((e) => e.tier === 'elite') : undefined;
  if (lead) {
    chosen.push(lead);
    remaining -= lead.threat;
  }
  const fodder = pool.filter((e) => e.tier === 'minion' || e.tier === 'standard');
  const max = kind === 'boss' ? 4 : MAX_ENEMIES;
  while (chosen.length < max) {
    const affordable = fodder.filter((e) => e.threat <= remaining);
    if (affordable.length === 0) break;
    const next = pickWeighted(rng, affordable.map((e) => ({ item: e, weight: e.tier === 'standard' ? 3 : 2 })));
    chosen.push(next);
    remaining -= next.threat;
  }
  if (chosen.length === 0) chosen.push(pick(rng, fodder));
  return chosen;
}

/** Hostiles get tougher and more accurate as the party delves deeper. */
export function scaleForDepth(stats: UnitStats, depth: number): UnitStats {
  const d = Math.max(0, depth - 1);
  return {
    ...structuredClone(stats),
    maxHp: Math.round(stats.maxHp * (1 + 0.15 * d)),
    maxShield: Math.round(stats.maxShield * (1 + 0.15 * d)),
    accuracy: stats.accuracy + Math.floor(d / 2),
    power: stats.power + Math.floor(d / 3),
  };
}

export function enemySpawns(rng: RngState, templates: EnemyTemplate[], spawns: Vec[], depth: number): UnitSpawn[] {
  const tiles = shuffle(rng, [...spawns]);
  const counts = new Map<string, number>();
  return templates.map((t, i) => {
    const n = (counts.get(t.id) ?? 0) + 1;
    counts.set(t.id, n);
    const dupes = templates.filter((x) => x.id === t.id).length;
    return {
      id: `h${i + 1}`,
      name: dupes > 1 ? `${t.name} ${String.fromCharCode(64 + n)}` : t.name,
      faction: 'hostile' as const,
      sourceId: t.id,
      tier: t.tier,
      glyph: t.glyph,
      pos: tiles[i % tiles.length]!,
      stats: scaleForDepth(t.stats, depth),
      skills: [...t.skills],
    };
  });
}
