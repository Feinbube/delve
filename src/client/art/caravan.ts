/**
 * The Magpie as a delvers' caravan (the fantasy setting's hub): two great two-storey
 * road-wagons coupled together behind a team of oxen, cut away like the ship so the same
 * stations, floors and ladder line up. The lead wagon holds the bounty board and the step
 * down to the road; the long wagon holds the grimoire, the bunks, the herb boxes under the
 * canvas, the workshop and the stove with its hearthstone. Behind it, a painted dusk over a
 * roadside camp: dithered sky bands, a low moon, layered hills and pines, a campfire,
 * fireflies and stove smoke.
 */
import { textSprite, textWidth } from './font';
import { cached, canvas, ctx2d, hash2, shade } from './pixels';
import { DECK_FLOOR, drawLife, LADDER_X } from './shiplife';
import type { Hotspot, ShipLook } from './ship';

const W = 420;
const H = 172;
const UPPER = { top: 50, floor: DECK_FLOOR.upper };
const LOWER = { top: 93, floor: DECK_FLOOR.lower };

export const CARAVAN_HOTSPOTS: Hotspot[] = [
  { station: 'board', label: 'Lead wagon: bounty board', x: 60, y: UPPER.top, w: 70, h: UPPER.floor - UPPER.top },
  { station: 'archive', label: 'Map chest: grimoire', x: 132, y: UPPER.top, w: 58, h: UPPER.floor - UPPER.top },
  { station: 'crew', label: 'Bunks', x: 192, y: UPPER.top, w: 84, h: UPPER.floor - UPPER.top },
  { station: 'ship', label: 'Herb boxes', x: 278, y: UPPER.top, w: 76, h: UPPER.floor - UPPER.top },
  { station: 'board', label: 'Wagon step: set out', x: 70, y: LOWER.top, w: 60, h: LOWER.floor - LOWER.top },
  { station: 'crew', label: 'Workshop: tattoos', x: 132, y: LOWER.top, w: 92, h: LOWER.floor - LOWER.top },
  { station: 'ship', label: 'Stove: hearthstone', x: 226, y: LOWER.top, w: 128, h: LOWER.floor - LOWER.top },
];

