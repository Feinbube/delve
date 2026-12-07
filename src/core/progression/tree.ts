/**
 * Skill tree rules: what a node needs, whether a crew member can unlock it, and why not.
 */
import { getNode, getTree, keySources, patternSources, type ContractDef, type TreeNode } from '../content';
import { getMember, type CrewMember, type MetaState } from './meta';
import { autoFillBar, skillPoints, unlockedSkills } from './crew';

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
  if (node.discipline !== member.discipline) missing.push(`Only for ${node.discipline}s`);
  if (node.parent && !member.nodes.includes(node.parent)) missing.push(`Unlock ${getNode(node.parent).name} first`);
  const points = skillPoints(member);
  if (points < node.cost) missing.push(`Needs ${node.cost} skill point${node.cost > 1 ? 's' : ''} (${points} free)`);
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
  member.nodes = member.nodes.filter((id) => getNode(id).start);
  const unlocked = new Set(unlockedSkills(member));
  member.bar = member.bar.map((id) => (id && unlocked.has(id) ? id : null));
  member.bar = autoFillBar(member);
}

/** Nodes of a crew member's class tree with their status (for the crew screen). */
export function treeView(meta: MetaState, member: CrewMember): { node: TreeNode; status: NodeStatus }[] {
  return getTree(member.discipline).nodes.map((node) => ({ node, status: nodeStatus(meta, member, node) }));
}

/**
 * Spend free points on available nodes (skills before passives, cheap and shallow first)
 * and slot new skills into empty bar slots. The balance sim levels crews this way; the
 * crew screen could offer it as a suggestion. Uses up runes and psi points like a player would.
 */
export function autoSpend(meta: MetaState, crewId: string): string[] {
  const member = getMember(meta, crewId);
  const unlocked: string[] = [];
  for (;;) {
    const next = treeView(meta, member)
      .filter((e) => e.status.state === 'available')
      .sort((a, b) => (a.node.grants.kind === 'skill' ? 0 : 1) - (b.node.grants.kind === 'skill' ? 0 : 1) || a.node.cost - b.node.cost || a.node.row - b.node.row)[0];
    if (!next) break;
    unlockNode(meta, crewId, next.node.id);
    unlocked.push(next.node.id);
  }
  member.bar = autoFillBar(member);
  return unlocked;
}
