/**
 * Procedural room art, rendered once per fight into a background canvas: plated
 * floors, 3/4-view walls with lights and vents, raised platforms with hazard-striped
 * faces, and torn hull breaches (transparent: the starfield is drawn underneath).
 * Each faction's deck gets its own palette and decals.
 */
import { currentSetting, getTile, type EnemyFaction, type GridMap, type TileKind, type Vec } from '../../core';
import { BIOME_THEMES, biomeFloor, biomeFor, biomePlatform, biomeWallFace, biomeWallTop, drawBiomeVoid, type Biome } from './biomes';
import { FANTASY_ROOM_FLOORS, FANTASY_THEMES } from './fantasy';
import { drawScifiVoidTint, SCIFI_BIOME_THEMES, scifiFloor, scifiWallFace, scifiWallTop } from './scifiBiomes';
import { canvas, ctx2d, hash2, shade } from './pixels';

export const TILE = 16;
/** Pixels a platform surface (and anything standing on it) is raised by. */
export const PLATFORM_LIFT = 3;

export interface Theme {
  floor: string;
  wallTop: string;
  wallFace: string;
  platform: string;
  accent: string;
  /** Static light colour from wall fixtures. */
  light: string;
  decal: string;
  ambient: string;
  /** Which place the site is drawn as (biomes.ts, scifiBiomes.ts). */
  biome?: Biome;
}

export const THEMES: Record<EnemyFaction, Theme> = {
  scavengers: { floor: '#333744', wallTop: '#0f1116', wallFace: '#4b463f', platform: '#4b4f5c', accent: '#e0a030', light: '#ffb347', decal: '#6a3a1a', ambient: 'rgba(10,8,6,0.35)' },
  synthetics: { floor: '#2d3748', wallTop: '#0c1119', wallFace: '#3e4e68', platform: '#445774', accent: '#4fd8ff', light: '#7fe4ff', decal: '#2a5a70', ambient: 'rgba(4,8,16,0.32)' },
  xenos: { floor: '#2e2d3c', wallTop: '#0e0c14', wallFace: '#3a3349', platform: '#464258', accent: '#b6ff4a', light: '#c6ff7a', decal: '#4a2a5a', ambient: 'rgba(8,4,14,0.39)' },
  cult: { floor: '#332b34', wallTop: '#100b0f', wallFace: '#4b333f', platform: '#503f52', accent: '#ff5a5a', light: '#ff7a6a', decal: '#6e2234', ambient: 'rgba(14,4,8,0.39)' },
  hollow: { floor: '#292b37', wallTop: '#07080c', wallFace: '#383a4e', platform: '#3f435e', accent: '#9a8cff', light: '#c0b4ff', decal: '#2a2050', ambient: 'rgba(6,4,16,0.42)' },
  ironmark: { floor: '#32373f', wallTop: '#0d0f12', wallFace: '#49525e', platform: '#4e5868', accent: '#ffd23a', light: '#ffe58a', decal: '#4a4020', ambient: 'rgba(6,8,10,0.35)' },
  lattice: { floor: '#2b3234', wallTop: '#0a0d0e', wallFace: '#3a4b4e', platform: '#445a5c', accent: '#7fe0e8', light: '#ffe9a8', decal: '#3a5a50', ambient: 'rgba(4,10,10,0.35)' },
};

export interface StaticLight {
  x: number;
  y: number;
  radius: number;
  color: string;
}

export interface RoomArt {
  background: HTMLCanvasElement;
  lights: StaticLight[];
}

const kindAt = (map: GridMap, x: number, y: number): TileKind => getTile(map, { x, y });
const isWall = (map: GridMap, x: number, y: number) => kindAt(map, x, y) === 'wall';

