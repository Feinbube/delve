/**
 * The view outside the Magpie: a dithered nebula, a gas giant's horizon below, a
 * freighter far off, the odd tumbling rock, and puffs from the ship's thrusters.
 */
import { cached, canvas, ctx2d, hash2 } from './pixels';

const W = 420;
const H = 172;
const PLANET = { cx: 150, cy: 392, r: 240 };

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Soft clouds of colour, posterised and dithered so they sit with the pixel art. */
function nebula(): HTMLCanvasElement {
  return cached('space:nebula', () => {
    const c = canvas(W * 2, H);
    const ctx = ctx2d(c);
    const colors = ['90,42,138', '31,74,138', '20,110,120', '138,42,90'];
    for (let i = 0; i < 26; i++) {
      const x = hash2(i, 1, 41) * W * 2;
      const y = hash2(i, 2, 41) * H;
      const r = 20 + hash2(i, 3, 41) * 60;
      const col = colors[i % colors.length]!;
      for (const dx of [0, -W * 2, W * 2]) {
        const g = ctx.createRadialGradient(x + dx, y, 0, x + dx, y, r);
        g.addColorStop(0, `rgba(${col},0.22)`);
        g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x + dx - r, y - r, r * 2, r * 2);
      }
    }
    const img = ctx.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4 + 3;
        const level = (d[i]! / 255) * 6;
        const threshold = (BAYER[(y % 4) * 4 + (x % 4)]! + 0.5) / 16;
        d[i] = Math.round((Math.floor(level) + (level % 1 > threshold ? 1 : 0)) * (255 / 6) * 0.5);
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  });
}

/** The top of a banded gas giant, lit from the upper right, with a thin atmosphere. */
function planet(): HTMLCanvasElement {
  return cached('space:planet', () => {
    const c = canvas(W, H);
    const ctx = ctx2d(c);
    const { cx, cy, r } = PLANET;
    const tones = ['#2c2540', '#3a2f4e', '#4a3a58', '#5c4660', '#6e5466', '#4a3a58'];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > r + 3) continue;
        if (dist > r) {
          ctx.fillStyle = `rgba(140,200,255,${0.45 * (r + 3 - dist) / 3})`;
          ctx.fillRect(x, y, 1, 1);
          continue;
        }
        const band = Math.floor((r - dist) / 4 + Math.sin(x / 23) * 0.8 + hash2(Math.floor(x / 3), Math.floor(dist / 2), 7) * 0.6);
        const light = 0.55 + 0.45 * Math.max(-1, Math.min(1, dx / r + 0.35));
        const k = Math.max(0, Math.min(tones.length - 1, Math.round((band % tones.length) * light)));
        ctx.fillStyle = tones[k]!;
        ctx.fillRect(x, y, 1, 1);
        if (r - dist < 1.2) {
          ctx.fillStyle = 'rgba(170,220,255,0.55)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return c;
  });
}

const insidePlanet = (x: number, y: number) => (x - PLANET.cx) ** 2 + (y - PLANET.cy) ** 2 < (PLANET.r - 1) ** 2;

/** Behind the stars. */
export function drawNebula(ctx: CanvasRenderingContext2D, now: number): void {
  const x = -((now / 600) % (W * 2));
  ctx.drawImage(nebula(), Math.round(x), 0);
  ctx.drawImage(nebula(), Math.round(x + W * 2), 0);
}

/** In front of the stars, behind the ship. */
export function drawPlanetAndTraffic(ctx: CanvasRenderingContext2D, now: number): void {
  ctx.drawImage(planet(), 0, 0);
  // Cloud streaks drifting along the bands.
  for (let s = 0; s < 7; s++) {
    const y = 150 + Math.floor(hash2(s, 1, 19) * 22);
    const len = 8 + Math.floor(hash2(s, 2, 19) * 22);
    const x0 = Math.round(((hash2(s, 3, 19) * 300 + now / (2600 + s * 400)) % 300) - 20);
    ctx.fillStyle = 'rgba(220,200,240,0.16)';
    for (let i = 0; i < len; i++) if (insidePlanet(x0 + i, y)) ctx.fillRect(x0 + i, y, 1, 1);
  }
  // A freighter far off, every so often.
  const P = 42000;
  const fk = Math.floor(now / P);
  const ft = (now % P) / 30000;
  if (ft < 1) {
    const x = Math.round(W + 20 - ft * (W + 40));
    const y = 10 + Math.round(hash2(fk, 1, 5) * 16);
    ctx.fillStyle = '#3a4558';
    ctx.fillRect(x, y, 9, 2);
    ctx.fillRect(x + 2, y - 1, 4, 1);
    ctx.fillStyle = Math.floor(now / 600) % 2 === 0 ? '#ff5a4a' : '#3a4558';
    ctx.fillRect(x + 8, y, 1, 1);
    ctx.fillStyle = 'rgba(127,228,255,0.7)';
    ctx.fillRect(x + 9, y, 2, 1);
  }
  // A tumbling rock.
  const A = 11000;
  const ak = Math.floor(now / A);
  const span = 6000 + hash2(ak, 2, 6) * 4000;
  const at = (now % A) / span;
  if (at < 1) {
    const ltr = hash2(ak, 3, 6) < 0.5;
    const x = Math.round(ltr ? -8 + at * (W + 16) : W + 8 - at * (W + 16));
    const y = Math.round(8 + hash2(ak, 4, 6) * 150 + Math.sin(at * 3) * 4);
    const size = 2 + Math.floor(hash2(ak, 5, 6) * 3);
    const turn = Math.floor(now / 260) % 4;
    for (let yy = 0; yy < size + 1; yy++) {
      for (let xx = 0; xx < size + 1; xx++) {
        if ((xx === 0 || xx === size) && (yy === 0 || yy === size)) continue;
        const lit = (xx + yy + turn) % 4 === 0 || xx + yy < size - (turn % 2);
        ctx.fillStyle = lit ? '#8a7a6a' : '#4a4038';
        ctx.fillRect(x + xx, y + yy, 1, 1);
      }
    }
  }
}

/** Short puffs from the attitude thrusters, after the hull is drawn. */
export function drawThrusters(ctx: CanvasRenderingContext2D, now: number): void {
  const P = 6500;
  const t = (now % P) / 800;
  if (t > 1) return;
  const k = Math.floor(now / P);
  const jets = [
    { x: 27, y: 83, dx: -0.8, dy: -0.6 },
    { x: 26, y: 110, dx: -0.8, dy: 0.6 },
    { x: 210, y: 37, dx: 0, dy: -1 },
    { x: 220, y: 141, dx: 0, dy: 1 },
  ];
  const j = jets[k % jets.length]!;
  for (let i = 0; i < 8; i++) {
    const s = hash2(k, i, 3);
    const d = t * (5 + s * 9);
    const spread = (hash2(i, k, 4) - 0.5) * t * 6;
    const x = Math.round(j.x + j.dx * d - j.dy * spread);
    const y = Math.round(j.y + j.dy * d + j.dx * spread);
    ctx.fillStyle = `rgba(225,240,255,${(1 - t) * 0.8})`;
    ctx.fillRect(x, y, t < 0.35 ? 2 : 1, t < 0.35 ? 2 : 1);
  }
}
