/**
 * The captain and the life-path prologue (M6). A new game makes a captain (name, look,
 * origin, career), then plays three short chapters with scenes between them:
 *
 *   last_job (Chapter 1, alone) -> break (choose) -> getting_out (Chapter 2, with Rook and
 *   Sabine) -> companion (choose one; the other stays behind) -> claiming (Chapter 3) ->
 *   ship (livery and first repair) -> done (the hub).
 *
 * The quick start makes every choice on one screen and gives the same save. Chapters pay
 * nothing (no XP, no rewards): the prologue's end sets everyone to PROLOGUE_XP and resets
 * the stores, so the played and the quick prologue cannot differ.
 */
import {
  CLAIM_CHAPTER,
  COMPANIONS,
  DEFAULT_BELTS,
  getBreak,
  getCareer,
  getContract,
  getNode,
  getOrigin,
  getRepair,
  getTree,
  PROLOGUE_XP,
  STARTER_SKILLS,
  STARTING_SUPPLIES,
  type BreakId,
  type CareerId,
  type ContractId,
  type LiveryId,
  type OriginId,
  type PrologueStep,
  type RepairId,
} from '../content';
import type { CrewId, SkillId } from '../types';
import { autoFillBar, barSkills, spentPoints } from './crew';
import { createNewMeta, newCrewMember, type Appearance, type CaptainRecord, type CrewMember, type MetaState } from './meta';

export const CAPTAIN_ID: CrewId = 'captain';

/** What the creator asks for before the first chapter. */
export interface CaptainInput {
  name: string;
  appearance: Appearance;
  origin: OriginId;
  career: CareerId;
}

/** Every choice of the prologue at once (the quick start). */
export interface LifePath extends CaptainInput {
  break: BreakId;
  companion: CrewId;
  livery: LiveryId;
  repair: RepairId;
}

export const MAX_NAME = 24;

/** A tidy name: trimmed, single spaces, at most MAX_NAME characters, "Captain" if empty. */
export function cleanName(name: string): string {
  const tidy = name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME).trim();
  return tidy || 'Captain';
}

/** One line about the captain, from their life path so far. */
export function captainBio(c: Pick<CaptainRecord, 'origin' | 'career' | 'break'>): string {
  const parts = [getOrigin(c.origin).born, `${getCareer(c.career).name}.`];
  if (c.break) parts.push(`${getBreak(c.break).name}, then took the Magpie.`);
  return parts.join(' ');
}

/** The captain as a crew member: their career's class, their origin's trait. */
export function newCaptain(input: CaptainInput, xp = 0): CrewMember {
  const discipline = getCareer(input.career).discipline;
  const member: CrewMember = {
    id: CAPTAIN_ID,
    name: cleanName(input.name),
    discipline,
    secondary: null,
    bio: captainBio({ origin: input.origin, career: input.career, break: null }),
    xp,
    nodes: getTree(discipline).nodes.filter((n) => n.start).map((n) => n.id),
    implants: [],
    artifact: null,
    bar: new Array<SkillId | null>(8).fill(null),
    belt: [...DEFAULT_BELTS[discipline]],
    origin: input.origin,
  };
  member.bar = autoFillBar(member);
  return member;
}

/** A new save at the start of Chapter 1: the captain alone. */
export function beginLifePath(input: CaptainInput): MetaState {
  const meta = createNewMeta();
  meta.roster = [newCaptain(input)];
  meta.captain = {
    name: cleanName(input.name),
    appearance: { ...input.appearance },
    origin: input.origin,
    career: input.career,
    break: null,
    companion: null,
    leftBehind: null,
    livery: null,
    repair: null,
  };
  meta.prologue = { step: 'last_job' };
  meta.seenHints = [];
  return meta;
}

export function prologueStep(meta: MetaState): PrologueStep | null {
  return meta.prologue?.step ?? null;
}

/** Is the prologue still being played (the hub stays closed)? */
export function inPrologue(meta: MetaState): boolean {
  return !!meta.prologue && meta.prologue.step !== 'done';
}

/** Is this step a chapter (played as a contract) rather than a scene with a choice? */
export function isChapterStep(step: PrologueStep): boolean {
  return step === 'last_job' || step === 'getting_out' || step === 'claiming';
}