/** `floorAt` may tint a tile's floor (rooms on a site each get their own look). */
export function renderRoom(map: GridMap, theme: Theme, seed = 0, floorAt?: (x: number, y: number) => string | undefined): RoomArt {
  const c = canvas(map.width * TILE, map.height * TILE);
  const ctx = ctx2d(c);
  const lights: StaticLight[] = [];
  const px = (x: number, y: number, color: string, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  const fantasy = currentSetting() === 'fantasy';
  const biome: Biome = theme.biome ?? 'castle';

  /** Fantasy: flagstones of two or three slabs, mortar between, a little moss and straw. */
  const flagstone = (tx: number, ty: number, base: string) => {
    const X = tx * TILE;
    const Y = ty * TILE;
    const mortar = shade(base, 0.45);
    px(X, Y, mortar, TILE, TILE);
    const split = 5 + Math.floor(hash2(tx, ty, seed + 2) * 6);
    const slabs: [number, number, number, number][] =
      hash2(tx, ty, seed + 4) < 0.5
        ? [[0, 0, TILE, split], [0, split + 1, TILE, TILE - split - 1]]
        : [[0, 0, split, TILE], [split + 1, 0, TILE - split - 1, TILE]];
    slabs.forEach(([sx, sy, w, h], i) => {
      const tone = shade(base, 0.86 + hash2(tx * 3 + i, ty, seed + 1) * 0.28);
      px(X + sx, Y + sy, tone, w - 1, h - 1);
      px(X + sx, Y + sy, shade(tone, 1.22), w - 1, 1);
      px(X + sx, Y + sy, shade(tone, 1.1), 1, h - 1);
      px(X + sx, Y + sy + h - 2, shade(tone, 0.78), w - 1, 1);
      for (let k = 0; k < 2; k++) {
        if (hash2(tx, ty, seed + 50 + i * 4 + k) < 0.5) px(X + sx + 1 + Math.floor(hash2(tx, ty, seed + 60 + k) * (w - 3)), Y + sy + 1 + Math.floor(hash2(tx, ty, seed + 70 + k) * (h - 3)), shade(tone, 0.82));
      }
    });
    const r = hash2(tx, ty, seed + 40);
    if (r < 0.05) {
      // Moss in the cracks.
      for (let i = 0; i < 5; i++) px(X + Math.floor(hash2(tx, ty, seed + 43 + i) * 14), Y + Math.floor(hash2(tx, ty, seed + 48 + i) * 14), '#4a5a2a', 2, 1);
    } else if (r < 0.09) {
      // Loose straw.
      for (let i = 0; i < 4; i++) px(X + 2 + Math.floor(hash2(tx, ty, seed + 53 + i) * 10), Y + 3 + i * 3, '#a8884a', 3, 1);
    } else if (r < 0.12) {
      px(X + 4, Y + 5, theme.decal, 5, 3);
      px(X + 6, Y + 8, theme.decal, 3, 2);
    }
  };

  const floor = (tx: number, ty: number, base: string) => {
    if (fantasy) return biome === 'castle' ? flagstone(tx, ty, base) : biomeFloor(px, biome, tx, ty, base, seed, theme, lights);
    if (biome !== 'castle') return scifiFloor(px, biome, tx, ty, base, seed, theme, lights);
    const X = tx * TILE;
    const Y = ty * TILE;
    const r = hash2(tx, ty, seed);
    const tone = shade(base, 0.92 + hash2(tx, ty, seed + 1) * 0.16);
    px(X, Y, tone, TILE, TILE);
    px(X, Y, shade(tone, 1.25), TILE, 1);
    px(X, Y, shade(tone, 1.12), 1, TILE);
    px(X, Y + TILE - 1, shade(tone, 0.6), TILE, 1);
    px(X + TILE - 1, Y, shade(tone, 0.7), 1, TILE);
    if (r < 0.14) {
      // Grate.
      px(X + 3, Y + 3, shade(tone, 0.45), 10, 10);
      for (let i = 0; i < 5; i++) px(X + 4, Y + 4 + i * 2, shade(tone, 0.8), 8, 1);
    } else if (r < 0.24) {
      // Diamond plate.
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) px(X + 2 + i * 4 + (j % 2) * 2, Y + 2 + j * 3, shade(tone, 1.18), 1, 1);
    } else {
      for (const [dx, dy] of [[2, 2], [13, 2], [2, 13], [13, 13]] as const) px(X + dx, Y + dy, shade(tone, 1.35));
    }
    // Scuffs and decals.
    for (let i = 0; i < 3; i++) {
      if (hash2(tx, ty, seed + 10 + i) < 0.4) px(X + 2 + Math.floor(hash2(tx, ty, seed + 20 + i) * 12), Y + 2 + Math.floor(hash2(tx, ty, seed + 30 + i) * 12), shade(tone, 0.8));
    }
    if (hash2(tx, ty, seed + 40) < 0.08) {
      const dx = 3 + Math.floor(hash2(tx, ty, seed + 41) * 7);
      const dy = 3 + Math.floor(hash2(tx, ty, seed + 42) * 7);
      px(X + dx, Y + dy, theme.decal, 4, 2);
      px(X + dx + 1, Y + dy + 2, theme.decal, 3, 1);
    }
  };

  const platform = (tx: number, ty: number) => {
    const X = tx * TILE;
    const Y = ty * TILE;
    const tone = shade(theme.platform, 0.95 + hash2(tx, ty, seed + 3) * 0.1);
    const front = kindAt(map, tx, ty + 1) !== 'platform';
    const top = front ? TILE - PLATFORM_LIFT - 1 : TILE;
    px(X, Y, tone, TILE, top);
    if (fantasy) biomePlatform(px, biome, tx, ty, X, Y, tone, top, seed);
    else for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) px(X + 2 + i * 4 + (j % 2) * 2, Y + 2 + j * 3, shade(tone, 1.2), 1, 1);
    if (kindAt(map, tx, ty - 1) !== 'platform') px(X, Y, shade(tone, 1.4), TILE, 1);
    if (kindAt(map, tx - 1, ty) !== 'platform') px(X, Y, shade(tone, 1.25), 1, top);
    if (kindAt(map, tx + 1, ty) !== 'platform') px(X + TILE - 1, Y, shade(tone, 0.65), 1, top);
    if (front) {
      const fy = Y + top;
      px(X, fy, shade(tone, 0.55), TILE, PLATFORM_LIFT + 1);
      for (let i = 0; i < TILE; i += 4) px(X + i, fy + 1, theme.accent, 2, PLATFORM_LIFT - 1);
      px(X, fy, shade(tone, 1.3), TILE, 1);
    }
  };

  const wall = (tx: number, ty: number) => {
    const X = tx * TILE;
    const Y = ty * TILE;
    const belowOpen = ty + 1 < map.height && !isWall(map, tx, ty + 1);
    // Bolted hull plating on the wall top.
    const top = shade(theme.wallTop, 0.94 + hash2(tx, ty, seed + 90) * 0.12);
    px(X, Y, top, TILE, TILE);
    px(X, Y, shade(top, 1.35), TILE, 1);
    px(X, Y, shade(top, 1.2), 1, TILE);
    px(X, Y + TILE - 1, shade(top, 0.65), TILE, 1);
    px(X + TILE - 1, Y, shade(top, 0.72), 1, TILE);
    px(X + 3, Y + 3, shade(top, 0.8), TILE - 6, TILE - 6);
    px(X + 3, Y + 3, shade(top, 0.62), TILE - 6, 1);
    px(X + 3, Y + TILE - 4, shade(top, 1.15), TILE - 6, 1);
    if (fantasy && biomeWallTop(px, biome, tx, ty, top, seed)) {
      // The biome drew it.
    } else if (fantasy) {
      // Rubble-filled wall top: a few stones catch the light.
      for (let i = 0; i < 4; i++) px(X + 2 + Math.floor(hash2(tx, ty, seed + 92 + i) * 11), Y + 2 + Math.floor(hash2(tx, ty, seed + 96 + i) * 11), shade(top, 1.6), 2, 1);
    } else if (!scifiWallTop(px, biome, tx, ty, top, seed)) {
      for (const [dx, dy] of [[1, 1], [TILE - 2, 1], [1, TILE - 2], [TILE - 2, TILE - 2]] as const) px(X + dx, Y + dy, shade(top, 1.9));
      if (hash2(tx, ty, seed + 91) < 0.18) for (let i = 0; i < 3; i++) px(X + 5, Y + 5 + i * 2, shade(top, 0.55), 6, 1);
    }
    // Rim where the wall meets open space.
    if (ty > 0 && !isWall(map, tx, ty - 1)) px(X, Y, shade(theme.wallTop, 2.2), TILE, 1);
    if (tx > 0 && !isWall(map, tx - 1, ty)) px(X, Y, shade(theme.wallTop, 1.8), 1, TILE);
    if (tx < map.width - 1 && !isWall(map, tx + 1, ty)) px(X + TILE - 1, Y, shade(theme.wallTop, 1.6), 1, TILE);
    if (!belowOpen) return;
    // Front face (3/4 view).
    const faceY = Y + 5;
    const face = shade(theme.wallFace, 0.92 + hash2(tx, ty, seed + 5) * 0.16);
    px(X, Y + 4, shade(theme.wallTop, 2.4), TILE, 1);
    px(X, faceY, face, TILE, TILE - 5);
    px(X, faceY, shade(face, 1.45), TILE, 1);
    px(X, faceY + 1, shade(face, 1.15), TILE, 1);
    px(X + ((tx * 8) % 16 === 0 ? 0 : 8), faceY + 2, shade(face, 0.7), 1, 8);
    px(X, Y + TILE - 3, shade(face, 0.6), TILE, 3);
    px(X, Y + TILE - 3, shade(face, 1.2), TILE, 1);
    const r = hash2(tx, ty, seed + 7);
    if (fantasy && biomeWallFace(px, biome, tx, ty, face, faceY, seed, theme, lights)) return;
    if (fantasy) {
      // Stone courses, then a torch, a banner, an arrow slit or a timber post.
      for (let row = 0; row < 3; row++) {
        const y = faceY + 2 + row * 3;
        px(X, y, shade(face, 0.62), TILE, 1);
        const off = (row + tx) % 2 === 0 ? 0 : 5;
        for (let x = off; x < TILE; x += 10) px(X + x, y - 2, shade(face, 0.62), 1, 3);
      }
      if (r < 0.2) {
        px(X + 7, faceY + 5, '#3a2a1a', 2, 5);
        px(X + 6, faceY + 4, '#6a4a2a', 4, 1);
        px(X + 7, faceY + 1, '#ff9a30', 2, 3);
        px(X + 7, faceY + 2, '#ffe08a', 1, 1);
        lights.push({ x: X + 8, y: faceY + 2, radius: 30, color: theme.light });
      } else if (r < 0.32) {
        px(X + 4, faceY, shade(theme.accent, 0.8), 8, 8);
        px(X + 4, faceY, shade(theme.accent, 1.2), 8, 1);
        px(X + 6, faceY + 3, shade(theme.accent, 1.5), 4, 2);
        px(X + 4, faceY + 8, shade(theme.accent, 0.8), 3, 1);
        px(X + 9, faceY + 8, shade(theme.accent, 0.8), 3, 1);
      } else if (r < 0.42) {
        px(X + 7, faceY + 2, '#0a0806', 2, 6);
      } else if (r < 0.52) {
        px(X + 11, Y + 4, '#4a3220', 3, TILE - 6);
        px(X + 11, Y + 4, '#6e4c2e', 1, TILE - 6);
      }
      return;
    }
    if (scifiWallFace(px, biome, tx, ty, face, faceY, seed, lights)) return;
    if (r < 0.22) {
      // Light strip.
      px(X + 4, faceY + 4, shade(theme.light, 0.6), 8, 3);
      px(X + 5, faceY + 5, theme.light, 6, 1);
      lights.push({ x: X + 8, y: faceY + 6, radius: 26, color: theme.light });
    } else if (r < 0.38) {
      // Vent.
      for (let i = 0; i < 3; i++) px(X + 3, faceY + 3 + i * 2, shade(face, 0.45), 10, 1);
    } else if (r < 0.5) {
      // Screen.
      px(X + 3, faceY + 3, '#0a1018', 7, 5);
      px(X + 4, faceY + 4, shade(theme.accent, 0.7), 5, 1);
      px(X + 4, faceY + 6, shade(theme.accent, 0.5), 3, 1);
      lights.push({ x: X + 6, y: faceY + 5, radius: 14, color: theme.accent });
    } else if (r < 0.6) {
      // Pipe.
      px(X + 11, Y + 4, '#5c6878', 2, TILE - 6);
      px(X + 11, Y + 4, '#8a96a8', 1, TILE - 6);
    }
  };

  for (let ty = 0; ty < map.height; ty++) {
    for (let tx = 0; tx < map.width; tx++) {
      const kind = kindAt(map, tx, ty);
      if (kind === 'floor' || kind === 'cover') floor(tx, ty, floorAt?.(tx, ty) ?? theme.floor);
      else if (kind === 'platform') platform(tx, ty);
      else if (kind === 'wall') wall(tx, ty);
    }
  }

  // Ambient occlusion: walls and platform faces shade the floor just below them.
  for (let ty = 1; ty < map.height; ty++) {
    for (let tx = 0; tx < map.width; tx++) {
      const kind = kindAt(map, tx, ty);
      if (kind !== 'floor' && kind !== 'cover') continue;
      const above = kindAt(map, tx, ty - 1);
      if (above === 'wall' || above === 'platform') px(tx * TILE, ty * TILE, 'rgba(0,0,0,0.35)', TILE, above === 'wall' ? 3 : 2);
      if (kindAt(map, tx - 1, ty) === 'wall') px(tx * TILE, ty * TILE, 'rgba(0,0,0,0.25)', 2, TILE);
    }
  }

  // Hull breaches: torn edges over open space.
  for (let ty = 0; ty < map.height; ty++) {
    for (let tx = 0; tx < map.width; tx++) {
      if (kindAt(map, tx, ty) !== 'void') continue;
      const X = tx * TILE;
      const Y = ty * TILE;
      const solid = (dx: number, dy: number) => kindAt(map, tx + dx, ty + dy) !== 'void';
      if (solid(0, -1)) {
        // Deck plating seen edge-on, then a jagged tear.
        px(X, Y, fantasy ? '#3a3228' : '#3a4352', TILE, 3);
        px(X, Y, fantasy ? '#6a5a48' : '#6c7a8f', TILE, 1);
        for (let i = 0; i < TILE; i++) if (hash2(tx * 16 + i, ty, seed + 80) < 0.5) px(X + i, Y + 3, '#2a313d', 1, 1 + Math.floor(hash2(tx * 16 + i, ty, seed + 81) * 3));
      }
      if (solid(0, 1)) for (let i = 0; i < TILE; i++) if (hash2(tx * 16 + i, ty, seed + 82) < 0.6) px(X + i, Y + TILE - 1 - Math.floor(hash2(tx * 16 + i, ty, seed + 83) * 2), '#2a313d', 1, 2);
      if (solid(-1, 0)) for (let i = 0; i < TILE; i++) if (hash2(tx, ty * 16 + i, seed + 84) < 0.6) px(X, Y + i, '#2a313d', 1 + Math.floor(hash2(tx, ty * 16 + i, seed + 85) * 2), 1);
      if (solid(1, 0)) for (let i = 0; i < TILE; i++) if (hash2(tx, ty * 16 + i, seed + 86) < 0.6) px(X + TILE - 2, Y + i, '#2a313d', 2, 1);
      // Hazard paint on the floor around the breach (fantasy: none, the edge is rubble).
      if (fantasy) continue;
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
        const nx = tx + dx;
        const ny = ty + dy;
        const nk = kindAt(map, nx, ny);
        if (nk !== 'floor' && nk !== 'platform') continue;
        const NX = nx * TILE;
        const NY = ny * TILE;
        for (let i = 0; i < TILE; i += 4) {
          if (dy === -1) px(NX + i, NY + TILE - 2, '#e0b030', 2, 1);
          if (dy === 1) px(NX + i, NY + 1, '#e0b030', 2, 1);
          if (dx === -1) px(NX + TILE - 2, NY + i, '#e0b030', 1, 2);
          if (dx === 1) px(NX + 1, NY + i, '#e0b030', 1, 2);
        }
      }
    }
  }
  return { background: c, lights };
}

