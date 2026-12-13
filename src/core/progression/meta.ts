/**
 * Persistent state between contracts: the save file.
 *
 * Crew grow vertically (levels, tree nodes, implants) and horizontally (more skills to
 * choose from for an 8-slot bar). The ship grows through power cores and plants.
 */
import type { Setting } from '../setting';
import { BELT_SLOTS, CREW, DEFAULT_BELTS, getCrewSeed, STARTER_SKILLS, STARTING_ROSTER, STARTING_SUPPLIES, SUPPLY_IDS, TREES, type ArtifactId, type BreakId, type CareerId, type ContractId, type CoreTier, type ImplantId, type LiveryId, type ModuleId, type NodeId, type OriginId, type PlantId, type PrologueStep, type RepairId } from '../content';
import type { CrewId, Discipline, SkillId } from '../types';
import { autoFillBar, XP_THRESHOLDS } from './crew';

export const META_VERSION = 2;

export interface CrewMember {
  id: CrewId;
  name: string;
  discipline: Discipline;
  /** Secondary class (from level 4): its skill nodes can be unlocked too, not its passives. */
  secondary: Discipline | null;
  bio: string;
  xp: number;
  /** Unlocked skill tree nodes (starting nodes included). */
  nodes: NodeId[];
  /** Installed implants, one per socket. */
  implants: ImplantId[];
  /** The artifact socket (one per crew member; swap freely on the ship). */
  artifact: ArtifactId | null;
  /** The 8-slot skill bar. */
  bar: (SkillId | null)[];
  /** Items to pack at launch, BELT_SLOTS kinds (content/supplies.ts). */
  belt: (SkillId | null)[];
  /** The captain only: where they were born (its trait adds to their stats). */
  origin?: OriginId;
  /** Contracts this crew member came home from (talks open after a few). */
  outings?: number;
  /** The bond chosen in their talk aboard (content/talks.ts): a small perk for good. */
  bond?: string;
  /** The level-4 path picked (content/paths.ts). */
  path?: string;
}

/**
 * How the captain looks, as plain strings the client turns into a portrait and a sprite
 * (client/art/captain.ts lists the options). Colours are hex.
 */
export interface Appearance {
  skin: string;
  hair: string;
  hairColor: string;
  eyes: string;
  facial: string | null;
  eyewear: string | null;
  mark: string | null;
  /** Earring, headset or cap. */
  gear: string | null;
  outfit: string;
  trim: string;
}

/** The player's captain: who they are and the choices of their life path (M6). */
export interface CaptainRecord {
  name: string;
  appearance: Appearance;
  origin: OriginId;
  career: CareerId;
  /** Chosen after Chapter 1. */
  break: BreakId | null;
  /** Rook or Sabine, chosen after Chapter 2... */
  companion: CrewId | null;
  /** ...and the one who stayed behind (the first contract brings them back). */
  leftBehind: CrewId | null;
  livery: LiveryId | null;
  repair: RepairId | null;
}

export interface ContractRecord {
  completed: boolean;
  /** Objectives whose rewards came home already (a replay pays only XP for these). */
  collected: string[];
  attempts: number;
}

/** Story: every contract one threat lower; Veteran: one higher (never below 1). */
export type Difficulty = 'story' | 'standard' | 'veteran';

export interface MetaState {
  version: typeof META_VERSION;
  difficulty: Difficulty;
  roster: CrewMember[];
  /** Skill patterns and schematics the ship owns: shared knowledge for the trees. */
  known: SkillId[];
  /** Pattern traces from spoils: skill -> traces held (TRACES_PER_PATTERN make the pattern). */
  traces?: Record<SkillId, number>;
  inventory: {
    psi: number;
    runes: number;
    implants: ImplantId[];
    artifacts: ArtifactId[];
    /** Ship's stores: item skill -> count. Belts are packed from here at launch. */
    supplies: Record<SkillId, number>;
  };
  ship: { core: CoreTier; plants: PlantId[]; modules: ModuleId[] };
  contracts: Record<ContractId, ContractRecord>;
  stats: { launched: number; extractions: number; wipes: number };
  /** The player's captain (missing on saves from before M6: the captain is optional everywhere). */
  captain?: CaptainRecord;
  /** Where the life-path prologue stands (missing on old saves; 'done' once the ship is yours). */
  prologue?: { step: PrologueStep };
  /** Tutorial hints already shown on this save (contract:index). */
  seenHints?: string[];
  /** Sci-fi or fantasy: words only, the rules are the same (missing on old saves: sci-fi). */
  setting?: Setting;
  /** Crossroads answered (content/saga.ts): crossroads id -> option id. Missing: none yet. */
  choices?: Record<string, string>;
  /** Black box entries already played. */
  heardLogs?: string[];
  /** Patterns the player follows (progression/hunting.ts): marked on the board and in fights. */
  tracked?: SkillId[];
  /** Archive milestones already paid (by pattern count). */
  milestones?: number[];
  /** Pair techniques found by taking a secondary class (content/pairs.ts). */
  pairs?: SkillId[];
}

