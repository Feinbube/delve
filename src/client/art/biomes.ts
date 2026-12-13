/**
 * Fantasy biomes: each site is drawn as one of six places, picked from the faction and the
 * site's seed. A biome sets the palette and how floors, wall tops, wall faces, platforms
 * and chasms are drawn. Art only: biomes never change a map or a rule.
 */
import type { EnemyFaction } from '../../core';
import { hash2, shade } from './pixels';
import type { StaticLight, Theme } from './terrain';

export type Biome = 'castle' | 'dwarven' | 'mushroom' | 'roots' | 'temple' | 'crystal';

export const BIOME_NAMES: Record<Biome, string> = {
  castle: 'Castle dungeon',
  dwarven: 'Dwarven fortress',
  mushroom: 'Mushroom cave',
  roots: 'Dark forest roots',
  temple: 'Sunken temple',
  crystal: 'Crystal caverns',
};

/** Where each faction lairs. The site's seed picks among them, so a faction's sites vary. */
export const FACTION_BIOMES: Record<EnemyFaction, Biome[]> = {
  scavengers: ['castle', 'roots'],
  synthetics: ['dwarven'],
  xenos: ['mushroom', 'roots'],
  cult: ['temple', 'mushroom'],
  hollow: ['roots', 'castle'],
  ironmark: ['castle', 'dwarven'],
  lattice: ['crystal'],
};

export function biomeFor(faction: EnemyFaction, seed: number): Biome {
  const options = FACTION_BIOMES[faction];
  return options[Math.floor(hash2(seed, 7, 977) * options.length)] ?? options[0]!;
}

/** Palettes per biome (the faction keeps its banner colour as the accent). */
export const BIOME_THEMES: Record<Biome, Omit<Theme, 'accent'>> = {
  castle: { floor: '#51483f', wallTop: '#16120e', wallFace: '#725e4e', platform: '#725033', light: '#ffa040', decal: '#5a2a16', ambient: 'rgba(14,8,4,0.35)' },
  dwarven: { floor: '#514c49', wallTop: '#141110', wallFace: '#766a61', platform: '#5e5046', light: '#ffb050', decal: '#6a4a1a', ambient: 'rgba(12,8,4,0.32)' },
  mushroom: { floor: '#3c342f', wallTop: '#0e0a0c', wallFace: '#503f46', platform: '#5e4b38', light: '#5affd0', decal: '#3a2a4a', ambient: 'rgba(6,4,12,0.42)' },
  roots: { floor: '#3c3425', wallTop: '#0c0a06', wallFace: '#4b3d2a', platform: '#5e442c', light: '#d8ff7a', decal: '#2a3a14', ambient: 'rgba(4,8,2,0.43)' },
  temple: { floor: '#3c4947', wallTop: '#0a100f', wallFace: '#50615c', platform: '#4b5a55', light: '#7ad8ff', decal: '#1e4a3e', ambient: 'rgba(2,8,12,0.41)' },
  crystal: { floor: '#3a3a51', wallTop: '#0c0c14', wallFace: '#4b4b68', platform: '#50506d', light: '#b4a0ff', decal: '#3a2a6a', ambient: 'rgba(6,4,16,0.39)' },
};

type Px = (x: number, y: number, color: string, w?: number, h?: number) => void;

const T = 16;

