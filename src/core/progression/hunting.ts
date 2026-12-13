/**
 * The hunt for patterns: where each skill can be taken, which hunts the player follows, and
 * what the archive pays as it fills (milestones).
 */
import { BOARD_CONTRACTS, ENEMIES, getSkill, SKILLS, STARTER_SKILLS, type ContractDef, type Reward } from '../content';
import { hashString } from '../rng';
import type { EnemyTier, SkillId } from '../types';
import type { MetaState } from './meta';

/** At most this many patterns can be followed at a time. */
export const MAX_TRACKED = 3;

export interface ArchiveMilestone {
  /** Patterns collected beyond the starting ones. */
  count: number;
  name: string;
  reward: Reward;
}

/** The archive pays as it fills: psi points and void runes, the keys to the deep tree nodes. */
export const ARCHIVE_MILESTONES: ArchiveMilestone[] = [
  { count: 5, name: 'A first shelf', reward: { kind: 'psi', count: 1 } },
  { count: 10, name: 'Collector', reward: { kind: 'rune', name: 'Archive rune' } },
  { count: 15, name: 'Pattern hound', reward: { kind: 'psi', count: 2 } },
  { count: 20, name: 'Curator', reward: { kind: 'rune', name: 'Archive rune' } },
  { count: 30, name: 'Living library', reward: { kind: 'psi', count: 3 } },
  { count: 40, name: 'Keeper of every voice', reward: { kind: 'rune', name: 'Archive rune' } },
];

const starters = new Set(STARTER_SKILLS);

/** Capturable patterns the ship knows beyond the ones every class starts with. */
export function collectedPatterns(meta: MetaState): number {
  return meta.known.filter((id) => !starters.has(id) && SKILLS.some((s) => s.id === id && s.capturable)).length;
}

/** How many patterns can be collected at all (beyond the starting ones). */
export function collectablePatterns(): number {
  return SKILLS.filter((s) => s.capturable && !starters.has(s.id)).length;
}

/** The next milestone not reached yet. */
export function nextMilestone(meta: MetaState): ArchiveMilestone | null {
  const have = collectedPatterns(meta);
  return ARCHIVE_MILESTONES.find((m) => m.count > have) ?? null;
}

/** Milestones reached and not yet paid: pays them (via `grant`) and returns them. */
export function claimMilestones(meta: MetaState, grant: (reward: Reward) => void): ArchiveMilestone[] {
  const have = collectedPatterns(meta);
  const claimed = (meta.milestones ??= []);
  const out: ArchiveMilestone[] = [];
  for (const m of ARCHIVE_MILESTONES) {
    if (m.count > have || claimed.includes(m.count)) continue;
    claimed.push(m.count);
    grant(m.reward);
    out.push(m);
  }
  return out;
}

export interface HuntLead {
  skill: SkillId;
  known: boolean;
  /** Traces held (TRACES_PER_PATTERN in expedition/spoils.ts make the pattern). */
  traces: number;
  carriers: { template: string; name: string; tier: EnemyTier }[];
  /** Board contracts where a carrier stands (or that pay the pattern), open ones first. */
  contracts: { contract: ContractDef; open: boolean; reward: boolean }[];
}

/** Everything the player needs to go after a pattern. */
export function huntLead(meta: MetaState, skill: SkillId, isOpen: (c: ContractDef) => boolean): HuntLead {
  getSkill(skill);
  const carriers = ENEMIES.filter((e) => e.skills.includes(skill)).map((e) => ({ template: e.id, name: e.name, tier: e.tier }));
  const ids = new Set(carriers.map((c) => c.template));
  const contracts = BOARD_CONTRACTS.flatMap((c) => {
    const carried = c.groups.some((g) => g.members.some((m) => ids.has(typeof m === 'string' ? m : m.template)));
    const reward = c.objectives.some((o) => o.rewards.some((r) => (r.kind === 'pattern' || r.kind === 'schematic') && r.skill === skill));
    const wanted = wantedOn(meta, c)?.skill === skill;
    return carried || reward || wanted ? [{ contract: c, open: isOpen(c), reward }] : [];
  }).sort((a, b) => Number(b.open) - Number(a.open) || a.contract.tier - b.contract.tier);
  return { skill, known: meta.known.includes(skill), traces: meta.traces?.[skill] ?? 0, carriers, contracts };
}

export function isTracked(meta: MetaState, skill: SkillId): boolean {
  return meta.tracked?.includes(skill) ?? false;
}

/** Follow (or stop following) a pattern. Known patterns cannot be followed. */
export function toggleTracked(meta: MetaState, skill: SkillId): void {
  const tracked = (meta.tracked ??= []);
  const at = tracked.indexOf(skill);
  if (at >= 0) {
    tracked.splice(at, 1);
    return;
  }
  if (meta.known.includes(skill)) throw new Error('The ship already knows that pattern');
  if (tracked.length >= MAX_TRACKED) throw new Error(`Follow at most ${MAX_TRACKED} patterns`);
  tracked.push(skill);
}

/** Followed patterns a contract's foes carry (or that it pays). */
export function trackedOn(meta: MetaState, contract: ContractDef): SkillId[] {
  return (meta.tracked ?? []).filter((skill) => {
    if (meta.known.includes(skill)) return false;
    const ids = new Set(ENEMIES.filter((e) => e.skills.includes(skill)).map((e) => e.id));
    return (
      wantedOn(meta, contract)?.skill === skill ||
      contract.groups.some((g) => g.members.some((m) => ids.has(typeof m === 'string' ? m : m.template))) ||
      contract.objectives.some((o) => o.rewards.some((r) => (r.kind === 'pattern' || r.kind === 'schematic') && r.skill === skill))
    );
  });
}

/** Learned patterns drop off the followed list. */
export function pruneTracked(meta: MetaState): void {
  if (meta.tracked) meta.tracked = meta.tracked.filter((s) => !meta.known.includes(s));
}

// ---------------------------------------------------------------------------
// Wanted: a finished contract, played again, hides an elite carrier of an elite pattern the
// ship does not know yet. A new one turns up after every launch while any remain.
// ---------------------------------------------------------------------------

const NICKNAMES = ['Ashgrin', 'Old Rivet', 'the Widow', 'Halfmoon', 'Cinder', 'Gallows', 'Lockjaw', 'Blackwater', 'the Quiet', 'Saltbone', 'Ninefingers', 'Rustheart'];

export interface Wanted {
  template: string;
  /** Display name: the template's name and a nickname. */
  name: string;
  /** The elite pattern it carries that the ship lacks. */
  skill: SkillId;
}

/** The wanted elite on a replay of this contract, if there is one. */
export function wantedOn(meta: MetaState, contract: ContractDef): Wanted | null {
  const record = meta.contracts[contract.id];
  if (contract.prologue || contract.tutorial || !record?.completed) return null;
  const factions = new Set([contract.faction, ...(contract.mixed ? [contract.mixed] : [])]);
  const options = ENEMIES.filter((e) => e.tier === 'elite' && factions.has(e.faction)).flatMap((e) =>
    e.skills.filter((id) => getSkill(id).slot === 'elite' && getSkill(id).capturable && !meta.known.includes(id)).map((skill) => ({ e, skill })),
  );
  if (options.length === 0) return null;
  const roll = hashString(contract.id) + record.attempts;
  const pick = options[roll % options.length]!;
  return { template: pick.e.id, name: `${pick.e.name} "${NICKNAMES[roll % NICKNAMES.length]}"`, skill: pick.skill };
}
