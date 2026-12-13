/**
 * Skill tree rules: what a node needs, whether a crew member can unlock it, and why not.
 */
import { DISCIPLINE_DEFS, getNode, getTree, keySources, pairOf, PATH_LEVEL, PATHS, patternSources, type ContractDef, type PathDef, type TreeNode } from '../content';
import type { Discipline } from '../types';
import { getMember, type CrewMember, type MetaState } from './meta';
import { autoFillBar, levelOf, nodeCost, SECONDARY_LEVEL, skillPoints, unlockedSkills } from './crew';

export type NodeState = 'unlocked' | 'available' | 'locked';

export interface NodeStatus {
  state: NodeState;
  /** Why it can't be unlocked yet (empty when unlocked or available). */
  missing: string[];
}

/** A short description of a node's key, e.g. "Pattern: Mag Tether". */
export function keyLabel(node: TreeNode): string | null {
  const key = node.key;
  if (!key) return null;
  if (key.kind === 'rune') return 'Void rune (used up)';
  if (key.kind === 'psi') return `${key.count} psi point${key.count > 1 ? 's' : ''} (used up)`;
  return `Pattern: ${node.name}`;
}

/** Contracts where this node's key can be found. */
export function keyContracts(node: TreeNode): ContractDef[] {
  const key = node.key;
  if (!key) return [];
  if (key.kind === 'pattern' && node.grants.kind === 'skill') {
    const skill = node.grants.skill;
    const found = [...keySources({ kind: 'pattern', skill }), ...patternSources(skill)];
    return found.filter((c, i) => found.findIndex((x) => x.id === c.id) === i);
  }
  return keySources({ kind: key.kind === 'rune' ? 'rune' : 'psi' });
}

export function hasKey(meta: MetaState, node: TreeNode): boolean {
  const key = node.key;
  if (!key) return true;
  if (key.kind === 'pattern') return node.grants.kind === 'skill' && meta.known.includes(node.grants.skill);
  if (key.kind === 'rune') return meta.inventory.runes >= 1;
  return meta.inventory.psi >= key.count;
}

export function nodeStatus(meta: MetaState, member: CrewMember, node: TreeNode): NodeStatus {
  if (member.nodes.includes(node.id)) return { state: 'unlocked', missing: [] };
  const missing: string[] = [];
  const name = DISCIPLINE_DEFS[node.discipline].name;
  if (node.discipline !== member.discipline) {
    if (member.secondary !== node.discipline) missing.push(`Only for ${name}s (or ${name} as a secondary class)`);
    else if (node.grants.kind === 'stats') missing.push(`${name} passives need ${name} as the primary class`);
  }
  if (node.parent && !member.nodes.includes(node.parent)) missing.push(`Unlock ${getNode(node.parent).name} first`);
  const points = skillPoints(member);
  const cost = nodeCost(member, node);
  if (points < cost) missing.push(`Needs ${cost} skill point${cost > 1 ? 's' : ''} (${points} free)`);
  if (!hasKey(meta, node)) {
    const where = keyContracts(node).map((c) => c.name);
    missing.push(`${keyLabel(node)}${where.length ? ` from ${where.join(' or ')}` : ''}`);
  }
  return { state: missing.length === 0 ? 'available' : 'locked', missing };
}

/** Unlock a node: spends points (derived) and uses up runes or psi points. */
export function unlockNode(meta: MetaState, crewId: string, nodeId: string): void {
  const member = getMember(meta, crewId);
  const node = getNode(nodeId);
  const status = nodeStatus(meta, member, node);
  if (status.state !== 'available') throw new Error(`Cannot unlock ${node.name}: ${status.missing.join('; ') || 'already unlocked'}`);
  if (node.key?.kind === 'rune') meta.inventory.runes -= 1;
  if (node.key?.kind === 'psi') meta.inventory.psi -= node.key.count;
  member.nodes.push(node.id);
}

/**
 * Respec: refund every skill point a crew member spent. Only the starting nodes stay;
 * the bar keeps the skills still unlocked and fills the gaps. Runes and psi points that
 * nodes used up are not refunded (PRG-14).
 */
export function respec(meta: MetaState, crewId: string): void {
  const member = getMember(meta, crewId);
  member.nodes = member.nodes.filter((id) => getNode(id).start && getNode(id).discipline === member.discipline);
  delete member.path;
  trimBar(member);
}

