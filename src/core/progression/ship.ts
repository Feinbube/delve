/**
 * The Magpie's plants and modules, turned into numbers for contracts. Everything a plant
 * or module does is read here, so the rules stay in one place.
 */
import { BASE_MEDGEL, getPlant, type ModuleId } from '../content';
import type { StatBonus } from '../types';
import type { MetaState } from './meta';

/** What the ship gives an expedition beyond crew stats (stored on the expedition). */
export interface ExpeditionPerks {
  /** Extra tiles of crew vision. */
  vision: number;
  /** Downed crew get up after a fight with this share of their max HP (at least 1). */
  downedHp: number;
  /** Extra turns for summons the crew call. */
  summonTurns: number;
}

export const NO_PERKS: ExpeditionPerks = { vision: 0, downedHp: 0, summonTurns: 0 };

export function hasModule(meta: MetaState, id: ModuleId): boolean {
  return meta.ship.modules.includes(id);
}

/** Med-gel the crew brings on a contract. */
export function contractMedgel(meta: MetaState): number {
  const plants = meta.ship.plants.reduce((sum, id) => sum + (getPlant(id).medgel ?? 0), 0);
  return BASE_MEDGEL + plants + (hasModule(meta, 'med_bay') ? 1 : 0);
}

/** Stat bonuses every crew member gets on contracts (plants, armory). */
export function shipCrewBonuses(meta: MetaState): StatBonus[] {
  const out = meta.ship.plants.flatMap((id) => {
    const bonus = getPlant(id).crewBonus;
    return bonus ? [bonus] : [];
  });
  if (hasModule(meta, 'armory')) out.push({ accuracy: 1 });
  return out;
}

/** Extra contract XP in percent (plants, training deck). */
export function xpBonusPercent(meta: MetaState): number {
  return meta.ship.plants.reduce((sum, id) => sum + (getPlant(id).xpPercent ?? 0), 0) + (hasModule(meta, 'training_deck') ? 15 : 0);
}

export function expeditionPerks(meta: MetaState): ExpeditionPerks {
  return {
    vision: hasModule(meta, 'sensor_suite') ? 2 : 0,
    downedHp: hasModule(meta, 'med_bay') ? 0.25 : 0,
    summonTurns: hasModule(meta, 'fabricator') ? 1 : 0,
  };
}
