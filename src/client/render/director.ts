/**
 * Plays combat events back as a timed sequence: walks, projectiles, explosions that
 * cascade tile by tile, siphon tethers. Each event is scheduled at a cursor that
 * advances by the event's "lead" time, so a chain reaction reads as a chain.
 *
 * The director only moves the ViewModel and spawns effects. The rules state is already
 * final when play() is called; the view snaps to it when the queue drains.
 */
import {
  getArtifact,
  getProp,
  getSkill,
  getStatus,
  MELEE,
  type CombatEvent,
  type CombatState,
  type DamageType,
  type Vec,
  COMBOS,
} from '../../core';
import { damageSound, landingSound, reactionSound, skillSound, statusSound, surfaceSound } from '../audio/cues';
import type { SfxId } from '../audio/sfx';
import { TILE } from '../art/terrain';
import type { Effects, Pt } from './fx';
import type { ViewModel } from './view';

interface Scheduled {
  at: number;
  run: (now: number) => void;
}

interface Tween {
  start: number;
  end: number;
  step: (p: number) => void;
}

export const DAMAGE_COLORS: Record<DamageType, string[]> = {
  kinetic: ['#ffe9b0', '#c9d3e0', '#8a96a8'],
  energy: ['#9df0ff', '#4fd8ff', '#ffffff'],
  thermal: ['#ffd24a', '#ff7a2f', '#c8261a'],
  toxic: ['#b6ff4a', '#6fc23a', '#e0ffb0'],
  psionic: ['#f3c6ff', '#c07cff', '#ff8ae0'],
};

const STATUS_COLOR: Record<string, string> = {
  burning: '#ff9b3d', corroded: '#b6ff4a', stunned: '#ffe066', rooted: '#c9a24a', exposed: '#ff6b6b', suppressed: '#9aa4b1',
  chilled: '#9fe8ff', shocked: '#e6fbff', overclocked: '#7dff9a', fortified: '#8fb3dd', regenerating: '#7dff9a',
};

export function statusColor(id: string): string {
  return STATUS_COLOR[id] ?? '#cfd8e6';
}

const center = (p: Vec): Pt => ({ x: p.x * TILE + TILE / 2, y: p.y * TILE + TILE / 2 });

export interface DirectorHooks {
  /** Called when an event's moment comes (log lines, DOM banners). */
  onEvent?: (e: CombatEvent) => void;
  /** Play a sound effect, placed at a point of the map (for stereo). */
  sound?: (id: SfxId, at?: Pt, gain?: number) => void;
}

export class Director {
  private queue: Scheduled[] = [];
  private tweens: Tween[] = [];
  private cursor = 0;
  private now = 0;
  /** Global speed multiplier (auto-battle runs faster). */
  speed = 1;

  constructor(
    private readonly vm: ViewModel,
    private readonly fx: Effects,
    private readonly hooks: DirectorHooks = {},
  ) {}

  get busy(): boolean {
    return this.queue.length > 0 || this.tweens.length > 0;
  }

  update(now: number): void {
    this.now = now;
    this.queue.sort((a, b) => a.at - b.at);
    while (this.queue.length > 0 && this.queue[0]!.at <= now) this.queue.shift()!.run(now);
    for (const t of this.tweens) t.step(Math.min(1, (now - t.start) / Math.max(1, t.end - t.start)));
    this.tweens = this.tweens.filter((t) => now < t.end);
  }

  /** Fast-forward: run everything still queued and finish running tweens. */
  skip(): void {
    this.queue.sort((a, b) => a.at - b.at);
    while (this.queue.length > 0) this.queue.shift()!.run(this.now);
    for (const t of this.tweens) t.step(1);
    this.tweens = [];
    this.cursor = this.now;
  }

  private at(delay: number, run: (now: number) => void): void {
    this.queue.push({ at: this.cursor + delay / this.speed, run });
  }

  private advance(ms: number): void {
    this.cursor += ms / this.speed;
  }

  private tween(delay: number, duration: number, step: (p: number) => void): void {
    const start = this.cursor + delay / this.speed;
    const end = start + duration / this.speed;
    this.queue.push({
      at: start,
      run: () => this.tweens.push({ start, end, step }),
    });
  }

  /** Hold a pose for a moment (real time, scaled by the playback speed). */
  private pose(id: string, pose: 'lean' | 'recoil', ms: number): void {
    const u = this.vm.unit(id);
    if (!u) return;
    u.pose = pose;
    u.poseUntil = this.now + ms / this.speed;
  }

  private sfx(id: SfxId | null, at?: Pt, gain?: number): void {
    if (id) this.hooks.sound?.(id, at, gain);
  }

