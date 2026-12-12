/**
 * The Magpie, the crew's salvage ship, as a pixel-art cross-section. Each room is a
 * station of the hub: the bridge (bounty board), crew quarters, the pattern archive,
 * hydroponics, the workshop and the reactor with its power core. What the crew has
 * earned shows up in the picture: recruits walk the decks, the garden grows, the core
 * burns brighter, the archive's shelves fill with patterns.
 */
import { currentSetting, type CoreTier } from '../../core';
import { CaravanArt } from './caravan';
import { textSprite, textWidth } from './font';
import { canvas, ctx2d, hash2, shade } from './pixels';
import { drawLife, LADDER_X, type LifeMember } from './shiplife';
import { drawNebula, drawPlanetAndTraffic, drawThrusters } from './space';

export const SHIP_W = 420;
export const SHIP_H = 172;

/**
 * CSS size for the ship art in a box of maxW x maxH, at most `cap` times its pixels. Whole
 * scales keep the pixel art crisp; a box narrower than the ship (a phone) scales it down to
 * fit rather than overflowing the screen.
 */
export function shipCssSize(maxW: number, maxH: number, cap: number): { w: number; h: number } {
  const whole = Math.min(cap, Math.floor(maxW / SHIP_W), Math.floor(maxH / SHIP_H));
  const k = whole >= 1 ? whole : Math.max(0.2, Math.min(maxW / SHIP_W, maxH / SHIP_H));
  return { w: Math.round(SHIP_W * k), h: Math.round(SHIP_H * k) };
}

export type ShipStation = 'board' | 'crew' | 'archive' | 'ship';

export interface Hotspot {
  station: ShipStation;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ShipLook {
  crew: LifeMember[];
  core: CoreTier;
  plants: number;
  patterns: number;
  patternsTotal: number;
  implants: number;
  runes: number;
  psi: number;
  /** Livery: hull plating and trim (name, stripes). The default is the Magpie's black and gold. */
  hull?: string;
  trim?: string;
}

const UPPER = { top: 50, floor: 88 };
const LOWER = { top: 93, floor: 128 };

export const HOTSPOTS: Hotspot[] = [
  { station: 'board', label: 'Bridge: bounty board', x: 60, y: UPPER.top, w: 70, h: UPPER.floor - UPPER.top },
  { station: 'archive', label: 'Pattern archive', x: 132, y: UPPER.top, w: 58, h: UPPER.floor - UPPER.top },
  { station: 'crew', label: 'Crew quarters', x: 192, y: UPPER.top, w: 84, h: UPPER.floor - UPPER.top },
  { station: 'ship', label: 'Hydroponics', x: 278, y: UPPER.top, w: 76, h: UPPER.floor - UPPER.top },
  { station: 'board', label: 'Airlock: launch', x: 70, y: LOWER.top, w: 60, h: LOWER.floor - LOWER.top },
  { station: 'crew', label: 'Workshop: implants', x: 132, y: LOWER.top, w: 92, h: LOWER.floor - LOWER.top },
  { station: 'ship', label: 'Reactor: power core', x: 226, y: LOWER.top, w: 128, h: LOWER.floor - LOWER.top },
];

const CORE_COLORS = { 1: ['#ffb347', '#ff7a2f'], 2: ['#7fe4ff', '#4fd8ff'], 3: ['#f3c6ff', '#c07cff'], 4: ['#ffffff', '#9a8cff'], 5: ['#fff6c8', '#ffd23a'] } as const;

export class ShipArt {
  readonly canvas = canvas(SHIP_W, SHIP_H);
  private readonly ctx = ctx2d(this.canvas);
  private readonly hull: HTMLCanvasElement;

  constructor(private readonly look: ShipLook) {
    this.hull = renderHull(look);
  }