/** Animated starfield for open space and hull breaches (drawn under the room background). */
export function drawVoid(ctx: CanvasRenderingContext2D, map: GridMap, now: number, view?: { x: number; y: number; w: number; h: number }, biome: Biome = 'castle'): void {
  const x0 = view ? Math.max(0, Math.floor(view.x / TILE) - 1) : 0;
  const y0 = view ? Math.max(0, Math.floor(view.y / TILE) - 1) : 0;
  const x1 = view ? Math.min(map.width - 1, Math.ceil((view.x + view.w) / TILE) + 1) : map.width - 1;
  const y1 = view ? Math.min(map.height - 1, Math.ceil((view.y + view.h) / TILE) + 1) : map.height - 1;
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (getTile(map, { x: tx, y: ty }) !== 'void') continue;
      const X = tx * TILE;
      const Y = ty * TILE;
      if (currentSetting() === 'fantasy') {
        drawBiomeVoid(ctx, biome, tx, ty, now);
        continue;
      }
      ctx.fillStyle = '#02030a';
      ctx.fillRect(X, Y, TILE, TILE);
      // Parallax: deeper stars drift slower; a few tiles carry a faint nebula wash.
      if (hash2(tx >> 2, ty >> 2, 301) < 0.18) {
        ctx.fillStyle = hash2(tx >> 2, ty >> 2, 302) < 0.5 ? 'rgba(60,40,110,0.18)' : 'rgba(30,70,120,0.16)';
        ctx.fillRect(X, Y, TILE, TILE);
      }
      for (let i = 0; i < 4; i++) {
        const drift = (now / (900 + i * 500)) % TILE;
        const sx = Math.floor(hash2(tx, ty, i) * TILE);
        const sy = Math.floor((hash2(tx, ty, i + 9) * TILE + drift) % TILE);
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(now / 500 + i * 1.7 + tx));
        ctx.fillStyle = i % 3 === 0 ? `rgba(160,200,255,${twinkle})` : `rgba(255,255,255,${twinkle * 0.7})`;
        ctx.fillRect(X + sx, Y + sy, 1, 1);
      }
      if (hash2(tx, ty, 303) < 0.015) {
        // A bright star with a cross glint.
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(X + 7, Y + 6, 1, 3);
        ctx.fillRect(X + 6, Y + 7, 3, 1);
      }
      drawScifiVoidTint(ctx, biome, tx, ty, now);
    }
  }
}