  private unitPt(id: string): Pt {
    const u = this.vm.unit(id);
    return u ? { x: u.x * TILE + TILE / 2, y: u.y * TILE + TILE / 2 - 4 } : { x: 0, y: 0 };
  }

  /** Queue a batch of events (from one command). */
  play(events: CombatEvent[], state: CombatState): void {
    this.cursor = Math.max(this.cursor, this.now);
    for (const e of events) {
      this.at(0, () => this.hooks.onEvent?.(e));
      this.schedule(e, state);
    }
  }

  private schedule(e: CombatEvent, state: CombatState): void {
    const vm = this.vm;
    const fx = this.fx;
    switch (e.type) {
      case 'roundStarted':
        this.advance(e.round === 1 ? 0 : 250);
        return;
      case 'turnStarted':
        this.at(0, () => {
          vm.activeId = e.unitId;
          if (state.units.find((u) => u.id === e.unitId)?.faction === 'crew') this.sfx('turn', this.unitPt(e.unitId), 0.7);
        });
        this.advance(120);
        return;
      case 'turnSkipped':
        this.at(0, () => {
          fx.float(e.reason === 'surprised' ? 'SURPRISED' : 'STUNNED', '#ffe066', this.unitPt(e.unitId));
          this.sfx('debuff', this.unitPt(e.unitId));
        });
        this.advance(450);
        return;
      case 'windup': {
        const siphon = e.skillId === 'siphon';
        this.at(0, () => {
          const from = this.unitPt(e.unitId);
          fx.float(siphon ? 'CHANNELLING' : `${getSkill(e.skillId).name.toUpperCase()}!`, siphon ? '#f3c6ff' : '#ff8a6a', { x: from.x, y: from.y - 8 }, 1100, 10);
          fx.ring(from, 3, 14, siphon ? '#c07cff' : '#ff6b5a', 500);
          fx.light(from, 22, siphon ? '#c07cff' : '#ff5a4a', 700, 0.8);
          this.sfx(siphon ? 'siphon' : 'windup', from);
          const caster = vm.unit(e.unitId);
          if (caster) caster.casting = e.skillId;
          if (siphon && e.targetUnitId) fx.beam(from, this.unitPt(e.targetUnitId), '#9a4ae0', '#f3c6ff', 900, 'tether');
        });
        this.advance(520);
        return;
      }
      case 'interrupted':
        this.at(0, () => {
          const at = this.unitPt(e.unitId);
          fx.float('INTERRUPTED', '#ffffff', { x: at.x, y: at.y - 8 }, 1100, 12);
          fx.burst(at, ['#ffffff', '#ffe066'], 10, 40, { life: 350 });
          this.sfx('interrupt', at);
          const caster = vm.unit(e.unitId);
          if (caster) caster.casting = null;
          this.pose(e.unitId, 'recoil', 300);
        });
        this.advance(420);
        return;
      case 'moved': {
        const steps = e.path;
        const per = 85;
        let origin: Vec | null = null;
        const walker = state.units.find((u) => u.id === e.unitId);
        const silent = !walker || walker.sourceId.includes('drone') || walker.sourceId === 'phantom' || walker.sourceId === 'voice_of_the_signal';
        steps.forEach((step, i) => {
          if (!silent && i % 2 === 0) this.at(i * per, () => this.sfx('step', this.unitPt(e.unitId), 0.6));
          this.tween(i * per, per, (p) => {
            const u = vm.unit(e.unitId);
            if (!u) return;
            const prev = i === 0 ? (origin ??= { x: Math.round(u.x), y: Math.round(u.y) }) : steps[i - 1]!;
            if (step.x !== prev.x) u.facing = step.x > prev.x ? 1 : -1;
            u.x = prev.x + (step.x - prev.x) * p;
            u.y = prev.y + (step.y - prev.y) * p;
            u.oy = -Math.sin(p * Math.PI) * 1.5;
          });
        });
        this.advance(steps.length * per);
        return;
      }
      case 'forcedMove': {
        this.at(0, () => this.pose(e.unitId, 'recoil', 200));
        this.tween(0, 170, (p) => {
          const u = vm.unit(e.unitId);
          if (!u) return;
          const q = 1 - (1 - p) * (1 - p);
          u.x = e.from.x + (e.to.x - e.from.x) * q;
          u.y = e.from.y + (e.to.y - e.from.y) * q;
        });
        this.at(0, () => {
          fx.burst(center(e.from), ['#8a96a8', '#5c6878'], 6, 40, { life: 400 });
          this.sfx('shove', center(e.from));
        });
        this.advance(180);
        return;
      }
      case 'teleported':
        this.at(0, () => {
          fx.burst(this.unitPt(e.unitId), ['#f3c6ff', '#c07cff'], 14, 60, { life: 500 });
          this.sfx('teleport', this.unitPt(e.unitId));
          const u = vm.unit(e.unitId);
          if (u) u.alpha = 0;
        });
        this.at(160, () => {
          const u = vm.unit(e.unitId);
          if (u) {
            u.x = e.to.x;
            u.y = e.to.y;
            u.alpha = 1;
            u.flash = 1;
            u.flashColor = '#f3c6ff';
          }
          fx.ring(center(e.to), 2, 10, '#c07cff', 300);
        });
        this.advance(320);
        return;
      case 'dashed':
        this.at(0, () => {
          fx.float('DASH', '#9df0ff', this.unitPt(e.unitId), 700);
          this.sfx('dash', this.unitPt(e.unitId));
        });
        this.advance(150);
        return;
      case 'skillUsed':
        this.skillVisual(e, state);
        return;
      case 'reactionAttack':
        this.at(0, () => {
          fx.float('REACTION', '#ffb347', this.unitPt(e.unitId), 800);
          this.sfx(skillSound(getSkill(e.skillId)) ?? 'melee', this.unitPt(e.unitId));
        });
        this.lunge(e.unitId, e.targetId, 0);
        this.advance(160);
        return;
      case 'attackRoll':
        if (!e.hit) {
          this.at(0, () => {
            fx.float(e.graze ? 'GRAZE' : 'MISS', e.graze ? '#d8c39a' : '#9aa4b1', this.unitPt(e.targetId));
            this.sfx('miss', this.unitPt(e.targetId));
          });
          this.advance(220);
        } else if (e.crit) {
          this.at(0, () => {
            fx.float('CRIT!', '#ffe066', this.unitPt(e.targetId), 1000, 18);
            fx.addShake(2, 220);
            this.sfx('crit', this.unitPt(e.targetId));
          });
          this.advance(80);
        } else this.advance(40);
        return;
      case 'saveRoll':
        if (e.success) this.at(0, () => fx.float('SAVED', '#8fd3ff', this.unitPt(e.targetId), 800));
        this.advance(60);
        return;
      case 'damaged':
        this.at(0, () => {
          const u = vm.unit(e.unitId);
          if (!u) return;
          u.hp = Math.max(0, u.hp - e.hpLost);
          u.shield = Math.max(0, u.shield - e.shieldLost);
          u.flash = 1;
          u.flashColor = '#ffffff';
          if (u.state === 'active') this.pose(e.unitId, 'recoil', e.hpLost >= 8 ? 260 : 180);
          const at = this.unitPt(e.unitId);
          if (e.shieldLost > 0) fx.float(`-${e.shieldLost}`, '#62d7ff', { x: at.x - 5, y: at.y });
          if (e.hpLost > 0 || e.shieldLost === 0) fx.float(`-${e.hpLost}`, e.hpLost >= 10 ? '#ff4b4b' : '#ff8a7a', at, 900, 16);
          fx.burst(at, DAMAGE_COLORS[e.damageType], 6 + Math.min(10, e.hpLost), 70, { life: 450, gravity: 120 });
          if (e.hpLost >= 8) fx.addShake(e.hpLost >= 14 ? 3 : 2, 200);
          this.sfx(damageSound(e.hpLost, e.shieldLost), at);
        });
        this.advance(110);
        return;
      case 'healed':
        if (e.amount <= 0) return;
        this.at(0, () => {
          const u = vm.unit(e.unitId);
          if (u) u.hp = Math.min(u.maxHp, u.hp + e.amount);
          const at = this.unitPt(e.unitId);
          fx.float(`+${e.amount}`, '#7dff9a', at);
          fx.burst(at, ['#7dff9a', '#d9ffe3'], 10, 30, { life: 700, gravity: -40 });
          this.sfx('heal', at);
        });
        this.advance(140);
        return;
      case 'shielded':
        if (e.amount <= 0) return;
        this.at(0, () => {
          const u = vm.unit(e.unitId);
          if (u) u.shield = Math.min(u.maxShield, u.shield + e.amount);
          const at = this.unitPt(e.unitId);
          fx.float(`+${e.amount}`, '#62d7ff', at);
          fx.ring({ x: at.x, y: at.y + 6 }, 3, 9, '#62d7ff', 400);
          this.sfx('shield', at);
        });
        this.advance(140);
        return;
      case 'statusApplied':
        this.at(0, () => {
          const u = vm.unit(e.unitId);
          // Refreshing a status the unit already shows (standing in fire) gets no banner.
          if (!u || u.statuses.includes(e.status)) return;
          u.statuses.push(e.status);
          fx.float(getStatus(e.status).name, statusColor(e.status), { ...this.unitPt(e.unitId), y: this.unitPt(e.unitId).y - 8 }, 1000, 10);
          this.sfx(statusSound(e.status), this.unitPt(e.unitId), 0.8);
        });
        this.advance(80);
        return;
      case 'statusRemoved':
        this.at(0, () => {
          const u = vm.unit(e.unitId);
          if (u) u.statuses = u.statuses.filter((s) => s !== e.status);
        });
        return;
      case 'surfaceCreated':
        this.at(0, (now) => {
          for (const p of e.tiles) {
            vm.setSurface(p.x, p.y, e.surface, now);
            if (Math.random() < 0.5) fx.burst(center(p), surfaceSplash(e.surface), 3, 25, { life: 400 });
          }
          if (e.tiles[0]) this.sfx(surfaceSound(e.surface), center(e.tiles[0]), 0.6);
        });
        this.advance(140);
        return;
      case 'surfaceReaction':
        this.reaction(e.reaction, e.tiles);
        return;
      case 'propDamaged':
        this.at(0, () => {
          const p = vm.props.get(`${e.pos.x},${e.pos.y}`);
          if (p) {
            p.hp = e.hpLeft;
            p.shake = 1;
          }
          fx.burst(center(e.pos), ['#ffe9b0', '#ffb347'], 6, 60, { life: 300, gravity: 150 });
          this.sfx('clank', center(e.pos));
        });
        this.advance(60);
        return;
      case 'doorOpened':
        this.at(0, (now) => {
          vm.openDoor(`${e.pos.x},${e.pos.y}`, now);
          fx.burst(center(e.pos), ['#8a96a8', '#c9d3e0'], 5, 40, { life: 300 });
          this.sfx('door', center(e.pos));
        });
        this.advance(120);
        return;
      case 'propDestroyed':
        this.at(0, () => {
          vm.props.delete(`${e.pos.x},${e.pos.y}`);
          fx.burst(center(e.pos), ['#8a96a8', '#5c6878', '#3a4352'], 12, 90, { life: 700, gravity: 200, size: 1 });
          this.sfx('clank', center(e.pos));
        });
        this.advance(40);
        return;
      case 'burst':
        this.explosion(e.pos, e.tiles, e.propId, e.element);
        return;
      case 'hazard':
        this.hazard(e);
        return;
      case 'combo':
        this.at(0, () => {
          const at = this.unitPt(e.unitId);
          fx.float(`${(COMBOS.find((c) => c.id === e.combo)?.name ?? 'COMBO').toUpperCase()}!`, '#ffe066', at, 1200, 24);
          fx.ring(at, 2, TILE * 1.1, '#ffe066', 380);
          fx.addShake(2, 200);
        });
        this.advance(260);
        return;
      case 'interacted':
        this.at(0, () => {
          fx.float(getProp(e.propId).interaction?.verb ?? 'USE', '#ffe066', this.unitPt(e.unitId), 900);
          this.sfx('switch', center(e.pos));
          const p = vm.props.get(`${e.pos.x},${e.pos.y}`);
          if (p) {
            p.used = true;
            p.shake = 1;
          }
        });
        this.lunge(e.unitId, null, 0, e.pos);
        this.advance(220);
        return;
      case 'fell':
        if (e.survived) {
          this.at(0, () => {
            fx.float('LEDGE!', '#ffb347', this.unitPt(e.unitId), 900);
            fx.addShake(2, 200);
            this.sfx('hit', this.unitPt(e.unitId));
          });
          this.advance(250);
        } else {
          this.tween(0, 140, (p) => {
            const u = vm.unit(e.unitId);
            if (!u) return;
            u.x += (e.at.x - u.x) * p;
            u.y += (e.at.y - u.y) * p;
          });
          this.tween(140, 520, (p) => {
            const u = vm.unit(e.unitId);
            if (!u) return;
            u.scale = 1 - p * 0.85;
            u.oy = p * 6;
            u.alpha = 1 - p;
          });
          this.at(140, () => {
            fx.float('LOST TO THE VOID', '#9df0ff', center(e.at), 1300, 18);
            this.sfx('fall', center(e.at));
          });
          this.at(660, () => {
            const u = vm.unit(e.unitId);
            if (u) u.gone = true;
          });
          this.advance(560);
        }
        return;
      case 'downed':
        this.at(0, () => {
          const u = vm.unit(e.unitId);
          if (u) u.state = 'downed';
          fx.float('DOWN', '#ff4b4b', this.unitPt(e.unitId), 1100, 18);
          fx.addShake(2, 200);
          this.sfx('downed', this.unitPt(e.unitId));
        });
        this.advance(260);
        return;
      case 'killed':
        this.at(0, () => {
          const u = vm.unit(e.unitId);
          if (!u || u.gone) return;
          u.state = 'dead';
          u.flash = 1;
          u.flashColor = '#ffffff';
          this.sfx('death', this.unitPt(e.unitId));
        });
        this.tween(80, 380, (p) => {
          const u = vm.unit(e.unitId);
          if (!u || u.gone) return;
          u.alpha = 1 - p;
          if (p > 0.2 && Math.random() < 0.4) fx.burst(this.unitPt(e.unitId), ['#cfd8e6', '#5c6878'], 1, 30, { life: 400, gravity: -30 });
        });
        this.at(470, () => {
          const u = vm.unit(e.unitId);
          if (!u) return;
          u.gone = true;
          // Bodies stay on the floor for skills that use them (summons leave nothing).
          const unit = state.units.find((x) => x.id === e.unitId);
          u.corpse = !!unit && !unit.summon && unit.tier !== 'crew' && !unit.spent;
        });
        this.advance(240);
        return;
      case 'raised':
        this.at(0, () => {
          const unit = state.units.find((u) => u.id === e.unitId);
          const body = vm.unit(e.corpseId);
          if (body) body.corpse = false;
          if (!unit) return;
          const v = vm.addUnit(unit);
          Object.assign(v, { x: e.pos.x, y: e.pos.y, hp: unit.stats.maxHp, shield: 0, state: 'active', gone: false, alpha: 0, flash: 1 });
          v.flashColor = '#7dffb0';
          const pt = this.unitPt(e.unitId);
          fx.ring(pt, 2, 14, '#7dffb0', 500);
          fx.burst(pt, ['#7dffb0', '#d8d4c4'], 14, 40, { life: 500, gravity: -30 });
          this.sfx('summon', pt, 0.7);
        });
        this.tween(0, 420, (p) => {
          const u = vm.unit(e.unitId);
          if (u && !u.gone) u.alpha = p;
        });
        this.advance(320);
        return;
      case 'corpseSpent':
        this.at(0, () => {
          const body = vm.unit(e.corpseId);
          if (body) body.corpse = false;
          const pt = { x: e.pos.x * TILE + TILE / 2, y: e.pos.y * TILE + TILE / 2 };
          fx.burst(pt, ['#d8d4c4', '#8a7e6a', '#7dffb0'], 12, 50, { life: 450, gravity: 60 });
        });
        this.advance(120);
        return;
      case 'revived':
        this.at(0, () => {
          const u = vm.unit(e.unitId);
          if (u) {
            u.state = 'active';
            u.hp = e.hp;
          }
          fx.float('BACK UP', '#7dff9a', this.unitPt(e.unitId), 1000);
          this.sfx('revive', this.unitPt(e.unitId));
          fx.ring(this.unitPt(e.unitId), 2, 10, '#7dff9a', 400);
        });
        this.advance(240);
        return;
      case 'artifactTriggered':
        this.at(0, () => {
          const u = vm.unit(e.unitId);
          if (u) {
            u.flash = 1;
            u.flashColor = '#ffd98a';
          }
          fx.float(getArtifact(e.artifactId).name.toUpperCase(), '#ffd98a', this.unitPt(e.unitId), 1000);
          this.sfx('chime', this.unitPt(e.unitId));
          fx.ring(this.unitPt(e.unitId), 2, 12, '#ffd98a', 400);
        });
        this.advance(180);
        return;
      case 'summoned':
        this.at(0, () => {
          const unit = state.units.find((u) => u.id === e.unitId);
          if (!unit) return;
          // Start from the summon as it arrived; later events in this batch play on top.
          const v = vm.addUnit(unit);
          Object.assign(v, { x: e.pos.x, y: e.pos.y, hp: unit.stats.maxHp, shield: unit.stats.maxShield, state: 'active', gone: false, alpha: 0, flash: 1 });
          v.flashColor = unit.faction === 'crew' ? '#9df0ff' : '#ff9a8a';
          const pt = this.unitPt(e.unitId);
          fx.ring(pt, 2, 14, v.flashColor, 450);
          fx.burst(pt, [v.flashColor, '#ffffff'], 10, 40, { life: 450, gravity: -20 });
          this.sfx('summon', pt, 0.7);
        });
        this.tween(0, 320, (p) => {
          const u = vm.unit(e.unitId);
          if (u && !u.gone) u.alpha = p;
        });
        this.advance(280);
        return;
      case 'unsummoned':
        this.at(0, () => {
          const u = vm.unit(e.unitId);
          if (!u || u.gone) return;
          u.state = 'dead';
          fx.ring(this.unitPt(e.unitId), 2, 12, '#c9d3e0', 400);
          this.sfx('unsummon', this.unitPt(e.unitId));
        });
        this.tween(0, 360, (p) => {
          const u = vm.unit(e.unitId);
          if (!u || u.gone) return;
          u.alpha = 1 - p;
          u.scale = 1 - p * 0.35;
        });
        this.at(380, () => {
          const u = vm.unit(e.unitId);
          if (u) u.gone = true;
        });
        this.advance(e.reason === 'expired' ? 200 : 120);
        return;
      case 'siphoned':
        this.siphon(e);
        return;
      case 'echoGained':
        this.at(0, () => {
          const u = vm.unit(e.unitId);
          if (u) {
            u.flash = 1;
            u.flashColor = '#e0a0ff';
          }
          fx.ring(this.unitPt(e.unitId), 2, 14, '#e0a0ff', 500);
          this.sfx('chime', this.unitPt(e.unitId));
        });
        this.advance(200);
        return;
      case 'combatEnded':
        this.advance(400);
        return;
      default:
        return;
    }
  }

