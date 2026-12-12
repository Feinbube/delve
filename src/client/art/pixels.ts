/**
 * Pixel sprites from ASCII templates. Each character maps to a palette colour ('.' and
 * ' ' are transparent); a 1px dark outline is added around the shape automatically, so
 * templates only describe the fill. Sprites are cached canvases drawn at native size;
 * the world canvas is scaled up by an integer factor with crisp pixels.
 */
import { currentSetting } from '../../core';
export type Palette = Record<string, string>;

export const OUTLINE = '#07090f';

function parse(hex: string): [number, number, number, number] {
  const h = hex.replace('#', '');
  if (h.length === 3) return [parseInt(h[0]! + h[0]!, 16), parseInt(h[1]! + h[1]!, 16), parseInt(h[2]! + h[2]!, 16), 255];
  const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) : 255;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), a];
}

export function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  return c;
}

export function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

/**
 * Build a sprite. `outline: null` skips the outline (tiles, icons drawn on dark plates).
 * `rim` adds top-left rim light and bottom shade so flat fills read as volumes.
 */
export function buildSprite(rows: string[], palette: Palette, outline: string | null = OUTLINE, rim = true): HTMLCanvasElement {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const pad = outline ? 1 : 0;
  const c = canvas(w + pad * 2, h + pad * 2);
  const ctx = ctx2d(c);
  const img = ctx.createImageData(c.width, c.height);
  const filled = new Uint8Array(c.width * c.height);
  const set = (x: number, y: number, rgba: [number, number, number, number]) => {
    const i = (y * c.width + x) * 4;
    img.data[i] = rgba[0];
    img.data[i + 1] = rgba[1];
    img.data[i + 2] = rgba[2];
    img.data[i + 3] = rgba[3];
  };
  const colors = new Map<string, [number, number, number, number]>();
  for (const [k, v] of Object.entries(palette)) colors.set(k, parse(v));
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = colors.get(row[x]!);
      if (!color) continue;
      set(x + pad, y + pad, color);
      filled[(y + pad) * c.width + x + pad] = 1;
    }
  });
  if (rim) {
    const lit = new Uint8Array(img.data);
    const at = (x: number, y: number) => x >= 0 && y >= 0 && x < c.width && y < c.height && filled[y * c.width + x] === 1;
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        if (!at(x, y)) continue;
        const i = (y * c.width + x) * 4;
        let f = 1;
        if (!at(x, y - 1)) f = 1.28;
        else if (!at(x - 1, y)) f = 1.12;
        else if (!at(x, y + 1)) f = 0.72;
        else if (!at(x + 1, y)) f = 0.86;
        if (f === 1) continue;
        for (let k = 0; k < 3; k++) lit[i + k] = Math.max(0, Math.min(255, Math.round(img.data[i + k]! * f + (f > 1 ? 10 : 0))));
      }
    }
    img.data.set(lit);
  }
  if (outline) {
    const o = parse(outline);
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        if (filled[y * c.width + x]) continue;
        const near =
          (x > 0 && filled[y * c.width + x - 1]) ||
          (x < c.width - 1 && filled[y * c.width + x + 1]) ||
          (y > 0 && filled[(y - 1) * c.width + x]) ||
          (y < c.height - 1 && filled[(y + 1) * c.width + x]);
        if (near) set(x, y, o);
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** Mirror horizontally. */
export function flipped(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = canvas(src.width, src.height);
  const ctx = ctx2d(c);
  ctx.translate(src.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return c;
}

/** Solid-colour copy of a sprite's shape (hit flashes, ghosts, shadows). */
export function silhouette(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const c = canvas(src.width, src.height);
  const ctx = ctx2d(c);
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

/** Memoise expensive canvases by key (per setting: fantasy draws many things differently). */
const memo = new Map<string, HTMLCanvasElement>();
export function cached(key: string, build: () => HTMLCanvasElement): HTMLCanvasElement {
  const k = `${currentSetting()}|${key}`;
  let c = memo.get(k);
  if (!c) {
    c = build();
    memo.set(k, c);
  }
  return c;
}

/** Stable per-tile pseudo-random number in [0, 1) for decoration (not game logic). */
export function hash2(x: number, y: number, salt = 0): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Scale a sprite up by an integer factor (for DOM portraits and icons). */
export function scaled(src: HTMLCanvasElement, factor: number): HTMLCanvasElement {
  const c = canvas(src.width * factor, src.height * factor);
  const ctx = ctx2d(c);
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

const urls = new WeakMap<HTMLCanvasElement, Map<number, string>>();

/** Data URL of a sprite scaled up (cached per sprite and factor). */
export function spriteUrl(src: HTMLCanvasElement, factor: number): string {
  let byFactor = urls.get(src);
  if (!byFactor) urls.set(src, (byFactor = new Map()));
  let url = byFactor.get(factor);
  if (!url) byFactor.set(factor, (url = scaled(src, factor).toDataURL()));
  return url;
}

/** A crisp <img> of a sprite for the DOM (portraits, icons). */
export function spriteImg(src: HTMLCanvasElement, factor: number, className = 'px'): HTMLImageElement {
  const img = document.createElement('img');
  img.src = spriteUrl(src, factor);
  img.className = className;
  img.width = src.width * factor;
  img.height = src.height * factor;
  img.alt = '';
  return img;
}

/** Multiply a hex colour's channels by `f` (lighten > 1, darken < 1). */
export function shade(hex: string, f: number): string {
  const [r, g, b] = parse(hex);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f + (f > 1 ? 8 : 0)))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}