/** Floor tile for a biome. */
export function biomeFloor(px: Px, biome: Biome, tx: number, ty: number, base: string, seed: number, theme: Theme, lights: StaticLight[]): void {
  const X = tx * T;
  const Y = ty * T;
  const h = (k: number) => hash2(tx, ty, seed + k);
  switch (biome) {
    case 'dwarven': {
      // Big square cut stones with a gold inlay line, and now and then a rune.
      const tone = shade(base, 0.92 + h(1) * 0.12);
      px(X, Y, shade(base, 0.5), T, T);
      px(X, Y, tone, T - 1, T - 1);
      px(X, Y, shade(tone, 1.2), T - 1, 1);
      px(X, Y + T - 2, shade(tone, 0.8), T - 1, 1);
      if ((tx + ty) % 3 === 0) px(X + 7, Y, '#8a6a2a', 1, T - 1);
      if (h(2) < 0.06) {
        px(X + 5, Y + 5, '#c8902a', 6, 1);
        px(X + 7, Y + 3, '#c8902a', 1, 9);
        px(X + 5, Y + 10, '#c8902a', 3, 1);
      }
      return;
    }
    case 'mushroom':
    case 'roots':
    case 'crystal': {
      // Packed earth or bare rock, uneven, with pebbles.
      const tone = shade(base, 0.9 + h(1) * 0.18);
      px(X, Y, tone, T, T);
      for (let i = 0; i < 6; i++) px(X + Math.floor(h(10 + i) * 15), Y + Math.floor(h(20 + i) * 15), shade(tone, h(30 + i) < 0.5 ? 0.78 : 1.18), 2, 1);
      if (h(3) < 0.25) px(X + Math.floor(h(4) * 10), Y + Math.floor(h(5) * 10), shade(tone, 0.82), 6, 4);
      const r = h(40);
      if (biome === 'mushroom') {
        if (r < 0.07) {
          // A cluster of glowing caps.
          const cx = X + 3 + Math.floor(h(41) * 9);
          const cy = Y + 5 + Math.floor(h(42) * 7);
          for (const [dx, dy, w] of [[0, 0, 4], [5, 2, 3], [2, 4, 2]] as const) {
            px(cx + dx + Math.floor(w / 2), cy + dy + 1, '#d8ccb8', 1, 2);
            px(cx + dx, cy + dy, h(43) < 0.5 ? '#5affd0' : '#c87aff', w, 1);
          }
          lights.push({ x: cx + 3, y: cy + 1, radius: 14, color: h(43) < 0.5 ? '#5affd0' : '#c87aff' });
        } else if (r < 0.2) {
          for (let i = 0; i < 4; i++) px(X + Math.floor(h(44 + i) * 14), Y + Math.floor(h(48 + i) * 14), '#6a4a7a');
        }
      } else if (biome === 'roots') {
        if (r < 0.22) {
          // A root crossing the tile.
          const y0 = Y + 3 + Math.floor(h(41) * 10);
          for (let x = 0; x < T; x++) {
            const y = y0 + Math.round(Math.sin((x + tx * 16) / 4) * 1.5);
            px(X + x, y, '#4a3420', 1, 2);
            px(X + x, y, '#6a4a2e', 1, 1);
          }
        } else if (r < 0.4) {
          // Leaf litter.
          for (let i = 0; i < 5; i++) px(X + Math.floor(h(44 + i) * 14), Y + Math.floor(h(49 + i) * 14), ['#5a3a1a', '#6a5a20', '#3a4a1a'][i % 3]!, 2, 1);
        } else if (r < 0.43) {
          px(X + 7, Y + 9, '#d8ccb8', 1, 3);
          px(X + 5, Y + 8, '#b84a2a', 5, 1);
        }
      } else if (r < 0.08) {
        // A crystal shard growing out of the floor.
        const cx = X + 4 + Math.floor(h(41) * 8);
        px(cx, Y + 6, '#d8c8ff', 1, 6);
        px(cx + 1, Y + 8, '#8a6aff', 2, 4);
        px(cx - 1, Y + 9, '#6a4ad8', 1, 3);
        lights.push({ x: cx, y: Y + 8, radius: 12, color: '#b4a0ff' });
      }
      return;
    }
    case 'temple': {
      // Small worn mosaic tiles, puddles of standing water, weed.
      px(X, Y, shade(base, 0.55), T, T);
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          const k = hash2(tx * 4 + i, ty * 4 + j, seed + 1);
          const tone = (i + j * 3 + tx + ty) % 9 === 0 ? shade(theme.light, 0.38 + k * 0.12) : shade(base, 0.85 + k * 0.3);
          px(X + i * 4, Y + j * 4, tone, 3, 3);
        }
      const r = h(40);
      if (r < 0.12) {
        px(X + 2, Y + 5, 'rgba(120,200,230,0.28)', 11, 6);
        px(X + 4, Y + 6, 'rgba(200,240,255,0.35)', 3, 1);
      } else if (r < 0.2) {
        for (let i = 0; i < 4; i++) px(X + 3 + i * 3, Y + 6 + Math.floor(h(50 + i) * 5), '#2a5a3a', 1, 4);
      }
      return;
    }
    default:
      return;
  }
}

