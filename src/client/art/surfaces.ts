/**
 * Animated ground surfaces. Pools merge with same-family neighbours into one shape;
 * fire licks above its tile; smoke and steam are drawn in a second pass over units.
 */
import { getTile, type GridMap } from '../../core';
import { hash2 } from './pixels';
import { PLATFORM_LIFT, TILE } from './terrain';

export interface SurfaceView {
  surface: string;
  born: number;
}

const FAMILY: Record<string, string> = { coolant: 'pool', shock: 'pool', oil: 'oil', toxic: 'toxic', fire: 'fire', smoke: 'gas', steam: 'gas' };

const keyOf = (x: number, y: number) => `${x},${y}`;

function lift(map: GridMap, x: number, y: number): number {
  return getTile(map, { x, y }) === 'platform' ? PLATFORM_LIFT : 0;
}

/** Fill the tile's pool shape: inset 2px except towards same-family neighbours. */
function pool(ctx: CanvasRenderingContext2D, surfaces: Map<string, SurfaceView>, x: number, y: number, X: number, Y: number, fam: string, color: string): void {
  const same = (dx: number, dy: number) => FAMILY[surfaces.get(keyOf(x + dx, y + dy))?.surface ?? ''] === fam;
  const l = same(-1, 0) ? 0 : 2;
  const r = same(1, 0) ? 0 : 2;
  const t = same(0, -1) ? 0 : 2;
  const b = same(0, 1) ? 0 : 2;
  ctx.fillStyle = color;
  ctx.fillRect(X + l, Y + t + 1, TILE - l - r, TILE - t - b - 2);
  ctx.fillRect(X + l + 1, Y + t, TILE - l - r - 2, TILE - t - b);
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, w = 1, h = 1): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

export function drawSurfaces(ctx: CanvasRenderingContext2D, map: GridMap, surfaces: Map<string, SurfaceView>, now: number): void {
  for (const [key, s] of surfaces) {
    const [x, y] = key.split(',').map(Number) as [number, number];
    const X = x * TILE;
    const Y = y * TILE - lift(map, x, y);
    const fade = Math.min(1, (now - s.born) / 250);
    ctx.globalAlpha = fade;
    switch (s.surface) {
      case 'oil': {
        pool(ctx, surfaces, x, y, X, Y, 'oil', 'rgba(30,22,14,0.92)');
        const sheen = Math.floor((now / 120 + x * 3 + y * 5) % 24);
        if (sheen < 14) {
          px(ctx, X + 2 + (sheen % 12), Y + 5, 'rgba(120,100,170,0.55)', 2, 1);
          px(ctx, X + 3 + ((sheen + 5) % 10), Y + 10, 'rgba(80,150,130,0.45)', 2, 1);
        }
        px(ctx, X + 4, Y + 4, 'rgba(255,240,200,0.18)', 1, 1);
        break;
      }
      case 'coolant':
      case 'shock': {
        const live = s.surface === 'shock';
        pool(ctx, surfaces, x, y, X, Y, 'pool', live ? 'rgba(170,235,255,0.7)' : 'rgba(80,180,235,0.55)');
        const ripple = (now / 300 + hash2(x, y) * 6) % 6;
        px(ctx, X + 3 + Math.floor(ripple), Y + 4 + Math.floor(hash2(x, y, 1) * 8), 'rgba(220,250,255,0.6)', 3, 1);
        if (Math.sin(now / 200 + x * 2 + y) > 0.85) px(ctx, X + Math.floor(hash2(x, y, Math.floor(now / 400)) * 14) + 1, Y + Math.floor(hash2(x, y, 3) * 12) + 2, '#ffffff');
        if (live) {
          const frame = Math.floor(now / 70);
          let lx = X + 1;
          let ly = Y + 2 + Math.floor(hash2(x, y, frame) * 12);
          ctx.fillStyle = hash2(x, y, frame + 1) < 0.5 ? '#ffffff' : '#9df0ff';
          for (let i = 0; i < 7; i++) {
            const nx = lx + 2;
            const ny = Math.max(Y + 1, Math.min(Y + TILE - 2, ly + Math.floor(hash2(x + i, y, frame) * 5) - 2));
            ctx.fillRect(lx, Math.min(ly, ny), 2, Math.abs(ny - ly) + 1);
            lx = nx;
            ly = ny;
          }
        }
        break;
      }
      case 'toxic': {
        pool(ctx, surfaces, x, y, X, Y, 'toxic', 'rgba(110,190,40,0.6)');
        for (let i = 0; i < 2; i++) {
          const period = 1400 + i * 500;
          const t = ((now + hash2(x, y, i) * period) % period) / period;
          const bx = X + 3 + Math.floor(hash2(x, y, i + 4) * 10);
          const by = Y + 12 - Math.floor(t * 8);
          px(ctx, bx, by, t > 0.85 ? 'rgba(240,255,200,0.9)' : 'rgba(190,255,90,0.8)', t > 0.85 ? 2 : 1, 1);
        }
        break;
      }
      case 'fire': {
        px(ctx, X + 1, Y + 1, 'rgba(255,90,20,0.28)', TILE - 2, TILE - 2);
        px(ctx, X + 2, Y + 10, 'rgba(60,20,10,0.6)', TILE - 4, 4);
        for (let i = 0; i < 5; i++) {
          const fx = X + 1 + i * 3 + Math.floor(hash2(x, y, i) * 2);
          const flick = Math.sin(now / (90 + i * 23) + hash2(x, y, i + 9) * 9) * 0.5 + 0.5;
          const h = 5 + Math.floor(flick * 9 + hash2(x, y, i + 3) * 3);
          const base = Y + 14;
          px(ctx, fx, base - h, '#c8261a', 2, h);
          px(ctx, fx, base - Math.floor(h * 0.75), '#ff7a2f', 2, Math.floor(h * 0.75));
          px(ctx, fx, base - Math.floor(h * 0.45), '#ffd24a', 2, Math.floor(h * 0.45));
          if (flick > 0.7) px(ctx, fx, base - h - 1, '#fff2c4', 1, 1);
        }
        break;
      }
      default:
        break;
    }
    ctx.globalAlpha = 1;
  }
}

