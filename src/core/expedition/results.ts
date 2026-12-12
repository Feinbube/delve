/**
 * What comes home: rewards, patterns and XP, applied to the save on extraction.
 * A wipe brings nothing back.
 */
import { getContract, RESTOCK, type CoreTier, type ObjectiveDef, type Reward } from '../content';
import { levelOf } from '../progression/crew';
import { contractRecord, newCrewMember, recruitXp, type MetaState } from '../progression/meta';
import { hasModule, xpBonusPercent } from '../progression/ship';
import type { CrewId, SkillId } from '../types';
import type { ExpeditionState } from './state';
import { epilogue, type StoryLine } from './story';

export interface ResultObjective {
  def: ObjectiveDef;
  /** Rewards are paid (false on a replay where they came home before). */
  paid: boolean;
}

export interface ExpeditionResult {
  contractId: string;
  outcome: 'extracted' | 'wiped';
  /** The primary objective came home: the contract counts as completed. */
  completed: boolean;
  objectives: ResultObjective[];
  /** Patterns siphoned on the contract; `isNew` if the ship did not know them. */
  patterns: { skill: SkillId; isNew: boolean }[];
  /** Who went on the contract. */
  crew: CrewId[];
  /** XP for each crew member on the contract. */
  xp: number;
  levelUps: { crewId: CrewId; from: number; to: number }[];
  /** Items back to the stores: what was left on the belts, plus the restock. */
  supplies: Record<SkillId, number>;
  /** Closing lines of the contract's story (only when the primary objective came home). */
  epilogue?: StoryLine[];
}

/** Leftover belt charges plus the quartermaster's restock. */
function returnedSupplies(exp: ExpeditionState): Record<SkillId, number> {
  const out: Record<SkillId, number> = { ...RESTOCK };
  for (const c of exp.crew) for (const [item, n] of Object.entries(c.belt ?? {})) out[item] = (out[item] ?? 0) + n;
  return out;
}

/** What extracting now would bring home (the haul panel shows this). */
export function previewResult(meta: MetaState, exp: ExpeditionState, outcome: 'extracted' | 'wiped' = 'extracted'): ExpeditionResult {
  const contract = getContract(exp.contractId);
  const record = contractRecord(meta, contract.id);
  if (outcome === 'wiped') {
    return { contractId: contract.id, outcome, completed: false, objectives: [], patterns: [], crew: exp.crew.map((c) => c.id), xp: 0, levelUps: [], supplies: {} };
  }
  const objectives = contract.objectives
    .filter((o) => exp.haul.objectives.includes(o.id))
    .map((def) => ({ def, paid: !record.collected.includes(def.id) }));
  const base = objectives.reduce((sum, o) => sum + o.def.xp, 0) + exp.killXp;
  const xp = Math.round((base * (100 + xpBonusPercent(meta))) / 100);
  const levelUps = exp.crew.flatMap((c) => {
    const member = meta.roster.find((m) => m.id === c.id);
    if (!member) return [];
    const from = levelOf(member.xp);
    const to = levelOf(member.xp + xp);
    return to > from ? [{ crewId: c.id, from, to }] : [];
  });
  return {
    contractId: contract.id,
    outcome,
    completed: objectives.some((o) => o.def.primary),
    objectives,
    patterns: exp.haul.patterns.map((skill) => ({ skill, isNew: !meta.known.includes(skill) })),
    crew: exp.crew.map((c) => c.id),
    xp,
    levelUps,
    supplies: returnedSupplies(exp),
    // The closing lines assume the job got done.
    epilogue: objectives.some((o) => o.def.primary) ? epilogue(exp) : [],
  };
}

export function grantReward(meta: MetaState, reward: Reward): void {
  switch (reward.kind) {
    case 'pattern':
    case 'schematic':
      if (!meta.known.includes(reward.skill)) meta.known.push(reward.skill);
      return;
    case 'implant':
      meta.inventory.implants.push(reward.implant);
      return;
    case 'artifact':
      meta.inventory.artifacts.push(reward.artifact);
      return;
    case 'psi':
      meta.inventory.psi += reward.count;
      return;
    case 'rune':
      meta.inventory.runes += 1;
      return;
    case 'recruit':
      if (!meta.roster.some((m) => m.id === reward.crew)) meta.roster.push(newCrewMember(reward.crew, recruitXp(meta)));
      return;
    case 'plant':
      if (!meta.ship.plants.includes(reward.plant)) meta.ship.plants.push(reward.plant);
      return;
    case 'module':
      if (!meta.ship.modules.includes(reward.module)) meta.ship.modules.push(reward.module);
      return;
    case 'core':
      meta.ship.core = Math.max(meta.ship.core, reward.tier) as CoreTier;
      return;
  }
}

/**
 * Apply a finished expedition (extracted or wiped) to the save. Returns what changed,
 * for the debrief.
 */
export function applyResult(meta: MetaState, exp: ExpeditionState): ExpeditionResult {
  if (exp.phase !== 'extracted' && exp.phase !== 'wiped') throw new Error('The expedition is still going');
  const outcome = exp.phase;
  const result = previewResult(meta, exp, outcome);
  const record = contractRecord(meta, exp.contractId);
  record.attempts += 1;
  meta.contracts[exp.contractId] = record;
  if (outcome === 'wiped') {
    meta.stats.wipes += 1;
    return result;
  }
  meta.stats.extractions += 1;
  for (const [item, n] of Object.entries(result.supplies)) meta.inventory.supplies[item] = (meta.inventory.supplies[item] ?? 0) + n;
  for (const p of result.patterns) if (!meta.known.includes(p.skill)) meta.known.push(p.skill);
  for (const o of result.objectives) {
    if (!o.paid) continue;
    for (const reward of o.def.rewards) grantReward(meta, reward);
    record.collected.push(o.def.id);
  }
  if (result.completed) {
    record.completed = true;
    if (hasModule(meta, 'psi_lab')) meta.inventory.psi += 1;
  }
  for (const c of exp.crew) {
    const member = meta.roster.find((m) => m.id === c.id);
    if (member) member.xp += result.xp;
  }
  return result;
}

/** Mark the contract as launched (call when an expedition starts). */
export function recordLaunch(meta: MetaState): void {
  meta.stats.launched += 1;
}


