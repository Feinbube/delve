/**
 * Draws one frame of a site map at native pixel size (16px tiles). The canvas is scaled
 * up by an integer factor in CSS for crisp pixels, and panned by the camera.
 *
 * Layers: starfield -> rooms -> surfaces -> tile overlays -> shadows -> y-sorted crates,
 * props and units -> smoke/steam -> effects -> lighting -> fog of war -> markers, labels
 * and floating text.
 */
import { currentSetting, doorAt, getProp, getTile, type GridMap, type Vec } from '../../core';
import { textSprite, textWidth } from '../art/font';
import { cached, canvas, ctx2d, hash2, shade, silhouette } from '../art/pixels';
import { coverSprite, remainsSprite, frameFlash, hovers, propFlash, propSprite, unitFrame, unitSprite, type Pose } from '../art/sprites';
import { drawGas, drawSurfaces, surfaceLight } from '../art/surfaces';
import { drawVoid, PLATFORM_LIFT, renderRoom, TILE, type RoomArt, type Theme } from '../art/terrain';
import { statusColor } from './director';
import type { Effects } from './fx';
import type { DoorView, UnitView, ViewModel } from './view';

export interface Overlay {
  reachable?: Set<string>;
  path?: Vec[];
  pathWarn?: boolean;
  /** Steps after this index walk into a hostile's sight (drawn red). */
  pathSpottedAt?: number | null;
  targets?: Vec[];
  targetKind?: 'harm' | 'help' | 'capture';
  area?: Vec[];
  hover?: Vec | null;
  selectedId?: string | null;
}

export interface Markers {
  /** Hostiles carrying patterns the ship lacks: 'ready' once a siphon could start. */
  cores: Map<string, 'ready' | 'carrier'>;
  /** Hunt targets named by the contract. */
  hunts: Set<string>;
}

export interface Scene {
  fog?: FogLayer;
  /** Visible region in map pixels (things outside are skipped). */
  view?: { x: number; y: number; w: number; h: number };
  labels?: { x: number; y: number; text: string; color: string }[];
  objectives?: { pos: Vec; kind: 'retrieve' | 'rescue' | 'airlock' }[];
  /** Supply caches the crew has seen and not taken yet. */
  caches?: Vec[];
  /** Walk-here marks of the prologue's lessons. */
  marks?: Vec[];
  /** Floor watched by visible hostiles (faint red). */
  sight?: Set<string>;
  /** Tiles that telegraphed wind-ups will hit. */
  telegraphs?: Vec[];
}

/**
 * Fog of war at one pixel per tile, drawn scaled up with smoothing for soft edges:
 * black where nothing is known, dimmed where explored but out of sight.
 */
export class FogLayer {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.canvas = canvas(width, height);
    this.ctx = ctx2d(this.canvas);
  }

  update(explored: number[], visible: Set<number>): void {
    const img = this.ctx.createImageData(this.width, this.height);
    const [r, g, b] = currentSetting() === 'fantasy' ? [6, 4, 5] : [2, 3, 10];
    for (let i = 0; i < this.width * this.height; i++) {
      const alpha = visible.has(i) ? 0 : explored[i] === 1 ? 150 : 255;
      img.data[i * 4 + 0] = r;
      img.data[i * 4 + 1] = g;
      img.data[i * 4 + 2] = b;
      img.data[i * 4 + 3] = alpha;
    }
    this.ctx.putImageData(img, 0, 0);
  }
}

function isDoorTile(map: GridMap, x: number, y: number): boolean {
  return doorAt(map, { x, y }) !== undefined;
}

const PROP_LIGHT: Record<string, string> = { power_node: '#4fd8ff', fuel_cell: '#ff9b3d', toxic_vat: '#b6ff4a', coolant_tank: '#9fe8ff' };

export class WorldRenderer {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly light: HTMLCanvasElement;
  private readonly lctx: CanvasRenderingContext2D;
  private room: RoomArt;
  private covers: Vec[] = [];

  constructor(
    private readonly getMap: () => GridMap,
    private readonly theme: Theme,
    seed: number,
    floorAt?: (x: number, y: number) => string | undefined,
  ) {
    const map = getMap();
    const w = map.width * TILE;
    const h = map.height * TILE;
    this.canvas = canvas(w, h);
    this.ctx = ctx2d(this.canvas);
    this.light = canvas(w, h);
    this.lctx = ctx2d(this.light);
    this.room = renderRoom(map, theme, seed, floorAt);
    for (let ty = 0; ty < map.height; ty++) for (let tx = 0; tx < map.width; tx++) if (getTile(map, { x: tx, y: ty }) === 'cover') this.covers.push({ x: tx, y: ty });
  }