/** Recruits join at the level of the least experienced crew member, so they can keep up. */
export function recruitXp(meta: MetaState): number {
  return meta.roster.length ? Math.min(...meta.roster.map((m) => m.xp)) : 0;
}

export function newCrewMember(id: CrewId, xp = 0): CrewMember {
  const seed = getCrewSeed(id);
  const tree = TREES.find((t) => t.discipline === seed.discipline)!;
  const member: CrewMember = {
    ...seed,
    secondary: null,
    xp,
    nodes: tree.nodes.filter((n) => n.start).map((n) => n.id),
    implants: [],
    artifact: null,
    bar: new Array<SkillId | null>(8).fill(null),
    belt: [...DEFAULT_BELTS[seed.discipline]],
  };
  member.bar = autoFillBar(member);
  return member;
}

export function createNewMeta(): MetaState {
  return {
    version: META_VERSION,
    difficulty: 'standard',
    roster: STARTING_ROSTER.map((id) => newCrewMember(id)),
    known: [...STARTER_SKILLS],
    inventory: { psi: 0, runes: 0, implants: [], artifacts: [], supplies: { ...STARTING_SUPPLIES } },
    ship: { core: 1, plants: [], modules: [] },
    contracts: {},
    stats: { launched: 0, extractions: 0, wipes: 0 },
  };
}

export function getMember(meta: MetaState, id: CrewId): CrewMember {
  const member = meta.roster.find((c) => c.id === id);
  if (!member) throw new Error(`Unknown crew ${id}`);
  return member;
}

export function contractRecord(meta: MetaState, id: ContractId): ContractRecord {
  return meta.contracts[id] ?? { completed: false, collected: [], attempts: 0 };
}

/** Crew who could still join (not yet on the roster). */
export function unrecruited(meta: MetaState): CrewId[] {
  return CREW.map((c) => c.id).filter((id) => !meta.roster.some((m) => m.id === id));
}

/** Is this a save this build can load? */
export function isCurrentSave(data: unknown): data is MetaState {
  return typeof data === 'object' && data !== null && (data as { version?: unknown }).version === META_VERSION;
}

/** The XP curve before M2 phase 2g, when a crew reached level 10 at 4050 XP. */
const OLD_XP_THRESHOLDS = [0, 150, 375, 675, 1050, 1500, 2025, 2625, 3300, 4050];

/** The same level, and the same share of the way to the next, on the current curve. */
export function xpOnCurrentCurve(xp: number): number {
  const top = OLD_XP_THRESHOLDS.length - 1;
  if (xp >= OLD_XP_THRESHOLDS[top]!) return XP_THRESHOLDS[top]! + (xp - OLD_XP_THRESHOLDS[top]!);
  let i = 0;
  while (xp >= OLD_XP_THRESHOLDS[i + 1]!) i++;
  const share = (xp - OLD_XP_THRESHOLDS[i]!) / (OLD_XP_THRESHOLDS[i + 1]! - OLD_XP_THRESHOLDS[i]!);
  return Math.round(XP_THRESHOLDS[i]! + share * (XP_THRESHOLDS[i + 1]! - XP_THRESHOLDS[i]!));
}

/** Fill in fields newer than the save (artifacts came after META_VERSION 2 saves existed). */
export function normalizeMeta(meta: MetaState): MetaState {
  meta.inventory.artifacts ??= [];
  // Supplies came in M3: older ships get a new ship's stores.
  meta.inventory.supplies ??= { ...STARTING_SUPPLIES };
  meta.ship.modules ??= [];
  if (meta.difficulty === undefined) {
    // Saved before difficulty and the steeper XP curve came in: keep every crew level.
    meta.difficulty = 'standard';
    for (const m of meta.roster) m.xp = xpOnCurrentCurve(m.xp);
  }
  for (const m of meta.roster) {
    m.artifact ??= null;
    m.secondary ??= null;
    m.belt ??= [...DEFAULT_BELTS[m.discipline]];
    // Fifth starting skills came with status combos: older crew get theirs, slotted if there is room.
    for (const n of TREES.find((t) => t.discipline === m.discipline)!.nodes) {
      if (!n.start || m.nodes.includes(n.id)) continue;
      m.nodes.push(n.id);
      const free = m.bar.indexOf(null);
      if (n.grants.kind === 'skill' && free >= 0 && !m.bar.includes(n.grants.skill)) m.bar[free] = n.grants.skill;
    }
  }
  for (const id of STARTER_SKILLS) if (!meta.known.includes(id)) meta.known.push(id);
  return meta;
}

/** Choose what a crew member packs in a belt slot (`null` to leave it empty). */
export function setBeltSlot(meta: MetaState, crewId: CrewId, slot: number, item: SkillId | null): void {
  const member = getMember(meta, crewId);
  if (slot < 0 || slot >= BELT_SLOTS) throw new Error(`No belt slot ${slot}`);
  if (item !== null && !SUPPLY_IDS.includes(item)) throw new Error(`${item} is not an item`);
  while (member.belt.length < BELT_SLOTS) member.belt.push(null);
  // One kind per belt: picking a kind already packed moves it.
  member.belt = member.belt.map((id, i) => (i === slot ? item : id === item ? null : id));
}
