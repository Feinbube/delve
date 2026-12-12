/**
 * Visual effects in world pixels: particles, floating text, beams, shock rings,
 * projectiles, transient lights and screen shake. Purely cosmetic: they read nothing
 * from the rules and change nothing in them.
 */
import { textSprite } from '../art/font';
import { prefs } from '../prefs';

export interface Pt {
  x: number;
  y: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  gravity: number;
  drag: number;
  /** Fly towards this point (siphon motes). */
  home?: Pt;
}

interface Floater {
  text: string;
  color: string;
  x: number;
  y: number;
  age: number;
  life: number;
  rise: number;
}

interface Beam {
  from: Pt;
  to: Pt;
  color: string;
  core: string;
  age: number;
  life: number;
  kind: 'beam' | 'arc' | 'tether';
}

interface Ring {
  x: number;
  y: number;
  r0: number;
  r1: number;
  color: string;
  age: number;
  life: number;
}

interface Projectile {
  from: Pt;
  to: Pt;
  color: string;
  age: number;
  life: number;
  arc: number;
  trail: string;
  size: number;
}

export interface TransientLight {
  x: number;
  y: number;
  radius: number;
  color: string;
  age: number;
  life: number;
  intensity: number;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export class Effects {
  particles: Particle[] = [];
  floaters: Floater[] = [];
  beams: Beam[] = [];
  rings: Ring[] = [];
  projectiles: Projectile[] = [];
  lights: TransientLight[] = [];
  private shakeAmp = 0;
  private shakeAge = 0;
  private shakeLife = 0;

  update(dt: number): void {
    const s = dt / 1000;
    for (const p of this.particles) {
      p.life -= dt;
      if (p.home) {
        const dx = p.home.x - p.x;
        const dy = p.home.y - p.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        p.vx += (dx / d) * 600 * s;
        p.vy += (dy / d) * 600 * s;
        if (d < 3) p.life = 0;
      }
      p.vy += p.gravity * s;
      p.vx *= 1 - p.drag * s;
      p.vy *= 1 - p.drag * s;
      p.x += p.vx * s;
      p.y += p.vy * s;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const list of [this.floaters, this.beams, this.rings, this.projectiles, this.lights] as { age: number; life: number }[][]) {
      for (const item of list) item.age += dt;
    }
    this.floaters = this.floaters.filter((f) => f.age < f.life);
    this.beams = this.beams.filter((b) => b.age < b.life);
    this.rings = this.rings.filter((r) => r.age < r.life);
    this.projectiles = this.projectiles.filter((p) => p.age < p.life);
    this.lights = this.lights.filter((l) => l.age < l.life);
    if (this.shakeAge < this.shakeLife) this.shakeAge += dt;
  }

  /** Current camera offset from screen shake. */
  shake(): Pt {
    if (this.shakeAge >= this.shakeLife || !prefs.shake) return { x: 0, y: 0 };
    const k = this.shakeAmp * (1 - this.shakeAge / this.shakeLife);
    return { x: Math.round(rand(-k, k)), y: Math.round(rand(-k, k)) };
  }

  addShake(amp: number, ms: number): void {
    if (amp >= this.shakeAmp * (1 - this.shakeAge / Math.max(1, this.shakeLife))) {
      this.shakeAmp = amp;
      this.shakeAge = 0;
      this.shakeLife = ms;
    }
  }

  burst(at: Pt, colors: string[], n: number, speed: number, opts: { gravity?: number; life?: number; size?: number; drag?: number; up?: number } = {}): void {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const v = rand(speed * 0.3, speed);
      const life = rand(0.5, 1) * (opts.life ?? 600);
      this.particles.push({
        x: at.x,
        y: at.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - (opts.up ?? 0),
        life,
        max: life,
        color: colors[i % colors.length]!,
        size: opts.size ?? 1,
        gravity: opts.gravity ?? 0,
        drag: opts.drag ?? 2,
      });
    }
  }

  /** Motes streaming from `from` into `to` (the siphon's pull). */
  stream(from: Pt, to: Pt, colors: string[], n: number): void {
    for (let i = 0; i < n; i++) {
      const life = rand(500, 900);
      this.particles.push({
        x: from.x + rand(-5, 5),
        y: from.y + rand(-8, 4),
        vx: rand(-40, 40),
        vy: rand(-60, 10),
        life,
        max: life,
        color: colors[i % colors.length]!,
        size: 1,
        gravity: 0,
        drag: 3,
        home: { ...to },
      });
    }
  }

  float(text: string, color: string, at: Pt, life = 900, rise = 14): void {
    // Stack floaters that spawn on the same spot.
    const stacked = this.floaters.filter((f) => Math.abs(f.x - at.x) < 6 && f.age < 250).length;
    this.floaters.push({ text, color, x: at.x, y: at.y - stacked * 7, age: 0, life, rise });
  }