/** Floor colours per room theme on a site, so rooms read apart at a glance. */
export const ROOM_FLOORS: Record<string, string> = {
  airlock: '#262b36',
  cargo: '#25272e',
  fuel_depot: '#2a2720',
  reactor: '#2c2320',
  hydroponics: '#1f2a22',
  breached: '#1d1f26',
  medbay: '#25303a',
  barracks: '#262820',
  chapel: '#2a1f2a',
  hive: '#261e2c',
  foundry: '#2e2420',
  bridge: '#1f2636',
  armory: '#272a24',
  crystal: '#1c2a2c',
  cryo: '#22303a',
};

/** The look of a site in the active setting: the faction and the site's seed pick a biome. */
export function themeFor(faction: EnemyFaction, seed = 0): Theme {
  const biome = biomeFor(faction, seed);
  if (currentSetting() !== 'fantasy') return biome === 'castle' ? { ...THEMES[faction], biome } : { ...SCIFI_BIOME_THEMES[biome], accent: THEMES[faction].accent, biome };
  return { ...BIOME_THEMES[biome], accent: FANTASY_THEMES[faction].accent, biome };
}

/** Floor colour of a room theme: a tint of the biome's floor (the classic sci-fi deck keeps its own colours). */
export function roomFloor(room: string, theme?: Theme): string | undefined {
  const fantasy = currentSetting() === 'fantasy';
  if (!fantasy && (!theme || (theme.biome ?? 'castle') === 'castle')) return ROOM_FLOORS[room];
  const tint = (fantasy ? FANTASY_ROOM_FLOORS : ROOM_FLOORS)[room];
  if (!tint || !theme) return tint;
  return mix(theme.floor, tint, 0.3);
}

function mix(a: string, b: string, t: number): string {
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const out = [0, 1, 2].map((i) => Math.round(ch(a, i) * (1 - t) + ch(b, i) * t).toString(16).padStart(2, '0'));
  return `#${out.join('')}`;
}

export const tileCenter = (p: Vec): { x: number; y: number } => ({ x: p.x * TILE + TILE / 2, y: p.y * TILE + TILE / 2 });