/** The chapter the current step plays, if it is a chapter. */
export function prologueChapter(meta: MetaState): ContractId | null {
  const c = meta.captain;
  switch (meta.prologue?.step) {
    case 'last_job':
      return c ? getCareer(c.career).chapter : null;
    case 'getting_out':
      return c?.break ? getBreak(c.break).chapter : null;
    case 'claiming':
      return CLAIM_CHAPTER;
    default:
      return null;
  }
}

/** Who goes on the current chapter: everyone aboard, the captain first. */
export function prologueParty(meta: MetaState): CrewId[] {
  return [...meta.roster].sort((a, b) => (a.id === CAPTAIN_ID ? -1 : b.id === CAPTAIN_ID ? 1 : 0)).map((m) => m.id);
}

function atStep(meta: MetaState, step: PrologueStep): CaptainRecord {
  if (meta.prologue?.step !== step || !meta.captain) throw new Error(`Not at the ${step} step of the prologue`);
  return meta.captain;
}

function captainOf(meta: MetaState): CrewMember {
  const member = meta.roster.find((m) => m.id === CAPTAIN_ID);
  if (!member) throw new Error('No captain aboard');
  return member;
}

/** After Chapter 1: what went wrong. The keepsake goes in the captain's socket; Rook and Sabine share the cell. */
export function chooseBreak(meta: MetaState, id: BreakId): void {
  const c = atStep(meta, 'break');
  const def = getBreak(id);
  c.break = id;
  const captain = captainOf(meta);
  captain.artifact = def.keepsake;
  captain.bio = captainBio(c);
  for (const crew of COMPANIONS) if (!meta.roster.some((m) => m.id === crew)) meta.roster.push(newCrewMember(crew, captain.xp));
  meta.prologue = { step: 'getting_out' };
}

/** After Chapter 2: the shuttle has room for two. The other stays behind. */
export function chooseCompanion(meta: MetaState, id: CrewId): void {
  const c = atStep(meta, 'companion');
  if (!COMPANIONS.includes(id)) throw new Error(`${id} was not in the cell`);
  const other = COMPANIONS.find((x) => x !== id)!;
  c.companion = id;
  c.leftBehind = other;
  meta.roster = meta.roster.filter((m) => m.id !== other);
  meta.prologue = { step: 'claiming' };
}

/** After Chapter 3: paint the hull and fix one system. The prologue ends: everyone is level 2. */
export function chooseShip(meta: MetaState, livery: LiveryId, repair: RepairId): void {
  const c = atStep(meta, 'ship');
  const def = getRepair(repair);
  c.livery = livery;
  c.repair = repair;
  // The stores come stocked whatever the chapters used up, so every prologue ends alike.
  meta.inventory.supplies = { ...STARTING_SUPPLIES };
  for (const [item, n] of Object.entries(def.supplies ?? {})) meta.inventory.supplies[item] = (meta.inventory.supplies[item] ?? 0) + n;
  if (def.plant && !meta.ship.plants.includes(def.plant)) meta.ship.plants.push(def.plant);
  for (const m of meta.roster) m.xp = Math.max(m.xp, PROLOGUE_XP);
  meta.prologue = { step: 'done' };
}

/** The next step once a chapter is completed (the chapter after a wipe stays). */
const AFTER: Partial<Record<PrologueStep, PrologueStep>> = { last_job: 'break', getting_out: 'companion', claiming: 'ship' };

/** A chapter came home: move the prologue on if it was the current chapter's. */
export function advancePrologue(meta: MetaState, contractId: ContractId, completed: boolean): void {
  const step = meta.prologue?.step;
  if (!completed || !step || prologueChapter(meta) !== contractId) return;
  const next = AFTER[step];
  if (next) meta.prologue = { step: next };
}

/** The whole life path at once: the same save as playing the prologue through. */
export function quickStart(path: LifePath): MetaState {
  const meta = beginLifePath(path);
  meta.prologue = { step: 'break' };
  chooseBreak(meta, path.break);
  meta.prologue = { step: 'companion' };
  chooseCompanion(meta, path.companion);
  meta.prologue = { step: 'ship' };
  chooseShip(meta, path.livery, path.repair);
  return meta;
}