  private get map(): GridMap {
    return this.getMap();
  }

  private lift(x: number, y: number): number {
    return getTile(this.map, { x: Math.round(x), y: Math.round(y) }) === 'platform' ? PLATFORM_LIFT : 0;
  }

  draw(now: number, vm: ViewModel, fx: Effects, overlay: Overlay, markers: Markers, scene: Scene = {}): void {
    const ctx = this.ctx;
    const map = this.map;
    const view = scene.view ?? { x: 0, y: 0, w: this.canvas.width, h: this.canvas.height };
    const margin = TILE * 3;
    const inView = (px: number, py: number) => px >= view.x - margin && px <= view.x + view.w + margin && py >= view.y - margin && py <= view.y + view.h + margin;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = currentSetting() === 'fantasy' ? '#060405' : '#02030a';
    ctx.fillRect(view.x, view.y, view.w, view.h);
    const shake = fx.shake();
    ctx.translate(shake.x, shake.y);

    drawVoid(ctx, map, now, view, this.theme.biome);
    ctx.drawImage(this.room.background, view.x, view.y, view.w, view.h, view.x, view.y, view.w, view.h);
    drawSurfaces(ctx, map, vm.surfaces, now);
    if (scene.sight) this.drawSight(now, scene.sight);
    if (scene.telegraphs) this.drawTelegraphs(now, scene.telegraphs);
    this.drawOverlayTiles(now, overlay);
    if (scene.marks) for (const m of scene.marks) this.drawMark(now, m);
    if (scene.caches) for (const c of scene.caches) this.drawCache(now, c);
    if (scene.objectives) for (const o of scene.objectives) this.drawObjective(now, o.pos, o.kind);

    // Y-sorted actors: cover crates, props, units.
    type Actor = { y: number; draw: () => void };
    const actors: Actor[] = [];
    for (const c of this.covers) {
      if (!inView(c.x * TILE, c.y * TILE)) continue;
      const sprite = coverSprite(Math.floor(hash2(c.x, c.y, 77) * 3));
      actors.push({ y: c.y + 0.1, draw: () => ctx.drawImage(sprite, c.x * TILE + (TILE - sprite.width) / 2, c.y * TILE + TILE - sprite.height) });
    }
    for (const [key, p] of vm.props) {
      const [tx, ty] = key.split(',').map(Number) as [number, number];
      if (!inView(tx * TILE, ty * TILE)) continue;
      actors.push({ y: ty + 0.2, draw: () => this.drawProp(now, tx, ty, p.prop, p.shake, p.used) });
      p.shake = Math.max(0, p.shake - 0.08);
    }
    for (const [key, d] of vm.doors) {
      const [tx, ty] = key.split(',').map(Number) as [number, number];
      if (!inView(tx * TILE, ty * TILE)) continue;
      actors.push({ y: ty + 0.15, draw: () => this.drawDoor(now, tx, ty, d) });
    }
    for (const u of vm.units.values()) {
      if (u.gone) {
        if (u.corpse && inView(u.x * TILE, u.y * TILE)) actors.push({ y: u.y - 0.4, draw: () => ctx.drawImage(remainsSprite(), u.x * TILE, u.y * TILE + 6) });
        continue;
      }
      actors.push({ y: u.y + (u.state === 'downed' ? 0.05 : 0.5), draw: () => this.drawUnit(now, u, vm.activeId === u.id, overlay.selectedId === u.id, markers.cores.get(u.id)) });
      u.flash = Math.max(0, u.flash - 0.12);
    }
    actors.sort((a, b) => a.y - b.y);
    for (const a of actors) a.draw();

    drawGas(ctx, map, vm.surfaces, now);
    fx.drawWorld(ctx, now);
    this.drawLighting(now, vm, fx, view);
    if (scene.fog) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(scene.fog.canvas, 0, 0, scene.fog.width * TILE, scene.fog.height * TILE);
      ctx.restore();
    }

