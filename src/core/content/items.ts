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
  // Arsenal: resistances, saves and trade-offs.
  { id: 'thermal_lining', name: 'Thermal Lining', description: 'Resist thermal damage (half).', bonus: { affinities: { thermal: 'resist' } } },
  { id: 'toxin_filter', name: 'Toxin Filter', description: 'Resist toxic damage (half) and +1 Body saves.', bonus: { affinities: { toxic: 'resist' }, saves: { body: 1 } } },
  { id: 'faraday_mesh', name: 'Faraday Mesh', description: 'Resist energy damage (half).', bonus: { affinities: { energy: 'resist' } } },
  { id: 'psi_damper', name: 'Psi Damper', description: 'Resist psionic damage (half) and +1 Mind saves.', bonus: { affinities: { psionic: 'resist' }, saves: { mind: 1 } } },
  { id: 'ablative_plates', name: 'Ablative Plates', description: 'Resist kinetic damage (half), but -1 speed.', bonus: { affinities: { kinetic: 'resist' }, speed: -1 } },
  { id: 'cortex_link', name: 'Cortex Link', description: '+2 initiative and +1 accuracy.', bonus: { initiative: 2, accuracy: 1 } },
  { id: 'bone_lacing', name: 'Bone Lacing', description: '+10 max HP.', bonus: { maxHp: 10 } },
  { id: 'shield_capacitor', name: 'Shield Capacitor', description: '+6 shield.', bonus: { maxShield: 6 } },
  { id: 'synthetic_muscle', name: 'Synthetic Muscle', description: '+1 power and +1 speed, but -4 max HP.', bonus: { power: 1, speed: 1, maxHp: -4 } },
  { id: 'kill_switch', name: 'Kill Switch', description: '+2 power, but -1 Defense.', bonus: { power: 2, defense: -1 } },
  { id: 'gyro_stabilizer', name: 'Gyro Stabilizer', description: '+2 accuracy, but -1 speed.', bonus: { accuracy: 2, speed: -1 } },
  { id: 'reflex_coil', name: 'Reflex Coil', description: '+2 Reflex saves and +1 Defense.', bonus: { saves: { reflex: 2 }, defense: 1 } },
  { id: 'iron_will', name: 'Iron Will Chip', description: '+3 Mind saves.', bonus: { saves: { mind: 3 } } },
  { id: 'leg_servos', name: 'Leg Servos', description: '+2 speed.', bonus: { speed: 2 } },
  { id: 'nanite_blood', name: 'Nanite Blood', description: '+5 max HP and +1 Body saves.', bonus: { maxHp: 5, saves: { body: 1 } } },
  // Campaign (M5).
  { id: 'servo_frame', name: 'Servo Frame', description: '+1 power and +1 Defense, but -1 speed.', bonus: { power: 1, defense: 1, speed: -1 } },
  { id: 'combat_reflexes', name: 'Combat Reflexes', description: '+3 initiative and +1 Defense.', bonus: { initiative: 3, defense: 1 } },
  { id: 'prism_eye', name: 'Prism Eye', description: 'Resist energy damage (half) and +1 accuracy.', bonus: { affinities: { energy: 'resist' }, accuracy: 1 } },
  { id: 'lattice_graft', name: 'Lattice Graft', description: '+12 max HP, but kinetic damage hurts double.', bonus: { maxHp: 12, affinities: { kinetic: 'vulnerable' } } },
];

/** What a plant growing in hydroponics gives every contract. */
export interface PlantDef {
  id: PlantId;
  name: string;
  description: string;
  /** Extra med-gel the crew brings on every contract. */
  medgel?: number;
  /** Stats every crew member gets on contracts. */
  crewBonus?: StatBonus;
  /** Extra XP from contracts, in percent. */
  xpPercent?: number;
}

