/**
 * Site generation. A contract's site comes from its fixed seed, so the same contract is
 * always the same map: you can learn it, fail it and come back with a plan.
 *
 * Steps: place rooms of varied shapes -> connect them (spanning tree plus loops, some
 * corridors diagonal) -> wrap every floor tile in hull, leave the rest as open space ->
 * dress each room by its theme -> rank rooms by distance from the airlock -> place enemy
 * groups and objectives. A contract may ask for a hand-made set piece as its target room:
 * it is placed far from the airlock and stamped over whatever the corridors carved.
 */
import { getEnemy, getSetPiece, getSiteLayout, parseSetPiece, type ContractDef, type GroupMember, type ParsedSetPiece, type RoomTheme, type SetPieceId, type SiteRecipe } from '../content';
import { DIRS8, octile, vecKey, type Vec } from '../geometry';
import { hasLineOfSight } from '../grid/los';
import { createMap, getTile, isWalkable, placeProp, setTile, type GridMap, type TileKind } from '../grid/map';
import { floodFill, pathTo } from '../grid/path';
import { chance, createRng, nextInt, pick, shuffle, type RngState } from '../rng';
import type { PropId, SkillId, SurfaceId, TemplateId } from '../types';

/** What caches hold (grenades and stims turn up most). */
const CACHE_ITEMS: SkillId[] = ['hand_grenade', 'hand_grenade', 'stim_shot', 'stim_shot', 'stun_grenade', 'smoke_bomb', 'emp_grenade', 'shield_cell'];

/** Enemies are placed at least this far from the airlock's sight lines. */
const SITE_SIGHT_MARGIN = 9;

export type RoomShape = 'rect' | 'circle' | 'octagon' | 'cross' | 'ell' | 'ring';
const SHAPES: RoomShape[] = ['rect', 'circle', 'octagon', 'cross', 'ell', 'ring'];

export interface SiteRoom {
  id: number;
  shape: RoomShape;
  theme: RoomTheme;
  center: Vec;
  /** 0 = the airlock room; higher = farther along the path from the airlock. */
  rank: number;
  /** A hand-made room. */
  piece?: SetPieceId;
}

export interface SiteGroupMember {
  template: TemplateId;
  key?: string;
  name?: string;
  pos: Vec;
}

export interface SiteGroup {
  id: number;
  room: number;
  members: SiteGroupMember[];
  /** Patrols: each member's route (its start tile first). */
  routes?: Vec[][];
}

export interface SiteObjective {
  id: string;
  /** Hunts have no place on the map. */
  pos: Vec | null;
  room: number | null;
}

export interface Site {
  map: GridMap;
  rooms: SiteRoom[];
  /** Room id per tile (row-major), -1 for corridors, hull and space. */
  zone: number[];
  airlock: Vec;
  /** Where the crew starts, nearest first. */
  spawn: Vec[];
  groups: SiteGroup[];
  objectives: SiteObjective[];
  /** Supply caches: walk onto one to take it. */
  caches: { pos: Vec; item: SkillId; count: number }[];
  /** Walk-here marks of a hand-made site, nearest the start first. */
  marks?: Vec[];
}

/** Map size by room count. */
export function siteSize(rooms: number): { width: number; height: number } {
  if (rooms <= 4) return { width: 44, height: 32 };
  if (rooms <= 6) return { width: 52, height: 38 };
  if (rooms <= 8) return { width: 60, height: 44 };
  if (rooms <= 10) return { width: 66, height: 48 };
  return { width: 72, height: 52 };
}

// ---------------------------------------------------------------------------
// Room shapes
// ---------------------------------------------------------------------------

interface RoomPlan {
  shape: RoomShape;
  center: Vec;
  rx: number;
  ry: number;
  /** ell orientation. */
  flipX: boolean;
  flipY: boolean;
  /** A set piece's top-left corner is center - (rx, ry). */
  piece?: { id: SetPieceId; parsed: ParsedSetPiece };
}

/** Map position of a set piece cell. */
function pieceAt(plan: RoomPlan, cell: Vec): Vec {
  return { x: plan.center.x - plan.rx + cell.x, y: plan.center.y - plan.ry + cell.y };
}

/** Is the offset (dx, dy) from the centre inside the room? */
function inShape(plan: RoomPlan, dx: number, dy: number): boolean {
  const { rx, ry } = plan;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax > rx || ay > ry) return false;
  switch (plan.shape) {
    case 'rect':
      return ax + ay <= rx + ry - 2;
    case 'circle':
      return (dx * dx) / ((rx + 0.5) * (rx + 0.5)) + (dy * dy) / ((ry + 0.5) * (ry + 0.5)) <= 1;
    case 'octagon':
      return ax + ay <= Math.round((rx + ry) * 0.72);
    case 'cross': {
      const bx = Math.max(1, Math.floor(rx / 2.2));
      const by = Math.max(1, Math.floor(ry / 2.2));
      return ay <= by || ax <= bx;
    }
    case 'ell': {
      const sx = plan.flipX ? -dx : dx;
      const sy = plan.flipY ? -dy : dy;
      const arm = Math.max(2, Math.floor(Math.min(rx, ry) * 0.9));
      return sy >= ry - arm || sx <= -rx + arm;
    }
    case 'ring': {
      const outer = (dx * dx) / ((rx + 0.5) * (rx + 0.5)) + (dy * dy) / ((ry + 0.5) * (ry + 0.5)) <= 1;
      const inner = (dx * dx) / (rx * 0.38 * rx * 0.38) + (dy * dy) / (ry * 0.38 * ry * 0.38) <= 1;
      return outer && !inner;
    }
  }
}

function roomTiles(plan: RoomPlan): Vec[] {
  const out: Vec[] = [];
  if (plan.piece) {
    const { width, height, tiles } = plan.piece.parsed;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const t = tiles[y * width + x]!;
        if (t !== 'wall' && t !== 'void') out.push(pieceAt(plan, { x, y }));
      }
    }
    return out;
  }
  for (let dy = -plan.ry; dy <= plan.ry; dy++) {
    for (let dx = -plan.rx; dx <= plan.rx; dx++) {
      if (inShape(plan, dx, dy)) out.push({ x: plan.center.x + dx, y: plan.center.y + dy });
    }
  }
  return out;
}