    // UI-ish layers stay readable above the darkness.
    if (scene.labels) for (const l of scene.labels) this.drawLabel(l.x, l.y, l.text, l.color);
    for (const u of vm.units.values()) if (!u.gone && u.state !== 'dead') this.drawUnitHud(now, u, vm.activeId === u.id, markers.cores.get(u.id), markers.hunts.has(u.id));
    this.drawHover(now, overlay);
    fx.drawText(ctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  private drawLabel(x: number, y: number, text: string, color: string): void {
    const sprite = textSprite(text.toUpperCase(), color);
    const X = Math.round(x - textWidth(text.toUpperCase()) / 2);
    this.ctx.globalAlpha = 0.85;
    this.ctx.drawImage(sprite, X, Math.round(y));
    this.ctx.globalAlpha = 1;
  }

  private drawSight(now: number, sight: Set<string>): void {
    const ctx = this.ctx;
    const a = 0.07 + 0.03 * Math.sin(now / 400);
    ctx.fillStyle = `rgba(255,70,60,${a})`;
    for (const key of sight) {
      const [x, y] = key.split(',').map(Number) as [number, number];
      ctx.fillRect(x * TILE, y * TILE - this.lift(x, y), TILE, TILE);
    }
    ctx.fillStyle = 'rgba(255,90,70,0.35)';
    for (const key of sight) {
      const [x, y] = key.split(',').map(Number) as [number, number];
      if ((x + y) % 2 === 0) ctx.fillRect(x * TILE + 7, y * TILE + 7 - this.lift(x, y), 2, 2);
    }
  }

  private drawTelegraphs(now: number, tiles: Vec[]): void {
    const ctx = this.ctx;
    const pulse = 0.5 + 0.5 * Math.sin(now / 140);
    for (const p of tiles) {
      const X = p.x * TILE;
      const Y = p.y * TILE - this.lift(p.x, p.y);
      ctx.fillStyle = `rgba(255,40,30,${0.18 + pulse * 0.2})`;
      ctx.fillRect(X + 1, Y + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = `rgba(255,120,90,${0.5 + pulse * 0.4})`;
      for (let i = 0; i < TILE; i += 4) {
        ctx.fillRect(X + i, Y + 1, 2, 1);
        ctx.fillRect(X + i, Y + TILE - 2, 2, 1);
      }
    }
  }

  /** A small supply crate with a blinking amber lamp. */
  /** A walk-here mark: pulsing corner brackets on the floor and a bobbing arrow above. */
  private drawMark(now: number, p: Vec): void {
    const ctx = this.ctx;
    const X = p.x * TILE;
    const Y = p.y * TILE - this.lift(p.x, p.y);
    const inset = 1 + Math.round((Math.sin(now / 240) + 1) * 1);
    ctx.fillStyle = Math.floor(now / 400) % 2 === 0 ? '#7fe4ff' : '#4fb8e0';
    const a = inset;
    const b = TILE - inset - 1;
    for (const [cx, cy, dx, dy] of [[a, a, 1, 1], [b, a, -1, 1], [a, b, 1, -1], [b, b, -1, -1]] as const) {
      ctx.fillRect(X + cx + (dx < 0 ? -2 : 0), Y + cy, 3, 1);
      ctx.fillRect(X + cx, Y + cy + (dy < 0 ? -2 : 0), 1, 3);
    }
    const bob = Math.round(Math.sin(now / 200) * 1.5);
    const top = Y - 9 + bob;
    ctx.fillStyle = '#07090f';
    ctx.fillRect(X + 5, top - 1, 7, 6);
    ctx.fillStyle = '#7fe4ff';
    ctx.fillRect(X + 6, top, 5, 1);
    ctx.fillRect(X + 7, top + 1, 3, 1);
    ctx.fillRect(X + 8, top + 2, 1, 1);
  }

  private drawCache(now: number, p: Vec): void {
    const ctx = this.ctx;
    const X = p.x * TILE + 3;
    const Y = p.y * TILE + 6 - this.lift(p.x, p.y);
    ctx.fillStyle = '#07090f';
    ctx.fillRect(X - 1, Y - 1, 12, 10);
    ctx.fillStyle = '#5a4a2a';
    ctx.fillRect(X, Y, 10, 8);
    ctx.fillStyle = '#8a7040';
    ctx.fillRect(X, Y, 10, 2);
    ctx.fillStyle = '#f0a04a';
    for (let i = 0; i < 10; i += 3) ctx.fillRect(X + i, Y + 4, 2, 1);
    ctx.fillStyle = '#2a2216';
    ctx.fillRect(X + 4, Y + 2, 2, 6);
    const on = Math.floor(now / 500) % 2 === 0;
    ctx.fillStyle = on ? '#ffd24a' : '#7a5a20';
    ctx.fillRect(X + 8, Y - 2, 2, 2);
  }

  private drawObjective(now: number, p: Vec, kind: 'retrieve' | 'rescue' | 'airlock'): void {
    const ctx = this.ctx;
    const color = kind === 'airlock' ? '#4fd8ff' : kind === 'rescue' ? '#7dff9a' : '#ffd24a';
    const bob = Math.round(Math.sin(now / 260) * 1.5);
    const cx = p.x * TILE + TILE / 2;
    const top = p.y * TILE - 10 + bob;
    const r = 5 + Math.round((Math.sin(now / 300) + 1) * 1.5);
    ctx.fillStyle = color;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + now / 1200;
      ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(p.y * TILE + TILE - 4 + Math.sin(a) * r * 0.45), 1, 1);
    }
    // A beacon diamond above the tile.
    ctx.fillStyle = '#07090f';
    ctx.fillRect(cx - 4, top - 1, 9, 7);
    ctx.fillStyle = color;
    ctx.fillRect(cx - 3, top + 2, 7, 1);
    ctx.fillRect(cx - 2, top + 1, 5, 3);
    ctx.fillRect(cx - 1, top, 3, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx, top + 2, 1, 1);
    if (kind === 'airlock') this.drawLabel(cx, p.y * TILE + TILE + 2, 'extract', color);
  }

