/**
 * What the screen currently shows. It lags behind the rules state while the director
 * plays events back, then snaps to it (sync) once the show is over, so the picture
 * always ends up exactly where the rules are.
 */
import { vecKey, type CombatState, type CombatUnit, type Faction, type UnitState } from '../../core';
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
}

export interface PropView {
  prop: string;
  hp: number | null;
  used: boolean;
  shake: number;
}

export class ViewModel {
  units = new Map<string, UnitView>();
  surfaces = new Map<string, SurfaceView>();
  props = new Map<string, PropView>();
  activeId: string | null = null;

  /** Snap to the rules state, keeping cosmetic fields (facing) where possible. */
  sync(state: CombatState, now: number): void {
    const seen = new Set<string>();
    for (const u of state.units) {
      seen.add(u.id);
      const prev = this.units.get(u.id);
      this.units.set(u.id, {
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
      });
    }
    for (const id of [...this.units.keys()]) if (!seen.has(id)) this.units.delete(id);

    const surfaces = new Map<string, SurfaceView>();
    for (const [key, s] of Object.entries(state.map.surfaces)) {
      const prev = this.surfaces.get(key);
      surfaces.set(key, { surface: s.surface, born: prev && prev.surface === s.surface ? prev.born : now - 1000 });
    }
    this.surfaces = surfaces;

    this.props = new Map(Object.entries(state.map.props).map(([key, p]) => [key, { prop: p.prop, hp: p.hp, used: p.used ?? false, shake: 0 }]));
    const active = state.order[state.turnIndex];
    this.activeId = state.outcome === 'ongoing' && active ? active : null;
  }

  unit(id: string): UnitView | undefined {
    return this.units.get(id);
  }

  setSurface(x: number, y: number, surface: string, now: number): void {
    this.surfaces.set(vecKey({ x, y }), { surface, born: now });
  }
}