/** Ring rooms have a solid core: the tiles inside the inner ellipse. */
function ringCore(plan: RoomPlan): Vec[] {
  if (plan.shape !== 'ring' || plan.piece) return [];
  const out: Vec[] = [];
  for (let dy = -plan.ry; dy <= plan.ry; dy++) {
    for (let dx = -plan.rx; dx <= plan.rx; dx++) {
      const inner = (dx * dx) / (plan.rx * 0.38 * plan.rx * 0.38) + (dy * dy) / (plan.ry * 0.38 * plan.ry * 0.38) <= 1;
      if (inner) out.push({ x: plan.center.x + dx, y: plan.center.y + dy });
    }
  }
  return out;
}

function placeRooms(rng: RngState, count: number, width: number, height: number, pieceId?: SetPieceId): RoomPlan[] {
  const plans: RoomPlan[] = [];
  const margin = 3;
  const overlaps = (p: RoomPlan) =>
    plans.some((q) => Math.abs(p.center.x - q.center.x) < p.rx + q.rx + 4 && Math.abs(p.center.y - q.center.y) < p.ry + q.ry + 4);
  for (let i = 0; i < count; i++) {
    const airlock = i === 0;
    let placed: RoomPlan | null = null;
    if (i === 1 && pieceId) {
      // The set piece goes on the far side from the airlock (which hugs the left edge).
      const parsed = parseSetPiece(getSetPiece(pieceId));
      const rx = Math.floor(parsed.width / 2);
      const ry = Math.floor(parsed.height / 2);
      const hiX = width - margin - parsed.width + rx;
      const hiY = height - margin - parsed.height + ry;
      for (let attempt = 0; attempt < 200 && !placed; attempt++) {
        const center = { x: nextInt(rng, Math.max(margin + rx, hiX - 6), hiX), y: nextInt(rng, margin + ry, hiY) };
        const plan: RoomPlan = { shape: 'rect', center, rx, ry, flipX: false, flipY: false, piece: { id: pieceId, parsed } };
        if (!overlaps(plan)) placed = plan;
      }
      if (!placed) return plans;
      plans.push(placed);
      continue;
    }
    for (let attempt = 0; attempt < 400 && !placed; attempt++) {
      const shrink = Math.floor(attempt / 120);
      const shape: RoomShape = airlock ? pick(rng, ['rect', 'octagon'] as RoomShape[]) : pick(rng, SHAPES);
      let rx = airlock ? 3 : nextInt(rng, 4, 6) - shrink;
      let ry = airlock ? 3 : nextInt(rng, 3, 5) - shrink;
      if (shape === 'ring' || shape === 'cross' || shape === 'ell') {
        rx = Math.max(rx, 4);
        ry = Math.max(ry, 4);
      }
      rx = Math.max(2, rx);
      ry = Math.max(2, ry);
      const center = airlock
        ? { x: margin + rx + 1, y: nextInt(rng, margin + ry + 1, height - margin - ry - 2) }
        : { x: nextInt(rng, margin + rx + 1, width - margin - rx - 2), y: nextInt(rng, margin + ry + 1, height - margin - ry - 2) };
      const plan: RoomPlan = { shape, center, rx, ry, flipX: chance(rng, 0.5), flipY: chance(rng, 0.5) };
      if (!overlaps(plan)) placed = plan;
    }
    if (placed) plans.push(placed);
  }
  return plans;
}

// ---------------------------------------------------------------------------
// Corridors
// ---------------------------------------------------------------------------

interface Edge {
  a: number;
  b: number;
  d: number;
}

/** Spanning tree (Prim) plus a few extra loops so there is more than one way in. */
function connections(rng: RngState, plans: RoomPlan[]): Edge[] {
  const edges: Edge[] = [];
  for (let a = 0; a < plans.length; a++) {
    for (let b = a + 1; b < plans.length; b++) edges.push({ a, b, d: octile(plans[a]!.center, plans[b]!.center) });
  }
  edges.sort((x, y) => x.d - y.d);
  const inTree = new Set<number>([0]);
  const chosen: Edge[] = [];
  while (inTree.size < plans.length) {
    const next = edges.find((e) => inTree.has(e.a) !== inTree.has(e.b));
    if (!next) break;
    chosen.push(next);
    inTree.add(next.a);
    inTree.add(next.b);
  }
  const extra = Math.floor(plans.length / 3);
  const spare = edges.filter((e) => !chosen.includes(e) && e.a !== 0 && e.b !== 0).slice(0, extra * 2);
  for (const e of shuffle(rng, spare).slice(0, extra)) chosen.push(e);
  return chosen;
}

function carveCorridor(rng: RngState, floor: Set<string>, a: Vec, b: Vec, width: number, height: number): void {
  const carve = (x: number, y: number) => {
    for (let oy = 0; oy < 2; oy++) {
      for (let ox = 0; ox < 2; ox++) {
        const p = { x: x + ox, y: y + oy };
        if (p.x >= 2 && p.y >= 2 && p.x < width - 2 && p.y < height - 2) floor.add(vecKey(p));
      }
    }
  };
  if (chance(rng, 0.35)) {
    // Diagonal run: a 2-wide brush along the straight line.
    const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps;
      carve(Math.round(a.x + (b.x - a.x) * t), Math.round(a.y + (b.y - a.y) * t));
    }
    return;
  }
  const horizontalFirst = chance(rng, 0.5);
  const corner = horizontalFirst ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
  for (const [from, to] of [
    [a, corner],
    [corner, b],
  ] as [Vec, Vec][]) {
    const dx = Math.sign(to.x - from.x);
    const dy = Math.sign(to.y - from.y);
    let p = { ...from };
    carve(p.x, p.y);
    while (p.x !== to.x || p.y !== to.y) {
      p = { x: p.x + dx, y: p.y + dy };
      carve(p.x, p.y);
    }
  }
}

// ---------------------------------------------------------------------------
// Dressing rooms by theme
// ---------------------------------------------------------------------------

interface DressContext {
  rng: RngState;
  map: GridMap;
  room: number;
  center: Vec;
  /** Room floor tiles well clear of the walls and the doorways. */
  interior: Vec[];
  /** Room floor tiles next to the hull (for breaches). */
  edge: Vec[];
  changes: { p: Vec; tile: TileKind }[];
}