  private drawOverlayTiles(now: number, o: Overlay): void {
    const ctx = this.ctx;
    const pulse = 0.5 + 0.5 * Math.sin(now / 220);
    if (o.reachable) {
      for (const key of o.reachable) {
        const [x, y] = key.split(',').map(Number) as [number, number];
        const X = x * TILE;
        const Y = y * TILE - this.lift(x, y);
        ctx.fillStyle = 'rgba(80,170,255,0.13)';
        ctx.fillRect(X, Y, TILE, TILE);
        ctx.fillStyle = 'rgba(140,210,255,0.55)';
        const edge = (dx: number, dy: number) => !o.reachable!.has(`${x + dx},${y + dy}`);
        for (let i = 0; i < TILE; i += 2) {
          if (edge(0, -1)) ctx.fillRect(X + i, Y, 1, 1);
          if (edge(0, 1)) ctx.fillRect(X + i, Y + TILE - 1, 1, 1);
          if (edge(-1, 0)) ctx.fillRect(X, Y + i, 1, 1);
          if (edge(1, 0)) ctx.fillRect(X + TILE - 1, Y + i, 1, 1);
        }
      }
    }
    if (o.area) {
      const color = o.targetKind === 'help' ? `rgba(110,255,160,${0.18 + pulse * 0.12})` : `rgba(255,90,60,${0.2 + pulse * 0.14})`;
      for (const p of o.area) {
        ctx.fillStyle = color;
        ctx.fillRect(p.x * TILE + 1, p.y * TILE + 1 - this.lift(p.x, p.y), TILE - 2, TILE - 2);
      }
    }
    if (o.path && o.path.length > 0) {
      const spotted = o.pathSpottedAt ?? null;
      o.path.forEach((p, i) => {
        ctx.fillStyle = spotted !== null && i >= spotted ? '#ff5a4a' : o.pathWarn && spotted === null ? '#ffb347' : '#9df0ff';
        const cx = p.x * TILE + TILE / 2;
        const cy = p.y * TILE + TILE / 2 - this.lift(p.x, p.y);
        ctx.fillRect(cx - 1, cy - 1, 2, 2);
      });
      if (spotted !== null && o.path[spotted]) {
        const at = o.path[spotted];
        this.ctx.drawImage(textSprite('!', '#ff5a4a'), at.x * TILE + 6, at.y * TILE - 2 - this.lift(at.x, at.y));
      }
      const end = o.path[o.path.length - 1]!;
      this.brackets(end.x, end.y, spotted !== null ? '#ff5a4a' : o.pathWarn ? '#ffb347' : '#9df0ff', 1 + Math.round(pulse));
    }
    if (o.targets) {
      const color = o.targetKind === 'help' ? '#7dff9a' : o.targetKind === 'capture' ? '#e0a0ff' : '#ff6b5a';
      for (const p of o.targets) this.brackets(p.x, p.y, color, Math.round(pulse * 1.5));
    }
  }

  private brackets(x: number, y: number, color: string, inset: number): void {
    const ctx = this.ctx;
    const X = x * TILE + inset;
    const Y = y * TILE + inset - this.lift(x, y);
    const S = TILE - inset * 2 - 1;
    ctx.fillStyle = color;
    for (const [cx, cy, dx, dy] of [[X, Y, 1, 1], [X + S, Y, -1, 1], [X, Y + S, 1, -1], [X + S, Y + S, -1, -1]] as const) {
      ctx.fillRect(cx, cy, 1, 1);
      ctx.fillRect(cx + dx, cy, 1, 1);
      ctx.fillRect(cx + dx * 2, cy, 1, 1);
      ctx.fillRect(cx, cy + dy, 1, 1);
      ctx.fillRect(cx, cy + dy * 2, 1, 1);
    }
  }

