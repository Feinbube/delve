/**
 * Who sees what. The crew reveal the fog within VISION_RANGE; each hostile watches
 * SIGHT_RANGE tiles. Both need line of sight. Walking into a hostile's sight starts a fight.
 */
import { octile, type Vec } from '../geometry';
import { hasLineOfSight } from '../grid/los';
import { inBounds, tileInfo } from '../grid/map';
import type { ExpeditionHostile, ExpeditionState } from './state';

export const VISION_RANGE = 8;
export const SIGHT_RANGE = 6;
/** Groups this close to a fight join it. */
export const JOIN_RADIUS = 6;

const idx = (exp: ExpeditionState, p: Vec) => p.y * exp.map.width + p.x;

/** Tiles within `range` of `from` that `from` can see (walls included, so rooms read right). */
export function sightArea(exp: ExpeditionState, from: Vec, range: number): Vec[] {
  const out: Vec[] = [];
  const r = Math.ceil(range);
  for (let y = from.y - r; y <= from.y + r; y++) {
    for (let x = from.x - r; x <= from.x + r; x++) {
      const p = { x, y };
      if (!inBounds(exp.map, p) || octile(from, p) > range) continue;
      if (hasLineOfSight(exp.map, from, p)) out.push(p);
    }
  }
  return out;
}

/** Tile indices the crew can see right now. */
export function visibleTiles(exp: ExpeditionState): Set<number> {
  const out = new Set<number>();
  const range = VISION_RANGE + (exp.perks?.vision ?? 0);
  for (const c of exp.crew) for (const p of sightArea(exp, c.pos, range)) out.add(idx(exp, p));
  return out;
}

export function isVisible(exp: ExpeditionState, p: Vec, visible = visibleTiles(exp)): boolean {
  return visible.has(idx(exp, p));
}

/** Mark what the crew can see as explored. Returns how many tiles were new. */
export function reveal(exp: ExpeditionState): number {
  let fresh = 0;
  for (const i of visibleTiles(exp)) {
    if (exp.explored[i] !== 1) {
      exp.explored[i] = 1;
      fresh += 1;
    }
  }
  return fresh;
}

export function isExplored(exp: ExpeditionState, p: Vec): boolean {
  return inBounds(exp.map, p) && exp.explored[idx(exp, p)] === 1;
}

/** Hostiles still out there (alive, not in a defeated group). */
export function watchingHostiles(exp: ExpeditionState): ExpeditionHostile[] {
  return exp.hostiles.filter((h) => h.alive && !exp.groups[h.group]!.defeated);
}

export function hostileSees(exp: ExpeditionState, hostile: ExpeditionHostile, p: Vec): boolean {
  return octile(hostile.pos, p) <= SIGHT_RANGE && hasLineOfSight(exp.map, hostile.pos, p);
}

/** The floor a hostile watches (for the sight overlay). */
export function hostileSight(exp: ExpeditionState, hostile: ExpeditionHostile): Vec[] {
  return sightArea(exp, hostile.pos, SIGHT_RANGE).filter((p) => !tileInfo(exp.map, p).blocksSight);
}

/** The first hostile that can see one of these positions, and whom it sees. */
export function spotter(exp: ExpeditionState, positions: { id: string; pos: Vec }[]): { hostile: ExpeditionHostile; crewId: string } | null {
  for (const h of watchingHostiles(exp)) {
    for (const c of positions) if (hostileSees(exp, h, c.pos)) return { hostile: h, crewId: c.id };
  }
  return null;
}