function freeInterior(ctx: DressContext): Vec[] {
  return ctx.interior.filter((p) => isWalkable(ctx.map, p) && !ctx.map.surfaces[vecKey(p)] && getTile(ctx.map, p) === 'floor');
}

function put(ctx: DressContext, p: Vec, kind: TileKind): void {
  if (getTile(ctx.map, p) !== 'floor' || ctx.map.props[vecKey(p)]) return;
  ctx.changes.push({ p, tile: getTile(ctx.map, p) });
  setTile(ctx.map, p, kind);
}

function prop(ctx: DressContext, p: Vec | undefined, id: PropId): boolean {
  if (!p || !isWalkable(ctx.map, p) || getTile(ctx.map, p) !== 'floor') return false;
  placeProp(ctx.map, p, id);
  return true;
}

function spill(ctx: DressContext, start: Vec, size: number, surface: SurfaceId, permanent = true): void {
  const ok = (p: Vec) => isWalkable(ctx.map, p) && !ctx.map.surfaces[vecKey(p)] && ctx.interior.some((q) => q.x === p.x && q.y === p.y);
  const patch: Vec[] = [];
  if (ok(start)) {
    ctx.map.surfaces[vecKey(start)] = { surface, turnsLeft: permanent ? null : 3 };
    patch.push(start);
  }
  for (let guard = 0; patch.length > 0 && patch.length < size && guard < size * 10; guard++) {
    const from = pick(ctx.rng, patch);
    const d = pick(ctx.rng, DIRS8);
    const next = { x: from.x + d.x, y: from.y + d.y };
    if (!ok(next)) continue;
    ctx.map.surfaces[vecKey(next)] = { surface, turnsLeft: null };
    patch.push(next);
  }
}

const near = (ctx: DressContext, p: Vec, r: number): Vec[] =>
  freeInterior(ctx).filter((q) => Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) <= r && (q.x !== p.x || q.y !== p.y));

function crateLine(ctx: DressContext): void {
  const spots = freeInterior(ctx);
  if (spots.length === 0) return;
  const start = pick(ctx.rng, spots);
  const horizontal = chance(ctx.rng, 0.5);
  const len = nextInt(ctx.rng, 2, 3);
  for (let i = 0; i < len; i++) put(ctx, horizontal ? { x: start.x + i, y: start.y } : { x: start.x, y: start.y + i }, 'cover');
}

function pillar(ctx: DressContext): void {
  const spots = freeInterior(ctx).filter((p) => octile(p, ctx.center) >= 2);
  if (spots.length > 0) put(ctx, pick(ctx.rng, spots), 'wall');
}

function platformPatch(ctx: DressContext, at: Vec, w: number, h: number): void {
  for (let y = at.y; y < at.y + h; y++) for (let x = at.x; x < at.x + w; x++) {
    const p = { x, y };
    if (ctx.interior.some((q) => q.x === x && q.y === y)) put(ctx, p, 'platform');
  }
}

function propWithSpill(ctx: DressContext, id: PropId, surface: SurfaceId | null, size: number): void {
  const spots = freeInterior(ctx);
  if (spots.length === 0) return;
  const p = pick(ctx.rng, spots);
  if (!prop(ctx, p, id) || !surface) return;
  const beside = near(ctx, p, 1);
  if (beside.length > 0) spill(ctx, pick(ctx.rng, beside), size, surface);
}

/** Open the room to space: knock out a stretch of hull on an outer edge. */
function breach(ctx: DressContext): void {
  const map = ctx.map;
  const candidates: { p: Vec; d: Vec }[] = [];
  for (const p of ctx.edge) {
    for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      const wall = { x: p.x + d.x, y: p.y + d.y };
      const beyond = { x: p.x + d.x * 2, y: p.y + d.y * 2 };
      if (getTile(map, wall) === 'wall' && getTile(map, beyond) === 'void' && getTile(map, { x: p.x + d.x * 3, y: p.y + d.y * 3 }) === 'void') {
        candidates.push({ p, d });
      }
    }
  }
  if (candidates.length === 0) return;
  const { p, d } = pick(ctx.rng, candidates);
  const side = { x: d.y, y: d.x };
  const len = nextInt(ctx.rng, 2, 3);
  for (let i = 0; i < len; i++) {
    const at = { x: p.x + side.x * i, y: p.y + side.y * i };
    if (getTile(map, at) !== 'floor' || map.props[vecKey(at)]) continue;
    const wall = { x: at.x + d.x, y: at.y + d.y };
    if (getTile(map, wall) !== 'wall') continue;
    put(ctx, at, 'void');
    ctx.changes.push({ p: wall, tile: 'wall' });
    setTile(map, wall, 'void');
  }
}

