/**
 * What comes home: rewards, patterns and XP, applied to the save on extraction.
 * A wipe brings nothing back.
 */
import { claimMilestones, pruneTracked, type ArchiveMilestone } from '../progression/hunting';
import { getContract, getModule, type CoreTier, type ObjectiveDef, type Reward } from '../content';
import { levelOf } from '../progression/crew';
import { contractRecord, newCrewMember, recruitXp, type MetaState } from '../progression/meta';
import { benchXpShare, psiPerContract, restock, wipeKeepsKillXp, xpBonusPercent } from '../progression/ship';
import { advancePrologue } from '../progression/captain';
import type { CrewId, SkillId } from '../types';
import type { ExpeditionState } from './state';
import { TRACES_PER_PATTERN } from './spoils';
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
  /** Pattern traces from spoils that came home: `have` is the ship's count after this
   *  contract; `learned` when that made the pattern (it is also listed in `patterns`). */
  traces: { skill: SkillId; have: number; learned: boolean }[];
  /** XP for each crew member on the contract (spoils XP included). */
  xp: number;
  /** The part of `xp` taken as spoils after fights. */
  spoilsXp: number;
  /** XP for each crew member who stayed aboard (Training Deck Mk II). */
  benchXp: number;
  levelUps: { crewId: CrewId; from: number; to: number }[];
  /** Items back to the stores: what was left on the belts, plus the restock. */
  supplies: Record<SkillId, number>;
  /** Archive milestones this contract's patterns reached (paid on extraction). */
  milestones?: ArchiveMilestone[];
  /** Closing lines of the contract's story (only when the primary objective came home). */
  epilogue?: StoryLine[];
  /** A prologue chapter: it pays no XP (the prologue's end does), and a wipe replays it. */
  prologue?: boolean;
}

/** Leftover belt charges plus the quartermaster's restock. */
function returnedSupplies(meta: MetaState, exp: ExpeditionState): Record<SkillId, number> {
  const out: Record<SkillId, number> = restock(meta);
  for (const c of exp.crew) for (const [item, n] of Object.entries(c.belt ?? {})) out[item] = (out[item] ?? 0) + n;
  return out;
}

/** What extracting now would bring home (the haul panel shows this). */
export function previewResult(meta: MetaState, exp: ExpeditionState, outcome: 'extracted' | 'wiped' = 'extracted'): ExpeditionResult {
  const contract = getContract(exp.contractId);
  const record = contractRecord(meta, contract.id);
  const withBonus = (base: number) => Math.round((base * (100 + xpBonusPercent(meta))) / 100);
  const party = exp.crew.map((c) => c.id);
  const levelUpsFor = (ids: CrewId[], gain: number) =>
    gain <= 0
      ? []
      : ids.flatMap((id) => {
          const member = meta.roster.find((m) => m.id === id);
          if (!member) return [];
          const from = levelOf(member.xp);
          const to = levelOf(member.xp + gain);
          return to > from ? [{ crewId: id, from, to }] : [];
        });
  const prologue = contract.prologue ? { prologue: true } : {};
  const patternsOf = (ids: SkillId[]) => [...new Set(ids)].map((skill) => ({ skill, isNew: !meta.known.includes(skill) }));
  if (outcome === 'wiped') {
    // Escape pods: the haul is lost, but what the crew learned in the fights comes home.
    const xp = wipeKeepsKillXp(meta) && !contract.prologue ? withBonus(exp.killXp) : 0;
    return { contractId: contract.id, outcome, completed: false, objectives: [], patterns: [], traces: [], crew: party, xp, spoilsXp: 0, benchXp: 0, levelUps: levelUpsFor(party, xp), supplies: {}, ...prologue };
  }
  const spoilsXp = contract.prologue ? 0 : withBonus(exp.spoils?.xp ?? 0);
  const traces = tracesHome(meta, exp);
  const objectives = contract.objectives
    .filter((o) => exp.haul.objectives.includes(o.id))
    .map((def) => ({ def, paid: !record.collected.includes(def.id) }));
  // Prologue chapters pay no XP: the prologue's end brings everyone to level 2.
  const xp = contract.prologue ? 0 : withBonus(objectives.reduce((sum, o) => sum + o.def.xp, 0) + exp.killXp) + spoilsXp;
  const benchXp = Math.floor(xp * benchXpShare(meta));
  const bench = meta.roster.map((m) => m.id).filter((id) => !party.includes(id));
  const levelUps = [...levelUpsFor(party, xp), ...levelUpsFor(bench, benchXp)];
  return {
    contractId: contract.id,
    outcome,
    completed: objectives.some((o) => o.def.primary),
    objectives,
    patterns: patternsOf([...exp.haul.patterns, ...traces.filter((t) => t.learned).map((t) => t.skill)]),
    traces,
    crew: party,
    xp,
    spoilsXp,
    benchXp,
    levelUps,
    supplies: returnedSupplies(meta, exp),
    // The closing lines assume the job got done.
    epilogue: objectives.some((o) => o.def.primary) ? epilogue(exp) : [],
    ...prologue,
  };
}