/** Wall top (seen from above) for a biome; castle keeps terrain.ts's own. Returns false for castle. */
export function biomeWallTop(px: Px, biome: Biome, tx: number, ty: number, top: string, seed: number): boolean {
  const X = tx * T;
  const Y = ty * T;
  const h = (k: number) => hash2(tx, ty, seed + k);
  if (biome === 'castle') return false;
  if (biome === 'dwarven') {
    px(X, Y, top, T, T);
    px(X + 1, Y + 1, shade(top, 1.3), T - 2, T - 2);
    px(X + 2, Y + 2, top, T - 4, T - 4);
    px(X + 7, Y + 7, '#5a4420', 2, 2);
    return true;
  }
  // Rough rock, earth or tangled roots.
  px(X, Y, top, T, T);
  for (let i = 0; i < 5; i++) {
    const x = X + Math.floor(h(92 + i) * 12);
    const y = Y + Math.floor(h(97 + i) * 12);
    px(x, y, shade(top, 1.5 + h(102 + i) * 0.6), 3 + Math.floor(h(107 + i) * 3), 2);
  }
  if (biome === 'roots') for (let i = 0; i < 2; i++) px(X, Y + 3 + Math.floor(h(112 + i) * 10), '#3a2a18', T, 1);
  if (biome === 'mushroom' && h(115) < 0.15) px(X + 5, Y + 5, '#6a3a7a', 4, 3);
  if (biome === 'crystal' && h(115) < 0.2) px(X + 6, Y + 4, '#6a5ab8', 2, 6);
  if (biome === 'temple' && h(115) < 0.3) px(X + 2, Y + 2, '#2a4a32', 6, 3);
  return true;
}