export const PLANTS: PlantDef[] = [
  { id: 'lumen_vine', name: 'Lumen Vine', description: 'A glowing vine that seals wounds: +1 med-gel on every contract.', medgel: 1 },
  { id: 'ghost_orchid', name: 'Ghost Orchid', description: 'Pale petals that numb pain: +1 med-gel on every contract.', medgel: 1 },
  { id: 'ironroot', name: 'Ironroot', description: 'A bitter tea of iron-rich roots: every crew member +4 max HP.', crewBonus: { maxHp: 4 } },
  { id: 'shield_lichen', name: 'Shield Lichen', description: 'Conductive lichen for shield cells: every crew member +2 shield.', crewBonus: { maxShield: 2 } },
  { id: 'focus_lotus', name: 'Focus Lotus', description: 'Calming blooms: every crew member +1 initiative and +1 Mind saves.', crewBonus: { initiative: 1, saves: { mind: 1 } } },
  { id: 'quickthorn', name: 'Quickthorn', description: 'A stimulant shrub: every crew member +1 Reflex saves.', crewBonus: { saves: { reflex: 1 } } },
  { id: 'bitter_kelp', name: 'Bitter Kelp', description: 'Toxin-binding kelp: every crew member +1 Body saves.', crewBonus: { saves: { body: 1 } } },
  { id: 'memory_fern', name: 'Memory Fern', description: 'Its spores sharpen recall: +10% XP from contracts.', xpPercent: 10 },
  { id: 'redbean', name: 'Redbean Shrub', description: 'Ironmark field coffee, grown in a bucket: every crew member +2 initiative.', crewBonus: { initiative: 2 } },
  { id: 'prism_lily', name: 'Prism Lily', description: 'A glass flower from the Lattice tombs that bends light around whoever wears it: every crew member +1 Defense.', crewBonus: { defense: 1 } },
  // M6: the first repair on the Magpie (life path), never paid by a contract.
  { id: 'patch_fern', name: 'Patch Fern', description: 'A hardy fern the last owner left in the grow bay: +1 med-gel on every contract.', medgel: 1 },
];

export type ModuleId = string;

/**
 * Ship modules: rooms of the Magpie restored with salvage brought home from contracts.
 * Each has one fixed effect (progression/ship.ts reads them).
 */
export interface ModuleDef {
  id: ModuleId;
  name: string;
  description: string;
  /** A Mk II upgrade: improves this module (and restores it too if it was never found). */
  upgrades?: ModuleId;
}

export const MODULES: ModuleDef[] = [
  { id: 'med_bay', name: 'Med Bay', description: '+1 med-gel per contract, and crew downed in a fight get up with a quarter of their HP instead of 1.' },
  { id: 'sensor_suite', name: 'Sensor Suite', description: 'The crew see 2 tiles further on expeditions.' },
  { id: 'fabricator', name: 'Fabricator', description: 'Drones, turrets and other crew summons last 1 turn longer.' },
  { id: 'armory', name: 'Armory', description: 'Every crew member +1 accuracy.' },
  { id: 'psi_lab', name: 'Psi Lab', description: '+1 psi point every time a contract is completed.' },
  { id: 'training_deck', name: 'Training Deck', description: '+15% XP from contracts.' },
  // Campaign (M5): three new rooms, and a Mk II upgrade for each of the first six.
  { id: 'machine_shop', name: 'Machine Shop', description: 'The quartermaster restocks a stun grenade, an EMP grenade and a shield cell after every contract.' },
  { id: 'shuttle_bay', name: 'Shuttle Bay', description: 'Each kind on a crew member\'s belt packs 3 charges instead of 2.' },
  { id: 'escape_pods', name: 'Escape Pods', description: 'A wipe still brings home the XP for every foe defeated (never the haul).' },
  { id: 'med_bay_2', name: 'Med Bay Mk II', upgrades: 'med_bay', description: 'Another +1 med-gel per contract, downed crew get up with half their HP, and wounds close up to three quarters of max HP while exploring.' },
  { id: 'sensor_suite_2', name: 'Sensor Suite Mk II', upgrades: 'sensor_suite', description: 'Another +1 tile of vision, and the crew know every site\'s layout on arrival.' },
  { id: 'fabricator_2', name: 'Fabricator Mk II', upgrades: 'fabricator', description: 'Crew summons last another turn longer (2 in all).' },
  { id: 'armory_2', name: 'Armory Mk II', upgrades: 'armory', description: 'Every crew member +1 power as well.' },
  { id: 'psi_lab_2', name: 'Psi Lab Mk II', upgrades: 'psi_lab', description: 'Another +1 psi point whenever a contract is completed (2 in all).' },
  { id: 'training_deck_2', name: 'Training Deck Mk II', upgrades: 'training_deck', description: 'Another +15% XP (30% in all), and crew who stay aboard get half the contract\'s XP.' },
];

export type CoreTier = 1 | 2 | 3 | 4 | 5;

/** Power core tiers: party size and the contract tier the board offers. */
export const CORE_TIERS: readonly { tier: CoreTier; name: string; party: number }[] = [
  { tier: 1, name: 'Core Mk I', party: 3 },
  { tier: 2, name: 'Core Mk II', party: 4 },
  { tier: 3, name: 'Core Mk III', party: 5 },
  { tier: 4, name: 'Core Mk IV', party: 6 },
  { tier: 5, name: 'Core Mk V', party: 6 },
];

/** Med-gel every contract starts with before plants. */
export const BASE_MEDGEL = 2;
