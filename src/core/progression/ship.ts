/**
 * The Magpie's plants, modules and power core, turned into numbers for contracts.
 * Everything a plant, module or upgrade does is read here, so the rules stay in one place.
 */
import { BASE_MEDGEL, BELT_CHARGES, getPlant, getRepair, RESTOCK, type ModuleId } from '../content';
import type { SkillId, StatBonus } from '../types';
import type { MetaState } from './meta';

/** What the ship gives an expedition beyond crew stats (stored on the expedition). */
export interface ExpeditionPerks {
  /** Extra tiles of crew vision. */
  vision: number;
  /** Downed crew get up after a fight with this share of their max HP (at least 1). */
  downedHp: number;
  /** Extra turns for summons the crew call. */
  summonTurns: number;
  /** The site's layout is known on arrival (Sensor Suite Mk II). */
  layout?: boolean;
  /** Wounds close while exploring up to this share of max HP instead of half (Med Bay Mk II). */
  regenCap?: number;
}

export const NO_PERKS: ExpeditionPerks = { vision: 0, downedHp: 0, summonTurns: 0 };

export function hasModule(meta: MetaState, id: ModuleId): boolean {
  return meta.ship.modules.includes(id);
}

const count = (meta: MetaState, ...ids: ModuleId[]): number => ids.filter((id) => hasModule(meta, id)).length;

/** Med-gel the crew brings on a contract. */
export function contractMedgel(meta: MetaState): number {
  const plants = meta.ship.plants.reduce((sum, id) => sum + (getPlant(id).medgel ?? 0), 0);
  return BASE_MEDGEL + plants + count(meta, 'med_bay', 'med_bay_2');
}

/** Shield every crew member gets from a Core Mk V. */
export const CORE_V_SHIELD = 4;

/** Stat bonuses every crew member gets on contracts (plants, armory, Core Mk V). */
export function shipCrewBonuses(meta: MetaState): StatBonus[] {
  const out = meta.ship.plants.flatMap((id) => {
    const bonus = getPlant(id).crewBonus;
    return bonus ? [bonus] : [];
  });
  if (hasModule(meta, 'armory')) out.push({ accuracy: 1 });
  if (hasModule(meta, 'armory_2')) out.push({ power: 1 });
  if (meta.ship.core >= 5) out.push({ maxShield: CORE_V_SHIELD });
  return out;
}

/** Extra contract XP in percent (plants, training deck). */
export function xpBonusPercent(meta: MetaState): number {
  return meta.ship.plants.reduce((sum, id) => sum + (getPlant(id).xpPercent ?? 0), 0) + 15 * count(meta, 'training_deck', 'training_deck_2');
}

/** Share of a contract's XP that crew who stayed aboard get (Training Deck Mk II). */
export function benchXpShare(meta: MetaState): number {
  return hasModule(meta, 'training_deck_2') ? 0.5 : 0;
}

/** Psi points paid whenever a contract is completed (Psi Lab, Mk II). */
export function psiPerContract(meta: MetaState): number {
  return count(meta, 'psi_lab', 'psi_lab_2');
}

/** Charges of each kind a belt packs at launch (Shuttle Bay: 3). */
export function beltCharges(meta: MetaState): number {
  return BELT_CHARGES + (hasModule(meta, 'shuttle_bay') ? 1 : 0);
}

/** What the quartermaster adds to the stores after every extraction (Machine Shop: more). */
export function restock(meta: MetaState): Record<SkillId, number> {
  const out: Record<SkillId, number> = { ...RESTOCK };
  if (hasModule(meta, 'machine_shop')) for (const item of ['stun_grenade', 'emp_grenade', 'shield_cell']) out[item] = (out[item] ?? 0) + 1;
  return out;
}

/** A wipe still brings home the XP for foes defeated (Escape Pods). */
export function wipeKeepsKillXp(meta: MetaState): boolean {
  return hasModule(meta, 'escape_pods');
}

/** Patched scanners (the captain's first repair) see further until a Sensor Suite replaces them. */
function scannerVision(meta: MetaState): number {
  if (!meta.captain?.repair || hasModule(meta, 'sensor_suite')) return 0;
  return getRepair(meta.captain.repair).vision ?? 0;
}

export function expeditionPerks(meta: MetaState): ExpeditionPerks {
  return {
    vision: 2 * count(meta, 'sensor_suite') + count(meta, 'sensor_suite_2') + scannerVision(meta),
    downedHp: hasModule(meta, 'med_bay_2') ? 0.5 : hasModule(meta, 'med_bay') ? 0.25 : 0,
    summonTurns: count(meta, 'fabricator', 'fabricator_2'),
    ...(hasModule(meta, 'sensor_suite_2') ? { layout: true } : {}),
    ...(hasModule(meta, 'med_bay_2') ? { regenCap: 0.75 } : {}),
  };
}