const THEMES: Record<RoomTheme, (ctx: DressContext) => void> = {
  airlock: (ctx) => {
    if (chance(ctx.rng, 0.6)) crateLine(ctx);
  },
  cargo: (ctx) => {
    for (let i = 0, n = nextInt(ctx.rng, 2, 4); i < n; i++) crateLine(ctx);
    if (chance(ctx.rng, 0.5)) propWithSpill(ctx, 'fuel_cell', chance(ctx.rng, 0.5) ? 'oil' : null, 4);
  },
  fuel_depot: (ctx) => {
    for (let i = 0, n = nextInt(ctx.rng, 2, 3); i < n; i++) propWithSpill(ctx, 'fuel_cell', 'oil', nextInt(ctx.rng, 4, 7));
    if (chance(ctx.rng, 0.6)) propWithSpill(ctx, 'fuel_pump', null, 0);
    crateLine(ctx);
  },
  reactor: (ctx) => {
    platformPatch(ctx, { x: ctx.center.x - 1, y: ctx.center.y - 1 }, 3, 3);
    for (let i = 0, n = nextInt(ctx.rng, 2, 3); i < n; i++) propWithSpill(ctx, 'power_node', 'coolant', nextInt(ctx.rng, 3, 5));
    if (chance(ctx.rng, 0.6)) propWithSpill(ctx, 'coolant_valve', null, 0);
    else propWithSpill(ctx, 'coolant_tank', 'coolant', 3);
  },
  hydroponics: (ctx) => {
    for (let i = 0, n = nextInt(ctx.rng, 2, 3); i < n; i++) crateLine(ctx);
    propWithSpill(ctx, 'toxic_vat', 'toxic', 3);
    if (chance(ctx.rng, 0.5)) propWithSpill(ctx, 'coolant_tank', 'coolant', 3);
  },
  breached: (ctx) => {
    breach(ctx);
    if (chance(ctx.rng, 0.5)) breach(ctx);
    crateLine(ctx);
    if (chance(ctx.rng, 0.5)) propWithSpill(ctx, 'fuel_cell', null, 0);
  },
  medbay: (ctx) => {
    for (let i = 0, n = nextInt(ctx.rng, 2, 3); i < n; i++) crateLine(ctx);
    propWithSpill(ctx, 'coolant_tank', 'coolant', 3);
  },
  barracks: (ctx) => {
    for (let i = 0, n = nextInt(ctx.rng, 2, 4); i < n; i++) crateLine(ctx);
    const corners = freeInterior(ctx);
    if (corners.length > 0) platformPatch(ctx, pick(ctx.rng, corners), 2, 2);
    if (chance(ctx.rng, 0.5)) propWithSpill(ctx, 'fuel_cell', null, 0);
  },
  chapel: (ctx) => {
    platformPatch(ctx, { x: ctx.center.x - 1, y: ctx.center.y - 1 }, 3, 2);
    for (let i = 0, n = nextInt(ctx.rng, 2, 4); i < n; i++) pillar(ctx);
    const spots = freeInterior(ctx);
    if (spots.length > 0) spill(ctx, pick(ctx.rng, spots), 2, 'fire');
  },
  hive: (ctx) => {
    for (let i = 0, n = nextInt(ctx.rng, 1, 3); i < n; i++) pillar(ctx);
    for (let i = 0, n = nextInt(ctx.rng, 1, 2); i < n; i++) {
      const spots = freeInterior(ctx);
      if (spots.length > 0) spill(ctx, pick(ctx.rng, spots), nextInt(ctx.rng, 3, 5), 'toxic');
    }
    if (chance(ctx.rng, 0.4)) propWithSpill(ctx, 'toxic_vat', null, 0);
  },
  foundry: (ctx) => {
    const spots = freeInterior(ctx);
    if (spots.length > 0) platformPatch(ctx, pick(ctx.rng, spots), 3, 2);
    propWithSpill(ctx, 'power_node', 'coolant', 3);
    propWithSpill(ctx, 'fuel_cell', 'oil', 4);
    const fire = freeInterior(ctx);
    if (fire.length > 0) spill(ctx, pick(ctx.rng, fire), 2, 'fire');
  },
  bridge: (ctx) => {
    platformPatch(ctx, { x: ctx.center.x - 2, y: ctx.center.y - 1 }, 4, 2);
    crateLine(ctx);
    crateLine(ctx);
    propWithSpill(ctx, 'power_node', null, 0);
  },
  // M5: a Company armoury (cover lines, a firing step, ammo that cooks off), a Lattice
  // crystal hall (crystal pillars, humming crystals that shatter), a cryo vault (sleeper
  // pods that freeze, coolant underfoot).
  armory: (ctx) => {
    for (let i = 0, n = nextInt(ctx.rng, 2, 3); i < n; i++) crateLine(ctx);
    const spots = freeInterior(ctx);
    if (spots.length > 0) platformPatch(ctx, pick(ctx.rng, spots), 3, 1);
    for (let i = 0, n = nextInt(ctx.rng, 2, 3); i < n; i++) propWithSpill(ctx, 'ammo_crate', null, 0);
    if (chance(ctx.rng, 0.4)) propWithSpill(ctx, 'fuel_cell', 'oil', 3);
  },
  crystal: (ctx) => {
    for (let i = 0, n = nextInt(ctx.rng, 2, 4); i < n; i++) pillar(ctx);
    platformPatch(ctx, { x: ctx.center.x - 1, y: ctx.center.y - 1 }, 3, 3);
    for (let i = 0, n = nextInt(ctx.rng, 2, 3); i < n; i++) propWithSpill(ctx, 'resonance_crystal', null, 0);
    if (chance(ctx.rng, 0.4)) propWithSpill(ctx, 'power_node', 'coolant', 3);
  },
  cryo: (ctx) => {
    crateLine(ctx);
    for (let i = 0, n = nextInt(ctx.rng, 2, 3); i < n; i++) propWithSpill(ctx, 'cryo_pod', null, 0);
    propWithSpill(ctx, 'coolant_tank', 'coolant', nextInt(ctx.rng, 3, 5));
    if (chance(ctx.rng, 0.5)) propWithSpill(ctx, 'power_node', null, 0);
  },
};

// ---------------------------------------------------------------------------
// Generation
// ---------------------------------------------------------------------------

function reachable(map: GridMap, from: Vec): Set<string> {
  return new Set(floodFill(map, from, { budget: Infinity }).keys());
}

function allWalkable(map: GridMap): Vec[] {
  const out: Vec[] = [];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (isWalkable(map, { x, y })) out.push({ x, y });
  return out;
}

