import type { StatBonus } from '../types';

export type ImplantId = string;
export type PlantId = string;

export interface ImplantDef {
  id: ImplantId;
  name: string;
  description: string;
  bonus: StatBonus;
}

/** Implants go into a crew member's implant socket (levels 3 and 6) and are used up. */
export const IMPLANTS: ImplantDef[] = [
  { id: 'targeting_eye', name: 'Targeting Eye', description: '+1 accuracy.', bonus: { accuracy: 1 } },
  { id: 'subdermal_plating', name: 'Subdermal Plating', description: '+1 Defense and +6 max HP.', bonus: { defense: 1, maxHp: 6 } },
  { id: 'reflex_booster', name: 'Reflex Booster', description: '+3 initiative, +1 speed and +1 Reflex saves.', bonus: { initiative: 3, speed: 1, saves: { reflex: 1 } } },
  { id: 'neural_lace', name: 'Neural Lace', description: '+4 shield and +2 Mind saves.', bonus: { maxShield: 4, saves: { mind: 2 } } },
  { id: 'adrenal_pump', name: 'Adrenal Pump', description: '+1 power.', bonus: { power: 1 } },
];

export interface PlantDef {
  id: PlantId;
  name: string;
  description: string;
  /** Extra med-gel the crew brings on every contract once it grows in hydroponics. */
  medgel: number;
}

export const PLANTS: PlantDef[] = [
  {
    id: 'lumen_vine',
    name: 'Lumen Vine',
    description: 'A glowing vine that seals wounds. In the hydroponics bay it gives +1 med-gel on every contract.',
    medgel: 1,
  },
];

/** Power core tiers: party size and the contract tier the board offers. */
export const CORE_TIERS = [
  { tier: 1, name: 'Core Mk I', party: 3 },
  { tier: 2, name: 'Core Mk II', party: 4 },
  { tier: 3, name: 'Core Mk III', party: 5 },
] as const;

/** Med-gel every contract starts with before plants. */
export const BASE_MEDGEL = 2;