  private drawHover(now: number, o: Overlay): void {
    if (!o.hover) return;
    this.brackets(o.hover.x, o.hover.y, '#ffffff', Math.round((Math.sin(now / 160) + 1) * 0.5));
  }

  private drawProp(now: number, tx: number, ty: number, propId: string, shake: number, used: boolean): void {
    const ctx = this.ctx;
    const sprite = propSprite(propId);
    const jitter = shake > 0 ? Math.round((Math.random() - 0.5) * 2 * shake) : 0;
    const X = tx * TILE + Math.floor((TILE - sprite.width) / 2) + jitter;
    const Y = ty * TILE + TILE - sprite.height - this.lift(tx, ty);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(X + 2, ty * TILE + TILE - 3 - this.lift(tx, ty), sprite.width - 4, 2);
    ctx.drawImage(sprite, X, Y);
    if (shake > 0.5) ctx.drawImage(propFlash(propId), X, Y);
    const def = getProp(propId);
    if (def.interaction && !used) {
      // Interactive props blink a prompt.
      const blink = Math.sin(now / 250) > 0;
      if (blink) ctx.drawImage(textSprite('!', '#ffe066'), X + sprite.width - 4, Y - 6);
    }
    if (used) {
      ctx.globalAlpha = 0.45;
      ctx.drawImage(cached(`prop:${propId}:used`, () => silhouette(sprite, '#000000')), X, Y);
      ctx.globalAlpha = 1;
    }
  }

  /**
   * A sliding blast door. Across a vertical corridor (walls left and right) it is a short
   * wall slab; across a horizontal one it is a thin upright panel. Opening slides it into
   * the floor.
   */
  private drawDoor(now: number, tx: number, ty: number, door: DoorView): void {
    const ctx = this.ctx;
    const map = this.map;
    const solid = (x: number, y: number) => getTile(map, { x, y }) === 'wall' || isDoorTile(map, x, y);
    const across = solid(tx - 1, ty) || solid(tx + 1, ty);
    const X = tx * TILE;
    const Y = ty * TILE;
    const t = door.open ? Math.min(1, (now - door.openedAt) / 260) : 0;
    const theme = this.theme;
    const top = shade(theme.wallTop, 1.9);
    const face = shade(theme.wallFace, 1.15);
    const lamp = door.open ? '#5dff8a' : '#ff4a3d';
    // Threshold groove (always there).
    ctx.fillStyle = shade(theme.floor, 0.55);
    if (across) ctx.fillRect(X, Y + TILE - 5, TILE, 2);
    else ctx.fillRect(X + 6, Y, 4, TILE);
    if (t >= 1) {
      ctx.fillStyle = lamp;
      if (across) ctx.fillRect(X + (solid(tx - 1, ty) ? 1 : TILE - 2), Y + TILE - 6, 1, 1);
      return;
    }
    const height = Math.round((1 - t) * (TILE + 2));
    if (across) {
      // A slab like a low wall: top band, face with a hazard stripe, lamp.
      const base = Y + TILE - 4;
      const faceTop = base - height;
      ctx.fillStyle = top;
      ctx.fillRect(X, faceTop - 3, TILE, 3);
      ctx.fillStyle = face;
      ctx.fillRect(X, faceTop, TILE, height);
      ctx.fillStyle = shade(face, 1.4);
      ctx.fillRect(X, faceTop, TILE, 1);
      if (height > 8) {
        for (let i = 0; i < TILE; i += 4) {
          ctx.fillStyle = (i / 4) % 2 === 0 ? theme.accent : '#15161c';
          ctx.fillRect(X + i, faceTop + height - 5, 4, 2);
        }
        ctx.fillStyle = shade(face, 0.6);
        ctx.fillRect(X + (solid(tx - 1, ty) ? TILE - 1 : 0), faceTop, 1, height);
        ctx.fillStyle = lamp;
        ctx.fillRect(X + 7, faceTop + 3, 2, 2);
      }
    } else {
      // A thin upright panel seen edge-on.
      const base = Y + TILE - 2;
      const panelTop = base - height - 6;
      ctx.fillStyle = top;
      ctx.fillRect(X + 5, panelTop, 6, 3);
      ctx.fillStyle = face;
      ctx.fillRect(X + 5, panelTop + 3, 6, height + 3);
      ctx.fillStyle = shade(face, 1.4);
      ctx.fillRect(X + 5, panelTop + 3, 1, height + 3);
      if (height > 8) {
        ctx.fillStyle = theme.accent;
        ctx.fillRect(X + 7, panelTop + 6, 2, height - 4);
        ctx.fillStyle = lamp;
        ctx.fillRect(X + 7, panelTop + 4, 2, 1);
      }
    }
  }