/** Wall face (3/4 view) features for a biome; the courses are already drawn. Castle returns false. */
export function biomeWallFace(px: Px, biome: Biome, tx: number, ty: number, face: string, faceY: number, seed: number, theme: Theme, lights: StaticLight[]): boolean {
  const X = tx * T;
  const r = hash2(tx, ty, seed + 7);
  const h = (k: number) => hash2(tx, ty, seed + k);
  switch (biome) {
    case 'castle':
      return false;
    case 'dwarven': {
      // Ashlar blocks, gold-capped pillars, rune plates and forge braziers.
      for (let row = 0; row < 2; row++) px(X, faceY + 4 + row * 4, shade(face, 0.6), T, 1);
      if (tx % 4 === 0) {
        px(X + 6, faceY, shade(face, 1.25), 4, T - 7);
        px(X + 5, faceY, '#c8902a', 6, 1);
        px(X + 5, faceY + T - 8, '#c8902a', 6, 1);
      } else if (r < 0.22) {
        px(X + 5, faceY + 5, '#2a2018', 6, 4);
        px(X + 6, faceY + 3, '#ff8a2a', 4, 2);
        px(X + 7, faceY + 2, '#ffd080', 2, 1);
        lights.push({ x: X + 8, y: faceY + 3, radius: 32, color: '#ffa040' });
      } else if (r < 0.36) {
        px(X + 4, faceY + 2, '#2a2420', 8, 6);
        px(X + 6, faceY + 3, '#ffc860', 1, 4);
        px(X + 8, faceY + 3, '#ffc860', 2, 1);
        px(X + 8, faceY + 5, '#ffc860', 2, 1);
        lights.push({ x: X + 8, y: faceY + 5, radius: 12, color: '#ffc860' });
      }
      return true;
    }
    case 'mushroom': {
      // Rock face with shelf fungus and hanging glow-caps.
      for (let i = 0; i < 4; i++) px(X + Math.floor(h(20 + i) * 13), faceY + 1 + Math.floor(h(24 + i) * 7), shade(face, 0.7), 3, 1);
      if (r < 0.26) {
        const glow = h(30) < 0.5 ? '#5affd0' : '#c87aff';
        px(X + 3, faceY + 4, shade(glow, 0.55), 10, 2);
        px(X + 4, faceY + 3, glow, 8, 1);
        px(X + 7, faceY + 6, '#d8ccb8', 2, 4);
        lights.push({ x: X + 8, y: faceY + 4, radius: 26, color: glow });
      } else if (r < 0.42) {
        for (const dx of [3, 9]) {
          px(X + dx, faceY + 6, '#8a5a3a', 4, 2);
          px(X + dx + 1, faceY + 5, '#b8784a', 2, 1);
        }
      }
      return true;
    }
    case 'roots': {
      // Earth bank threaded with roots, hanging lanterns and glow-worms.
      for (let i = 0; i < 3; i++) {
        const x = X + Math.floor(h(20 + i) * 15);
        const len = 3 + Math.floor(h(23 + i) * 8);
        px(x, faceY, '#4a3420', 1, len);
        px(x + 1, faceY + len - 1, '#4a3420', 1, 2);
      }
      if (r < 0.16) {
        px(X + 7, faceY, '#2a1a10', 1, 3);
        px(X + 6, faceY + 3, '#3a2a1a', 3, 4);
        px(X + 7, faceY + 4, '#ffd060', 1, 2);
        lights.push({ x: X + 8, y: faceY + 5, radius: 28, color: '#ffc060' });
      } else if (r < 0.34) {
        for (let i = 0; i < 4; i++) px(X + 2 + Math.floor(h(30 + i) * 12), faceY + 2 + Math.floor(h(34 + i) * 6), theme.light);
        lights.push({ x: X + 8, y: faceY + 5, radius: 14, color: theme.light });
      }
      return true;
    }
    case 'temple': {
      // Carved stone, weed and barnacles, a dripping water stain, braziers of pale fire.
      for (let row = 0; row < 3; row++) px(X, faceY + 2 + row * 3, shade(face, 0.65), T, 1);
      px(X + Math.floor(h(20) * 12), faceY + 1, '#2a5a3a', 2, 4 + Math.floor(h(21) * 5));
      if (r < 0.18) {
        px(X + 5, faceY + 6, '#2a3a38', 6, 3);
        px(X + 6, faceY + 3, '#7ad8ff', 4, 3);
        px(X + 7, faceY + 2, '#e0f8ff', 2, 1);
        lights.push({ x: X + 8, y: faceY + 4, radius: 28, color: '#7ad8ff' });
      } else if (r < 0.32) {
        // A carved face.
        px(X + 4, faceY + 1, shade(face, 1.3), 8, 8);
        px(X + 5, faceY + 3, '#0a0e0e', 2, 1);
        px(X + 9, faceY + 3, '#0a0e0e', 2, 1);
        px(X + 6, faceY + 6, '#0a0e0e', 4, 1);
      } else if (r < 0.42) {
        px(X + 8, faceY, 'rgba(120,200,230,0.35)', 2, T - 6);
      }
      return true;
    }
    case 'crystal': {
      // Dark rock with crystal clusters breaking through.
      for (let i = 0; i < 3; i++) px(X + Math.floor(h(20 + i) * 13), faceY + 1 + Math.floor(h(24 + i) * 7), shade(face, 0.7), 3, 1);
      if (r < 0.3) {
        const cx = X + 3 + Math.floor(h(30) * 8);
        px(cx, faceY + 1, '#e8e0ff', 1, 8);
        px(cx + 1, faceY + 3, '#9a80ff', 2, 6);
        px(cx - 2, faceY + 5, '#6a4ad8', 2, 4);
        px(cx + 3, faceY + 6, '#6a4ad8', 1, 3);
        lights.push({ x: cx, y: faceY + 4, radius: 24, color: '#b4a0ff' });
      }
      return true;
    }
    default:
      return false;
  }
}

