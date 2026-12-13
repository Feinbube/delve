/**
 * Sci-fi biomes: the same six slots as the fantasy biomes (biomes.ts), drawn as sci-fi
 * places. The first slot ('castle') is the classic derelict deck that terrain.ts draws
 * itself, so a faction's sites in that slot look as they always have. Art only.
 */
import { hash2, shade } from './pixels';
import type { Biome } from './biomes';
import type { StaticLight, Theme } from './terrain';

export const SCIFI_BIOME_NAMES: Record<Biome, string> = {
  castle: 'Derelict hulk',
  dwarven: 'Foundry station',
  mushroom: 'Xeno hive',
  roots: 'Void-torn wreck',
  temple: 'Signal chapel',
  crystal: 'Crystal tomb',
};

/** Palettes per biome (the faction keeps its accent). The first slot uses the faction's own theme. */
export const SCIFI_BIOME_THEMES: Record<Exclude<Biome, 'castle'>, Omit<Theme, 'accent'>> = {
  dwarven: { floor: '#3c3632', wallTop: '#100d0b', wallFace: '#50463f', platform: '#58524b', light: '#ff9a3a', decal: '#6a3a10', ambient: 'rgba(14,6,2,0.35)' },
  mushroom: { floor: '#2f2a37', wallTop: '#0c0a10', wallFace: '#3d3149', platform: '#4b3f57', light: '#b6ff4a', decal: '#3a5a1a', ambient: 'rgba(6,10,4,0.39)' },
  roots: { floor: '#272734', wallTop: '#06060a', wallFace: '#333349', platform: '#3d3d57', light: '#b48cff', decal: '#2a1a4a', ambient: 'rgba(6,2,14,0.43)' },
  temple: { floor: '#322a2f', wallTop: '#0c080a', wallFace: '#4b363f', platform: '#503a44', light: '#ff5a4a', decal: '#5a1420', ambient: 'rgba(14,2,4,0.39)' },
  crystal: { floor: '#273237', wallTop: '#080c0e', wallFace: '#364b52', platform: '#3f5a61', light: '#7fe0e8', decal: '#1e4a50', ambient: 'rgba(2,10,12,0.35)' },
};

type Px = (x: number, y: number, color: string, w?: number, h?: number) => void;

const T = 16;

/** A plain hull plate, the base most sci-fi floors share. */
function plate(px: Px, X: number, Y: number, tone: string): void {
  px(X, Y, tone, T, T);
  px(X, Y, shade(tone, 1.22), T, 1);
  px(X, Y, shade(tone, 1.1), 1, T);
  px(X, Y + T - 1, shade(tone, 0.6), T, 1);
  px(X + T - 1, Y, shade(tone, 0.7), 1, T);
}