/** The two paths a crew member can pick from (content/paths.ts). */
export function pathChoices(member: CrewMember): readonly PathDef[] {
  return PATHS[member.discipline];
}

/** Is a path waiting to be picked? (Level PATH_LEVEL reached, none picked yet.) */
export function pathPending(member: CrewMember): boolean {
  return !member.path && levelOf(member.xp) >= PATH_LEVEL;
}

/** Pick a crew member's path: stats for good and its skill, slotted if there is room. */
export function choosePath(meta: MetaState, crewId: string, pathId: string): void {
  const member = getMember(meta, crewId);
  if (member.path) throw new Error(`${member.name} already walks a path`);
  if (levelOf(member.xp) < PATH_LEVEL) throw new Error(`Paths open at level ${PATH_LEVEL}`);
  const path = PATHS[member.discipline].find((p) => p.id === pathId);
  if (!path) throw new Error(`No path ${pathId} for a ${member.discipline}`);
  member.path = path.id;
  const free = member.bar.indexOf(null);
  if (free >= 0 && !member.bar.includes(path.skill)) member.bar[free] = path.skill;
}

function trimBar(member: CrewMember): void {
  const unlocked = new Set(unlockedSkills(member));
  member.bar = member.bar.map((id) => (id && unlocked.has(id) ? id : null));
  member.bar = autoFillBar(member);
}

/** Why a crew member can't take this secondary class (null if they can). */
export function secondaryBlocker(member: CrewMember, discipline: Discipline | null): string | null {
  if (discipline === null) return null;
  if (discipline === member.discipline) return `${member.name} already is a ${DISCIPLINE_DEFS[discipline].name}`;
  if (levelOf(member.xp) < SECONDARY_LEVEL) return `A secondary class opens at level ${SECONDARY_LEVEL}`;
  return null;
}

/**
 * Pick (or drop, with null) a secondary class. Nodes of the old secondary are refunded
 * like a respec: points come back, runes and psi points do not.
 */
export function setSecondary(meta: MetaState, crewId: string, discipline: Discipline | null): void {
  const member = getMember(meta, crewId);
  const blocker = secondaryBlocker(member, discipline);
  if (blocker) throw new Error(blocker);
  if (member.secondary === discipline) return;
  member.nodes = member.nodes.filter((id) => getNode(id).discipline === member.discipline);
  member.secondary = discipline;
  // The pairing's technique: learned at once (and recorded as found), slotted if there is room.
  const pair = pairOf(member.discipline, discipline);
  if (pair) {
    meta.pairs ??= [];
    if (!meta.pairs.includes(pair.skill)) meta.pairs.push(pair.skill);
  }
  trimBar(member);
  if (pair && !member.bar.includes(pair.skill)) {
    const free = member.bar.indexOf(null);
    if (free >= 0) member.bar[free] = pair.skill;
  }
}

/** Nodes of a class tree (the crew member's own by default) with their status. */
export function treeView(meta: MetaState, member: CrewMember, discipline: Discipline = member.discipline): { node: TreeNode; status: NodeStatus }[] {
  return getTree(discipline).nodes.map((node) => ({ node, status: nodeStatus(meta, member, node) }));
}

/**
 * Spend free points on available nodes (skills before passives, cheap and shallow first)
 * and slot new skills into empty bar slots. The balance sim levels crews this way; the
 * crew screen could offer it as a suggestion. Uses up runes and psi points like a player would.
 */
export function autoSpend(meta: MetaState, crewId: string): string[] {
  const member = getMember(meta, crewId);
  const unlocked: string[] = [];
  // Paths: the sim alternates by name so both get played.
  if (pathPending(member)) choosePath(meta, crewId, PATHS[member.discipline][member.name.length % 2]!.id);
  for (;;) {
    const trees = member.secondary ? [...treeView(meta, member), ...treeView(meta, member, member.secondary)] : treeView(meta, member);
    const next = trees
      .filter((e) => e.status.state === 'available')
      .sort((a, b) => (a.node.grants.kind === 'skill' ? 0 : 1) - (b.node.grants.kind === 'skill' ? 0 : 1) || a.node.cost - b.node.cost || a.node.row - b.node.row)[0];
    if (!next) break;
    unlockNode(meta, crewId, next.node.id);
    unlocked.push(next.node.id);
  }
  member.bar = autoFillBar(member);
  return unlocked;
}
