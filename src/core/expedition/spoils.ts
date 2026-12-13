/**
 * Spoils: after every won fight the crew takes one reward on the spot:
 * - a pattern trace of a skill one of the beaten rank-and-file foes carried: two traces of
 *   the same skill, brought home on two contracts or one, make the pattern. Neural Siphon
 *   takes the whole pattern in one go, and is the only way to take elite, boss and Hunt
 *   patterns: the hunt is the fast road, traces the slow one.
 * - loot: supplies onto one crew member's belt, usable right away,
 * - or bonus XP for everyone on the contract (half the fight's kill XP).
 * Traces and XP go into the haul: a wipe loses them like everything else.
 */
import { getContract, getSkill, SUPPLY_IDS } from '../content';
import type { CrewId, SkillId } from '../types';
import type { ExpeditionState, ExploreEvent, SpoilsChoice, SpoilsOffer, SpoilsState } from './state';

/** At most this many patterns are offered after one fight. */
export const SPOILS_PATTERNS = 3;
/** Charges of the fight's supply find. */
export const SPOILS_LOOT = 2;
/** Traces of one skill that make its pattern. */
export const TRACES_PER_PATTERN = 2;
/** Share of the fight's kill XP the XP spoil pays. */
export const SPOILS_XP_SHARE = 0.5;

/** Traces of a skill the crew holds now: the ship's, plus those taken on this contract. */
export function tracesHeld(exp: ExpeditionState, skill: SkillId): number {
  return (exp.traces?.[skill] ?? 0) + (exp.spoils?.patterns.filter((s) => s === skill).length ?? 0);
}

export function spoilsState(exp: ExpeditionState): SpoilsState {
  exp.spoils ??= { offer: null, patterns: [], xp: 0 };
  return exp.spoils;
}

/** Skills the open Hunts want: those stay a siphon job. */
function huntSkills(exp: ExpeditionState): SkillId[] {
  const contract = getContract(exp.contractId);
  return exp.objectives.flatMap((o) => {
    const def = contract.objectives.find((d) => d.id === o.id);
    return def?.kind === 'hunt' && !o.done ? [def.skill] : [];
  });
}

/** Traces a beaten hostile could give: capturable, not elite, not yet a pattern the crew holds. */
function patternsFrom(exp: ExpeditionState, beatenIds: string[]): SkillId[] {
  const complete = (exp.spoils?.patterns ?? []).filter((id) => tracesHeld(exp, id) >= TRACES_PER_PATTERN);
  const have = new Set([...exp.known, ...exp.haul.patterns, ...complete, ...huntSkills(exp)]);
  const out: SkillId[] = [];
  for (const id of beatenIds) {
    const h = exp.hostiles.find((x) => x.id === id);
    if (!h || h.tier === 'elite' || h.tier === 'boss') continue;
    for (const skillId of h.skills) {
      const skill = getSkill(skillId);
      if (!skill.capturable || skill.slot === 'elite' || have.has(skillId) || out.includes(skillId)) continue;
      out.push(skillId);
    }
  }
  return out.slice(0, SPOILS_PATTERNS);
}

/**
 * Called when a fight is won: offer the spoils of the hostiles beaten in it. A pending offer
 * (a second fight started before the first was claimed) is merged into the new one.
 */
export function offerSpoils(exp: ExpeditionState, beatenIds: string[], xp: number): void {
  if (beatenIds.length === 0 || getContract(exp.contractId).prologue) return;
  const spoils = spoilsState(exp);
  const loot: Record<SkillId, number> = {};
  const add = (item: SkillId, n: number) => {
    if (n > 0) loot[item] = (loot[item] ?? 0) + n;
  };
  for (const id of beatenIds) {
    const h = exp.hostiles.find((x) => x.id === id);
    for (const [item, n] of Object.entries(h?.charges ?? {})) add(item, n);
  }
  add(SUPPLY_IDS[exp.stats.fights % SUPPLY_IDS.length]!, SPOILS_LOOT);
  const fresh: SpoilsOffer = { patterns: patternsFrom(exp, beatenIds), loot, xp: Math.max(5, Math.round(xp * SPOILS_XP_SHARE)) };
  const old = spoils.offer;
  if (old) {
    for (const [item, n] of Object.entries(old.loot)) add(item, n);
    fresh.patterns = [...new Set([...old.patterns, ...fresh.patterns])];
    fresh.xp += old.xp;
  }
  spoils.offer = fresh;
}

/** The offer waiting for a choice, if any. */
export function pendingSpoils(exp: ExpeditionState): SpoilsOffer | null {
  return exp.spoils?.offer ?? null;
}

/** Why this choice can't be taken, or null if it can. */
export function spoilsBlocker(exp: ExpeditionState, choice: SpoilsChoice): string | null {
  const offer = pendingSpoils(exp);
  if (!offer) return 'Nothing to take';
  if (exp.phase !== 'explore') return 'Not while fighting';
  switch (choice.kind) {
    case 'pattern':
      return offer.patterns.includes(choice.skill) ? null : 'Not on offer';
    case 'loot':
      return exp.crew.some((c) => c.id === choice.crewId) ? null : 'Unknown crew member';
    case 'xp':
      return null;
  }
}

/** Take one of the spoils; the rest are left behind. */
export function takeSpoils(exp: ExpeditionState, choice: SpoilsChoice): ExploreEvent[] {
  const problem = spoilsBlocker(exp, choice);
  if (problem) throw new Error(`Cannot take spoils: ${problem}`);
  const spoils = spoilsState(exp);
  const offer = spoils.offer!;
  spoils.offer = null;
  switch (choice.kind) {
    case 'pattern':
      spoils.patterns.push(choice.skill);
      break;
    case 'loot': {
      const c = exp.crew.find((x) => x.id === choice.crewId)!;
      const belt: Record<SkillId, number> = { ...(c.belt ?? {}) };
      for (const [item, n] of Object.entries(offer.loot)) belt[item] = (belt[item] ?? 0) + n;
      c.belt = belt;
      break;
    }
    case 'xp':
      spoils.xp += offer.xp;
      break;
  }
  return [{ type: 'spoilsTaken', choice, offer }];
}

/** Who gets loot by default: the crew member carrying the fewest charges. */
export function lootTaker(exp: ExpeditionState): CrewId {
  const load = (id: CrewId) => Object.values(exp.crew.find((c) => c.id === id)?.belt ?? {}).reduce((a, b) => a + b, 0);
  return exp.crew.map((c) => c.id).reduce((best, id) => (load(id) < load(best) ? id : best));
}

/** What the autopilot takes: a new pattern, else loot while belts run low, else XP. */
export function preferredSpoils(exp: ExpeditionState): SpoilsChoice {
  const offer = pendingSpoils(exp);
  if (offer && offer.patterns.length > 0) return { kind: 'pattern', skill: offer.patterns[0]! };
  const charges = exp.crew.reduce((sum, c) => sum + Object.values(c.belt ?? {}).reduce((a, b) => a + b, 0), 0);
  if (charges < 2 * exp.crew.length) return { kind: 'loot', crewId: lootTaker(exp) };
  return { kind: 'xp' };
}
