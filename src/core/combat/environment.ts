/**
 * The environment as a participant: props that explode, surfaces that react with each
 * other and with damage, and chasms that swallow anything shoved over the edge.
 *
 * Reaction rules (all deterministic, all through state.rng):
 * - Thermal damage or fire touching a fuel slick ignites the WHOLE connected slick:
 *   every tile becomes fire, units on it take 1d6 thermal, props beside it take 1d6 thermal.
 * - Thermal damage or fire on coolant boils it into steam (obscures).
 * - Coolant on fire quenches it into steam.
 * - Energy damage on coolant electrifies the WHOLE connected pool for 2 rounds: units
 *   in it take 1d8 energy and are Shocked; power nodes beside it overload.
 * - Destroyed props burst (damage, status, surface, element) and their burst damages
 *   other props. Chains resolve breadth-first, one explosion at a time, so the event
 *   log reads (and animates) as a chain reaction.
 */
import { getProp, getSurface } from '../content';
import { rollD20, rollDice } from '../dice';
import { chebyshev, DIRS8, vecKey, type Vec } from '../geometry';
import { inBounds, isWalkable, propAt, surfaceAt, type GridMap, type SurfaceInstance } from '../grid/map';
import type { BurstDef, DamageType, Element, PropId, SurfaceId } from '../types';
import { circleArea, isActive, saveBonus, survivesFall, unitAt } from './queries';
import { applyStatus, applySurfaceAt, dealDamage } from './resolve';
import type { CombatEvent, CombatState, CombatUnit } from './state';

type Events = CombatEvent[];

/** Rounds an ignited slick burns, an electrified pool stays live, and steam lingers. */
export const IGNITE_TURNS = 3;
export const SHOCK_TURNS = 2;
export const STEAM_TURNS = 2;

// ---------------------------------------------------------------------------
// Surfaces
// ---------------------------------------------------------------------------

const keyVec = (key: string): Vec => {
  const [x, y] = key.split(',').map(Number) as [number, number];
  return { x, y };
};

/** All tiles 8-connected to the seeds whose surface matches. */
export function connectedSurface(map: GridMap, seeds: Vec[], matches: (id: SurfaceId) => boolean): Vec[] {
  const seen = new Set<string>();
  const out: Vec[] = [];
  const queue = seeds.filter((p) => {
    const s = surfaceAt(map, p);
    return s !== undefined && matches(s.surface);
  });
  for (const p of queue) seen.add(vecKey(p));
  while (queue.length > 0) {
    const p = queue.shift()!;
    out.push(p);
    for (const d of DIRS8) {
      const n = { x: p.x + d.x, y: p.y + d.y };
      const key = vecKey(n);
      if (seen.has(key) || !inBounds(map, n)) continue;
      const s = map.surfaces[key];
      if (!s || !matches(s.surface)) continue;
      seen.add(key);
      queue.push(n);
    }
  }
  return out;
}

const isFlammable = (id: SurfaceId) => getSurface(id).flammable === true;
const isCoolant = (id: SurfaceId) => id === 'coolant';

function applyToOccupants(state: CombatState, tiles: Vec[], events: Events): void {
  for (const p of tiles) {
    const occupant = unitAt(state, p);
    if (occupant && isActive(occupant)) applySurfaceAt(state, occupant, events);
  }
}

/**
 * Paint a surface on walkable tiles, resolving reactions with what is already there.
 * Returns the tiles that ended up with the painted surface.
 */
export function paintSurface(
  state: CombatState,
  tiles: Vec[],
  surface: SurfaceId,
  duration: number | null,
  sourceId: string | null,
  events: Events,
): Vec[] {
  const map = state.map;
  const painted: Vec[] = [];
  const steamed: Vec[] = [];
  const igniteSeeds: Vec[] = [];
  let quench = false;
  for (const p of tiles) {
    if (!isWalkable(map, p)) continue;
    const key = vecKey(p);
    const old = map.surfaces[key]?.surface;
    if (surface === 'fire' && old && isFlammable(old)) {
      igniteSeeds.push(p);
    } else if (surface === 'fire' && (old === 'coolant' || old === 'shock')) {
      map.surfaces[key] = { surface: 'steam', turnsLeft: STEAM_TURNS };
      steamed.push(p);
    } else if (surface === 'coolant' && old === 'fire') {
      map.surfaces[key] = { surface: 'steam', turnsLeft: STEAM_TURNS };
      steamed.push(p);
      quench = true;
    } else if (getSurface(surface).flammable && old === 'fire') {
      map.surfaces[key] = { surface, turnsLeft: duration };
      igniteSeeds.push(p);
    } else {
      map.surfaces[key] = { surface, turnsLeft: duration };
      painted.push(p);
    }
  }
  if (painted.length > 0) events.push({ type: 'surfaceCreated', surface, tiles: painted });
  if (steamed.length > 0) events.push({ type: 'surfaceReaction', reaction: quench ? 'quench' : 'boil', tiles: steamed });
  applyToOccupants(state, painted, events);
  if (igniteSeeds.length > 0) ignite(state, igniteSeeds, sourceId, events);
  return painted;
}