  private unitAnchor(u: UnitView, now: number): { cx: number; feet: number } {
    const bob = hovers(u) ? Math.round(Math.sin(now / 300 + u.x) * 1.5) - 3 : 0;
    return { cx: u.x * TILE + TILE / 2 + u.ox, feet: u.y * TILE + TILE - 2 - this.lift(u.x, u.y) + u.oy + bob };
  }

  /** Which frame to draw: a held pose (attack, hit), a walk step, or idle and breathing. */
  private poseOf(u: UnitView, now: number): Pose {
    if (u.state !== 'active') return 'idle';
    if (u.poseUntil > now) return u.pose;
    if (hovers(u)) return 'idle';
    if (u.x !== Math.round(u.x) || u.y !== Math.round(u.y)) return Math.floor(now / 110) % 2 === 0 ? 'walkA' : 'walkB';
    // Everyone breathes, each on their own beat.
    let phase = 0;
    for (let i = 0; i < u.id.length; i++) phase = (phase * 31 + u.id.charCodeAt(i)) % 1500;
    return (now + phase) % 1500 < 1000 ? 'idle' : 'breathe';
  }

  private drawUnit(now: number, u: UnitView, active: boolean, selected: boolean, core: 'ready' | 'carrier' | undefined): void {
    const ctx = this.ctx;
    const flip = u.facing < 0;
    const pose = this.poseOf(u, now);
    const sprite = unitFrame(u, pose, flip);
    const { cx, feet } = this.unitAnchor(u, now);
    const groundY = u.y * TILE + TILE - 3 - this.lift(u.x, u.y);

    // Ground rings: active unit, selection, capture-ready glow.
    if (u.state === 'active' && (active || selected || core === 'ready')) {
      const color = core === 'ready' && !active ? '#c07cff' : active ? (u.faction === 'crew' ? '#62d7ff' : '#ff6b5a') : '#ffffff';
      const r = 6 + (active ? Math.round(Math.sin(now / 200)) : 0);
      ctx.fillStyle = color;
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2 + now / 900;
        ctx.fillRect(Math.round(u.x * TILE + TILE / 2 + Math.cos(a) * r), Math.round(groundY + Math.sin(a) * r * 0.45), 1, 1);
      }
    }
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    const sw = Math.max(6, sprite.width - 6) * u.scale;
    ctx.fillRect(Math.round(u.x * TILE + TILE / 2 - sw / 2), groundY - 1, Math.round(sw), 2);