/** Has a tutorial hint been shown on this save? */
export function hintSeen(meta: MetaState, key: string): boolean {
  return (meta.seenHints ?? []).includes(key);
}

export function markHintSeen(meta: MetaState, key: string): void {
  if (!hintSeen(meta, key)) (meta.seenHints ??= []).push(key);
}

/** The mirror in the crew quarters: a new name or face for the captain. */
export function updateCaptain(meta: MetaState, patch: { name?: string; appearance?: Appearance }): void {
  const c = meta.captain;
  if (!c) throw new Error('No captain aboard');
  if (patch.name !== undefined) {
    c.name = cleanName(patch.name);
    const member = meta.roster.find((m) => m.id === CAPTAIN_ID);
    if (member) member.name = c.name;
  }
  if (patch.appearance) c.appearance = { ...patch.appearance };
}

// ---------------------------------------------------------------------------
// The first hour aboard
// ---------------------------------------------------------------------------

export type LogItemId = 'points' | 'bar' | 'contract' | 'capture' | 'unlock' | 'implant' | 'module';

export interface LogItem {
  id: LogItemId;
  label: string;
  done: boolean;
}

const starterSkills = new Set(STARTER_SKILLS);

/** Has any contract from the board (not a prologue chapter) been launched? */
function tookContract(meta: MetaState): boolean {
  return Object.entries(meta.contracts).some(([id, r]) => r.attempts > 0 && !getContract(id).prologue);
}

/**
 * The captain's log: first goals for the hours after the prologue. Items tick themselves
 * from the save. Null for saves without a captain or while the prologue runs.
 */
export function captainsLog(meta: MetaState): LogItem[] | null {
  if (!meta.captain || inPrologue(meta)) return null;
  const crew = meta.roster;
  return [
    { id: 'points', label: 'Spend a skill point in the crew quarters', done: crew.some((m) => spentPoints(m) > 0) },
    { id: 'bar', label: 'Put a new skill on someone\'s bar', done: crew.some((m) => barSkills(m.bar).some((id) => !starterSkills.has(id))) },
    { id: 'contract', label: 'Take a contract from the bounty board', done: tookContract(meta) },
    { id: 'capture', label: 'Bring home a new pattern (siphon a carrier, extract alive)', done: meta.known.some((id) => !starterSkills.has(id)) },
    { id: 'unlock', label: 'Unlock a tree node with a pattern, a rune or psi', done: crew.some((m) => m.nodes.some((n) => getNode(n).key !== undefined)) },
    { id: 'implant', label: 'Install an implant in the workshop', done: crew.some((m) => m.implants.length > 0) },
    { id: 'module', label: 'Restore a ship module', done: meta.ship.modules.length > 0 },
  ];
}

/** Rooms of the hub that open as they first matter (captain games only). */
export type SealedRoom = 'archive' | 'hydroponics' | 'modules';

/** Why a room is still sealed, or null once it is open. Saves without a captain have every room open. */
export function sealedRoom(meta: MetaState, room: SealedRoom): string | null {
  if (!meta.captain) return null;
  switch (room) {
    case 'archive':
      // Opens with the first contract: the hunt for patterns starts there.
      return meta.known.some((id) => !starterSkills.has(id)) || tookContract(meta) ? null : 'Opens with your first contract (or your first new pattern): the hunt for skills starts there.';
    case 'hydroponics':
      return meta.ship.plants.length > 0 ? null : 'Opens with your first plant: some contracts pay seeds and cuttings.';
    case 'modules':
      return meta.ship.modules.length > 0 ? null : 'Opens with your first module: some contracts pay salvage that restores a room.';
  }
}

/**
 * The guided first visit after the prologue: the crew quarters first (spend the first
 * points), then the bridge (take a contract). Null once a contract was taken, and for
 * saves without a captain.
 */
export function firstVisit(meta: MetaState): 'crew' | 'board' | null {
  if (!meta.captain || inPrologue(meta) || tookContract(meta)) return null;
  return meta.roster.some((m) => spentPoints(m) > 0) ? 'board' : 'crew';
}