  beam(from: Pt, to: Pt, color: string, core: string, life: number, kind: Beam['kind'] = 'beam'): void {
    this.beams.push({ from: { ...from }, to: { ...to }, color, core, age: 0, life, kind });
  }

  ring(at: Pt, r0: number, r1: number, color: string, life: number): void {
    this.rings.push({ x: at.x, y: at.y, r0, r1, color, age: 0, life });
  }

  projectile(from: Pt, to: Pt, color: string, life: number, opts: { arc?: number; trail?: string; size?: number } = {}): void {
    this.projectiles.push({ from: { ...from }, to: { ...to }, color, age: 0, life, arc: opts.arc ?? 0, trail: opts.trail ?? color, size: opts.size ?? 2 });
  }

  light(at: Pt, radius: number, color: string, life: number, intensity = 1): void {
    this.lights.push({ x: at.x, y: at.y, radius, color, age: 0, life, intensity });
  }

  get busy(): boolean {
    return this.projectiles.length > 0;
  }

  /** Under-lighting layer: particles, beams, rings, projectiles. */
  drawWorld(ctx: CanvasRenderingContext2D, now: number): void {
    for (const r of this.rings) {
      const t = r.age / r.life;
      const radius = r.r0 + (r.r1 - r.r0) * t;
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = r.color;
      const steps = Math.max(12, Math.floor(radius * 3));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        ctx.fillRect(Math.round(r.x + Math.cos(a) * radius), Math.round(r.y + Math.sin(a) * radius * 0.6), 1, 1);
      }
    }
    ctx.globalAlpha = 1;
    for (const b of this.beams) {
      const t = b.age / b.life;
      const a = t < 0.15 ? t / 0.15 : 1 - Math.max(0, (t - 0.6) / 0.4);
      ctx.globalAlpha = Math.max(0, a);
      drawBeam(ctx, b, now);
    }
    ctx.globalAlpha = 1;
    for (const p of this.projectiles) {
      const t = Math.min(1, p.age / p.life);
      const x = p.from.x + (p.to.x - p.from.x) * t;
      const y = p.from.y + (p.to.y - p.from.y) * t - Math.sin(t * Math.PI) * p.arc;
      for (let k = 1; k <= 4; k++) {
        const tt = Math.max(0, t - k * 0.04);
        const tx = p.from.x + (p.to.x - p.from.x) * tt;
        const ty = p.from.y + (p.to.y - p.from.y) * tt - Math.sin(tt * Math.PI) * p.arc;
        ctx.globalAlpha = 0.6 - k * 0.12;
        ctx.fillStyle = p.trail;
        ctx.fillRect(Math.round(tx), Math.round(ty), 1, 1);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(x - p.size / 2), Math.round(y - p.size / 2), p.size, p.size);
    }
    for (const p of this.particles) {
      ctx.globalAlpha = Math.min(1, (p.life / p.max) * 1.5);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  /** Over-lighting layer: floating text. */
  drawText(ctx: CanvasRenderingContext2D): void {
    for (const f of this.floaters) {
      const t = f.age / f.life;
      const sprite = textSprite(f.text, f.color);
      const pop = t < 0.1 ? -2 * (1 - t / 0.1) : 0;
      const y = f.y - f.rise * Math.min(1, t * 1.6) + pop;
      ctx.globalAlpha = t > 0.75 ? 1 - (t - 0.75) / 0.25 : 1;
      ctx.drawImage(sprite, Math.round(f.x - sprite.width / 2), Math.round(y - sprite.height));
    }
    ctx.globalAlpha = 1;
  }
}

function drawBeam(ctx: CanvasRenderingContext2D, b: Beam, now: number): void {
  const dx = b.to.x - b.from.x;
  const dy = b.to.y - b.from.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const steps = Math.ceil(len);
  const nx = -dy / len;
  const ny = dx / len;
  const frame = Math.floor(now / 50);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    let off = 0;
    if (b.kind === 'arc') off = Math.sin(t * 17 + frame * 1.3) * 2 * Math.sin(t * Math.PI) + (((i * 7 + frame * 13) % 5) - 2) * 0.6;
    if (b.kind === 'tether') off = Math.sin(t * 10 - now / 60) * 2.5 * Math.sin(t * Math.PI);
    const x = Math.round(b.from.x + dx * t + nx * off);
    const y = Math.round(b.from.y + dy * t + ny * off);
    ctx.fillStyle = b.color;
    ctx.fillRect(x - 1, y - 1, 3, 3);
    ctx.fillStyle = b.core;
    ctx.fillRect(x, y, 1, 1);
  }
}