/** The hearthstone's glow by tier: ember, gold, rose, white gold, then a cold blue flame. */
const HEARTH = { 1: ['#ffb347', '#ff6a1a'], 2: ['#ffd87a', '#ff9a2a'], 3: ['#ffc0a0', '#ff5a5a'], 4: ['#fff4d8', '#ffc84a'], 5: ['#e0f4ff', '#6ab8ff'] } as const;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function hexA(hex: string, a: number): string {
  const h = hex.replace('#', '');
  return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${Math.max(0, Math.min(1, a))})`;
}

/** The painted dusk behind the inn (static). */
function dusk(): HTMLCanvasElement {
  return cached('caravan:dusk', () => {
    const c = canvas(W, H);
    const ctx = ctx2d(c);
    // Sky in dithered bands, deep violet overhead to ember at the horizon.
    const bands = ['#120c22', '#1c1230', '#2a163a', '#3e1c40', '#5a2440', '#7e3040', '#a8443a', '#d0683a', '#e8904a'];
    const horizon = 132;
    for (let y = 0; y < horizon; y++) {
      const f = (y / horizon) * (bands.length - 1);
      const i = Math.floor(f);
      const frac = f - i;
      for (let x = 0; x < W; x++) {
        const t = BAYER[(y % 4) * 4 + (x % 4)]! / 16;
        ctx.fillStyle = bands[Math.min(bands.length - 1, i + (frac > t ? 1 : 0))]!;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // A low moon with a soft halo.
    const halo = ctx.createRadialGradient(372, 34, 6, 372, 34, 46);
    halo.addColorStop(0, 'rgba(255,230,190,0.35)');
    halo.addColorStop(1, 'rgba(255,230,190,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(320, 0, 100, 90);
    ctx.fillStyle = '#fff0d0';
    ctx.beginPath();
    ctx.arc(372, 34, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8d4b0';
    for (const [x, y, r] of [[368, 30, 3], [376, 38, 2], [371, 40, 1.5]] as const) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Ridges, far to near, each a little darker and warmer-rimmed.
    const ridge = (base: number, amp: number, freq: number, salt: number, color: string, rim: string) => {
      for (let x = 0; x < W; x++) {
        const y = Math.round(base - amp * (0.5 + 0.5 * Math.sin(x * freq + salt)) - amp * 0.4 * Math.sin(x * freq * 2.7 + salt * 2) - hash2(x >> 2, salt, 61) * 2);
        ctx.fillStyle = rim;
        ctx.fillRect(x, y, 1, 1);
        ctx.fillStyle = color;
        ctx.fillRect(x, y + 1, 1, H - y);
      }
    };
    ridge(108, 22, 0.018, 1, '#3a2038', '#6a3044');
    ridge(124, 14, 0.031, 4, '#2a1828', '#4a2434');
    // Pines on the near ridge.
    for (let i = 0; i < 26; i++) {
      const x = Math.floor(hash2(i, 1, 71) * W);
      const h = 8 + Math.floor(hash2(i, 2, 71) * 10);
      const base = 128 + Math.floor(hash2(i, 3, 71) * 6);
      ctx.fillStyle = '#1a1018';
      for (let k = 0; k < h; k++) {
        const half = Math.floor((k / h) * 4);
        ctx.fillRect(x - half, base - h + k, half * 2 + 1, 1);
      }
    }
    ridge(142, 4, 0.05, 9, '#140c12', '#24141c');
    // The road the caravan stands on, rutted by its wheels.
    ctx.fillStyle = '#3a2620';
    ctx.fillRect(0, 150, W, H - 150);
    ctx.fillStyle = '#2a1a16';
    for (const y of [154, 160]) ctx.fillRect(0, y, W, 1);
    for (let x = 0; x < W; x += 3) if (hash2(x, 7, 17) > 0.6) ctx.fillRect(x, 151 + Math.floor(hash2(x, 8, 17) * 18), 2, 1);
    // A small tent and a log by the campfire, off the road.
    ctx.fillStyle = '#4a3020';
    ctx.beginPath();
    ctx.moveTo(386, 150);
    ctx.lineTo(402, 130);
    ctx.lineTo(418, 150);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6a4a2e';
    ctx.fillRect(401, 130, 2, 20);
    ctx.fillStyle = '#1a100a';
    ctx.fillRect(399, 142, 6, 8);
    ctx.fillStyle = '#3a2416';
    ctx.fillRect(382, 162, 16, 3);
    return c;
  });
}

export class CaravanArt {
  readonly canvas = canvas(W, H);
  private readonly ctx = ctx2d(this.canvas);
  private readonly inn: HTMLCanvasElement;

  constructor(private readonly look: ShipLook) {
    this.inn = renderInn(look);
  }

  draw(now: number, hover: Hotspot | null): void {
    const ctx = this.ctx;
    ctx.drawImage(dusk(), 0, 0);
    this.drawSky(now);
    ctx.drawImage(this.inn, 0, 0);
    this.drawLive(now);
    drawLife(ctx, { crew: this.look.crew, plants: this.look.plants, core: this.look.core }, now);
    this.drawOutside(now);
    if (hover) {
      ctx.strokeStyle = '#e8b84a';
      ctx.lineWidth = 1;
      ctx.strokeRect(hover.x + 0.5, hover.y + 0.5, hover.w - 1, hover.h - 1);
      ctx.fillStyle = 'rgba(232,184,74,0.1)';
      ctx.fillRect(hover.x, hover.y, hover.w, hover.h);
      const label = textSprite(hover.label.toUpperCase(), '#fff0c8', '#1a0e08');
      const lx = Math.round(Math.max(2, Math.min(W - label.width - 2, hover.x + hover.w / 2 - label.width / 2)));
      ctx.drawImage(label, lx, hover.y < 70 ? 4 : 150);
    }
  }

  hotspotAt(x: number, y: number): Hotspot | null {
    return CARAVAN_HOTSPOTS.find((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h) ?? null;
  }

  private drawSky(now: number): void {
    const ctx = this.ctx;
    for (let i = 0; i < 40; i++) {
      const x = Math.floor(hash2(i, 0, 13) * W);
      const y = Math.floor(hash2(i, 1, 13) * 46);
      const tw = 0.2 + 0.6 * Math.abs(Math.sin(now / 900 + i));
      ctx.fillStyle = `rgba(255,240,220,${tw})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  /** Stove smoke, the campfire, fireflies by the road, the lantern on the lead wagon. */
  private drawOutside(now: number): void {
    const ctx = this.ctx;
    const t = now / 1000;
    for (let i = 0; i < 7; i++) {
      const age = (t * 0.35 + i / 7) % 1;
      const x = 307 + Math.sin(age * 5 + i) * 3 + age * 22;
      const y = 10 - age * 16;
      const r = 1.5 + age * 4;
      ctx.fillStyle = `rgba(150,130,140,${0.35 * (1 - age)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 9; i++) {
      const x = Math.round(10 + hash2(i, 4, 31) * 400 + Math.sin(t * 0.7 + i * 2) * 8);
      const y = Math.round(146 + hash2(i, 5, 31) * 20 + Math.sin(t * 1.1 + i) * 3);
      const on = Math.sin(t * 2 + i * 1.3) > 0.2;
      if (!on) continue;
      ctx.fillStyle = 'rgba(220,255,140,0.25)';
      ctx.fillRect(x - 1, y - 1, 3, 3);
      ctx.fillStyle = '#eaff9a';
      ctx.fillRect(x, y, 1, 1);
    }
    // The campfire by the tent.
    const cf = { x: 372, y: 160 };
    const cg = ctx.createRadialGradient(cf.x, cf.y, 1, cf.x, cf.y, 26);
    cg.addColorStop(0, `rgba(255,170,80,${0.35 + 0.1 * Math.sin(t * 7)})`);
    cg.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(cf.x - 26, cf.y - 26, 52, 40);
    ctx.fillStyle = '#4a2e1a';
    ctx.fillRect(cf.x - 5, cf.y + 2, 11, 2);
    for (let i = 0; i < 5; i++) {
      const h = 3 + Math.round(3 * Math.abs(Math.sin(t * 9 + i * 1.7)) + hash2(Math.floor(t * 12), i, 9) * 2);
      ctx.fillStyle = i % 2 ? '#ff7a1a' : '#ffd060';
      ctx.fillRect(cf.x - 4 + i * 2, cf.y + 2 - h, 2, h);
    }
    // The oxen flick their tails and nod.
    for (const [ox, k] of [[8, 0], [26, 1]] as const) {
      const nod = Math.sin(t * 1.3 + k * 2) > 0.7 ? 1 : 0;
      ctx.fillStyle = '#2a1a12';
      ctx.fillRect(ox - 1, 124 + nod, 4, 3);
      ctx.fillStyle = '#e8dcc0';
      ctx.fillRect(ox - 1, 123 + nod, 1, 1);
      const tail = Math.sin(t * 2 + k) > 0 ? 1 : -1;
      ctx.fillStyle = '#3a2416';
      ctx.fillRect(ox + 13, 128, 1, 6);
      ctx.fillRect(ox + 13 + tail, 134, 1, 2);
    }
    const flick = 0.75 + 0.25 * Math.sin(t * 9) * Math.sin(t * 5.3);
    const g = ctx.createRadialGradient(52, 110, 1, 52, 110, 20);
    g.addColorStop(0, `rgba(255,190,100,${0.4 * flick})`);
    g.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.fillStyle = g;
    ctx.fillRect(30, 90, 44, 40);
    ctx.fillStyle = '#ffd890';
    ctx.fillRect(51, 108, 3, 4);
  }

  /** Candles, the grimoire's glow, the garden, and the hearth. */
  private drawLive(now: number): void {
    const ctx = this.ctx;
    const t = now / 1000;
    // Candle pools of light in each room.
    const candles = [
      ...[100, 160, 232, 316].map((x) => ({ x, y: UPPER.top + 6 })),
      ...[100, 176].map((x) => ({ x, y: LOWER.top + 6 })),
    ];
    candles.forEach((c, i) => {
      const f = 0.8 + 0.2 * Math.sin(t * 7 + i * 1.7) * Math.sin(t * 3.1 + i);
      const g = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, 22);
      g.addColorStop(0, `rgba(255,200,120,${0.22 * f})`);
      g.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = g;
      ctx.fillRect(c.x - 22, c.y - 6, 44, 34);
      ctx.fillStyle = f > 0.9 ? '#fff0b0' : '#ffc860';
      ctx.fillRect(c.x, c.y - 2, 1, 2);
    });
    // The grimoire on its lectern glows with what the company knows.
    const fill = this.look.patterns / Math.max(1, this.look.patternsTotal);
    const gx = 161;
    const gy = 72;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2);
    const glow = ctx.createRadialGradient(gx, gy, 1, gx, gy, 10 + fill * 8);
    glow.addColorStop(0, `rgba(190,140,255,${0.25 + fill * 0.4 + pulse * 0.1})`);
    glow.addColorStop(1, 'rgba(190,140,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(gx - 20, gy - 20, 40, 34);
    for (let i = 0; i < 3; i++) {
      const a = t * 1.3 + i * 2.1;
      ctx.fillStyle = 'rgba(243,214,255,0.8)';
      ctx.fillRect(gx + Math.round(Math.cos(a) * 6), gy - 6 + Math.round(Math.sin(a * 1.4) * 3), 1, 1);
    }
    // Herbs sway in their beds.
    for (let i = 0; i < this.look.plants * 3; i++) {
      const px = 288 + i * 18;
      const sway = Math.round(Math.sin(t * 1.5 + i) * 1.5);
      ctx.fillStyle = '#7ab84a';
      for (let k = 0; k < 9; k++) ctx.fillRect(px + Math.round(Math.sin(k * 0.8 + t + i) * 2) + (k > 5 ? sway : 0), 76 - k, 1, 1);
      ctx.fillStyle = Math.floor(t * 2 + i) % 2 ? '#ffe08a' : '#ffb0c8';
      ctx.fillRect(px + sway, 66, 2, 2);
      ctx.fillRect(px + 3 + sway, 70, 1, 1);
    }
    // The hearth: fire, and the hearthstone above it burning brighter with each tier.
    const [hi, lo] = HEARTH[this.look.core];
    const fx = 290;
    const fy = 120;
    const hg = ctx.createRadialGradient(fx, fy - 6, 2, fx, fy - 6, 26 + this.look.core * 4);
    hg.addColorStop(0, hexA(hi, 0.45 + 0.15 * Math.sin(t * 6)));
    hg.addColorStop(1, hexA(lo, 0));
    ctx.fillStyle = hg;
    ctx.fillRect(fx - 50, LOWER.top, 100, LOWER.floor - LOWER.top);
    for (let i = 0; i < 7; i++) {
      const h = 4 + Math.round(3 * Math.abs(Math.sin(t * 8 + i * 1.9)) + hash2(Math.floor(t * 12), i, 3) * 3);
      ctx.fillStyle = i % 2 ? lo : hi;
      ctx.fillRect(fx - 7 + i * 2, fy + 3 - h, 2, h);
    }
    ctx.fillStyle = '#fff6d8';
    ctx.fillRect(fx - 2, fy, 5, 1);
    // The hearthstone set in the chimney breast.
    const sp = 0.5 + 0.5 * Math.sin(t * (2 + this.look.core));
    ctx.fillStyle = hexA(hi, 0.5 + sp * 0.4);
    ctx.fillRect(fx - 3, 100, 7, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(fx - 1 + Math.round(sp * 2), 101, 1, 1);
    // Lit windows flicker on the outside wall.
    for (const [x, y] of [[48, 66], [366, 66], [366, 106]] as const) {
      ctx.fillStyle = Math.sin(t * 3 + x) > -0.6 ? '#ffc860' : '#e0a040';
      ctx.fillRect(x, y, 5, 7);
    }
  }
}

/** The static caravan: canvas roofs, timber bodies, wheels, oxen, rooms and furniture. */
function renderInn(look: ShipLook): HTMLCanvasElement {
  const c = canvas(W, H);
  const ctx = ctx2d(c);
  const px = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  // The livery paints the shutters, trim and sign.
  const paint = look.hull ?? '#3a4458';
  const trim = look.trim ?? '#e0b030';
  const timber = '#3a2416';
  const beam = '#5a3820';

  // Canvas roofs: a hooped bonnet over each wagon, the lead one short, the long one behind.
  const bonnet = (x0: number, x1: number) => {
    const mid = (x0 + x1) / 2;
    const half = (x1 - x0) / 2;
    for (let x = x0; x < x1; x++) {
      const d = (x - mid) / half;
      const top = Math.round(49 - 34 * Math.sqrt(Math.max(0, 1 - d * d * d * d)));
      px(x, top, 1, 49 - top, '#0c0808');
      px(x, top + 1, 1, 48 - top, shade('#d8c8a0', 0.62 + 0.3 * (1 - Math.abs(d)) - (top + 1 > 30 ? 0 : 0.05)));
      if ((x - x0) % 22 === 11) px(x, top + 1, 2, 48 - top, '#7a5430');
    }
    for (let y = 22; y < 49; y += 9) for (let x = x0 + 4; x < x1 - 4; x++) if ((x + y) % 5 === 0) px(x, y, 1, 1, '#9a8a68');
    px(x0, 47, x1 - x0, 2, '#5a3820');
  };
  bonnet(38, 132);
  bonnet(132, 382);
  // The stovepipe through the canvas.
  px(302, 2, 8, 26, '#3a3438');
  px(301, 2, 10, 2, '#5a5458');
  px(302, 12, 8, 1, '#5a5458');
  // Shell of the wagons: planked timber bodies on a chassis beam.
  px(56, 49, 308, 80, '#1a100a');
  px(130, 49, 2, 80, '#0c0806');
  px(52, 128, 316, 6, '#3a2416');
  px(52, 128, 316, 1, '#5a3820');
  px(126, 136, 10, 2, '#5a5a60');
  // Big spoked wheels, three under the long wagon and two under the lead one.
  for (const wx of [72, 116, 168, 262, 346]) {
    ctx.fillStyle = '#2a1a10';
    ctx.beginPath();
    ctx.arc(wx, 140, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6a4426';
    ctx.beginPath();
    ctx.arc(wx, 140, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a1a10';
    ctx.beginPath();
    ctx.arc(wx, 140, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6a4426';
    ctx.lineWidth = 1;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(wx + 0.5, 140.5);
      ctx.lineTo(wx + 0.5 + Math.cos(a) * 9, 140.5 + Math.sin(a) * 9);
      ctx.stroke();
    }
    px(wx - 2, 138, 4, 4, '#8a8a90');
  }
  // The team: two oxen in a yoke, the pole running back to the lead wagon.
  px(10, 124, 34, 2, '#5a3820');
  for (const ox of [8, 26]) {
    px(ox, 126, 14, 8, '#6a4a32');
    px(ox, 126, 14, 1, '#8a6a48');
    px(ox - 3, 123, 5, 6, '#5a3e2a');
    px(ox - 4, 122, 1, 2, '#e8dcc0');
    px(ox + 2, 122, 1, 2, '#e8dcc0');
    for (const lx of [ox + 1, ox + 4, ox + 9, ox + 12]) px(lx, 134, 2, 16, '#4a3020');
    for (const lx of [ox + 1, ox + 4, ox + 9, ox + 12]) px(lx, 149, 2, 1, '#1a100a');
  }
  px(36, 129, 18, 2, '#5a3820');
  px(56, 49, 308, 1, beam);
  // Interiors (cut away): plaster walls with wood panelling and board floors.
  const room = (x: number, y: number, w: number, h: number, wall: string, floor: string) => {
    px(x, y, w, h, wall);
    for (let i = x + 3; i < x + w; i += 7) px(i, y + 2, 1, h - 5, shade(wall, 0.9));
    px(x, y + h - 12, w, 9, shade(wall, 0.7));
    px(x, y + h - 12, w, 1, shade(wall, 1.15));
    px(x, y + h - 3, w, 3, floor);
    px(x, y + h - 3, w, 1, shade(floor, 1.4));
  };
  room(62, UPPER.top, 68, UPPER.floor - UPPER.top, '#4a3026', '#6a4426');
  room(132, UPPER.top, 58, UPPER.floor - UPPER.top, '#3a2a30', '#5a3a24');
  room(192, UPPER.top, 84, UPPER.floor - UPPER.top, '#4e3828', '#6a4426');
  room(278, UPPER.top, 76, UPPER.floor - UPPER.top, '#2e3426', '#5a4026');
  room(62, LOWER.top, 68, LOWER.floor - LOWER.top, '#3e2c22', '#4a3a2e');
  room(132, LOWER.top, 92, LOWER.floor - LOWER.top, '#3a2c22', '#5a3a24');
  room(226, LOWER.top, 128, LOWER.floor - LOWER.top, '#3a2620', '#4a3a2e');
  // Posts and beams.
  for (const x of [60, 130, 190, 276, 354]) px(x, UPPER.top, 2, UPPER.floor - UPPER.top, timber);
  for (const x of [60, 130, 224, 354]) px(x, LOWER.top, 2, LOWER.floor - LOWER.top, timber);
  px(56, UPPER.floor, 300, 5, timber);
  px(56, UPPER.floor, 300, 1, beam);
  // Outer walls with lit windows and painted shutters.
  px(40, 52, 16, 76, '#2a1a10');
  px(364, 52, 16, 76, '#2a1a10');
  for (const [x, y] of [[48, 66], [366, 66], [366, 106]] as const) {
    px(x - 1, y - 1, 7, 9, timber);
    px(x - 4, y - 1, 3, 9, paint);
    px(x + 6, y - 1, 3, 9, paint);
  }
  // The name painted on the long wagon's canvas.
  px(198, 22, 74, 13, paint);
  px(198, 22, 74, 1, trim);
  px(198, 34, 74, 1, trim);
  const name = textSprite('THE MAGPIE', trim, '#0c0806');
  ctx.drawImage(name, 235 - textWidth('THE MAGPIE') / 2, 25);
  // A lantern by the door.
  px(50, 106, 5, 7, '#2a1a10');

  // The ladder between floors, through a trapdoor.
  px(LADDER_X - 4, UPPER.floor, 9, 5, '#120a06');
  for (const dx of [-3, 3]) px(LADDER_X + dx, 76, 1, LOWER.floor - 76, '#7a5430');
  for (let y = 79; y < LOWER.floor; y += 4) px(LADDER_X - 3, y, 7, 1, '#5a3a20');

  // Lead wagon: the bounty board, a long table, a candle wheel.
  px(92, 56, 26, 20, '#7a5a34');
  px(92, 56, 26, 1, '#a07a48');
  for (let i = 0; i < 7; i++) {
    const nx = 94 + Math.floor(hash2(i, 1, 9) * 18);
    const ny = 58 + Math.floor(hash2(i, 2, 9) * 12);
    px(nx, ny, 5, 6, i === 0 ? '#ffe08a' : '#e8dcc0');
    px(nx + 2, ny, 1, 1, '#b8262e');
  }
  px(76, 80, 46, 3, '#6a4426');
  px(78, 83, 2, 5, '#4a2e1a');
  px(118, 83, 2, 5, '#4a2e1a');
  px(94, 52, 12, 1, '#2a1a10');

  // Map chest and grimoire: shelves of books, a spine lit for each known technique.
  for (let i = 0; i < Math.min(28, look.patternsTotal); i++) {
    const col = i % 7;
    const row = Math.floor(i / 7);
    const x = col < 3 ? 135 + col * 5 : 169 + (col - 3) * 5;
    const y = 55 + row * 7;
    const known = i < look.patterns;
    px(x - 1, y + 5, 6, 1, '#4a2e1a');
    px(x, y, 3, 5, known ? ['#b8262e', '#3a6a9a', '#4a8a3a', '#c8902a', '#7a4aa8'][i % 5]! : '#2a1e1a');
    if (known && i % 3 === 0) px(x + 1, y + 1, 1, 1, '#ffe08a');
  }
  px(156, 76, 10, 9, '#5a3a22');
  px(154, 74, 14, 2, '#7a5430');
  px(156, 72, 10, 2, '#e8dcc0');

  // Bunks, a chest, a rug.
  for (const [x, y] of [[196, 60], [196, 74], [252, 60], [252, 74]] as const) {
    px(x, y, 20, 5, '#5a3a22');
    px(x, y, 20, 1, '#7a5430');
    px(x + 1, y - 2, 6, 2, '#e8dcc0');
    px(x + 7, y - 2, 12, 2, '#7a2a2a');
  }
  px(196, 60, 1, 24, '#3a2416');
  px(271, 60, 1, 24, '#3a2416');
  px(224, 76, 22, 6, '#5a3a22');
  px(224, 76, 22, 1, trim);
  px(222, 85, 28, 1, '#7a2a2a');

  // Herb boxes under a rolled-back flap of canvas.
  px(286, UPPER.top, 60, 3, '#7aa8c8');
  for (let i = 0; i < 4; i++) {
    px(282 + i * 18, 78, 14, 6, '#4a2e1a');
    px(282 + i * 18, 78, 14, 1, '#6a4426');
    px(283 + i * 18, 77, 12, 1, '#2a1a10');
  }

  // The wagon step: the back door, cloaks on pegs.
  px(98, 101, 24, 27, timber);
  px(100, 104, 20, 24, '#5a3820');
  px(102, 102, 16, 2, '#5a3820');
  for (let x = 102; x < 120; x += 4) px(x, 104, 1, 24, '#4a2e1a');
  px(116, 114, 2, 2, '#c8a050');
  for (let i = 0; i < 2; i++) {
    px(76 + i * 10, 102, 1, 1, '#c8a050');
    px(74 + i * 10, 103, 6, 12, i ? '#4a5a2a' : '#6a2a2a');
  }

  // Workshop: anvil, the tattooist's chair, shelves of what came home.
  px(140, 116, 14, 4, '#5a5a60');
  px(138, 114, 18, 2, '#7a7a80');
  px(144, 120, 6, 5, '#4a4a50');
  px(166, 114, 26, 4, '#6a4426');
  px(168, 108, 6, 6, '#e8dcc0');
  for (let i = 0; i < Math.min(5, look.implants); i++) px(178 + i * 4, 111, 3, 3, '#3a6a9a');
  for (let i = 0; i < Math.min(4, look.runes); i++) px(200 + i * 5, 118, 4, 7, '#5a5048');
  for (let i = 0; i < Math.min(4, look.runes); i++) px(201 + i * 5, 120, 2, 1, '#7affc8');
  for (let i = 0; i < Math.min(6, look.psi); i++) px(200 + (i % 3) * 5, 104 + Math.floor(i / 3) * 5, 3, 3, '#c8a0ff');

  // The stove: an iron-bound stone hearth and its flue.
  px(270, 96, 40, 32, '#5e544a');
  for (let y = 96; y < 128; y += 4) for (let x = 270 + ((y / 4) % 2) * 4; x < 310; x += 8) px(x, y, 1, 4, '#3e362e');
  for (let y = 96; y < 128; y += 4) px(270, y, 40, 1, '#3e362e');
  px(278, 108, 24, 20, '#140a06');
  px(276, 106, 28, 2, '#6e645a');
  px(250, 120, 12, 6, '#4a2e1a');
  for (let i = 0; i < 3; i++) px(251 + i * 4, 117, 3, 3, '#6a4426');
  px(320, 110, 20, 3, '#6a4426');
  px(322, 113, 2, 15, '#4a2e1a');
  px(336, 113, 2, 15, '#4a2e1a');
  px(324, 107, 4, 3, '#c8c8c0');
  return c;
}