export function scifiFloor(px: Px, biome: Biome, tx: number, ty: number, base: string, seed: number, theme: Theme, lights: StaticLight[]): void {
  const X = tx * T;
  const Y = ty * T;
  const h = (k: number) => hash2(tx, ty, seed + k);
  const tone = shade(base, 0.92 + h(1) * 0.16);
  switch (biome) {
    case 'dwarven': {
      // Heavy grating over a glowing melt channel, hazard chevrons, bolted plates.
      plate(px, X, Y, tone);
      const r = h(40);
      if (r < 0.05) {
        px(X + 2, Y + 2, '#3a1606', 12, 12);
        px(X + 3, Y + 3, '#c8501a', 10, 10);
        for (let i = 0; i < 5; i++) px(X + 2, Y + 3 + i * 2, shade(tone, 0.7), 12, 1);
        lights.push({ x: X + 8, y: Y + 8, radius: 18, color: '#ff7a2a' });
      } else if (r < 0.1) {
        for (let i = 0; i < T; i += 4) px(X + i, Y + 6, '#e0a030', 2, 4);
      } else {
        for (const [dx, dy] of [[2, 2], [13, 2], [2, 13], [13, 13]] as const) px(X + dx, Y + dy, shade(tone, 1.5));
        px(X + 7, Y + 1, shade(tone, 0.8), 1, T - 2);
      }
      return;
    }
    case 'mushroom': {
      // Plating half-swallowed by resin, with glowing egg pods and slime.
      plate(px, X, Y, tone);
      if (h(2) < 0.55) {
        for (let i = 0; i < 4; i++) px(X + Math.floor(h(10 + i) * 10), Y + Math.floor(h(14 + i) * 10), shade('#3a2a44', 0.85 + h(18 + i) * 0.3), 5 + Math.floor(h(22 + i) * 4), 4);
      }
      const r = h(40);
      if (r < 0.07) {
        const cx = X + 4 + Math.floor(h(41) * 7);
        const cy = Y + 4 + Math.floor(h(42) * 7);
        px(cx, cy, '#4a6a1a', 5, 5);
        px(cx + 1, cy + 1, '#b6ff4a', 3, 3);
        px(cx + 1, cy + 1, '#eaffb0', 1, 1);
        lights.push({ x: cx + 2, y: cy + 2, radius: 16, color: '#b6ff4a' });
      } else if (r < 0.16) {
        for (let x = 0; x < T; x++) px(X + x, Y + 8 + Math.round(Math.sin((x + tx * 16) / 3)), 'rgba(182,255,74,0.25)', 1, 1);
      }
      return;
    }
    case 'roots': {
      // Warped, cracked plating with loose cables snaking across, void light in the cracks.
      plate(px, X, Y, tone);
      const r = h(40);
      if (r < 0.2) {
        const y0 = Y + 3 + Math.floor(h(41) * 10);
        const col = h(43) < 0.5 ? '#1a1a1a' : '#3a2a1a';
        for (let x = 0; x < T; x++) px(X + x, y0 + Math.round(Math.sin((x + tx * 16) / 4) * 1.5), col, 1, 2);
      } else if (r < 0.32) {
        let x = X + 3 + Math.floor(h(44) * 6);
        for (let y = Y + 2; y < Y + 14; y++) {
          x += h(45 + y) < 0.5 ? -1 : 1;
          px(x, y, '#b48cff');
        }
        lights.push({ x: X + 8, y: Y + 8, radius: 12, color: '#b48cff' });
      } else if (r < 0.4) {
        px(X + 4, Y + 4, shade(tone, 1.3), 6, 3);
        px(X + 4, Y + 7, shade(tone, 0.5), 6, 1);
      }
      return;
    }
    case 'temple': {
      // Polished dark tiles with red circuit-glyph inlay; candle stubs on some.
      px(X, Y, shade(base, 0.6), T, T);
      px(X + 1, Y + 1, tone, 14, 14);
      px(X + 1, Y + 1, shade(tone, 1.3), 14, 1);
      if ((tx * 3 + ty) % 5 === 0) {
        // The Signal's sigil: a ringed diamond.
        const c = shade(theme.light, 0.45);
        for (let i = 0; i < 4; i++) {
          px(X + 8 - i, Y + 4 + i, c);
          px(X + 8 + i, Y + 4 + i, c);
          px(X + 8 - i, Y + 11 - i, c);
          px(X + 8 + i, Y + 11 - i, c);
        }
        px(X + 8, Y + 7, c, 1, 2);
      }
      if (h(40) < 0.05) {
        for (const dx of [4, 8, 11]) {
          px(X + dx, Y + 8, '#d8ccb8', 1, 3);
          px(X + dx, Y + 7, '#ffb060', 1, 1);
        }
        lights.push({ x: X + 8, y: Y + 7, radius: 14, color: '#ffa060' });
      }
      return;
    }
    case 'crystal': {
      // Hexagonal-ish tomb tiles with cyan seams, crystals growing through.
      px(X, Y, shade(base, 0.55), T, T);
      const off = ty % 2 ? 4 : 0;
      for (let i = -1; i < 2; i++) px(X + off + i * 8 + 1, Y + 1, tone, 7, 14);
      px(X, Y + 15, shade(theme.light, 0.3), T, 1);
      if (h(40) < 0.07) {
        const cx = X + 4 + Math.floor(h(41) * 8);
        px(cx, Y + 5, '#e0ffff', 1, 7);
        px(cx + 1, Y + 7, '#7fe0e8', 2, 5);
        px(cx - 1, Y + 9, '#3a9aa8', 1, 3);
        lights.push({ x: cx, y: Y + 8, radius: 14, color: '#7fe0e8' });
      }
      return;
    }
    default:
      return;
  }
}