    ctx.globalAlpha = u.alpha;
    if (u.state === 'downed') {
      ctx.save();
      ctx.translate(Math.round(cx), Math.round(feet - 3));
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
      ctx.restore();
      if (Math.floor(now / 400) % 2 === 0) ctx.drawImage(textSprite('+', '#ff4b4b'), Math.round(cx - 2), Math.round(feet - 16));
    } else {
      const w = Math.round(sprite.width * u.scale);
      const h = Math.round(sprite.height * u.scale);
      const X = Math.round(cx - w / 2);
      const Y = Math.round(feet - h);
      if (u.casting) this.drawCasting(now, u, pose, flip, X, Y, w, h);
      ctx.drawImage(sprite, X, Y, w, h);
      if (u.flash > 0) {
        ctx.globalAlpha = u.alpha * Math.min(1, u.flash * 1.4);
        ctx.drawImage(frameFlash(u, pose, flip, u.flashColor), X, Y, w, h);
      }
      if (u.statuses.includes('burning') && Math.random() < 0.3) {
        ctx.fillStyle = Math.random() < 0.5 ? '#ffd24a' : '#ff7a2f';
        ctx.fillRect(X + Math.floor(Math.random() * w), Y + Math.floor(Math.random() * h * 0.6), 1, 2);
      }
      if (u.statuses.includes('shocked') && Math.floor(now / 90) % 3 === 0) {
        ctx.fillStyle = '#e6fbff';
        ctx.fillRect(X + Math.floor(Math.random() * w), Y + Math.floor(Math.random() * h), 2, 1);
      }
      if (u.statuses.includes('chilled')) {
        ctx.globalAlpha = 0.25 * u.alpha;
        ctx.drawImage(frameFlash(u, pose, flip, '#9fe8ff'), X, Y, w, h);
      }
    }
    ctx.globalAlpha = 1;
  }

  /** A unit winding up a telegraphed skill glows and throws off sparks until it fires. */
  private drawCasting(now: number, u: UnitView, pose: Pose, flip: boolean, X: number, Y: number, w: number, h: number): void {
    const ctx = this.ctx;
    const color = u.casting === 'siphon' ? '#c07cff' : u.faction === 'crew' ? '#62d7ff' : '#ff6b5a';
    const glow = frameFlash(u, pose, flip, color);
    const pulse = 0.35 + 0.3 * (Math.sin(now / 140) + 1) * 0.5;
    ctx.globalAlpha = u.alpha * pulse;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) ctx.drawImage(glow, X + dx, Y + dy, w, h);
    ctx.globalAlpha = u.alpha;
    ctx.fillStyle = color;
    for (let i = 0; i < 3; i++) {
      const t = ((now / 700 + i / 3 + u.x * 0.37) % 1 + 1) % 1;
      const sx = X + Math.round(((Math.sin(i * 2.1 + u.y) + 1) * 0.5) * (w - 1));
      ctx.globalAlpha = u.alpha * (1 - t);
      ctx.fillRect(sx, Math.round(Y + h * 0.7 - t * (h * 0.9)), 1, 1);
    }
    ctx.globalAlpha = u.alpha;
  }

  private drawUnitHud(now: number, u: UnitView, active: boolean, core: 'ready' | 'carrier' | undefined, hunted: boolean): void {
    const ctx = this.ctx;
    const sprite = unitSprite(u, false);
    const { cx, feet } = this.unitAnchor(u, now);
    const top = u.state === 'downed' ? feet - 12 : feet - sprite.height;
    const w = 12;
    const X = Math.round(cx - w / 2);
    let Y = Math.round(top - 4);
    if (u.alpha < 0.5) return;
    if (u.maxShield > 0 && u.shield > 0) {
      ctx.fillStyle = '#07090f';
      ctx.fillRect(X - 1, Y - 3, w + 2, 3);
      ctx.fillStyle = '#62d7ff';
      ctx.fillRect(X, Y - 2, Math.max(1, Math.round((w * u.shield) / u.maxShield)), 1);
    }
    ctx.fillStyle = '#07090f';
    ctx.fillRect(X - 1, Y - 1, w + 2, 4);
    ctx.fillStyle = '#3a1418';
    ctx.fillRect(X, Y, w, 2);
    const frac = u.hp / Math.max(1, u.maxHp);
    ctx.fillStyle = u.faction === 'crew' ? (frac > 0.5 ? '#5ee88a' : frac > 0.25 ? '#ffd24a' : '#ff4b4b') : '#ff5a4a';
    ctx.fillRect(X, Y, Math.max(u.hp > 0 ? 1 : 0, Math.round(w * frac)), 2);
    // Siphon threshold tick (half HP).
    if (u.faction === 'hostile' && core !== undefined) {
      ctx.fillStyle = '#e0a0ff';
      ctx.fillRect(X + Math.round(w * 0.5), Y - 1, 1, 4);
    }
    // Status pips.
    u.statuses.slice(0, 4).forEach((s, i) => {
      ctx.fillStyle = '#07090f';
      ctx.fillRect(X - 1 + i * 4, Y + 3, 4, 4);
      ctx.fillStyle = statusColor(s);
      ctx.fillRect(X + i * 4, Y + 4, 2, 2);
    });
    // Data core: an uncaptured skill rides on this hostile.
    if (core !== undefined) {
      const ready = core === 'ready';
      const pulse = Math.sin(now / (ready ? 120 : 300)) > 0;
      const dx = Math.round(cx);
      const dy = Y - (u.maxShield > 0 && u.shield > 0 ? 9 : 7);
      ctx.fillStyle = '#07090f';
      ctx.fillRect(dx - 3, dy - 2, 7, 5);
      ctx.fillRect(dx - 2, dy - 3, 5, 7);
      ctx.fillStyle = ready ? (pulse ? '#ffffff' : '#f3c6ff') : pulse ? '#c07cff' : '#8a4ad0';
      ctx.fillRect(dx - 2, dy - 1, 5, 3);
      ctx.fillRect(dx - 1, dy - 2, 3, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(dx, dy, 1, 1);
    }
    if (hunted) {
      const label = textSprite('HUNT', '#f3c6ff');
      ctx.drawImage(label, Math.round(cx - label.width / 2), Y - (core !== undefined ? 17 : 10) - (active ? 6 : 0));
    }
    if (active && u.state === 'active') {
      const bounce = Math.round(Math.sin(now / 160) * 1.5);
      const color = u.faction === 'crew' ? '#62d7ff' : '#ff6b5a';
      const ay = Y - (core !== undefined ? 14 : 8) + bounce;
      ctx.fillStyle = '#07090f';
      ctx.fillRect(Math.round(cx) - 3, ay - 1, 7, 4);
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(cx) - 2, ay, 5, 1);
      ctx.fillRect(Math.round(cx) - 1, ay + 1, 3, 1);
      ctx.fillRect(Math.round(cx), ay + 2, 1, 1);
    }
  }

  private drawLighting(now: number, vm: ViewModel, fx: Effects, view: { x: number; y: number; w: number; h: number }): void {
    const l = this.lctx;
    const vx = Math.max(0, Math.floor(view.x));
    const vy = Math.max(0, Math.floor(view.y));
    const w = Math.min(this.light.width - vx, Math.ceil(view.w));
    const h = Math.min(this.light.height - vy, Math.ceil(view.h));
    l.globalCompositeOperation = 'source-over';
    l.clearRect(vx, vy, w, h);
    l.fillStyle = this.theme.ambient;
    l.fillRect(vx, vy, w, h);
    const lights: { x: number; y: number; r: number; color: string; k: number }[] = [];
    for (const s of this.room.lights) lights.push({ x: s.x, y: s.y, r: s.radius * (0.92 + 0.08 * Math.sin(now / 700 + s.x)), color: s.color, k: 0.7 });
    for (const [key, s] of vm.surfaces) {
      const light = surfaceLight(s.surface);
      if (!light) continue;
      const [x, y] = key.split(',').map(Number) as [number, number];
      const flick = s.surface === 'fire' ? 0.85 + 0.15 * Math.sin(now / 80 + x * 7 + y) : 1;
      lights.push({ x: x * TILE + 8, y: y * TILE + 8, r: light.radius * flick, color: light.color, k: 0.6 });
    }
    for (const [key, p] of vm.props) {
      const color = PROP_LIGHT[p.prop];
      if (!color) continue;
      const [x, y] = key.split(',').map(Number) as [number, number];
      lights.push({ x: x * TILE + 8, y: y * TILE + 6, r: 14 + Math.sin(now / 300 + x) * 2, color, k: 0.5 });
    }
    for (const u of vm.units.values()) {
      if (u.gone || u.state === 'dead') continue;
      const active = vm.activeId === u.id;
      lights.push({ x: u.x * TILE + 8, y: u.y * TILE + 6, r: u.faction === 'crew' ? (active ? 34 : 26) : active ? 24 : 14, color: u.faction === 'crew' ? '#cfe8ff' : '#ffb0a0', k: u.faction === 'crew' ? 0.75 : 0.35 });
    }
    for (const t of fx.lights) {
      const fade = 1 - t.age / t.life;
      lights.push({ x: t.x, y: t.y, r: t.radius, color: t.color, k: Math.min(1, t.intensity * fade) });
    }
    const near = (L: { x: number; y: number; r: number }) => L.x + L.r >= vx && L.x - L.r <= vx + w && L.y + L.r >= vy && L.y - L.r <= vy + h;
    const shown = lights.filter(near);
    l.globalCompositeOperation = 'destination-out';
    for (const L of shown) {
      const g = l.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
      g.addColorStop(0, `rgba(0,0,0,${Math.min(1, L.k)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      l.fillStyle = g;
      l.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
    }
    const ctx = this.ctx;
    ctx.drawImage(this.light, vx, vy, w, h, vx, vy, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (const L of shown) {
      if (L.color === '#cfe8ff' || L.color === '#ffb0a0') continue;
      const g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
      g.addColorStop(0, hexAlpha(L.color, 0.22 * L.k));
      g.addColorStop(1, hexAlpha(L.color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  /** Tile under a client-space point (or null when outside the map). */
  tileAt(clientX: number, clientY: number): Vec | null {
    const rect = this.canvas.getBoundingClientRect();
    const sx = this.canvas.width / rect.width;
    const sy = this.canvas.height / rect.height;
    const x = Math.floor(((clientX - rect.left) * sx) / TILE);
    const y = Math.floor(((clientY - rect.top) * sy) / TILE);
    if (x < 0 || y < 0 || x >= this.map.width || y >= this.map.height) return null;
    return { x, y };
  }

  /** Client-space position of a tile's top centre (for DOM tooltips/popovers). */
  tileToClient(p: Vec): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const k = rect.width / this.canvas.width;
    return { x: rect.left + (p.x * TILE + TILE / 2) * k, y: rect.top + p.y * TILE * k };
  }
}

function hexAlpha(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`;
}
