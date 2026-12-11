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
/** How close a hostile must be to notice a sneaking crew. */
export const SNEAK_SIGHT = 3;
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

/** Hostiles watching for the crew (alive, not in a defeated group, not stood down). */
export function watchingHostiles(exp: ExpeditionState): ExpeditionHostile[] {
  return exp.hostiles.filter((h) => h.alive && !exp.groups[h.group]!.defeated && !exp.groups[h.group]!.calm);
}

/** Hostiles the crew can still attack: the watching ones and groups that stood down. */
export function liveHostiles(exp: ExpeditionState): ExpeditionHostile[] {
  return exp.hostiles.filter((h) => h.alive && !exp.groups[h.group]!.defeated);
}

/** How far hostiles notice the crew: SIGHT_RANGE, or SNEAK_SIGHT while the crew sneaks. */
export function detectRange(exp: ExpeditionState): number {
  return exp.sneaking ? SNEAK_SIGHT : SIGHT_RANGE;
}

/** Would `hostile` (standing at `from`, its own tile by default) notice a crew member at `p`? */
export function hostileSees(exp: ExpeditionState, hostile: ExpeditionHostile, p: Vec, from: Vec = hostile.pos): boolean {
  return octile(from, p) <= detectRange(exp) && hasLineOfSight(exp.map, from, p);
}

/** The floor a hostile watches (for the sight overlay): where the crew would be noticed. */
export function hostileSight(exp: ExpeditionState, hostile: ExpeditionHostile): Vec[] {
  return sightArea(exp, hostile.pos, detectRange(exp)).filter((p) => !tileInfo(exp.map, p).blocksSight);
}

/**
 * The first hostile that can see one of these positions, and whom it sees. `at` overrides
 * where hostiles stand (a move plan looks ahead along patrol routes).
 */
export function spotter(
  exp: ExpeditionState,
  positions: { id: string; pos: Vec }[],
  at?: Map<string, Vec>,
): { hostile: ExpeditionHostile; crewId: string } | null {
  for (const h of watchingHostiles(exp)) {
    const from = at?.get(h.id) ?? h.pos;
    for (const c of positions) if (hostileSees(exp, h, c.pos, from)) return { hostile: h, crewId: c.id };
  }
  return null;
}
