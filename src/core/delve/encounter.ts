/**
 * Turning a room into a fight: procedural room layout, enemy selection by threat
 * budget, and depth scaling.
 */
import { ENEMIES } from '../content';
import type { UnitSpawn } from '../combat/state';
import { DIRS8, vecKey, type Vec } from '../geometry';
import { createMap, getTile, isWalkable, placeProp, setTile, type GridMap, type TileKind } from '../grid/map';
import { floodFill } from '../grid/path';
import { chance, nextInt, pick, pickWeighted, shuffle, type RngState } from '../rng';
import type { EnemyFaction, EnemyTemplate, PropId, SurfaceId, UnitStats } from '../types';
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

/** Grow a surface patch of up to `size` tiles from `start` over open floor. */
function spill(rng: RngState, map: GridMap, start: Vec, size: number, surface: SurfaceId): void {
  const open = (p: Vec) => isWalkable(map, p) && !map.surfaces[vecKey(p)] && p.x >= 3 && p.x <= map.width - 4;
  if (!open(start)) return;
  const patch: Vec[] = [start];
  map.surfaces[vecKey(start)] = { surface, turnsLeft: null };
  for (let guard = 0; patch.length < size && guard < size * 8; guard++) {
    const from = pick(rng, patch);
    const d = pick(rng, DIRS8);
    const next = { x: from.x + d.x, y: from.y + d.y };
    if (!open(next)) continue;
    map.surfaces[vecKey(next)] = { surface, turnsLeft: null };
    patch.push(next);
  }
}

const PROP_WEIGHTS: { item: PropId; weight: number }[] = [
  { item: 'fuel_cell', weight: 4 },
  { item: 'power_node', weight: 2 },
  { item: 'coolant_tank', weight: 2 },
  { item: 'toxic_vat', weight: 1 },
  { item: 'coolant_valve', weight: 1 },
  { item: 'fuel_pump', weight: 1 },
];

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
  for (let i = 0, n = nextInt(rng, 5, 8); i < n; i++) {
    const p = { x: nextInt(rng, 2, width - 3), y: nextInt(rng, 1, height - 2) };
    place(p, 'cover');
    if (chance(rng, 0.4)) place({ x: p.x, y: p.y + 1 }, 'cover');
  }
  // Hull breach: shove things in and they are gone. Kept clear of both spawn zones.
  if (chance(rng, 0.45)) {
    const p = { x: nextInt(rng, 5, width - 7), y: nextInt(rng, 2, height - 4) };
    const shape = pick(rng, [
      [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
      [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }],
      [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 }],
    ]);
    for (const d of shape) place({ x: p.x + d.x, y: p.y + d.y }, 'void');
  }
  // Props: the things that explode, leak and conduct.
  const midTile = () => {
    for (let guard = 0; guard < 20; guard++) {
      const p = { x: nextInt(rng, 4, width - 5), y: nextInt(rng, 1, height - 2) };
      if (isWalkable(map, p) && !map.surfaces[vecKey(p)]) return p;
    }
    return null;
  };
  let interactive = 0;
  for (let i = 0, n = nextInt(rng, 3, 5); i < n; i++) {
    const p = midTile();
    if (!p) continue;
    let prop = pickWeighted(rng, PROP_WEIGHTS);
    if (prop === 'coolant_valve' || prop === 'fuel_pump') {
      if (interactive >= 1) prop = 'fuel_cell';
      interactive += 1;
    }
    placeProp(map, p, prop);
    const beside = { x: p.x + pick(rng, [-1, 1]), y: p.y + pick(rng, [-1, 0, 1]) };
    if ((prop === 'fuel_cell' || prop === 'fuel_pump') && chance(rng, 0.5)) spill(rng, map, beside, nextInt(rng, 3, 6), 'oil');
    if ((prop === 'coolant_tank' || prop === 'coolant_valve' || prop === 'power_node') && chance(rng, 0.4)) {
      spill(rng, map, beside, nextInt(rng, 3, 5), 'coolant');
    }
  }
  // Leaking plasma or sludge (permanent).
  if (chance(rng, 0.35)) {
    const p = midTile();
    if (p) spill(rng, map, p, 3, chance(rng, 0.5) ? 'fire' : 'toxic');
  }

  const zone = (x0: number, x1: number) => {
    const out: Vec[] = [];
    for (let x = x0; x <= x1; x++) {
      for (let y = 1; y < height - 1; y++) {
        const p = { x, y };
        const kind = getTile(map, p);
        if (kind !== 'wall' && kind !== 'void' && !map.props[vecKey(p)] && !map.surfaces[vecKey(p)]) {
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
  let walkable = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (isWalkable(map, { x, y })) walkable += 1;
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