  private lunge(attackerId: string, targetId: string | null, delay: number, toward?: Vec): void {
    this.at(delay, () => this.pose(attackerId, 'lean', 240));
    this.tween(delay, 220, (p) => {
      const a = this.vm.unit(attackerId);
      if (!a) return;
      const t = targetId ? this.vm.unit(targetId) : undefined;
      const tx = t ? t.x : toward?.x ?? a.x;
      const ty = t ? t.y : toward?.y ?? a.y;
      const dx = tx - a.x;
      const dy = ty - a.y;
      const d = Math.max(0.01, Math.hypot(dx, dy));
      if (Math.abs(dx) > 0.01) a.facing = dx > 0 ? 1 : -1;
      const k = Math.sin(p * Math.PI) * 5;
      a.ox = (dx / d) * k;
      a.oy = (dy / d) * k;
      if (p >= 1) {
        a.ox = 0;
        a.oy = 0;
      }
    });
  }

  private skillVisual(e: Extract<CombatEvent, { type: 'skillUsed' }>, state: CombatState): void {
    const skill = getSkill(e.skillId);
    const fx = this.fx;
    if (skill.id === 'dash' || skill.id === 'siphon' || skill.id === 'interact') return;
    const from = this.unitPt(e.unitId);
    const to = center(e.target);
    const damage = skill.effects.find((x) => x.type === 'damage');
    const colors = damage?.type === 'damage' ? DAMAGE_COLORS[damage.damageType] : skill.effects.some((x) => x.type === 'heal' || x.type === 'revive') ? ['#7dff9a', '#d9ffe3'] : ['#9df0ff', '#ffffff'];
    const surface = skill.effects.find((x) => x.type === 'createSurface');
    const area = skill.targeting.area;
    const sound = skillSound(skill);
    this.at(0, () => {
      const u = this.vm.unit(e.unitId);
      if (u && e.target.x !== Math.round(u.x)) u.facing = e.target.x > u.x ? 1 : -1;
      if (u) u.casting = null;
      if (skill.targeting.kind !== 'self') this.pose(e.unitId, 'lean', 200);
      this.sfx(sound, from);
    });

    if (skill.targeting.kind === 'self') {
      this.at(0, () => {
        const r = area?.shape === 'circle' ? area.radius * TILE : 10;
        fx.ring(from, 3, r, colors[0]!, 450);
        fx.burst(from, colors, area ? 24 : 8, area ? 110 : 30, { life: 500 });
        if (area && damage) fx.addShake(2, 250);
        fx.light(from, area ? 40 : 18, colors[0]!, 400, 0.8);
      });
      this.advance(area ? 260 : 160);
      return;
    }
    const harmfulUnit = skill.targeting.kind === 'unit' && skill.targeting.who === 'enemy';
    if (skill.range <= MELEE && harmfulUnit) {
      const target = state.units.find((u) => u.pos.x === e.target.x && u.pos.y === e.target.y);
      this.lunge(e.unitId, target?.id ?? null, 0, e.target);
      this.at(110, () => fx.burst(to, colors, 8, 60, { life: 300 }));
      this.advance(130);
      return;
    }
    if (skill.targeting.kind === 'unit') {
      if (!harmfulUnit) {
        this.at(0, () => {
          fx.beam(from, to, colors[1] ?? colors[0]!, '#ffffff', 300, 'tether');
          fx.burst(to, colors, 10, 25, { life: 600, gravity: -40 });
        });
        this.advance(180);
        return;
      }
      const dist = Math.hypot(to.x - from.x, to.y - from.y);
      const travel = Math.max(90, Math.min(320, dist * 4));
      const energy = damage?.type === 'damage' && (damage.damageType === 'energy' || damage.damageType === 'psionic');
      this.at(0, () => {
        fx.burst(from, ['#ffffff', colors[0]!], 4, 40, { life: 150 });
        fx.light(from, 16, colors[0]!, 150, 0.8);
        if (energy) fx.beam(from, to, colors[1] ?? colors[0]!, '#ffffff', travel + 120, damage?.type === 'damage' && damage.damageType === 'energy' ? 'arc' : 'beam');
        else fx.projectile(from, to, colors[0]!, travel, { trail: colors[1] ?? colors[0]!, size: 2 });
      });
      this.advance(travel);
      return;
    }
    // Ground-targeted.
    if (area?.shape === 'cone' || area?.shape === 'line') {
      this.at(0, () => {
        for (const t of e.tiles) {
          const c = center(t);
          fx.projectile(from, { x: c.x + (Math.random() - 0.5) * 6, y: c.y + (Math.random() - 0.5) * 6 }, colors[0]!, 160 + Math.random() * 80, { trail: colors[1] ?? colors[0]!, size: 1 });
        }
        fx.light(from, 24, colors[0]!, 300, 0.9);
      });
      this.at(200, () => {
        for (const t of e.tiles) fx.burst(center(t), colors, 3, 30, { life: 300 });
      });
      this.advance(240);
      return;
    }
    if (skill.effects.some((x) => x.type === 'teleport')) return;
    // Thrown: grenades, canisters, flasks.
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const travel = Math.max(220, Math.min(480, dist * 5));
    this.at(0, () => fx.projectile(from, to, '#c9d3e0', travel, { arc: 10 + dist * 0.15, trail: '#6c7a8f', size: 2 }));
    this.at(travel, () => {
      const r = area?.shape === 'circle' ? area.radius * TILE : 6;
      const burstColors = surface?.type === 'createSurface' ? surfaceSplash(surface.surface) : colors;
      this.sfx(landingSound(skill), to);
      fx.ring(to, 2, r, burstColors[0]!, 400);
      fx.burst(to, burstColors, damage ? 26 : 14, damage ? 120 : 60, { life: 550, gravity: damage ? 100 : 0 });
      if (damage) {
        fx.addShake(2, 220);
        fx.light(to, 36, burstColors[0]!, 350, 1);
      }
    });
    this.advance(travel + 60);
  }