/** Platform boards for a biome: timber (castle, roots), iron-bound stone (dwarven), cut stone, or a shelf fungus. */
export function biomePlatform(px: Px, biome: Biome, tx: number, ty: number, X: number, Y: number, tone: string, top: number, seed: number): void {
  if (biome === 'castle' || biome === 'roots') {
    for (let i = 0; i < T; i += 4) {
      px(X, Y + i, shade(tone, 0.7), T, 1);
      px(X + Math.floor(hash2(tx, ty * 4 + i, seed + 8) * 12), Y + i + 2, shade(tone, 0.85), 4, 1);
      px(X + ((i * 5 + tx * 7) % 14) + 1, Y + i + 1, shade(tone, 1.4));
    }
    return;
  }
  if (biome === 'mushroom') {
    // The top of a giant cap: spotted.
    for (let i = 0; i < 3; i++) px(X + 2 + Math.floor(hash2(tx, ty, seed + 9 + i) * 10), Y + 2 + Math.floor(hash2(tx, ty, seed + 12 + i) * Math.max(1, top - 5)), '#e8d8c0', 2, 2);
    return;
  }
  px(X + 7, Y, shade(tone, 0.7), 1, top);
  px(X, Y + 7, shade(tone, 0.7), T, 1);
  if (biome === 'dwarven') {
    px(X, Y + 1, '#6a6a70', T, 1);
    px(X + 2, Y + 3, '#9a9aa0');
    px(X + 13, Y + 3, '#9a9aa0');
  }
}

/** Below the floor: what a chasm shows in each biome. */
export function drawBiomeVoid(ctx: CanvasRenderingContext2D, biome: Biome, tx: number, ty: number, now: number): void {
  const X = tx * T;
  const Y = ty * T;
  const deep = { castle: '#060405', dwarven: '#0a0402', mushroom: '#05040a', roots: '#040502', temple: '#020608', crystal: '#05040c' }[biome];
  ctx.fillStyle = deep;
  ctx.fillRect(X, Y, T, T);
  if (biome === 'dwarven' && hash2(tx >> 1, ty >> 1, 301) < 0.5) {
    // A forge-glow far below.
    ctx.fillStyle = `rgba(255,90,20,${0.1 + 0.05 * Math.sin(now / 900 + tx)})`;
    ctx.fillRect(X, Y, T, T);
  }
  if (biome === 'temple') {
    // Black water with slow ripples.
    const k = Math.floor((now / 300 + tx * 3 + ty * 5) % 24);
    if (k < 8) {
      ctx.fillStyle = 'rgba(120,200,230,0.18)';
      ctx.fillRect(X + 2 + k, Y + 6 + (tx % 3) * 2, 4, 1);
    }
    return;
  }
  const mote: Record<Biome, (i: number) => string> = {
    castle: (i) => `255,${120 + i * 50},40`,
    dwarven: (i) => `255,${140 + i * 40},60`,
    mushroom: (i) => (i ? '200,122,255' : '90,255,208'),
    roots: () => '216,255,122',
    temple: () => '120,200,230',
    crystal: (i) => (i ? '232,224,255' : '180,160,255'),
  };
  for (let i = 0; i < 2; i++) {
    const rise = (now / (1400 + i * 700)) % T;
    const sx = Math.floor(hash2(tx, ty, i) * T);
    const sy = Math.floor((hash2(tx, ty, i + 9) * T - rise + T) % T);
    const glow = 0.25 + 0.6 * Math.abs(Math.sin(now / 600 + i * 1.7 + tx));
    ctx.fillStyle = `rgba(${mote[biome](i)},${glow * 0.6})`;
    ctx.fillRect(X + sx, Y + sy, 1, 1);
  }
}