function tryGenerate(recipe: SiteRecipe, contract: ContractDef, attempt: number): Site | null {
  const rng = createRng(recipe.seed * 31 + attempt);
  const { width, height } = siteSize(recipe.rooms);
  const plans = placeRooms(rng, recipe.rooms, width, height, recipe.piece);
  if (plans.length < recipe.rooms) return null;

  // Floor: rooms, then corridors between room centres.
  const floor = new Set<string>();
  const zone = new Array<number>(width * height).fill(-1);
  plans.forEach((plan, i) => {
    for (const p of roomTiles(plan)) {
      floor.add(vecKey(p));
      zone[p.y * width + p.x] = i;
    }
  });
  for (const e of connections(rng, plans)) carveCorridor(rng, floor, plans[e.a]!.center, plans[e.b]!.center, width, height);
  // Ring cores stay solid even where a corridor ran through them.
  for (const plan of plans) for (const p of ringCore(plan)) floor.delete(vecKey(p));

  const map = createMap(width, height, 'void');
  for (const key of floor) {
    const [x, y] = key.split(',').map(Number) as [number, number];
    setTile(map, { x, y }, 'floor');
  }
  // Hull: every non-floor tile touching floor becomes wall; the rest is open space.
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (floor.has(`${x},${y}`)) continue;
      if (DIRS8.some((d) => floor.has(`${x + d.x},${y + d.y}`))) setTile(map, { x, y }, 'wall');
    }
  }
  for (let i = 0; i < zone.length; i++) {
    if (zone[i]! >= 0 && map.tiles[i] !== 'floor') zone[i] = -1;
  }
  // Set pieces win over anything the corridors carved through them.
  plans.forEach((plan, room) => {
    if (plan.piece) stampPiece(map, zone, plan, room);
  });

  // The airlock: the room's floor tile farthest from the other rooms' centres.
  const airlockTiles = roomTiles(plans[0]!).filter((p) => getTile(map, p) === 'floor');
  const others = plans.slice(1).map((p) => p.center);
  const airlock = airlockTiles.reduce((best, p) => {
    const score = Math.min(...others.map((c) => octile(c, p)));
    const bestScore = Math.min(...others.map((c) => octile(c, best)));
    return score > bestScore ? p : best;
  }, airlockTiles[0]!);

  // Rank rooms by walking distance from the airlock.
  const field = floodFill(map, airlock, { budget: Infinity });
  const distOf = (plan: RoomPlan) => {
    const tiles = roomTiles(plan).filter((p) => field.has(vecKey(p)));
    if (tiles.length === 0) return Infinity;
    return Math.min(...tiles.map((p) => field.get(vecKey(p))!.cost));
  };
  const dists = plans.map(distOf);
  if (dists.some((d) => d === Infinity)) return null;
  const order = plans
    .map((_, i) => i)
    .filter((i) => i !== 0)
    .sort((a, b) => dists[a]! - dists[b]! || a - b);
  order.unshift(0);
  const rankOf = new Map(order.map((room, rank) => [room, rank]));
  // The set piece must be the target room.
  const pieceRoom = plans.findIndex((p) => p.piece);
  if (pieceRoom >= 0 && order[order.length - 1] !== pieceRoom) return null;

  // Themes: the airlock, the target (farthest) room, and the recipe's list in between.
  const themeOf = (room: number): RoomTheme => {
    const piece = plans[room]!.piece;
    if (piece) return getSetPiece(piece.id).theme;
    const rank = rankOf.get(room)!;
    if (rank === 0) return 'airlock';
    if (rank === order.length - 1) return recipe.target;
    return recipe.themes[(rank - 1) % recipe.themes.length]!;
  };
  const rooms: SiteRoom[] = plans.map((plan, i) => ({
    id: i,
    shape: plan.shape,
    theme: themeOf(i),
    center: plan.center,
    rank: rankOf.get(i)!,
    ...(plan.piece ? { piece: plan.piece.id } : {}),
  }));

  // Doorways: room tiles that touch floor outside the room.
  const isRoomTile = (p: Vec, room: number) => zone[p.y * width + p.x] === room;
  const doorways = new Set<string>();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const room = zone[y * width + x]!;
      if (room < 0) continue;
      for (const d of DIRS8) {
        const q = { x: x + d.x, y: y + d.y };
        if (getTile(map, q) === 'floor' && !isRoomTile(q, room)) doorways.add(`${x},${y}`);
      }
    }
  }

  // Keep a tile of clearance around every doorway.
  const nearDoor = new Set<string>();
  for (const key of doorways) {
    const [x, y] = key.split(',').map(Number) as [number, number];
    nearDoor.add(key);
    for (const d of DIRS8) nearDoor.add(`${x + d.x},${y + d.y}`);
  }

  // Dress rooms; undo a room's dressing if it cut anything off.
  for (const room of rooms) {
    if (room.piece) continue;
    const tiles: Vec[] = [];
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (zone[y * width + x] === room.id) tiles.push({ x, y });
    const interior = tiles.filter((p) => DIRS8.every((d) => isRoomTile({ x: p.x + d.x, y: p.y + d.y }, room.id)) && !nearDoor.has(vecKey(p)));
    const edge = tiles.filter((p) => DIRS8.some((d) => getTile(map, { x: p.x + d.x, y: p.y + d.y }) === 'wall'));
    const before = { props: { ...map.props }, surfaces: { ...map.surfaces } };
    const ctx: DressContext = { rng, map, room: room.id, center: room.center, interior, edge, changes: [] };
    THEMES[room.theme](ctx);
    const walkable = allWalkable(map);
    const reach = reachable(map, airlock);
    if (walkable.some((p) => !reach.has(vecKey(p)))) {
      for (const change of [...ctx.changes].reverse()) setTile(map, change.p, change.tile);
      map.props = before.props;
      map.surfaces = before.surfaces;
    }
  }

  const piecePlan = pieceRoom >= 0 ? plans[pieceRoom]! : null;
  const placed = populate({
    contract,
    map,
    zone,
    rooms,
    airlock,
    start: airlock,
    guardMarks: piecePlan ? piecePlan.piece!.parsed.guards.map((c) => pieceAt(piecePlan, c)) : [],
    objectiveMarks: piecePlan ? piecePlan.piece!.parsed.objectives.map((c) => pieceAt(piecePlan, c)) : [],
  });
  if (!placed) return null;
  const { groups, objectives, spawn, taken, freeTiles, byRank } = placed;

  placeDoors(map, zone, rooms, new Set(spawn.slice(0, 6).map(vecKey)), createRng(recipe.seed * 131 + 7));

  // Supply caches in side rooms (their own RNG stream, so nothing else moves).
  const cacheRng = createRng(recipe.seed * 977 + 3);
  const caches: Site['caches'] = [];
  for (const p of spawn.slice(0, 6)) taken.add(vecKey(p));
  const sideRooms = byRank.slice(1, -1);
  const wanted = Math.min(sideRooms.length, 1 + Math.floor(recipe.rooms / 4));
  for (const room of shuffle(cacheRng, sideRooms).slice(0, wanted)) {
    const spots = freeTiles(room.id).filter((p) => !map.doors?.[vecKey(p)]);
    if (spots.length === 0) continue;
    const pos = pick(cacheRng, spots);
    taken.add(vecKey(pos));
    caches.push({ pos, item: pick(cacheRng, CACHE_ITEMS), count: nextInt(cacheRng, 1, 2) });
  }
  return crop({ map, rooms, zone, airlock, spawn, groups, objectives, caches });
}