  private reaction(kind: 'ignite' | 'electrify' | 'quench' | 'boil', tiles: Vec[]): void {
    const fx = this.fx;
    const vm = this.vm;
    const per = kind === 'ignite' ? 32 : kind === 'electrify' ? 24 : 15;
    tiles.forEach((t, i) => {
      this.at(i * per, (now) => {
        const c = center(t);
        if (kind === 'ignite') {
          vm.setSurface(t.x, t.y, 'fire', now);
          fx.burst(c, DAMAGE_COLORS.thermal, 6, 70, { life: 500, gravity: -60 });
          fx.light(c, 22, '#ff8a3a', 350, 0.9);
        } else if (kind === 'electrify') {
          vm.setSurface(t.x, t.y, 'shock', now);
          const prev = tiles[i - 1];
          if (prev) fx.beam(center(prev), c, '#4fd8ff', '#ffffff', 260, 'arc');
          fx.light(c, 18, '#9df0ff', 260, 0.9);
        } else {
          vm.setSurface(t.x, t.y, 'steam', now);
          fx.burst(c, ['#ffffff', '#dfe8f2'], 5, 30, { life: 700, gravity: -50 });
        }
      });
    });
    this.at(0, () => {
      this.sfx(reactionSound(kind), center(tiles[0]!));
      if (kind === 'ignite') {
        fx.float('IGNITION', '#ffb347', center(tiles[0]!), 1200, 18);
        fx.addShake(2, 300);
      } else if (kind === 'electrify') {
        fx.float('ELECTRIFIED', '#9df0ff', center(tiles[0]!), 1200, 18);
      } else fx.float(kind === 'quench' ? 'QUENCHED' : 'STEAM', '#ffffff', center(tiles[0]!), 1000);
    });
    this.advance(Math.min(700, tiles.length * per) + 80);
  }

