/**
 * Public API of the rules core. Clients (browser UI, sim scripts, a future engine port)
 * should import from here. Nothing in src/core may touch the DOM, timers or Math.random.
 */
export * from './types';
export * from './geometry';
export * from './rng';
export * from './dice';
export * from './grid/map';
export * from './grid/los';
export * from './grid/path';
export * from './content';
export * from './setting';
export * from './combat/state';
export * from './combat/queries';
export * from './combat/engine';
export { markedTiles, roundsUntil } from './combat/rules';
export { connectedSurface, elementOf, IGNITE_TURNS, SHOCK_TURNS, STEAM_TURNS } from './combat/environment';
export * from './combat/ai';
export * from './combat/autoplay';
export * from './progression/meta';
export * from './progression/crew';
export * from './progression/tree';
export * from './progression/board';
export * from './progression/ship';
export * from './progression/captain';
export * from './progression/saga';
export * from './progression/hunting';
export * from './expedition/state';
export * from './expedition/mapgen';
export * from './expedition/vision';
export { ambush, ambushBlocker, completeHunts, finishFight, involvedGroups, NOISE_RANGE, raiseNoise, startFight, XP_PER_THREAT } from './expedition/fight';
export * from './expedition/explore';
export * from './expedition/parley';
export * from './expedition/story';
export * from './expedition/results';
export * from './expedition/spoils';
export * from './expedition/autopilot';