/** Wall top for a sci-fi biome; the first slot keeps terrain.ts's own plating (returns false). */
export function scifiWallTop(px: Px, biome: Biome, tx: number, ty: number, top: string, seed: number): boolean {
  const X = tx * T;
  const Y = ty * T;
  const h = (k: number) => hash2(tx, ty, seed + k);
  switch (biome) {
    case 'dwarven':
      px(X, Y, top, T, T);
      px(X + 1, Y + 1, shade(top, 1.4), T - 2, T - 2);
      px(X + 2, Y + 2, top, T - 4, T - 4);
      if ((tx + ty) % 3 === 0) for (let i = 0; i < T; i += 4) px(X + i, Y + 7, '#a87a20', 2, 2);
      return true;
    case 'mushroom':
      px(X, Y, top, T, T);
      for (let i = 0; i < 4; i++) px(X + Math.floor(h(92 + i) * 12), Y + Math.floor(h(96 + i) * 12), '#2e2438', 4, 3);
      if (h(100) < 0.15) px(X + 6, Y + 6, '#6a9a2a', 3, 3);
      return true;
    case 'roots':
      px(X, Y, top, T, T);
      px(X + 2, Y + 2, shade(top, 1.6), T - 4, 1);
      if (h(100) < 0.25) px(X + Math.floor(h(101) * 12), Y + 4 + Math.floor(h(102) * 8), '#6a4aa8', 3, 1);
      return true;
    case 'temple':
      px(X, Y, top, T, T);
      px(X + 1, Y + 1, shade(top, 1.5), T - 2, 1);
      px(X + 6, Y + 6, '#3a1018', 4, 4);
      return true;
    case 'crystal':
      px(X, Y, top, T, T);
      for (let i = 0; i < 3; i++) px(X + Math.floor(h(92 + i) * 12), Y + Math.floor(h(96 + i) * 12), shade(top, 2), 3, 2);
      if (h(100) < 0.2) px(X + 7, Y + 4, '#3a9aa8', 2, 6);
      return true;
    default:
      return false;
  }
}