  /** A set-piece rule goes off: debris crashes down, a pulse washes the room, or a flood creeps. */
  private hazard(e: Extract<CombatEvent, { type: 'hazard' }>): void {
    const fx = this.fx;
    const first = e.tiles[0];
    this.at(0, () => {
      if (first) fx.float(e.name.toUpperCase(), '#ffb070', center(first), 1300, 22);
      if (e.kind === 'debris') {
        for (const t of e.tiles) {
          fx.burst(center(t), ['#8a8478', '#5a5a5a', '#c9c1b0'], 12, 90, { life: 700, gravity: 120, drag: 2 });
          fx.ring(center(t), 1, TILE * 0.6, '#c9c1b0', 300);
        }
        fx.addShake(5, 450);
        if (first) this.sfx('explosion', center(first));
      } else if (e.kind === 'overload') {
        for (const t of e.tiles) {
          fx.light(center(t), TILE * 1.4, '#9fd8ff', 500, 1.1);
          fx.ring(center(t), 1, TILE * 0.8, '#ffffff', 320);
        }
        fx.addShake(3, 300);
        if (first) this.sfx('blast', center(first));
      }
    });
    this.advance(e.kind === 'flood' ? 200 : 450);
  }

  private explosion(pos: Vec, tiles: Vec[], propId: string, element: string | null): void {
    const fx = this.fx;
    const c = center(pos);
    const def = getProp(propId);
    const colors = element === 'thermal' ? DAMAGE_COLORS.thermal : element === 'energy' ? DAMAGE_COLORS.energy : element === 'cold' ? ['#ffffff', '#bfeaff', '#7fd8ff'] : def.burst?.damage ? DAMAGE_COLORS[def.burst.damage.damageType] : ['#bfeaff', '#ffffff'];
    const radius = (def.burst?.radius ?? def.interaction?.burst.radius ?? 1.5) * TILE;
    const violent = def.burst?.damage !== undefined && def.hp !== null;
    this.at(0, () => {
      fx.light(c, radius + 24, colors[0]!, 500, 1.2);
      fx.ring(c, 2, radius, colors[1] ?? colors[0]!, 420);
      fx.ring(c, 1, radius * 0.6, '#ffffff', 260);
      fx.burst(c, colors, violent ? 46 : 20, violent ? 170 : 70, { life: 700, gravity: violent ? 60 : 0, drag: 3 });
      if (violent) {
        fx.burst(c, ['#3a3a3a', '#5a5a5a'], 14, 40, { life: 1200, gravity: -30, size: 2 });
        fx.addShake(radius > 24 ? 4 : 3, 380);
      }
      for (const t of tiles) fx.burst(center(t), colors, 2, 40, { life: 350 });
      this.sfx(violent ? 'explosion' : element === 'cold' ? 'steam' : 'blast', c);
    });
    this.advance(violent ? 320 : 200);
  }

