/**
 * Canvas renderer for the tactical map. Pure presentation: it reads CombatState and
 * an overlay description, and never changes game state. Placeholder vector art —
 * swap this module for sprites / a scene graph (Pixi, Phaser, ...) later.
 */
import { getStatus, getSurface, getTile, type CombatState, type CombatUnit, type Vec } from '../../core';

export interface Overlay {
  reachable: Set<string>;
  targets: Set<string>;
  area: Vec[];
  areaHarmful: boolean;
  path: Vec[];
  pathWarning: boolean;
  hover: Vec | null;
  activeId: string | null;
}

interface Floater {
  x: number;
  y: number;
  text: string;
  color: string;
  born: number;
}

const COLORS = {
  bg: '#070a10',
  floor: '#161d2b',
  floorAlt: '#18202f',
  grid: '#222b3c',
  wall: '#3b4458',
  wallTop: '#566079',
  cover: '#6b5434',
  coverTop: '#8d7148',
  platform: '#26324a',
  platformEdge: '#4d6390',
  crew: '#39c5e8',
  hostile: '#e8564b',
  elite: '#f2c14e',
  boss: '#b07cff',
};

const FLOATER_MS = 1100;

export class CombatView {
  tile = 48;
  private floaters: Floater[] = [];
  private readonly ctx: CanvasRenderingContext2D;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  resize(state: CombatState, maxWidth: number, maxHeight: number): void {
    const { width, height } = state.map;
    this.tile = Math.max(28, Math.floor(Math.min(maxWidth / width, maxHeight / height, 56)));
    const dpr = window.devicePixelRatio || 1;
    this.canvas.style.width = `${width * this.tile}px`;
    this.canvas.style.height = `${height * this.tile}px`;
    this.canvas.width = width * this.tile * dpr;
    this.canvas.height = height * this.tile * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  tileAt(clientX: number, clientY: number): Vec | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = Math.floor((clientX - rect.left) / this.tile);
    const y = Math.floor((clientY - rect.top) / this.tile);
    if (x < 0 || y < 0 || x * this.tile >= rect.width || y * this.tile >= rect.height) return null;
    return { x, y };
  }

  addFloater(pos: Vec, text: string, color: string, delay = 0): void {
    const jitter = (this.floaters.length % 3) * 0.18 - 0.18;
    this.floaters.push({ x: pos.x + 0.5 + jitter, y: pos.y + 0.2, text, color, born: performance.now() + delay });
  }

  draw(state: CombatState, overlay: Overlay, now: number): void {
    const { ctx, tile } = this;
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, state.map.width * tile, state.map.height * tile);

    for (let y = 0; y < state.map.height; y++) {
      for (let x = 0; x < state.map.width; x++) this.drawTile(state, { x, y });
    }
    this.drawSurfaces(state);

    const fillTiles = (tiles: Iterable<string> | Vec[], color: string) => {
      ctx.fillStyle = color;
      for (const t of tiles) {
        const [x, y] = typeof t === 'string' ? t.split(',').map(Number) : [t.x, t.y];
        ctx.fillRect(x! * tile + 1, y! * tile + 1, tile - 2, tile - 2);
      }
    };
    fillTiles(overlay.reachable, 'rgba(57,197,232,0.13)');
    fillTiles(overlay.targets, 'rgba(255,210,80,0.16)');
    fillTiles(overlay.area, overlay.areaHarmful ? 'rgba(255,90,70,0.33)' : 'rgba(90,230,140,0.30)');

