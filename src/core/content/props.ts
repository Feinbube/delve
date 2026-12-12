import type { PropDef } from '../types';

/**
 * Environmental objects. Props block movement, can be shot (single-target weapons can
 * target them, area attacks catch them), and set each other off: a burst damages every
 * prop in its radius, so a fuel cell beside a power node is a chain waiting to happen.
 * See combat/environment.ts for how bursts, surfaces and elements interact.
 */
export const PROPS: PropDef[] = [
  {
    id: 'fuel_cell',
    name: 'Fuel Cell',
    description: 'Pressurised reactor fuel. Explodes in a 2-tile fireball (3d6 thermal, Reflex save halves) when destroyed or hit by thermal damage.',
    hp: 6,
    cover: true,
    volatile: ['thermal'],
    burst: {
      radius: 2,
      damage: { dice: '3d6', damageType: 'thermal' },
      save: { save: 'reflex', dc: 13 },
      status: { status: 'burning', duration: 2 },
      surface: { surface: 'fire', duration: 2 },
      element: 'thermal',
    },
    color: '#ff9b3d',
  },
  {
    id: 'power_node',
    name: 'Power Node',
    description: 'A live conduit junction. Overloads when destroyed or hit by energy: 2d8 energy in 2 tiles (Reflex halves) and Shocked; electrifies coolant.',
    hp: 10,
    cover: true,
    volatile: ['energy'],
    burst: {
      radius: 2,
      damage: { dice: '2d8', damageType: 'energy' },
      save: { save: 'reflex', dc: 13 },
      status: { status: 'shocked', duration: 1 },
      element: 'energy',
    },
    color: '#62d7ff',
  },
  {
    id: 'coolant_tank',
    name: 'Coolant Tank',
    description: 'Ruptures into a freezing coolant pool (Chilled, conducts energy, quenches fire).',
    hp: 8,
    cover: true,
    burst: {
      radius: 1.5,
      damage: { dice: '1d4', damageType: 'kinetic' },
      status: { status: 'chilled', duration: 2 },
      surface: { surface: 'coolant', duration: null },
      element: 'cold',
    },
    color: '#9fe8ff',
  },
  {
    id: 'toxic_vat',
    name: 'Bio-Waste Vat',
    description: 'Bursts into a corrosive pool (1d6 toxic, Corroded).',
    hp: 8,
    cover: true,
    burst: {
      radius: 1.5,
      damage: { dice: '1d6', damageType: 'toxic' },
      save: { save: 'body', dc: 12 },
      status: { status: 'corroded', duration: 2 },
      surface: { surface: 'toxic', duration: 4 },
    },
    color: '#8bd450',
  },
  {
    id: 'coolant_valve',
    name: 'Coolant Valve',
    description: 'Interact (bonus action, adjacent) to flood the area with coolant. Puts out fires.',
    hp: null,
    cover: false,
    interaction: {
      verb: 'Open valve',
      burst: { radius: 2, surface: { surface: 'coolant', duration: 4 }, element: 'cold' },
    },
    color: '#5fb8e8',
  },
  {
    id: 'fuel_pump',
    name: 'Fuel Pump',
    description: 'Interact (bonus action, adjacent) to vent a flammable fuel slick around the pump.',
    hp: null,
    cover: false,
    interaction: {
      verb: 'Vent fuel',
      burst: { radius: 2, surface: { surface: 'oil', duration: null } },
    },
    color: '#c58a3a',
  },
  // --- Campaign (M5) ------------------------------------------------------------
  {
    id: 'ammo_crate',
    name: 'Ammo Crate',
    description: 'Company ordnance. Cooks off when destroyed or hit by thermal damage: 2d6 kinetic shrapnel in 1.5 tiles (Reflex halves) and Bleeding.',
    hp: 8,
    cover: true,
    volatile: ['thermal'],
    burst: {
      radius: 1.5,
      damage: { dice: '2d6', damageType: 'kinetic' },
      save: { save: 'reflex', dc: 13 },
      status: { status: 'bleeding', duration: 2 },
    },
    color: '#c8a12a',
  },
  {
    id: 'resonance_crystal',
    name: 'Resonance Crystal',
    description: 'A humming Lattice crystal. Shatters when destroyed or struck by kinetic damage: 2d6 psionic in 2 tiles (Mind halves) and Dazed.',
    hp: 8,
    cover: true,
    volatile: ['kinetic'],
    burst: {
      radius: 2,
      damage: { dice: '2d6', damageType: 'psionic' },
      save: { save: 'mind', dc: 13 },
      status: { status: 'dazed', duration: 1 },
    },
    color: '#7fe0e8',
  },
  {
    id: 'cryo_pod',
    name: 'Cryo Pod',
    description: 'A sleeper pod full of supercooled gel. Ruptures into coolant and freezes whoever stands close (Body negates).',
    hp: 8,
    cover: true,
    burst: {
      radius: 1.5,
      damage: { dice: '1d4', damageType: 'kinetic' },
      save: { save: 'body', dc: 12 },
      status: { status: 'frozen', duration: 1 },
      surface: { surface: 'coolant', duration: null },
      element: 'cold',
    },
    color: '#bfefff',
  },
];