  draw(now: number, hover: Hotspot | null): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#02030a';
    ctx.fillRect(0, 0, SHIP_W, SHIP_H);
    drawNebula(ctx, now);
    drawStars(ctx, now);
    drawPlanetAndTraffic(ctx, now);
    ctx.drawImage(this.hull, 0, 0);
    this.drawLive(now);
    drawLife(ctx, { crew: this.look.crew, plants: this.look.plants, core: this.look.core }, now);
    drawThrusters(ctx, now);
    if (hover) {
      ctx.strokeStyle = '#4fd8ff';
      ctx.lineWidth = 1;
      ctx.strokeRect(hover.x + 0.5, hover.y + 0.5, hover.w - 1, hover.h - 1);
      ctx.fillStyle = 'rgba(79,216,255,0.08)';
      ctx.fillRect(hover.x, hover.y, hover.w, hover.h);
      const label = textSprite(hover.label.toUpperCase(), '#dff8ff');
      const lx = Math.round(Math.max(2, Math.min(SHIP_W - label.width - 2, hover.x + hover.w / 2 - label.width / 2)));
      ctx.drawImage(label, lx, hover.y < 70 ? 30 : 150);
    }
  }

  /** Animated bits: screens, holo, plants, the core, engine flames. */
  private drawLive(now: number): void {
    const ctx = this.ctx;
    const t = now / 1000;
    // Ceiling lights throw soft cones; the workshop's bulb has seen better days.
    const lights = [
      ...[100, 160, 232, 316].map((x) => ({ x, top: UPPER.top + 2, floor: UPPER.floor, color: '207,232,255', flicker: false })),
      ...[100, 176, 290].map((x) => ({ x, top: LOWER.top + 2, floor: LOWER.floor, color: '255,217,168', flicker: x === 176 })),
    ];
    for (const l of lights) {
      if (l.flicker && Math.floor(now / 3100) % 4 === 1 && hash2(Math.floor(now / 70), 3, 17) < 0.55) {
        ctx.fillStyle = '#4a3a2a';
        ctx.fillRect(l.x - 4, l.top, 9, 1);
        continue;
      }
      ctx.fillStyle = `rgba(${l.color},0.05)`;
      ctx.beginPath();
      ctx.moveTo(l.x - 4, l.top + 1);
      ctx.lineTo(l.x + 5, l.top + 1);
      ctx.lineTo(l.x + 14, l.floor - 3);
      ctx.lineTo(l.x - 13, l.floor - 3);
      ctx.fill();
    }
    // Bounty board screen on the bridge.
    for (let i = 0; i < 4; i++) {
      const on = Math.floor(t * 2 + i) % 5 !== 0;
      ctx.fillStyle = on ? (i === 0 ? '#ffd24a' : '#4fd8ff') : '#13324a';
      ctx.fillRect(98, 60 + i * 4, 10 + ((i * 7) % 9), 2);
    }
    // Archive hologram: a turning diamond, brighter with more patterns.
    const fill = this.look.patterns / Math.max(1, this.look.patternsTotal);
    const cx = 161;
    const cy = 66;
    const r = 6 + Math.round(Math.sin(t * 2) * 1);
    const w = Math.max(1, Math.round(Math.abs(Math.cos(t * 1.4)) * r));
    ctx.fillStyle = `rgba(192,124,255,${0.25 + fill * 0.5})`;
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.round(w * (1 - Math.abs(dy) / r));
      ctx.fillRect(cx - half, cy + dy, half * 2 + 1, 1);
    }
    ctx.fillStyle = 'rgba(243,198,255,0.8)';
    ctx.fillRect(cx, cy - r, 1, r * 2 + 1);
    ctx.fillStyle = 'rgba(192,124,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(cx - 5, 84);
    ctx.lineTo(cx + 6, 84);
    ctx.lineTo(cx + 1, cy);
    ctx.fill();
    // Plants sway.
    for (let i = 0; i < this.look.plants * 3; i++) {
      const px = 288 + i * 18;
      const sway = Math.round(Math.sin(t * 1.5 + i) * 1.5);
      ctx.fillStyle = '#6fe08a';
      for (let k = 0; k < 9; k++) ctx.fillRect(px + Math.round(Math.sin(k * 0.8 + t + i) * 2) + (k > 5 ? sway : 0), 76 - k, 1, 1);
      ctx.fillStyle = Math.floor(t * 2 + i) % 2 ? '#d6ffb0' : '#9dff7a';
      ctx.fillRect(px + sway, 66, 2, 2);
      ctx.fillRect(px + 3 + sway, 70, 1, 1);
    }
    // The power core pulses in its ring.
    const [hi, lo] = CORE_COLORS[this.look.core];
    const pulse = 0.5 + 0.5 * Math.sin(t * (2 + this.look.core));
    const coreX = 290;
    const coreY = 110;
    const g = ctx.createRadialGradient(coreX, coreY, 1, coreX, coreY, 16 + this.look.core * 4);
    g.addColorStop(0, hexA(hi, 0.55 + pulse * 0.3));
    g.addColorStop(1, hexA(lo, 0));
    ctx.fillStyle = g;
    ctx.fillRect(coreX - 30, coreY - 18, 60, 36);
    ctx.fillStyle = hi;
    ctx.fillRect(coreX - 3, coreY - 6, 6, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(coreX - 1, coreY - 4 + Math.round(pulse * 4), 2, 2);
    for (let i = 0; i < this.look.core; i++) {
      const a = t * (1.5 + i) + i * 2;
      ctx.fillStyle = lo;
      ctx.fillRect(coreX + Math.round(Math.cos(a) * 9), coreY + Math.round(Math.sin(a) * 4), 2, 1);
    }
    // Engine flames at the stern.
    for (let i = 0; i < 3; i++) {
      const len = 8 + Math.round(Math.sin(t * 13 + i * 2) * 2 + hash2(Math.floor(t * 20), i, 5) * 3) + this.look.core * 2;
      const y = 72 + i * 18;
      ctx.fillStyle = hexA(lo, 0.6);
      ctx.fillRect(404, y - 2, len + 4, 5);
      ctx.fillStyle = hi;
      ctx.fillRect(404, y - 1, len, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(404, y, Math.round(len / 2), 1);
    }
    // Blinking running lights on the hull.
    if (Math.floor(t * 1.2) % 2 === 0) {
      ctx.fillStyle = '#ff5a4a';
      ctx.fillRect(66, 43, 2, 2);
    } else {
      ctx.fillStyle = '#7dff9a';
      ctx.fillRect(356, 42, 2, 2);
    }
  }

  hotspotAt(x: number, y: number): Hotspot | null {
    return HOTSPOTS.find((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h) ?? null;
  }
}

function hexA(hex: string, a: number): string {
  const h = hex.replace('#', '');
  return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${Math.max(0, Math.min(1, a))})`;
}

function drawStars(ctx: CanvasRenderingContext2D, now: number): void {
  for (let i = 0; i < 140; i++) {
    const depth = 1 + (i % 3);
    const x = (hash2(i, 0, 11) * SHIP_W * 1.5 - now / (90 * depth)) % (SHIP_W * 1.5);
    const X = Math.round(x < 0 ? x + SHIP_W * 1.5 : x);
    if (X >= SHIP_W) continue;
    const Y = Math.round(hash2(i, 1, 11) * SHIP_H);
    const tw = 0.3 + 0.7 * Math.abs(Math.sin(now / 700 + i));
    ctx.fillStyle = depth === 1 ? `rgba(255,255,255,${tw})` : depth === 2 ? `rgba(160,200,255,${tw * 0.7})` : `rgba(120,140,200,${tw * 0.5})`;
    ctx.fillRect(X, Y, depth === 1 ? 2 : 1, 1);
  }
}

/** The static parts: hull, rooms, furniture. */
function renderHull(look: ShipLook): HTMLCanvasElement {
  const c = canvas(SHIP_W, SHIP_H);
  const ctx = ctx2d(c);
  const px = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const poly = (pts: [number, number][], color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(pts[0]![0], pts[0]![1]);
    for (const [x, y] of pts.slice(1)) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
  };

  // Hull silhouette: a blunt salvage hauler, nose left, engines right.
  const hull: [number, number][] = [
    [18, 98],
    [40, 62],
    [62, 40],
    [360, 38],
    [372, 46],
    [400, 52],
    [404, 118],
    [372, 126],
    [360, 140],
    [70, 140],
    [40, 126],
  ];
  // Livery: the plating is a dark shade of the hull colour, rivets and the rail the colour itself.
  const plate = look.hull ?? '#3a4458';
  const trim = look.trim ?? '#e0b030';
  poly(hull.map(([x, y]) => [x - 1, y - 1] as [number, number]), '#07090f');
  poly(hull, shade(plate, 0.47));
  // Plating seams and rivets.
  for (let x = 70; x < 360; x += 24) px(x, 40, 1, 100, shade(plate, 0.36));
  for (let x = 74; x < 360; x += 8) {
    px(x, 42, 1, 1, plate);
    px(x, 137, 1, 1, plate);
  }
  px(62, 39, 298, 2, plate);
  px(70, 139, 290, 1, '#0b0f17');
  // Name on the hull.
  const name = textSprite('MAGPIE', trim);
  ctx.drawImage(name, 300 - textWidth('MAGPIE') / 2, 132);
  // Hazard stripes on the stern block.
  for (let y = 54; y < 116; y += 6) px(372, y, 4, 3, trim);
  // Engine nozzles.
  for (let i = 0; i < 3; i++) {
    px(396, 68 + i * 18, 10, 9, '#2a3242');
    px(400, 70 + i * 18, 6, 5, '#0b0f17');
  }

  // Interiors (cut away).
  const interior = (x: number, y: number, w: number, h: number, wall: string, floor: string) => {
    px(x, y, w, h, wall);
    for (let i = x; i < x + w; i += 6) px(i, y, 1, h - 3, shade(wall, 0.85));
    px(x, y, w, 2, shade(wall, 0.6));
    px(x, y + h - 3, w, 3, floor);
    px(x, y + h - 3, w, 1, shade(floor, 1.4));
  };
  // Upper deck.
  poly([[60, UPPER.floor], [60, 62], [72, UPPER.top], [130, UPPER.top], [130, UPPER.floor]], '#121a28');
  interior(72, UPPER.top, 58, UPPER.floor - UPPER.top, '#121a28', '#2a3242');
  interior(132, UPPER.top, 58, UPPER.floor - UPPER.top, '#160f22', '#2a2438');
  interior(192, UPPER.top, 84, UPPER.floor - UPPER.top, '#171b22', '#30343c');
  interior(278, UPPER.top, 76, UPPER.floor - UPPER.top, '#0f1c16', '#2a3426');
  // Lower deck.
  interior(70, LOWER.top, 60, LOWER.floor - LOWER.top, '#1a1a1e', '#33333a');
  interior(132, LOWER.top, 92, LOWER.floor - LOWER.top, '#1c1712', '#3a3026');
  interior(226, LOWER.top, 128, LOWER.floor - LOWER.top, '#140f10', '#33282a');
  // Bulkheads and ceiling lights.
  for (const x of [130, 190, 276]) px(x, UPPER.top, 2, UPPER.floor - UPPER.top, '#07090f');
  for (const x of [130, 224]) px(x, LOWER.top, 2, LOWER.floor - LOWER.top, '#07090f');
  px(60, UPPER.floor, 296, 5, '#0b0f17');
  for (const x of [100, 160, 232, 316]) {
    px(x - 4, UPPER.top + 2, 9, 1, '#cfe8ff');
    px(x - 6, UPPER.top + 3, 13, 1, 'rgba(207,232,255,0.25)');
  }
  for (const x of [100, 176, 290]) px(x - 4, LOWER.top + 2, 9, 1, '#ffd9a8');
  // The ladder between decks, through a hatch in the floor.
  px(LADDER_X - 4, UPPER.floor, 9, 5, '#05070c');
  for (const dx of [-3, 3]) px(LADDER_X + dx, 76, 1, LOWER.floor - 76, '#5c6878');
  for (let y = 79; y < LOWER.floor; y += 4) px(LADDER_X - 3, y, 7, 1, '#3a4558');

  // Bridge: the canopy window shows space; consoles and the bounty board terminal.
  poly([[62, 62], [74, 52], [88, 52], [88, 74], [66, 74]], '#050812');
  for (let i = 0; i < 12; i++) px(66 + Math.floor(hash2(i, 2, 3) * 20), 54 + Math.floor(hash2(i, 3, 3) * 18), 1, 1, '#9fc8ff');
  px(62, 62, 26, 1, '#5c6878');
  px(94, 56, 22, 20, '#0a1420');
  px(94, 56, 22, 1, '#3a4558');
  px(93, 76, 24, 2, '#2a3242');
  // Captain's chair.
  px(78, 78, 8, 7, '#3a2a20');
  px(76, 74, 3, 11, '#4a3a2a');
  px(118, 78, 10, 7, '#2a3242');
  px(119, 76, 8, 2, '#4fd8ff');

  // Archive: shelves of pattern cores, one lit per known pattern.
  for (let i = 0; i < Math.min(28, look.patternsTotal); i++) {
    const col = i % 7;
    const row = Math.floor(i / 7);
    const x = col < 3 ? 136 + col * 5 : 170 + (col - 3) * 5;
    const y = 56 + row * 7;
    px(x - 1, y - 1, 5, 5, '#07090f');
    px(x, y, 3, 3, i < look.patterns ? (i % 3 === 0 ? '#f3c6ff' : '#c07cff') : '#241a33');
  }
  px(155, 80, 13, 5, '#2a2438');
  px(157, 79, 9, 1, '#c07cff');

  // Quarters: bunks and lockers.
  for (const [x, y] of [[196, 60], [196, 74], [252, 60], [252, 74]] as const) {
    px(x, y, 20, 5, '#3a3226');
    px(x, y, 20, 1, '#5a4a36');
    px(x + 1, y - 2, 6, 2, '#c9d3e0');
  }
  for (let i = 0; i < 4; i++) {
    px(222 + i * 7, 56, 6, 28, '#2a3242');
    px(226 + i * 7, 68, 1, 3, '#8a96a8');
  }

  // Hydroponics: planter troughs with grow lights.
  for (let i = 0; i < 4; i++) {
    px(282 + i * 18, 78, 14, 6, '#3a2a1a');
    px(282 + i * 18, 78, 14, 1, '#5a4228');
    px(283 + i * 18, 54, 12, 1, '#e0a0ff');
    px(283 + i * 18, 55, 12, 1, 'rgba(224,160,255,0.3)');
  }

  // Airlock: hatch with hazard stripes, suits on the wall.
  px(100, 100, 22, 26, '#2a3242');
  for (let y = 102; y < 124; y += 4) px(102, y, 18, 2, '#e0b030');
  px(108, 100, 6, 26, '#3a4558');
  for (let i = 0; i < 2; i++) {
    px(76 + i * 10, 102, 7, 12, '#c9d3e0');
    px(77 + i * 10, 103, 5, 4, '#4fd8ff');
  }

  // Workshop: fabricator, implant bench, crates.
  px(138, 104, 22, 21, '#3a3a44');
  px(141, 107, 16, 8, '#0a1018');
  px(143, 109, 12, 1, '#7dff9a');
  px(166, 114, 26, 4, '#5a4a36');
  px(168, 108, 6, 6, '#c9d3e0');
  for (let i = 0; i < Math.min(5, look.implants); i++) px(178 + i * 4, 111, 3, 3, '#ffd24a');
  for (let i = 0; i < Math.min(4, look.runes); i++) px(200 + i * 5, 118, 4, 7, '#6a3ac0');
  for (let i = 0; i < Math.min(6, look.psi); i++) px(200 + (i % 3) * 5, 104 + Math.floor(i / 3) * 5, 3, 3, '#ff8ae0');

  // Reactor: containment ring and conduits.
  ctx.strokeStyle = '#3a4558';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(290, 110, 14, 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (const x of [236, 252, 324, 340]) {
    px(x, 98, 4, 28, '#2a3242');
    px(x + 1, 98, 1, 28, '#4a5568');
  }
  px(240, 108, 36, 2, '#3a4558');
  px(304, 108, 36, 2, '#3a4558');
  return c;
}

/** The hub picture: the ship, or the inn in the fantasy setting. */
export interface HubArt {
  readonly canvas: HTMLCanvasElement;
  draw(now: number, hover: Hotspot | null): void;
  hotspotAt(x: number, y: number): Hotspot | null;
}

export function hubArt(look: ShipLook): HubArt {
  return currentSetting() === 'fantasy' ? new CaravanArt(look) : new ShipArt(look);
}