/** Set every slick connected to the seeds ablaze. */
export function ignite(state: CombatState, seeds: Vec[], sourceId: string | null, events: Events): void {
  const tiles = connectedSurface(state.map, seeds, isFlammable);
  if (tiles.length === 0) return;
  for (const p of tiles) state.map.surfaces[vecKey(p)] = { surface: 'fire', turnsLeft: IGNITE_TURNS };
  events.push({ type: 'surfaceReaction', reaction: 'ignite', tiles });
  for (const p of tiles) {
    const occupant = unitAt(state, p);
    if (!occupant || !isActive(occupant)) continue;
    dealDamage(state, occupant, rollDice(state.rng, '1d6'), 'thermal', sourceId, events);
    if (isActive(occupant)) applySurfaceAt(state, occupant, events);
  }
  heatNeighbouringProps(state, tiles, 'thermal', '1d6', sourceId, events);
}

/** Electrify every coolant tile connected to the seeds. */
export function electrify(state: CombatState, seeds: Vec[], sourceId: string | null, events: Events): void {
  const tiles = connectedSurface(state.map, seeds, isCoolant);
  if (tiles.length === 0) return;
  for (const p of tiles) {
    const key = vecKey(p);
    const under = state.map.surfaces[key]!;
    state.map.surfaces[key] = { surface: 'shock', turnsLeft: SHOCK_TURNS, under };
  }
  events.push({ type: 'surfaceReaction', reaction: 'electrify', tiles });
  for (const p of tiles) {
    const occupant = unitAt(state, p);
    if (!occupant || !isActive(occupant)) continue;
    dealDamage(state, occupant, rollDice(state.rng, '1d8'), 'energy', sourceId, events);
    if (isActive(occupant)) applySurfaceAt(state, occupant, events);
  }
  heatNeighbouringProps(state, tiles, 'energy', '1d8', sourceId, events);
}

/** Props touching a reacting surface take damage (and volatile ones go off). */
function heatNeighbouringProps(state: CombatState, tiles: Vec[], type: DamageType, dice: string, sourceId: string | null, events: Events): void {
  const hit = new Set<string>();
  for (const key of Object.keys(state.map.props)) {
    const pos = keyVec(key);
    if (tiles.some((t) => chebyshev(t, pos) <= 1)) hit.add(key);
  }
  for (const key of hit) damageProp(state, keyVec(key), rollDice(state.rng, dice), type, sourceId, events);
}

/** What an element does to the surfaces on these tiles. */
export function applyElement(state: CombatState, tiles: Vec[], element: Element, sourceId: string | null, events: Events): void {
  const map = state.map;
  const on = (pred: (id: SurfaceId) => boolean) => tiles.filter((p) => {
    const s = surfaceAt(map, p);
    return s !== undefined && pred(s.surface);
  });
  if (element === 'thermal') {
    const boiled = on((id) => id === 'coolant' || id === 'shock');
    for (const p of boiled) map.surfaces[vecKey(p)] = { surface: 'steam', turnsLeft: STEAM_TURNS };
    if (boiled.length > 0) events.push({ type: 'surfaceReaction', reaction: 'boil', tiles: boiled });
    const fuel = on(isFlammable);
    if (fuel.length > 0) ignite(state, fuel, sourceId, events);
  } else if (element === 'energy') {
    const pool = on(isCoolant);
    if (pool.length > 0) electrify(state, pool, sourceId, events);
  } else {
    const fires = on((id) => id === 'fire');
    for (const p of fires) map.surfaces[vecKey(p)] = { surface: 'steam', turnsLeft: STEAM_TURNS };
    if (fires.length > 0) events.push({ type: 'surfaceReaction', reaction: 'quench', tiles: fires });
  }
}

/** Damage types that carry an element into the environment. */
export function elementOf(damageType: DamageType): Element | null {
  if (damageType === 'thermal') return 'thermal';
  if (damageType === 'energy') return 'energy';
  return null;
}