interface PopulateInput {
  contract: ContractDef;
  map: GridMap;
  zone: number[];
  rooms: SiteRoom[];
  airlock: Vec;
  /** Where the crew starts: the airlock, unless a hand-made layout says otherwise. */
  start: Vec;
  /** Hand-made guard spots, in order, for groups marked `piece`. */
  guardMarks: Vec[];
  /** Hand-made objective spots, in order, for objectives marked `piece`. */
  objectiveMarks: Vec[];
}

interface Populated {
  groups: SiteGroup[];
  objectives: SiteObjective[];
  spawn: Vec[];
  taken: Set<string>;
  freeTiles: (room: number) => Vec[];
  byRank: SiteRoom[];
}

/**
 * Place the contract's groups and objectives by room rank (or on hand-made marks), find
 * the crew's start tiles, check nobody can see them, and give patrols their beats. Uses
 * no randomness, so generated sites stay as they were when hand-made layouts came in.
 */
function populate(input: PopulateInput): Populated | null {
  const { contract, map, zone, rooms, airlock, start } = input;
  const { width, height } = map;
  const guardMarks = [...input.guardMarks];
  const objectiveMarks = [...input.objectiveMarks];
  const byRank = [...rooms].sort((a, b) => a.rank - b.rank);
  const roomAt = (at: number) => {
    const n = byRank.length - 1;
    const rank = Math.max(1, Math.min(n, Math.round(at * (n - 1)) + 1));
    return byRank[rank]!;
  };
  const roomOf = (p: Vec) => rooms[zone[p.y * width + p.x]!]!;
  const taken = new Set<string>([vecKey(airlock), vecKey(start)]);
  // Hand-made marks are kept for the groups and objectives that ask for them.
  for (const p of [...guardMarks, ...objectiveMarks]) taken.add(vecKey(p));
  const freeTiles = (room: number) => {
    const out: Vec[] = [];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = { x, y };
        if (zone[y * width + x] !== room || !isWalkable(map, p) || taken.has(vecKey(p))) continue;
        const surface = map.surfaces[vecKey(p)]?.surface;
        if (surface === 'fire' || surface === 'toxic') continue;
        out.push(p);
      }
    }
    return out;
  };

  const groups: SiteGroup[] = [];
  contract.groups.forEach((g, i) => {
    if (g.piece && input.guardMarks.length === 0) throw new Error(`${contract.id}: group ${i} stands on hand-made marks, but the site has none`);
    const room = g.piece ? roomOf(guardMarks[0] ?? input.guardMarks[0]!) : roomAt(g.at);
    const spots = freeTiles(room.id).sort((a, b) => octile(a, room.center) - octile(b, room.center));
    const members: SiteGroupMember[] = [];
    for (const m of g.members) {
      const def: GroupMember = typeof m === 'string' ? { template: m } : m;
      getEnemy(def.template);
      const mark = g.piece ? guardMarks.shift() : undefined;
      if (mark) {
        members.push({ ...def, pos: mark });
        continue;
      }
      // Spread out a little: skip tiles next to someone already placed.
      const spot = spots.find((p) => !members.some((o) => Math.max(Math.abs(o.pos.x - p.x), Math.abs(o.pos.y - p.y)) <= 1)) ?? spots[0];
      if (!spot) return;
      spots.splice(spots.indexOf(spot), 1);
      taken.add(vecKey(spot));
      members.push({ ...def, pos: spot });
    }
    groups.push({ id: i, room: room.id, members });
  });
  if (groups.length !== contract.groups.length || groups.some((g, i) => g.members.length !== contract.groups[i]!.members.length)) return null;

  const objectives: SiteObjective[] = [];
  for (const o of contract.objectives) {
    if (o.kind === 'hunt') {
      objectives.push({ id: o.id, pos: null, room: null });
      continue;
    }
    if (o.piece && input.objectiveMarks.length === 0) throw new Error(`${contract.id}: objective ${o.id} lies on a hand-made mark, but the site has none`);
    const mark = o.piece ? objectiveMarks.shift() : undefined;
    const room = o.piece ? roomOf(mark ?? input.objectiveMarks[0]!) : roomAt(o.at);
    // Items sit away from the room centre (where the guards stand).
    const spots = freeTiles(room.id).sort((a, b) => octile(b, room.center) - octile(a, room.center));
    const spot = mark ?? spots[Math.min(spots.length - 1, 2)];
    if (!spot) return null;
    taken.add(vecKey(spot));
    objectives.push({ id: o.id, pos: spot, room: room.id });
  }

  // The crew starts on and around the start tile.
  const startField = floodFill(map, start, { budget: 6 });
  const spawn = [...startField.values()]
    .filter((n) => !taken.has(vecKey(n.pos)))
    .sort((a, b) => a.cost - b.cost)
    .map((n) => n.pos);
  if (spawn.length < 6) return null;
  // Nobody may see the start: the crew always starts unseen.
  const startArea = [start, ...spawn.slice(0, 6)];
  for (const g of groups) {
    for (const m of g.members) {
      if (startArea.some((p) => octile(p, m.pos) <= SITE_SIGHT_MARGIN && hasLineOfSight(map, p, m.pos))) return null;
    }
  }

  // Patrols walk to the nearest room no other group holds (never the airlock's or the
  // start's room) and back. A beat stops short of other groups: a patrol must not drag
  // its neighbours into every fight (JOIN_RADIUS), so it turns before it gets within reach.
  const held = new Set(groups.map((g) => g.room));
  const startRoom = zone[start.y * width + start.x]!;
  for (const g of groups) {
    if (!contract.groups[g.id]!.patrol) continue;
    const home = rooms[g.room]!;
    const dest = byRank.filter((r) => r.rank >= 1 && !held.has(r.id) && r.id !== startRoom).sort((a, b) => octile(a.center, home.center) - octile(b.center, home.center))[0];
    if (!dest) continue;
    const others = groups.filter((o) => o.id !== g.id).flatMap((o) => o.members.map((m) => m.pos));
    const tooClose = (p: Vec) => others.some((o) => octile(o, p) <= PATROL_CLEARANCE);
    const ends = freeTiles(dest.id).sort((a, b) => octile(a, dest.center) - octile(b, dest.center));
    const routes: Vec[][] = [];
    for (const m of g.members) {
      const end = ends.shift();
      const path = end ? (pathTo(floodFill(map, m.pos, { budget: Infinity }), end) ?? []) : [];
      const cut = path.findIndex(tooClose);
      const beat = cut >= 0 ? path.slice(0, cut) : path;
      routes.push(beat.length >= 3 ? [m.pos, ...beat] : [m.pos]);
    }
    if (routes.some((r) => r.length > 1)) g.routes = routes;
  }
  return { groups, objectives, spawn, taken, freeTiles, byRank };
}

