/**
 * Draws one frame of the tactical map at native pixel size (16px tiles). The canvas is
 * scaled up by an integer factor in CSS for crisp pixels.
 *
 * Layers: starfield -> room -> surfaces -> tile overlays -> shadows -> y-sorted crates,
 * props and units -> smoke/steam -> effects -> lighting -> markers and floating text.
 */
import { getProp, getTile, type CombatState, type Vec } from '../../core';
import { textSprite } from '../art/font';
import { cached, canvas, ctx2d, hash2, silhouette } from '../art/pixels';
import { coverSprite, hovers, propFlash, propSprite, unitFlash, unitSprite } from '../art/sprites';
import { drawGas, drawSurfaces, surfaceLight } from '../art/surfaces';
import { drawVoid, PLATFORM_LIFT, renderRoom, TILE, type RoomArt, type Theme } from '../art/terrain';
import { statusColor } from './director';
import type { Effects } from './fx';
import type { UnitView, ViewModel } from './view';

export interface Overlay {
  reachable?: Set<string>;
  path?: Vec[];
  pathWarn?: boolean;
  targets?: Vec[];
  targetKind?: 'harm' | 'help' | 'capture';
  area?: Vec[];
  hover?: Vec | null;
  selectedId?: string | null;
}

export interface Markers {
  /** Hostiles carrying skills the crew has not captured: unitId -> capture % (0 if too healthy). */
  dataCores: Map<string, number>;
}

const PROP_LIGHT: Record<string, string> = { power_node: '#4fd8ff', fuel_cell: '#ff9b3d', toxic_vat: '#b6ff4a', coolant_tank: '#9fe8ff' };

export class WorldRenderer {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly light: HTMLCanvasElement;
  private readonly lctx: CanvasRenderingContext2D;
  private room: RoomArt;

  constructor(
    private readonly state: CombatState,
    private readonly theme: Theme,
    seed: number,
  ) {
    const w = state.map.width * TILE;
    const h = state.map.height * TILE;
    this.canvas = canvas(w, h);
    this.ctx = ctx2d(this.canvas);
    this.light = canvas(w, h);
    this.lctx = ctx2d(this.light);
    this.room = renderRoom(state.map, theme, seed);
  }

  private lift(x: number, y: number): number {
    return getTile(this.state.map, { x: Math.round(x), y: Math.round(y) }) === 'platform' ? PLATFORM_LIFT : 0;
  }