    if (overlay.path.length > 0) {
      ctx.strokeStyle = overlay.pathWarning ? '#ff9f43' : '#7fe3ff';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      overlay.path.forEach((p, i) => {
        const cx = (p.x + 0.5) * tile;
        const cy = (p.y + 0.5) * tile;
        if (i === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (overlay.hover) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(overlay.hover.x * tile + 1, overlay.hover.y * tile + 1, tile - 2, tile - 2);
    }

    const order = [...state.units].sort((a, b) => a.pos.y - b.pos.y);
    for (const unit of order) if (unit.state !== 'dead') this.drawUnit(unit, unit.id === overlay.activeId, now);
    this.drawFloaters(now);
  }

  private drawTile(state: CombatState, p: Vec): void {
    const { ctx, tile } = this;
    const x = p.x * tile;
    const y = p.y * tile;
    const kind = getTile(state.map, p);
    if (kind === 'wall') {
      ctx.fillStyle = COLORS.wall;
      ctx.fillRect(x, y, tile, tile);
      ctx.fillStyle = COLORS.wallTop;
      ctx.fillRect(x, y, tile, tile * 0.22);
      return;
    }
    ctx.fillStyle = kind === 'platform' ? COLORS.platform : (p.x + p.y) % 2 ? COLORS.floor : COLORS.floorAlt;
    ctx.fillRect(x, y, tile, tile);
    ctx.strokeStyle = kind === 'platform' ? COLORS.platformEdge : COLORS.grid;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1);
    if (kind === 'cover') {
      const inset = tile * 0.14;
      ctx.fillStyle = COLORS.cover;
      ctx.fillRect(x + inset, y + inset * 1.6, tile - inset * 2, tile - inset * 2.4);
      ctx.fillStyle = COLORS.coverTop;
      ctx.fillRect(x + inset, y + inset, tile - inset * 2, tile * 0.16);
    }
  }

  private drawSurfaces(state: CombatState): void {
    const { ctx, tile } = this;
    for (const [key, s] of Object.entries(state.map.surfaces)) {
      const [x, y] = key.split(',').map(Number);
      ctx.globalAlpha = s.turnsLeft === null ? 0.32 : 0.42;
      ctx.fillStyle = getSurface(s.surface).color;
      ctx.fillRect(x! * tile + 2, y! * tile + 2, tile - 4, tile - 4);
      ctx.globalAlpha = 1;
    }
  }

  private drawUnit(unit: CombatUnit, active: boolean, now: number): void {
    const { ctx, tile } = this;
    const cx = (unit.pos.x + 0.5) * tile;
    const cy = (unit.pos.y + 0.48) * tile;
    const r = tile * 0.34;
    const color = unit.faction === 'crew' ? COLORS.crew : COLORS.hostile;
    const downed = unit.state === 'downed';

    if (active) {
      const pulse = 0.5 + 0.5 * Math.sin(now / 220);
      ctx.strokeStyle = `rgba(255,255,255,${0.45 + 0.45 * pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 5 + pulse * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (unit.tier === 'elite' || unit.tier === 'boss') {
      ctx.strokeStyle = unit.tier === 'boss' ? COLORS.boss : COLORS.elite;
      ctx.lineWidth = unit.tier === 'boss' ? 4 : 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = downed ? '#2a2f3a' : unit.faction === 'crew' ? '#0f3644' : '#46181a';
    ctx.strokeStyle = downed ? '#6b7280' : color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (unit.shield > 0) {
      ctx.strokeStyle = 'rgba(120,200,255,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 4, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * unit.shield) / Math.max(1, unit.stats.maxShield));
      ctx.stroke();
    }
    ctx.fillStyle = downed ? '#9ca3af' : '#f1f5f9';
    ctx.font = `bold ${Math.round(tile * 0.36)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(downed ? '✕' : unit.glyph, cx, cy + 1);

    // HP bar
    const bw = tile * 0.78;
    const bx = cx - bw / 2;
    const by = (unit.pos.y + 1) * tile - 7;
    ctx.fillStyle = '#0b0f17';
    ctx.fillRect(bx, by, bw, 5);
    ctx.fillStyle = unit.hp / unit.stats.maxHp > 0.5 ? '#4ade80' : unit.hp / unit.stats.maxHp > 0.25 ? '#facc15' : '#f87171';
    ctx.fillRect(bx, by, (bw * unit.hp) / unit.stats.maxHp, 5);
    // Siphon threshold tick on hostiles.
    if (unit.faction === 'hostile') {
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(bx + bw * 0.25, by - 1, 1.5, 7);
    }

    // Status pips
    unit.statuses.forEach((s, i) => {
      const def = getStatus(s.id);
      ctx.fillStyle = def.kind === 'buff' ? '#4ade80' : s.id === 'stunned' ? '#facc15' : '#fb923c';
      ctx.beginPath();
      ctx.arc(cx - r + 4 + i * 8, unit.pos.y * tile + 6, 3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  private drawFloaters(now: number): void {
    const { ctx, tile } = this;
    this.floaters = this.floaters.filter((f) => now - f.born < FLOATER_MS);
    for (const f of this.floaters) {
      const t = (now - f.born) / FLOATER_MS;
      if (t < 0) continue;
      ctx.globalAlpha = 1 - t * t;
      ctx.fillStyle = f.color;
      ctx.font = `bold ${Math.round(tile * 0.34)}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 3;
      const y = (f.y - t * 0.7) * tile;
      ctx.strokeText(f.text, f.x * tile, y);
      ctx.fillText(f.text, f.x * tile, y);
      ctx.globalAlpha = 1;
    }
  }
}