/** Smoke and steam billow over whatever stands in them. */
export function drawGas(ctx: CanvasRenderingContext2D, map: GridMap, surfaces: Map<string, SurfaceView>, now: number): void {
  for (const [key, s] of surfaces) {
    if (FAMILY[s.surface] !== 'gas') continue;
    const [x, y] = key.split(',').map(Number) as [number, number];
    const X = x * TILE;
    const Y = y * TILE - lift(map, x, y);
    const fade = Math.min(1, (now - s.born) / 300);
    const steam = s.surface === 'steam';
    for (let i = 0; i < 4; i++) {
      const period = 2600 + i * 700;
      const t = ((now + hash2(x, y, i) * period) % period) / period;
      const cx = X + 3 + Math.floor(hash2(x, y, i + 2) * 10) + Math.floor(Math.sin(t * 6.28 + i) * 2);
      const cy = Y + 12 - Math.floor(t * 12);
      const r = 3 + Math.floor(Math.sin(t * 3.14) * 3);
      const a = fade * (steam ? 0.42 : 0.5) * Math.sin(t * 3.14);
      ctx.fillStyle = steam ? `rgba(235,245,255,${a})` : `rgba(150,160,175,${a})`;
      ctx.fillRect(cx - r, cy - r + 1, r * 2, r * 2 - 2);
      ctx.fillRect(cx - r + 1, cy - r, r * 2 - 2, r * 2);
    }
    ctx.fillStyle = steam ? `rgba(220,235,250,${0.18 * fade})` : `rgba(120,130,145,${0.25 * fade})`;
    ctx.fillRect(X, Y, TILE, TILE);
  }
}

/** Light emitted by surfaces (for the lighting pass). */
export function surfaceLight(surface: string): { color: string; radius: number } | null {
  if (surface === 'fire') return { color: '#ff8a3a', radius: 20 };
  if (surface === 'shock') return { color: '#9df0ff', radius: 18 };
  if (surface === 'toxic') return { color: '#9ae04a', radius: 10 };
  return null;
}