/** The ship's trace counts after this contract's traces come home (skills the ship already knows are skipped). */
function tracesHome(meta: MetaState, exp: ExpeditionState): ExpeditionResult['traces'] {
  const out: ExpeditionResult['traces'] = [];
  for (const skill of new Set(exp.spoils?.patterns ?? [])) {
    if (meta.known.includes(skill) || exp.haul.patterns.includes(skill)) continue;
    const have = (meta.traces?.[skill] ?? 0) + (exp.spoils?.patterns.filter((s) => s === skill).length ?? 0);
    out.push({ skill, have, learned: have >= TRACES_PER_PATTERN });
  }
  return out;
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
    case 'module': {
      // A Mk II upgrade restores the room it improves too, if that was never found.
      const base = getModule(reward.module).upgrades;
      for (const id of base ? [base, reward.module] : [reward.module]) if (!meta.ship.modules.includes(id)) meta.ship.modules.push(id);
      return;
    }
    case 'core':
      meta.ship.core = Math.max(meta.ship.core, reward.tier) as CoreTier;
      return;
    case 'companion': {
      const id = meta.captain?.leftBehind;
      if (id && !meta.roster.some((m) => m.id === id)) meta.roster.push(newCrewMember(id, recruitXp(meta)));
      return;
    }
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
    for (const c of exp.crew) {
      const member = meta.roster.find((m) => m.id === c.id);
      if (member) member.xp += result.xp;
    }
    return result;
  }
  meta.stats.extractions += 1;
  for (const [item, n] of Object.entries(result.supplies)) meta.inventory.supplies[item] = (meta.inventory.supplies[item] ?? 0) + n;
  for (const p of result.patterns) if (!meta.known.includes(p.skill)) meta.known.push(p.skill);
  for (const t of result.traces) {
    const traces = (meta.traces ??= {});
    if (t.learned) delete traces[t.skill];
    else traces[t.skill] = t.have;
  }
  for (const o of result.objectives) {
    if (!o.paid) continue;
    for (const reward of o.def.rewards) grantReward(meta, reward);
    record.collected.push(o.def.id);
  }
  if (result.completed) {
    record.completed = true;
    meta.inventory.psi += psiPerContract(meta);
  }
  for (const member of meta.roster) member.xp += result.crew.includes(member.id) ? result.xp : result.benchXp;
  if (!result.prologue) for (const member of meta.roster) if (result.crew.includes(member.id)) member.outings = (member.outings ?? 0) + 1;
  pruneTracked(meta);
  const reached = claimMilestones(meta, (r) => grantReward(meta, r));
  if (reached.length) result.milestones = reached;
  advancePrologue(meta, exp.contractId, result.completed);
  return result;
}

/** Mark the contract as launched (call when an expedition starts). */
export function recordLaunch(meta: MetaState): void {
  meta.stats.launched += 1;
}