/** Revert or clear an expired surface. */
export function expireSurface(map: GridMap, key: string, instance: SurfaceInstance): void {
  if (instance.under) map.surfaces[key] = instance.under;
  else delete map.surfaces[key];
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface Detonation {
  state: CombatState;
  pos: Vec;
  prop: PropId;
  sourceId: string | null;
  events: Events;
}

/**
 * Breadth-first detonation queue. It only exists while a chain is being resolved
 * inside a single command and is always empty between calls, so the core stays
 * deterministic and holds no state of its own between commands.
 */
let chain: Detonation[] | null = null;

function scheduleDetonation(d: Detonation): void {
  if (chain) {
    chain.push(d);
    return;
  }
  chain = [d];
  try {
    while (chain.length > 0) detonate(chain.shift()!);
  } finally {
    chain = null;
  }
}

/** Damage a prop. Volatile damage types set it off whatever its HP. */
export function damageProp(state: CombatState, pos: Vec, amount: number, type: DamageType, sourceId: string | null, events: Events): void {
  const key = vecKey(pos);
  const prop = state.map.props[key];
  if (!prop || prop.hp === null) return;
  const def = getProp(prop.prop);
  const volatile = def.volatile?.includes(type) ?? false;
  const dealt = volatile ? prop.hp : Math.min(prop.hp, Math.max(0, amount));
  prop.hp -= dealt;
  events.push({ type: 'propDamaged', pos: { ...pos }, propId: prop.prop, amount: dealt, hpLeft: prop.hp });
  if (prop.hp > 0) return;
  delete state.map.props[key];
  events.push({ type: 'propDestroyed', pos: { ...pos }, propId: prop.prop });
  if (def.burst) scheduleDetonation({ state, pos: { ...pos }, prop: prop.prop, sourceId, events });
}

function detonate({ state, pos, prop, sourceId, events }: Detonation): void {
  const burst = getProp(prop).burst;
  if (burst) resolveBurst(state, pos, prop, burst, sourceId, events);
}

/** A caster-less area effect: damage + save, status, props, surface, element. */
export function resolveBurst(
  state: CombatState,
  center: Vec,
  prop: PropId,
  burst: BurstDef,
  sourceId: string | null,
  events: Events,
): void {
  const tiles = circleArea(state.map, center, burst.radius);
  events.push({ type: 'burst', pos: { ...center }, propId: prop, tiles, element: burst.element ?? null });

  const victims = tiles.map((p) => unitAt(state, p)).filter((u): u is CombatUnit => u !== undefined && isActive(u));
  for (const unit of victims) {
    let saved = false;
    if (burst.save) {
      const natural = rollD20(state.rng);
      const total = natural + saveBonus(unit, burst.save.save);
      saved = total >= burst.save.dc;
      events.push({ type: 'saveRoll', targetId: unit.id, skillId: prop, propId: prop, save: burst.save.save, natural, total, dc: burst.save.dc, success: saved });
    }
    if (burst.damage) {
      let amount = rollDice(state.rng, burst.damage.dice);
      if (saved) amount = Math.floor(amount / 2);
      dealDamage(state, unit, amount, burst.damage.damageType, sourceId, events);
    }
    if (burst.status && !saved) applyStatus(unit, burst.status.status, burst.status.duration, sourceId, events);
  }

  if (burst.damage) {
    for (const p of tiles) {
      if (propAt(state.map, p)) damageProp(state, p, rollDice(state.rng, burst.damage.dice), burst.damage.damageType, sourceId, events);
    }
  }
  if (burst.surface) paintSurface(state, tiles, burst.surface.surface, burst.surface.duration, sourceId, events);
  if (burst.element) applyElement(state, tiles, burst.element, sourceId, events);
}

/** Operate a valve or pump (validated by targetBlocker). */
export function operateProp(state: CombatState, unit: CombatUnit, pos: Vec, events: Events): void {
  const prop = propAt(state.map, pos);
  if (!prop || prop.used) return;
  const interaction = getProp(prop.prop).interaction;
  if (!interaction) return;
  prop.used = true;
  events.push({ type: 'interacted', unitId: unit.id, pos: { ...pos }, propId: prop.prop, verb: interaction.verb });
  resolveBurst(state, pos, prop.prop, interaction.burst, unit.id, events);
}

// ---------------------------------------------------------------------------
// Chasms
// ---------------------------------------------------------------------------

/**
 * A unit forced over the edge of a hull breach. Crew and bosses catch the ledge
 * (3d6 kinetic, left on the last solid tile); everything else is gone.
 */
export function fall(state: CombatState, unit: CombatUnit, chasm: Vec, sourceId: string | null, events: Events): void {
  if (survivesFall(unit)) {
    events.push({ type: 'fell', unitId: unit.id, at: { ...chasm }, survived: true });
    dealDamage(state, unit, rollDice(state.rng, '3d6'), 'kinetic', sourceId, events);
    return;
  }
  unit.pos = { ...chasm };
  events.push({ type: 'fell', unitId: unit.id, at: { ...chasm }, survived: false });
  unit.hp = 0;
  unit.state = 'dead';
  unit.statuses = [];
  events.push({ type: 'killed', unitId: unit.id, byId: sourceId });
}
