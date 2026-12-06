/**
 * Grid geometry. One metric is used everywhere (movement, ranges, areas):
 * octile distance — orthogonal steps cost 1, diagonal steps cost 1.5.
 * A melee reach of 1.5 therefore covers all 8 neighbours.
 */
export interface Vec {
  x: number;
  y: number;
}

export const vec = (x: number, y: number): Vec => ({ x, y });
export const vecEq = (a: Vec, b: Vec): boolean => a.x === b.x && a.y === b.y;
export const vecKey = (v: Vec): string => `${v.x},${v.y}`;
export const vecAdd = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
export const vecSub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });

export function keyToVec(key: string): Vec {
  const [x, y] = key.split(',').map(Number);
  return { x: x ?? 0, y: y ?? 0 };
}

/** Melee reach: any of the 8 neighbouring tiles. */
export const MELEE = 1.5;

export const DIAGONAL_COST = 1.5;

export function octile(a: Vec, b: Vec): number {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return Math.max(dx, dy) + 0.5 * Math.min(dx, dy);
}

export function chebyshev(a: Vec, b: Vec): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

export const DIRS8: readonly Vec[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
  { x: 1, y: 1 },
  { x: 1, y: -1 },
  { x: -1, y: 1 },
  { x: -1, y: -1 },
];

/** Bresenham line from a to b, inclusive of both endpoints. */
export function line(a: Vec, b: Vec): Vec[] {
  const points: Vec[] = [];
  let x = a.x;
  let y = a.y;
  const dx = Math.abs(b.x - a.x);
  const dy = -Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1;
  const sy = a.y < b.y ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    points.push({ x, y });
    if (x === b.x && y === b.y) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
  return points;
}

/** Unit step (-1/0/1 per axis) pointing from `from` towards `to`. */
export function stepToward(from: Vec, to: Vec): Vec {
  return { x: Math.sign(to.x - from.x), y: Math.sign(to.y - from.y) };
}

/** Angle in radians between vectors (from origin) a and b. */
export function angleBetween(a: Vec, b: Vec): number {
  const la = Math.hypot(a.x, a.y);
  const lb = Math.hypot(b.x, b.y);
  if (la === 0 || lb === 0) return 0;
  const cos = (a.x * b.x + a.y * b.y) / (la * lb);
  return Math.acos(Math.min(1, Math.max(-1, cos)));
}