/** Wall face features for a sci-fi biome; the first slot keeps terrain.ts's own (returns false). */
export function scifiWallFace(px: Px, biome: Biome, tx: number, ty: number, face: string, faceY: number, seed: number, lights: StaticLight[]): boolean {
  const X = tx * T;
  const r = hash2(tx, ty, seed + 7);
  const h = (k: number) => hash2(tx, ty, seed + k);
  switch (biome) {
    case 'dwarven': {
      // Girders, furnace vents and a rotating warning lamp.
      if (tx % 3 === 0) {
        px(X + 2, faceY, '#4a4440', 3, T - 7);
        px(X + 2, faceY, '#6a625a', 1, T - 7);
        for (let i = 0; i < 4; i++) px(X + 5 + i * 2, faceY + 1 + i * 2, '#4a4440', 2, 1);
      } else if (r < 0.24) {
        px(X + 3, faceY + 3, '#1a0a04', 10, 6);
        for (let i = 0; i < 3; i++) px(X + 4, faceY + 4 + i * 2, '#ff7a2a', 8, 1);
        lights.push({ x: X + 8, y: faceY + 6, radius: 30, color: '#ff8a3a' });
      } else if (r < 0.34) {
        px(X + 6, faceY + 2, '#3a2a1a', 4, 2);
        px(X + 6, faceY, '#ffb020', 4, 2);
        lights.push({ x: X + 8, y: faceY + 1, radius: 18, color: '#ffb020' });
      }
      return true;
    }
    case 'mushroom': {
      // Ribbed resin grown over the plates, and glowing sacs.
      for (let i = 0; i < T; i += 3) px(X + i, faceY, shade('#3a2a44', 0.9 + h(20 + i) * 0.3), 2, T - 7);
      if (r < 0.28) {
        px(X + 4, faceY + 3, '#4a6a1a', 8, 6);
        px(X + 5, faceY + 4, '#b6ff4a', 6, 4);
        px(X + 6, faceY + 4, '#eaffb0', 2, 1);
        lights.push({ x: X + 8, y: faceY + 6, radius: 26, color: '#b6ff4a' });
      }
      return true;
    }
    case 'roots': {
      // Torn panels, dangling cables, a seam of void light.
      for (let i = 0; i < 3; i++) {
        const x = X + Math.floor(h(20 + i) * 15);
        px(x, faceY, '#111116', 1, 3 + Math.floor(h(23 + i) * 8));
      }
      if (r < 0.2) {
        let x = X + 6;
        for (let y = faceY + 1; y < faceY + 10; y++) {
          x += h(30 + y) < 0.5 ? -1 : 1;
          px(x, y, '#e0d0ff', 1, 1);
          px(x + 1, y, '#8a5aff', 1, 1);
        }
        lights.push({ x: X + 7, y: faceY + 5, radius: 26, color: '#b48cff' });
      } else if (r < 0.34) {
        px(X + 3, faceY + 2, shade(face, 0.4), 9, 6);
        px(X + 4, faceY + 3, shade(face, 1.2), 3, 2);
      }
      return true;
    }
    case 'temple': {
      // Red-lit glass panels, candle racks and the Signal glyph.
      if (r < 0.22) {
        px(X + 4, faceY + 1, '#1a0608', 8, 9);
        px(X + 5, faceY + 2, '#a8202a', 6, 7);
        px(X + 5, faceY + 2, '#ff8a6a', 6, 1);
        px(X + 7, faceY + 4, '#ff8a6a', 2, 3);
        lights.push({ x: X + 8, y: faceY + 5, radius: 28, color: '#ff5a4a' });
      } else if (r < 0.36) {
        px(X + 3, faceY + 7, '#3a2a20', 10, 1);
        for (const dx of [4, 7, 10]) {
          px(X + dx, faceY + 4, '#d8ccb8', 1, 3);
          px(X + dx, faceY + 3, '#ffc060', 1, 1);
        }
        lights.push({ x: X + 8, y: faceY + 4, radius: 18, color: '#ffa060' });
      } else if (r < 0.46) {
        for (let i = 0; i < 4; i++) {
          px(X + 8 - i, faceY + 1 + i, '#ff5a4a');
          px(X + 8 + i, faceY + 1 + i, '#ff5a4a');
          px(X + 8 - i, faceY + 8 - i, '#ff5a4a');
          px(X + 8 + i, faceY + 8 - i, '#ff5a4a');
        }
      }
      return true;
    }
    case 'crystal': {
      // Tomb panels with cyan seams; crystal clusters breaking through.
      px(X, faceY + 5, '#3a9aa8', T, 1);
      if (r < 0.3) {
        const cx = X + 3 + Math.floor(h(30) * 8);
        px(cx, faceY + 1, '#e0ffff', 1, 8);
        px(cx + 1, faceY + 3, '#7fe0e8', 2, 6);
        px(cx - 2, faceY + 5, '#3a9aa8', 2, 4);
        lights.push({ x: cx, y: faceY + 4, radius: 24, color: '#7fe0e8' });
      }
      return true;
    }
    default:
      return false;
  }
}

/** A tint over the starfield in a breach, by biome (the first slot keeps plain stars). */
export function drawScifiVoidTint(ctx: CanvasRenderingContext2D, biome: Biome, tx: number, ty: number, now: number): void {
  const tint: Partial<Record<Biome, string>> = {
    dwarven: `rgba(255,100,30,${0.08 + 0.04 * Math.sin(now / 900 + tx)})`,
    mushroom: 'rgba(120,200,60,0.06)',
    roots: `rgba(140,90,255,${0.1 + 0.05 * Math.sin(now / 1200 + tx + ty)})`,
    temple: 'rgba(200,40,40,0.07)',
    crystal: 'rgba(80,220,230,0.07)',
  };
  const t = tint[biome];
  if (!t) return;
  ctx.fillStyle = t;
  ctx.fillRect(tx * T, ty * T, T, T);
}
