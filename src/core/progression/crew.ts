/**
 * Crew levels, derived stats and skill bars. Level, skill points, sockets and stats are
 * computed from XP, nodes and implants; only those are stored.
 */
import { DISCIPLINE_DEFS, getImplant, getNode, getOrigin, getSkill, hasSkill, bondOf, pairOf, pathOf, type TreeNode } from '../content';
import type { Affinity, DamageType, SkillId, StatBonus, UnitStats } from '../types';
import type { CrewMember } from './meta';

/** XP needed to reach each level (index 0 = level 1). */
export const XP_THRESHOLDS = [0, 150, 375, 675, 1050, 1500, 2400, 4000, 7000, 12000, 18000, 26000];
export const MAX_LEVEL = XP_THRESHOLDS.length;
export const BAR_SIZE = 8;
/** Levels that open an implant socket. */
export const SOCKET_LEVELS = [3, 6, 11];
/** Levels that add +1 power. */
export const POWER_LEVELS = [4, 8, 12];
export const HP_PER_LEVEL = 2;

export function levelOf(xp: number): number {
  let level = 1;
  for (let i = 1; i < XP_THRESHOLDS.length; i++) if (xp >= XP_THRESHOLDS[i]!) level = i + 1;
  return level;
}

/** XP progress within the current level: { into, needed } (needed 0 at max level). */
export function levelProgress(xp: number): { level: number; into: number; needed: number } {
  const level = levelOf(xp);
  if (level >= MAX_LEVEL) return { level, into: 0, needed: 0 };
  const base = XP_THRESHOLDS[level - 1]!;
  return { level, into: xp - base, needed: XP_THRESHOLDS[level]! - base };
}

/** Level at which a crew member may take a secondary class (PRG-16). */
export const SECONDARY_LEVEL = 4;

/**
 * What a node costs this crew member. Secondary-class nodes cost at least 1 point:
 * the other class's starting skills are not free.
 */
export function nodeCost(member: Pick<CrewMember, 'discipline'>, node: TreeNode): number {
  return node.discipline === member.discipline ? node.cost : Math.max(1, node.cost);
}

export function spentPoints(member: Pick<CrewMember, 'nodes' | 'discipline'>): number {
  return member.nodes.reduce((sum, id) => sum + nodeCost(member, getNode(id)), 0);
}

/** Skill points per level after the first: skills cost 1 (elites 2), passives 2. */
export const POINTS_PER_LEVEL = 2;

/** Unspent skill points: two per level after the first. */
export function skillPoints(member: Pick<CrewMember, 'xp' | 'nodes' | 'discipline'>): number {
  return (levelOf(member.xp) - 1) * POINTS_PER_LEVEL - spentPoints(member);
}

export function implantSockets(member: Pick<CrewMember, 'xp'>): number {
  const level = levelOf(member.xp);
  return SOCKET_LEVELS.filter((l) => level >= l).length;
}

export function addBonus(stats: UnitStats, bonus: StatBonus): void {
  for (const key of ['maxHp', 'maxShield', 'defense', 'speed', 'initiative', 'accuracy', 'power'] as const) {
    stats[key] += bonus[key] ?? 0;
  }
  for (const [save, value] of Object.entries(bonus.saves ?? {})) stats.saves[save as keyof UnitStats['saves']] += value ?? 0;
  for (const [type, affinity] of Object.entries(bonus.affinities ?? {}) as [DamageType, Affinity][]) {
    const current = stats.affinities?.[type];
    if (current && AFFINITY_RANK[current] >= AFFINITY_RANK[affinity]) continue;
    stats.affinities = { ...stats.affinities, [type]: affinity };
  }
}

const AFFINITY_RANK: Record<Affinity, number> = { vulnerable: 0, resist: 1, immune: 2 };

/** Combat stats: class base + levels + tree passives + implants (+ the captain's origin trait). */
export function crewStats(member: Pick<CrewMember, 'discipline' | 'xp' | 'nodes' | 'implants' | 'origin'> & Partial<Pick<CrewMember, 'id' | 'bond' | 'path'>>): UnitStats {
  const stats = structuredClone(DISCIPLINE_DEFS[member.discipline].stats);
  const level = levelOf(member.xp);
  stats.maxHp += (level - 1) * HP_PER_LEVEL;
  stats.power += POWER_LEVELS.filter((l) => level >= l).length;
  for (const id of member.nodes) {
    const grant = getNode(id).grants;
    if (grant.kind === 'stats') addBonus(stats, grant.bonus);
  }
  for (const id of member.implants) addBonus(stats, getImplant(id).bonus);
  if (member.origin) addBonus(stats, getOrigin(member.origin).trait.bonus);
  const bond = member.id && member.bond ? bondOf(member.id, member.bond) : null;
  if (bond) addBonus(stats, bond.bonus);
  const path = pathOf(member.discipline, member.path);
  if (path) addBonus(stats, path.bonus);
  return stats;
}

