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
export * from './combat/state';
export * from './combat/queries';
export * from './combat/engine';
export { connectedSurface, elementOf, IGNITE_TURNS, SHOCK_TURNS, STEAM_TURNS } from './combat/environment';
export * from './combat/ai';
export * from './combat/autoplay';
export * from './crew/meta';
export * from './delve/deck';
export * from './delve/encounter';
export * from './delve/run';