/** How close (octile) a patrol's beat may come to another group: past the fight join radius. */
const PATROL_CLEARANCE = 8;

/** Stamp a set piece's tiles, props, surfaces and doors; its walkable cells join the room. */
function stampPiece(map: GridMap, zone: number[], plan: RoomPlan, room: number): void {
  const parsed = plan.piece!.parsed;
  for (let y = 0; y < parsed.height; y++) {
    for (let x = 0; x < parsed.width; x++) {
      const p = pieceAt(plan, { x, y });
      const tile = parsed.tiles[y * parsed.width + x]!;
      setTile(map, p, tile);
      zone[p.y * map.width + p.x] = tile === 'wall' || tile === 'void' ? -1 : room;
    }
  }
  for (const s of parsed.surfaces) map.surfaces[vecKey(pieceAt(plan, s))] = { surface: s.surface, turnsLeft: null };
  for (const d of parsed.doors) (map.doors ??= {})[vecKey(pieceAt(plan, d))] = { open: false };
  for (const pr of parsed.props) placeProp(map, pieceAt(plan, pr), pr.prop);
}

/**
 * Bulkhead doors where a straight two-wide corridor meets a room (not the airlock room):
 * both corridor tiles touching the room, walled at either end. A closed door blocks sight,
 * so you cannot see into a room until someone opens it. Uses its own RNG stream so adding
 * doors left every site's layout as it was.
 */
function placeDoors(map: GridMap, zone: number[], rooms: SiteRoom[], keepClear: Set<string>, rng: RngState): void {
  const { width } = map;
  const zoneAt = (p: Vec) => (p.x < 0 || p.y < 0 || p.x >= width || p.y >= map.height ? -2 : zone[p.y * width + p.x]!);
  const doors: Record<string, { open: boolean }> = {};
  for (const room of rooms) {
    if (room.rank === 0) continue;
    // Corridor floor touching this room.
    const mouth = new Set<string>();
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < width; x++) {
        const p = { x, y };
        if (zone[y * width + x] !== -1 || getTile(map, p) !== 'floor') continue;
        if (DIRS8.some((d) => zoneAt({ x: x + d.x, y: y + d.y }) === room.id)) mouth.add(vecKey(p));
      }
    }
    // Split into openings (8-connected) and keep the clean two-tile ones.
    const seen = new Set<string>();
    for (const key of [...mouth].sort()) {
      if (seen.has(key)) continue;
      const comp: Vec[] = [];
      const stack = [key];
      seen.add(key);
      while (stack.length) {
        const k = stack.pop()!;
        const [x, y] = k.split(',').map(Number) as [number, number];
        comp.push({ x, y });
        for (const d of DIRS8) {
          const n = `${x + d.x},${y + d.y}`;
          if (mouth.has(n) && !seen.has(n)) {
            seen.add(n);
            stack.push(n);
          }
        }
      }
      if (comp.length !== 2) continue;
      const [a, b] = comp.sort((p, q) => p.x - q.x || p.y - q.y) as [Vec, Vec];
      const across = a.y === b.y && b.x === a.x + 1 ? { x: 1, y: 0 } : a.x === b.x && b.y === a.y + 1 ? { x: 0, y: 1 } : null;
      if (!across) continue;
      const before = { x: a.x - across.x, y: a.y - across.y };
      const after = { x: b.x + across.x, y: b.y + across.y };
      if (getTile(map, before) !== 'wall' || getTile(map, after) !== 'wall') continue;
      if (comp.some((p) => keepClear.has(vecKey(p)) || map.props[vecKey(p)])) continue;
      if (!chance(rng, 0.75)) continue;
      for (const p of comp) doors[vecKey(p)] = { open: false };
    }
  }
  if (Object.keys(doors).length > 0) map.doors = { ...map.doors, ...doors };
}

/** Trim empty space around the hull (keeping a border of stars). */
function crop(site: Site): Site {
  const { map } = site;
  let x0 = map.width;
  let y0 = map.height;
  let x1 = 0;
  let y1 = 0;
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (map.tiles[y * map.width + x] === 'void') continue;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  const pad = 2;
  x0 = Math.max(0, x0 - pad);
  y0 = Math.max(0, y0 - pad);
  x1 = Math.min(map.width - 1, x1 + pad);
  y1 = Math.min(map.height - 1, y1 + pad);
  const width = x1 - x0 + 1;
  const height = y1 - y0 + 1;
  const shift = (p: Vec): Vec => ({ x: p.x - x0, y: p.y - y0 });
  const shiftKeys = <T>(rec: Record<string, T>): Record<string, T> => {
    const out: Record<string, T> = {};
    for (const [key, value] of Object.entries(rec)) {
      const [x, y] = key.split(',').map(Number) as [number, number];
      out[`${x - x0},${y - y0}`] = value;
    }
    return out;
  };
  const tiles: TileKind[] = [];
  const zone: number[] = [];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      tiles.push(map.tiles[y * map.width + x]!);
      zone.push(site.zone[y * map.width + x]!);
    }
  }
  return {
    map: { width, height, tiles, surfaces: shiftKeys(map.surfaces), props: shiftKeys(map.props), ...(map.doors ? { doors: shiftKeys(map.doors) } : {}) },
    rooms: site.rooms.map((r) => ({ ...r, center: shift(r.center) })),
    zone,
    airlock: shift(site.airlock),
    spawn: site.spawn.map(shift),
    groups: site.groups.map((g) => ({
      ...g,
      members: g.members.map((m) => ({ ...m, pos: shift(m.pos) })),
      ...(g.routes ? { routes: g.routes.map((r) => r.map(shift)) } : {}),
    })),
    objectives: site.objectives.map((o) => ({ ...o, pos: o.pos ? shift(o.pos) : null })),
    caches: site.caches.map((c) => ({ ...c, pos: shift(c.pos) })),
    ...(site.marks ? { marks: site.marks.map(shift) } : {}),
  };
}

