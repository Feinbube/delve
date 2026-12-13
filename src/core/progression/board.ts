/**
 * The bounty board: which contracts are offered, what they need, what they pay.
 */
import { threatShifts } from './saga';
import {
  BOARD_CONTRACTS,
  CORE_TIERS,
  getContract,
  getCrewSeed,
  getEnemy,
  getArtifact,
  getImplant,
  getModule,
  getPlant,
  getSkill,
  type ContractDef,
  type GroupMember,
  type ObjectiveDef,
  type Reward,
} from '../content';
import type { SkillId, TemplateId } from '../types';
import { implantSockets } from './crew';
import { contractRecord, getMember, type Difficulty, type MetaState } from './meta';

export function partySize(meta: MetaState): number {
  return CORE_TIERS.find((c) => c.tier === meta.ship.core)!.party;
}

export interface ContractStatus {
  available: boolean;
  completed: boolean;
  /** Why it is not on offer yet. */
  missing: string[];
}

export function contractStatus(meta: MetaState, contract: ContractDef): ContractStatus {
  const missing: string[] = [];
  if (meta.ship.core < contract.requires.core) missing.push(`Needs a ${CORE_TIERS[contract.requires.core - 1]!.name} power core`);
  for (const id of contract.requires.contracts) {
    if (!contractRecord(meta, id).completed) missing.push(`Complete ${getContract(id).name} first`);
  }
  return { available: missing.length === 0, completed: contractRecord(meta, contract.id).completed, missing };
}

export const DIFFICULTY_OFFSET: Record<Difficulty, number> = { story: -1, standard: 0, veteran: 1 };

/** The threat a contract is played at: its rating shifted by the difficulty (at least 1). */
export function effectiveThreat(meta: Pick<MetaState, 'difficulty' | 'choices'>, contract: ContractDef): number {
  const choices = threatShifts(meta, contract).reduce((sum, t) => sum + t.shift, 0);
  return Math.max(1, contract.threat + DIFFICULTY_OFFSET[meta.difficulty ?? 'standard'] + choices);
}

/** The board: offered contracts first (new before completed), then locked ones of the next tier. */
export function boardContracts(meta: MetaState): { contract: ContractDef; status: ContractStatus }[] {
  const all = BOARD_CONTRACTS.map((contract) => ({ contract, status: contractStatus(meta, contract) }));
  const visible = all.filter((e) => e.status.available || e.contract.tier <= meta.ship.core + 1);
  const rank = (e: (typeof all)[number]) => (e.status.available ? (e.status.completed ? 1 : 0) : 2);
  return visible.sort((a, b) => rank(a) - rank(b) || a.contract.tier - b.contract.tier);
}

/** `meta` names whoever stayed behind for a companion reward. */
export function rewardLabel(reward: Reward, meta?: MetaState): string {
  switch (reward.kind) {
    case 'pattern':
      return `Pattern: ${getSkill(reward.skill).name}`;
    case 'schematic':
      return `Schematic: ${getSkill(reward.skill).name}`;
    case 'implant':
      return `Implant: ${getImplant(reward.implant).name}`;
    case 'artifact':
      return `Artifact: ${getArtifact(reward.artifact).name}`;
    case 'psi':
      return `${reward.count} psi point${reward.count > 1 ? 's' : ''}`;
    case 'rune':
      return `Void rune: ${reward.name}`;
    case 'recruit': {
      const seed = getCrewSeed(reward.crew);
      return `Recruit: ${seed.name} (${seed.discipline})`;
    }
    case 'plant':
      return `Plant: ${getPlant(reward.plant).name}`;
    case 'module':
      return `Ship module: ${getModule(reward.module).name}`;
    case 'core':
      return `Power core: ${CORE_TIERS.find((c) => c.tier === reward.tier)!.name}`;
    case 'companion': {
      const id = meta?.captain?.leftBehind;
      if (!id) return 'Recruit: whoever stayed behind';
      const seed = getCrewSeed(id);
      return `Recruit: ${seed.name} (${seed.discipline})`;
    }
  }
}

/** Has this objective's reward already been collected on an earlier run? */
export function alreadyCollected(meta: MetaState, contractId: string, objective: ObjectiveDef): boolean {
  return contractRecord(meta, contractId).collected.includes(objective.id);
}

const memberTemplate = (m: TemplateId | GroupMember): TemplateId => (typeof m === 'string' ? m : m.template);

/** Named foes (and elites/bosses) on the site, for the brief. */
export function namedTargets(contract: ContractDef): string[] {
  const out: string[] = [];
  for (const g of contract.groups) {
    for (const m of g.members) {
      const t = getEnemy(memberTemplate(m));
      if (typeof m !== 'string' && m.name) out.push(`${m.name} (${t.name})`);
      else if (t.tier === 'elite' || t.tier === 'boss') out.push(t.name);
    }
  }
  return out;
}

/** Every capturable skill on the site and who carries it. */
export function patternsOnSite(contract: ContractDef): { skill: SkillId; carriers: string[] }[] {
  const map = new Map<SkillId, Set<string>>();
  for (const g of contract.groups) {
    for (const m of g.members) {
      const t = getEnemy(memberTemplate(m));
      for (const id of t.skills) {
        if (!getSkill(id).capturable) continue;
        if (!map.has(id)) map.set(id, new Set());
        map.get(id)!.add(typeof m !== 'string' && m.name ? m.name : t.name);
      }
    }
  }
  return [...map.entries()].map(([skill, carriers]) => ({ skill, carriers: [...carriers] }));
}

export function enemyCount(contract: ContractDef): number {
  return contract.groups.reduce((n, g) => n + g.members.length, 0);
}

/**
 * Socket an artifact from the inventory (or `null` to take it out). Whatever was in the
 * socket goes back to the inventory: artifacts are never used up.
 */
export function equipArtifact(meta: MetaState, crewId: string, artifactId: string | null): void {
  const member = getMember(meta, crewId);
  if (artifactId !== null) {
    const index = meta.inventory.artifacts.indexOf(artifactId);
    if (index < 0) throw new Error(`No ${artifactId} in the inventory`);
    meta.inventory.artifacts.splice(index, 1);
  }
  if (member.artifact) meta.inventory.artifacts.push(member.artifact);
  member.artifact = artifactId;
}

/** Install an implant from the inventory into a crew member's free socket. */
export function installImplant(meta: MetaState, crewId: string, implantId: string): void {
  const member = getMember(meta, crewId);
  const index = meta.inventory.implants.indexOf(implantId);
  if (index < 0) throw new Error(`No ${implantId} in the inventory`);
  if (member.implants.length >= implantSockets(member)) throw new Error(`${member.name} has no free implant socket`);
  meta.inventory.implants.splice(index, 1);
  member.implants.push(implantId);
}
