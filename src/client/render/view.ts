/**
 * What the screen currently shows. It lags behind the rules state while the director
 * plays events back, then snaps to it (sync) once the show is over, so the picture
 * always ends up exactly where the rules are.
 */
import { isCorpse, vecKey, type CombatState, type CombatUnit, type ExpeditionHostile, type ExpeditionState, type Faction, type GridMap, type UnitState, type Vec } from '../../core';
import type { Pose } from '../art/sprites';
import type { SurfaceView } from '../art/surfaces';

export interface UnitView {
  id: string;
  faction: Faction;
  sourceId: string;
  glyph: string;
  tier: CombatUnit['tier'];
  x: number;
  y: number;
  hp: number;
  shield: number;
  maxHp: number;
  maxShield: number;
  state: UnitState;
  facing: 1 | -1;
  alpha: number;
  flash: number;
  flashColor: string;
  /** Pixel offset (lunges, recoil, knockback wobble). */
  ox: number;
  oy: number;
  /** 1 = normal; shrinks while falling into the void. */
  scale: number;
  statuses: string[];
  /** Hidden from drawing (dead and faded). */
  gone: boolean;
  /** A body a skill can still use (raise, burst, harvest): drawn as remains on the floor. */
  corpse?: boolean;
  /** A held pose (attacking, hit) until `poseUntil`; otherwise idle, breathing or walking. */
  pose: Pose;
  poseUntil: number;
  /** The skill this unit is winding up (it glows until it fires or is interrupted). */
  casting: string | null;
}

function unitView(u: CombatUnit, prev: UnitView | undefined): UnitView {
  return {
    id: u.id,
    faction: u.faction,
    sourceId: u.sourceId,
    glyph: u.glyph,
    tier: u.tier,
    x: u.pos.x,
    y: u.pos.y,
    hp: u.hp,
    shield: u.shield,
    maxHp: u.stats.maxHp,
    maxShield: u.stats.maxShield,
    state: u.state,
    facing: prev?.facing ?? (u.faction === 'crew' ? 1 : -1),
    alpha: u.state === 'dead' ? 0 : 1,
    flash: 0,
    flashColor: '#ffffff',
    ox: 0,
    oy: 0,
    scale: 1,
    statuses: u.statuses.map((s) => s.id),
    gone: u.state === 'dead',
    corpse: isCorpse(u),
    pose: 'idle',
    poseUntil: 0,
    casting: u.casting?.skillId ?? null,
  };
}

function hostileView(h: ExpeditionHostile, pos: Vec, prev: Pick<UnitView, 'facing'> | undefined): UnitView {
  return {
    id: h.id,
    faction: 'hostile',
    sourceId: h.template,
    glyph: h.glyph,
    tier: h.tier,
    x: pos.x,
    y: pos.y,
    hp: h.hp,
    shield: 0,
    maxHp: h.stats.maxHp,
    maxShield: 0,
    state: 'active',
    facing: prev?.facing ?? -1,
    alpha: 1,
    flash: 0,
    flashColor: '#ffffff',
    ox: 0,
    oy: 0,
    scale: 1,
    statuses: [],
    gone: false,
    pose: 'idle',
    poseUntil: 0,
    casting: null,
  };
}

export interface PropView {
  prop: string;
  hp: number | null;
  used: boolean;
  shake: number;
}

export interface DoorView {
  open: boolean;
  /** When it opened (for the slide), or -Infinity if it was open already. */
  openedAt: number;
}

export class ViewModel {
  units = new Map<string, UnitView>();
  surfaces = new Map<string, SurfaceView>();
  props = new Map<string, PropView>();
  doors = new Map<string, DoorView>();
  activeId: string | null = null;

  /** Snap to the rules state, keeping cosmetic fields (facing) where possible. */
  sync(state: CombatState, now: number): void {
    const seen = new Set<string>();
    for (const u of state.units) {
      seen.add(u.id);
      this.units.set(u.id, unitView(u, this.units.get(u.id)));
    }
    for (const id of [...this.units.keys()]) if (!seen.has(id)) this.units.delete(id);

    this.syncMap(state.map, now);
    const active = state.order[state.turnIndex];
    this.activeId = state.outcome === 'ongoing' && active ? active : null;
  }

  /**
   * Snap to the expedition between fights: the crew, plus hostiles the crew can see
   * (`shown` decides which). Units keep their cosmetic facing.
   */
  syncExplore(exp: ExpeditionState, shown: (hostileId: string) => boolean, now: number): void {
    const next = new Map<string, UnitView>();
    const base = (id: string): Pick<UnitView, 'facing' | 'x' | 'y'> | undefined => this.units.get(id);
    for (const c of exp.crew) {
      const prev = base(c.id);
      next.set(c.id, {
        id: c.id,
        faction: 'crew',
        sourceId: c.id,
        glyph: c.glyph,
        tier: 'crew',
        x: c.pos.x,
        y: c.pos.y,
        hp: c.hp,
        shield: 0,
        maxHp: c.stats.maxHp,
        maxShield: 0,
        state: 'active',
        facing: prev?.facing ?? 1,
        alpha: 1,
        flash: 0,
        flashColor: '#ffffff',
        ox: 0,
        oy: 0,
        scale: 1,
        statuses: [],
        gone: false,
        pose: 'idle',
        poseUntil: 0,
        casting: null,
      });
    }
    for (const h of exp.hostiles) {
      if (!h.alive || !shown(h.id)) continue;
      next.set(h.id, hostileView(h, h.pos, base(h.id)));
    }
    this.units = next;
    this.syncMap(exp.map, now);
    this.activeId = null;
  }

  private syncMap(map: GridMap, now: number): void {
    const surfaces = new Map<string, SurfaceView>();
    for (const [key, s] of Object.entries(map.surfaces)) {
      const prev = this.surfaces.get(key);
      surfaces.set(key, { surface: s.surface, born: prev && prev.surface === s.surface ? prev.born : now - 1000 });
    }
    this.surfaces = surfaces;
    this.props = new Map(Object.entries(map.props).map(([key, p]) => [key, { prop: p.prop, hp: p.hp, used: p.used ?? false, shake: 0 }]));
    const doors = new Map<string, DoorView>();
    for (const [key, d] of Object.entries(map.doors ?? {})) {
      const prev = this.doors.get(key);
      doors.set(key, { open: d.open, openedAt: d.open ? (prev?.open ? prev.openedAt : -Infinity) : 0 });
    }
    this.doors = doors;
  }

  /** Slide a door open mid-show (and its double), before the next sync. */
  openDoor(key: string, now: number): void {
    const queue = [key];
    while (queue.length > 0) {
      const k = queue.pop()!;
      const d = this.doors.get(k);
      if (!d || d.open) continue;
      d.open = true;
      d.openedAt = now;
      const [x, y] = k.split(',').map(Number) as [number, number];
      queue.push(`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`);
    }
  }

  /** Show a hostile mid-walk at its playback position, before the next sync. */
  showHostile(h: ExpeditionHostile, pos: Vec): UnitView {
    const view = hostileView(h, pos, this.units.get(h.id));
    this.units.set(h.id, view);
    return view;
  }

  /** Show a unit that joined mid-show (a summon), before the next sync. */
  addUnit(u: CombatUnit): UnitView {
    const view = unitView(u, undefined);
    this.units.set(u.id, view);
    return view;
  }

  unit(id: string): UnitView | undefined {
    return this.units.get(id);
  }

  setSurface(x: number, y: number, surface: string, now: number): void {
    this.surfaces.set(vecKey({ x, y }), { surface, born: now });
  }
}