  draw(now: number, vm: ViewModel, fx: Effects, overlay: Overlay, markers: Markers): void {
    const ctx = this.ctx;
    const map = this.state.map;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#02030a';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const shake = fx.shake();
    ctx.translate(shake.x, shake.y);

    drawVoid(ctx, map, now);
    ctx.drawImage(this.room.background, 0, 0);
    drawSurfaces(ctx, map, vm.surfaces, now);
    this.drawOverlayTiles(now, overlay);

    // Y-sorted actors: cover crates, props, units.
    type Actor = { y: number; draw: () => void };
    const actors: Actor[] = [];
    for (let ty = 0; ty < map.height; ty++) {
      for (let tx = 0; tx < map.width; tx++) {
        if (getTile(map, { x: tx, y: ty }) !== 'cover') continue;
        const sprite = coverSprite(Math.floor(hash2(tx, ty, 77) * 3));
        actors.push({ y: ty + 0.1, draw: () => ctx.drawImage(sprite, tx * TILE + (TILE - sprite.width) / 2, ty * TILE + TILE - sprite.height) });
      }
    }
    for (const [key, p] of vm.props) {
      const [tx, ty] = key.split(',').map(Number) as [number, number];
      actors.push({ y: ty + 0.2, draw: () => this.drawProp(now, tx, ty, p.prop, p.shake, p.used) });
      p.shake = Math.max(0, p.shake - 0.08);
    }
    for (const u of vm.units.values()) {
      if (u.gone) continue;
      actors.push({ y: u.y + (u.state === 'downed' ? 0.05 : 0.5), draw: () => this.drawUnit(now, u, vm.activeId === u.id, overlay.selectedId === u.id, markers.dataCores.get(u.id)) });
      u.flash = Math.max(0, u.flash - 0.12);
    }
    actors.sort((a, b) => a.y - b.y);
    for (const a of actors) a.draw();

    drawGas(ctx, map, vm.surfaces, now);
    fx.drawWorld(ctx, now);
    this.drawLighting(now, vm, fx);

    // UI-ish layers stay readable above the darkness.
    for (const u of vm.units.values()) if (!u.gone && u.state !== 'dead') this.drawUnitHud(now, u, vm.activeId === u.id, markers.dataCores.get(u.id));
    this.drawHover(now, overlay);
    fx.drawText(ctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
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
      ctx.fillStyle = o.pathWarn ? '#ffb347' : '#9df0ff';
      for (const p of o.path) {
        const cx = p.x * TILE + TILE / 2;
        const cy = p.y * TILE + TILE / 2 - this.lift(p.x, p.y);
        ctx.fillRect(cx - 1, cy - 1, 2, 2);
      }
      const end = o.path[o.path.length - 1]!;
      this.brackets(end.x, end.y, o.pathWarn ? '#ffb347' : '#9df0ff', 1 + Math.round(pulse));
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

  private unitAnchor(u: UnitView, now: number): { cx: number; feet: number } {
    const bob = hovers(u) ? Math.round(Math.sin(now / 300 + u.x) * 1.5) - 3 : u.state === 'active' && Math.floor(now / 500 + u.x * 3 + u.y) % 2 === 0 ? -1 : 0;
    return { cx: u.x * TILE + TILE / 2 + u.ox, feet: u.y * TILE + TILE - 2 - this.lift(u.x, u.y) + u.oy + bob };
  }

  private drawUnit(now: number, u: UnitView, active: boolean, selected: boolean, dataCore: number | undefined): void {
    const ctx = this.ctx;
    const flip = u.facing < 0;
    const sprite = unitSprite(u, flip);
    const { cx, feet } = this.unitAnchor(u, now);
    const groundY = u.y * TILE + TILE - 3 - this.lift(u.x, u.y);

    // Ground rings: active unit, selection, capture-ready glow.
    if (u.state === 'active' && (active || selected || (dataCore ?? 0) >= 50)) {
      const color = (dataCore ?? 0) >= 50 && !active ? '#c07cff' : active ? (u.faction === 'crew' ? '#62d7ff' : '#ff6b5a') : '#ffffff';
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
      ctx.drawImage(sprite, X, Y, w, h);
      if (u.flash > 0) {
        ctx.globalAlpha = u.alpha * Math.min(1, u.flash * 1.4);
        ctx.drawImage(unitFlash(u, flip, u.flashColor), X, Y, w, h);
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
        ctx.drawImage(unitFlash(u, flip, '#9fe8ff'), X, Y, w, h);
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawUnitHud(now: number, u: UnitView, active: boolean, dataCore: number | undefined): void {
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
    // Capture threshold tick (75% HP: below it the siphon can be attempted).
    if (u.faction === 'hostile' && dataCore !== undefined) {
      ctx.fillStyle = '#e0a0ff';
      ctx.fillRect(X + Math.round(w * 0.75), Y - 1, 1, 4);
    }
    // Status pips.
    u.statuses.slice(0, 4).forEach((s, i) => {
      ctx.fillStyle = '#07090f';
      ctx.fillRect(X - 1 + i * 4, Y + 3, 4, 4);
      ctx.fillStyle = statusColor(s);
      ctx.fillRect(X + i * 4, Y + 4, 2, 2);
    });
    // Data core: an uncaptured skill rides on this hostile.
    if (dataCore !== undefined) {
      const ready = dataCore >= 50;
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
    if (active && u.state === 'active') {
      const bounce = Math.round(Math.sin(now / 160) * 1.5);
      const color = u.faction === 'crew' ? '#62d7ff' : '#ff6b5a';
      const ay = Y - (dataCore !== undefined ? 14 : 8) + bounce;
      ctx.fillStyle = '#07090f';
      ctx.fillRect(Math.round(cx) - 3, ay - 1, 7, 4);
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(cx) - 2, ay, 5, 1);
      ctx.fillRect(Math.round(cx) - 1, ay + 1, 3, 1);
      ctx.fillRect(Math.round(cx), ay + 2, 1, 1);
    }
  }

  private drawLighting(now: number, vm: ViewModel, fx: Effects): void {
    const l = this.lctx;
    const w = this.light.width;
    const h = this.light.height;
    l.globalCompositeOperation = 'source-over';
    l.clearRect(0, 0, w, h);
    l.fillStyle = this.theme.ambient;
    l.fillRect(0, 0, w, h);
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
    l.globalCompositeOperation = 'destination-out';
    for (const L of lights) {
      const g = l.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
      g.addColorStop(0, `rgba(0,0,0,${Math.min(1, L.k)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      l.fillStyle = g;
      l.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
    }
    const ctx = this.ctx;
    ctx.drawImage(this.light, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    for (const L of lights) {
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
    if (x < 0 || y < 0 || x >= this.state.map.width || y >= this.state.map.height) return null;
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