// ---------------------------------------------------------------------------
// Hand-made sites
// ---------------------------------------------------------------------------

/** Open space around a hand-made site's hull. */
const LAYOUT_PAD = 2;

/**
 * A whole site drawn by hand (content/sites.ts). Rooms are the floor between walls, doors
 * and corridors; they are ranked by walking distance from the airlock like generated ones.
 * Throws when the drawing breaks a rule (wrong room count, a guard who can see the start),
 * so a bad layout fails the content tests rather than a game.
 */
function layoutSite(contract: ContractDef): Site {
  const def = getSiteLayout(contract.site.layout!);
  const parsed = parseSetPiece({ id: def.id, rows: def.rows });
  const width = parsed.width + LAYOUT_PAD * 2;
  const height = parsed.height + LAYOUT_PAD * 2;
  const at = (c: { x: number; y: number }): Vec => ({ x: c.x + LAYOUT_PAD, y: c.y + LAYOUT_PAD });
  const map = createMap(width, height, 'void');
  for (let y = 0; y < parsed.height; y++) for (let x = 0; x < parsed.width; x++) setTile(map, at({ x, y }), parsed.tiles[y * parsed.width + x]!);
  for (const s of parsed.surfaces) map.surfaces[vecKey(at(s))] = { surface: s.surface, turnsLeft: null };
  for (const d of parsed.doors) (map.doors ??= {})[vecKey(at(d))] = { open: false };
  for (const pr of parsed.props) placeProp(map, at(pr), pr.prop);
  const start = parsed.starts[0];
  if (!start || parsed.starts.length > 1) throw new Error(`Site layout ${def.id}: needs exactly one start (@)`);
  const startPos = at(start);
  const airlock = parsed.exits[0] ? at(parsed.exits[0]) : startPos;

  // Rooms: 4-connected floor that is not a corridor or a door.
  const notRoom = new Set([...parsed.corridors, ...parsed.doors].map((c) => vecKey(at(c))));
  const inRoom = (p: Vec) => {
    const t = getTile(map, p);
    return t !== 'wall' && t !== 'void' && !notRoom.has(vecKey(p));
  };
  const zone = new Array<number>(width * height).fill(-1);
  const members: Vec[][] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = { x, y };
      if (zone[y * width + x] !== -1 || !inRoom(p)) continue;
      const id = members.length;
      const tiles: Vec[] = [];
      const stack = [p];
      zone[y * width + x] = id;
      while (stack.length) {
        const q = stack.pop()!;
        tiles.push(q);
        for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
          const n = { x: q.x + d.x, y: q.y + d.y };
          if (n.x < 0 || n.y < 0 || n.x >= width || n.y >= height || zone[n.y * width + n.x] !== -1 || !inRoom(n)) continue;
          zone[n.y * width + n.x] = id;
          stack.push(n);
        }
      }
      members.push(tiles);
    }
  }
  if (members.length !== contract.site.rooms) throw new Error(`${contract.id}: layout ${def.id} has ${members.length} rooms, the recipe says ${contract.site.rooms}`);

  const field = floodFill(map, airlock, { budget: Infinity });
  const dists = members.map((tiles) => Math.min(...tiles.map((p) => field.get(vecKey(p))?.cost ?? Infinity)));
  if (dists.some((d) => d === Infinity)) throw new Error(`Site layout ${def.id}: a room cannot be reached`);
  const order = members.map((_, i) => i).sort((a, b) => dists[a]! - dists[b]! || a - b);
  const themes: RoomTheme[] = contract.site.themes.length > 0 ? ['airlock', ...contract.site.themes] : def.themes;
  const rooms: SiteRoom[] = members.map((tiles, i) => {
    const rank = order.indexOf(i);
    const cx = tiles.reduce((n, p) => n + p.x, 0) / tiles.length;
    const cy = tiles.reduce((n, p) => n + p.y, 0) / tiles.length;
    const center = tiles.reduce((best, p) => (octile(p, { x: cx, y: cy }) < octile(best, { x: cx, y: cy }) ? p : best), tiles[0]!);
    return { id: i, shape: 'rect', theme: themes[Math.min(rank, themes.length - 1)]!, center, rank };
  });

  // Marks that come in order are ordered by walking distance from the start.
  const fromStart = floodFill(map, startPos, { budget: Infinity });
  const byDistance = (cells: { x: number; y: number }[]) =>
    cells.map(at).sort((a, b) => (fromStart.get(vecKey(a))?.cost ?? Infinity) - (fromStart.get(vecKey(b))?.cost ?? Infinity) || a.y - b.y || a.x - b.x);
  const placed = populate({ contract, map, zone, rooms, airlock, start: startPos, guardMarks: parsed.guards.map(at), objectiveMarks: byDistance(parsed.objectives) });
  if (!placed) throw new Error(`${contract.id}: layout ${def.id} does not work (a guard sees the start, or the start is too cramped)`);
  const { groups, objectives, spawn } = placed;
  const cachePos = byDistance(parsed.caches);
  if (cachePos.length !== (def.caches?.length ?? 0)) throw new Error(`Site layout ${def.id}: ${cachePos.length} caches drawn, ${def.caches?.length ?? 0} filled`);
  const caches = cachePos.map((pos, i) => ({ pos, ...def.caches![i]! }));
  return crop({ map, rooms, zone, airlock, spawn, groups, objectives, caches, marks: byDistance(parsed.marks) });
}

/** Generate the site for a contract. Deterministic: same contract, same site. */
export function generateSite(contract: ContractDef): Site {
  if (contract.site.layout) return layoutSite(contract);
  for (let attempt = 0; attempt < 40; attempt++) {
    const site = tryGenerate(contract.site, contract, attempt);
    if (site) return site;
  }
  throw new Error(`Could not generate a site for ${contract.id}`);
}