/**
 * Skills this crew member can put on the bar: unlocked tree skills, their path's skill, the
 * pair technique of their two classes, plus Neural Siphon.
 */
export function unlockedSkills(member: Pick<CrewMember, 'nodes'> & Partial<Pick<CrewMember, 'discipline' | 'path' | 'secondary'>>): SkillId[] {
  const out: SkillId[] = [];
  for (const id of member.nodes) {
    const grant = getNode(id).grants;
    if (grant.kind === 'skill') out.push(grant.skill);
  }
  const path = member.discipline ? pathOf(member.discipline, member.path) : null;
  if (path && !out.includes(path.skill)) out.push(path.skill);
  const pair = member.discipline ? pairOf(member.discipline, member.secondary) : null;
  if (pair && !out.includes(pair.skill)) out.push(pair.skill);
  out.push('siphon');
  return out;
}

export function barSkills(bar: (SkillId | null)[]): SkillId[] {
  return bar.filter((s): s is SkillId => !!s);
}

/** Problems with a skill bar (empty = valid). */
export function validateBar(member: CrewMember, bar: (SkillId | null)[] = member.bar): string[] {
  const problems: string[] = [];
  if (bar.length !== BAR_SIZE) problems.push(`The skill bar has ${BAR_SIZE} slots`);
  const unlocked = new Set(unlockedSkills(member));
  const seen = new Set<SkillId>();
  let elites = 0;
  for (const id of barSkills(bar)) {
    if (!hasSkill(id)) {
      problems.push(`Unknown skill ${id}`);
      continue;
    }
    const skill = getSkill(id);
    if (!unlocked.has(id)) problems.push(`${member.name} has not unlocked ${skill.name}`);
    if (seen.has(id)) problems.push(`${skill.name} is slotted twice`);
    seen.add(id);
    if (skill.slot === 'elite') elites += 1;
  }
  if (elites > 1) problems.push('Only one elite skill fits on a bar');
  if (!barSkills(bar).some((id) => hasSkill(id) && getSkill(id).slot === 'weapon')) problems.push(`${member.name} needs a weapon skill`);
  return problems;
}

/**
 * Fill empty slots with unlocked skills that are not on the bar yet (weapons first, no
 * second elite). The siphon is left for the player to slot.
 */
export function autoFillBar(member: CrewMember): (SkillId | null)[] {
  const bar = [...member.bar];
  while (bar.length < BAR_SIZE) bar.push(null);
  const order = { weapon: 0, heal: 1, utility: 2, elite: 3, universal: 4, item: 5 } as const;
  const candidates = unlockedSkills(member)
    .filter((id) => id !== 'siphon' && !bar.includes(id))
    .sort((a, b) => order[getSkill(a).slot] - order[getSkill(b).slot]);
  let elites = barSkills(bar).filter((id) => getSkill(id).slot === 'elite').length;
  for (const id of candidates) {
    const free = bar.indexOf(null);
    if (free < 0) break;
    if (getSkill(id).slot === 'elite') {
      if (elites > 0) continue;
      elites += 1;
    }
    bar[free] = id;
  }
  return bar;
}

/** Put a skill (or nothing) in a slot. Moving a skill already on the bar clears its old slot. */
export function setBarSlot(member: CrewMember, index: number, skillId: SkillId | null): void {
  if (index < 0 || index >= BAR_SIZE) throw new Error(`Bad slot ${index}`);
  if (skillId) {
    if (!unlockedSkills(member).includes(skillId)) throw new Error(`${member.name} has not unlocked ${skillId}`);
    member.bar = member.bar.map((id) => (id === skillId ? null : id));
    const skill = getSkill(skillId);
    if (skill.slot === 'elite') {
      // One elite per bar: a new elite replaces the old one.
      member.bar = member.bar.map((id, i) => (i !== index && id && getSkill(id).slot === 'elite' ? null : id));
    }
  }
  member.bar[index] = skillId;
}