  private siphon(e: Extract<CombatEvent, { type: 'siphoned' }>): void {
    const fx = this.fx;
    const from = this.unitPt(e.unitId);
    const to = this.unitPt(e.targetId);
    this.at(0, () => {
      fx.beam(from, to, '#9a4ae0', '#f3c6ff', 700, 'tether');
      fx.light(to, 24, '#c07cff', 700, 0.9);
      this.sfx('siphon', to);
    });
    for (let i = 0; i < 6; i++) this.at(i * 90, () => fx.stream(this.unitPt(e.targetId), this.unitPt(e.unitId), ['#f3c6ff', '#c07cff', '#ffffff'], 6));
    this.at(600, () => {
      fx.float(e.isNew ? 'PATTERN CAPTURED' : 'SIPHONED', '#f3c6ff', { x: to.x, y: to.y - 4 }, 1400, 18);
      this.sfx(e.isNew ? 'capture' : 'chime', to);
      fx.ring(to, 2, 16, '#f3c6ff', 500);
      fx.light(to, 40, '#e0a0ff', 500, 1.2);
      fx.addShake(2, 250);
    });
    this.advance(650);
  }
}

function surfaceSplash(surface: string): string[] {
  switch (surface) {
    case 'fire':
      return DAMAGE_COLORS.thermal;
    case 'toxic':
      return DAMAGE_COLORS.toxic;
    case 'oil':
      return ['#5a4630', '#2a2218', '#8a7050'];
    case 'coolant':
      return ['#bfeaff', '#7fd8ff', '#ffffff'];
    case 'smoke':
      return ['#9aa4b1', '#cfd8e6'];
    default:
      return ['#cfd8e6', '#ffffff'];
  }
}
