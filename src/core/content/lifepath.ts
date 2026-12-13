/**
 * The life path (M6): who the captain was before the Magpie. A new game is played as a
 * short prologue: where you were born, what you trained as, the job that went wrong, and
 * the ship you took. Each choice is data here; progression/captain.ts applies them.
 *
 * - Origins give a small trait, a parley tag (some parley options need a captain born
 *   there) and a contact who turns up later.
 * - Careers set the captain's class and pick which version of Chapter 1 is played.
 * - Breaks give a keepsake artifact, a faction it is personal with (its contracts have
 *   extra lines), and pick which version of Chapter 2 is played.
 * - The ship step picks a livery (colours only) and a first repair.
 */
import type { CrewId, Discipline, EnemyFaction, SkillId, StatBonus } from '../types';
import type { ArtifactId } from './artifacts';
import type { ContractId } from './contracts';
import type { PlantId } from './items';

export type OriginId = 'dockside' | 'consortium' | 'choir' | 'frontier' | 'freighter';
export type CareerId = 'marine' | 'tracker' | 'yard' | 'medic' | 'sensitive' | 'handler' | 'morgue';
export type BreakId = 'claim' | 'debt' | 'void' | 'tomb';
export type LiveryId = 'magpie' | 'rust' | 'ice' | 'ember' | 'void';
export type RepairId = 'hydroponics' | 'lockers' | 'scanners';

export interface OriginDef {
  id: OriginId;
  name: string;
  /** One line on the creator card. */
  blurb: string;
  /** How the captain's bio starts. */
  born: string;
  trait: { name: string; description: string; bonus: StatBonus };
  /** Shown as the parley tag: who listens to someone born here. */
  tag: string;
  /** Someone from home who turns up later. */
  contact: string;
}

export interface CareerDef {
  id: CareerId;
  name: string;
  discipline: Discipline;
  blurb: string;
  /** Chapter 1 for this career. */
  chapter: ContractId;
}

export interface BreakDef {
  id: BreakId;
  name: string;
  blurb: string;
  /** The faction it is personal with. */
  faction: EnemyFaction;
  keepsake: ArtifactId;
  /** Where Chapter 2 starts. */
  place: string;
  /** Chapter 2 for this break. */
  chapter: ContractId;
}

export interface LiveryDef {
  id: LiveryId;
  name: string;
  hull: string;
  trim: string;
}

export interface RepairDef {
  id: RepairId;
  name: string;
  description: string;
  /** Hydroponics: a plant for the bay. */
  plant?: PlantId;
  /** Lockers: supplies into the stores. */
  supplies?: Record<SkillId, number>;
  /** Scanners: extra tiles of crew vision until a Sensor Suite is fitted. */
  vision?: number;
}

export const ORIGINS: OriginDef[] = [
  {
    id: 'dockside',
    name: 'Dockside, the Drift',
    blurb: 'Raised in the cargo warrens of the Drift, where everyone owes someone.',
    born: "Born in the Drift's cargo warrens.",
    trait: { name: 'Streetwise', description: '+1 initiative.', bonus: { initiative: 1 } },
    tag: 'Scavengers and dock crews',
    contact: 'Moll',
  },
  {
    id: 'consortium',
    name: 'Consortium habitat',
    blurb: 'A company hab: clean air, good schools, and a contract you signed at nine.',
    born: 'Born in a Consortium habitat.',
    trait: { name: 'Schooled', description: '+1 accuracy.', bonus: { accuracy: 1 } },
    tag: 'Ironmark, corporate security and synthetics',
    contact: 'Consortium Salvage Court',
  },
  {
    id: 'choir',
    name: 'Choir commune',
    blurb: 'You grew up singing the hymn. You left before it started singing back.',
    born: 'Raised in a Choir commune.',
    trait: { name: 'Steady', description: '+1 Mind saves.', bonus: { saves: { mind: 1 } } },
    tag: 'The Choir',
    contact: "Ves'tari",
  },
  {
    id: 'frontier',
    name: 'Frontier colony',
    blurb: 'A dome on a moon nobody names. You learned to fix, hunt and run.',
    born: 'Born on a frontier colony.',
    trait: { name: 'Hardy', description: '+3 max HP.', bonus: { maxHp: 3 } },
    tag: 'Xeno packs that have not made up their minds, and colonists',
    contact: 'Hydroponics Guild',
  },
  {
    id: 'freighter',
    name: 'Freighter-born',
    blurb: 'Born between ports on a long-haul freighter. Gravity is a suggestion.',
    born: 'Born aboard a long-haul freighter.',
    trait: { name: 'Void legs', description: '+1 Reflex saves.', bonus: { saves: { reflex: 1 } } },
    tag: 'Free Traders, pilots and the Lane Authority',
    contact: 'Free Traders',
  },
];

export const CAREERS: CareerDef[] = [
  { id: 'marine', name: 'Belt Militia marine', discipline: 'vanguard', blurb: 'Boarding actions and holding doors.', chapter: 'last_job_marine' },
  { id: 'tracker', name: 'Bounty tracker', discipline: 'marksman', blurb: 'Patient work from high ground.', chapter: 'last_job_tracker' },
  { id: 'yard', name: 'Yard engineer', discipline: 'engineer', blurb: 'Ships, drones and things that go bang.', chapter: 'last_job_yard' },
  { id: 'medic', name: 'Clinic medic', discipline: 'medic', blurb: 'Keeping people alive in places that would rather they died.', chapter: 'last_job_medic' },
  { id: 'sensitive', name: 'Psi-sensitive', discipline: 'psion', blurb: 'You hear minds. Some of them hear you back.', chapter: 'last_job_sensitive' },
  { id: 'handler', name: 'Xeno-handler', discipline: 'biomancer', blurb: 'Gene farm pens, splice beasts and a wolf that answers to you alone.', chapter: 'last_job_handler' },
  { id: 'morgue', name: 'Morgue technician', discipline: 'necrotech', blurb: 'You wire dead nerves for research. Once, the research walked.', chapter: 'last_job_morgue' },
];

export const BREAKS: BreakDef[] = [
  {
    id: 'claim',
    name: 'Claim-jumped',
    blurb: 'Ironmark took the wreck you found, and took you with it.',
    faction: 'ironmark',
    keepsake: 'claim_marker',
    place: 'an Ironmark brig',
    chapter: 'getting_out_claim',
  },
  {
    id: 'debt',
    name: 'The clan debt',
    blurb: 'A scav clan bought your debt. They want it paid in blood or years.',
    faction: 'scavengers',
    keepsake: 'debt_ledger',
    place: 'a scav clan pen',
    chapter: 'getting_out_debt',
  },
  {
    id: 'void',
    name: 'The void job',
    blurb: 'A salvage run to a ship that should not have been there. The Hollow were aboard.',
    faction: 'hollow',
    keepsake: 'void_scar',
    place: 'a Hollow hulk',
    chapter: 'getting_out_void',
  },
  {
    id: 'tomb',
    name: 'The tomb',
    blurb: 'You opened a door in a Lattice tomb. The tomb closed behind you.',
    faction: 'lattice',
    keepsake: 'tomb_glass',
    place: 'a Lattice crystal hall',
    chapter: 'getting_out_tomb',
  },
];

/** The two who share the cell at the start of Chapter 2: one goes with you, one is taken. */
export const COMPANIONS: CrewId[] = ['rook', 'sabine'];

export const LIVERIES: LiveryDef[] = [
  { id: 'magpie', name: 'Magpie black', hull: '#3a4458', trim: '#ffd24a' },
  { id: 'rust', name: 'Salvage rust', hull: '#6a4030', trim: '#e0b070' },
  { id: 'ice', name: 'Lane white', hull: '#9aa8bc', trim: '#3a8ad0' },
  { id: 'ember', name: 'Ember red', hull: '#6a2a2a', trim: '#ff9a3a' },
  { id: 'void', name: 'Void violet', hull: '#3a2a5a', trim: '#c07cff' },
];

export const REPAIRS: RepairDef[] = [
  { id: 'hydroponics', name: 'Hydroponics bay', description: 'Get the grow lights on. A patch fern takes root: +1 med-gel on every contract.', plant: 'patch_fern' },
  { id: 'lockers', name: 'Supply lockers', description: 'Force the jammed lockers: +2 hand grenades and +2 stim shots in the stores.', supplies: { hand_grenade: 2, stim_shot: 2 } },
  { id: 'scanners', name: 'Scanners', description: 'Patch the old scanner array: the crew see 1 tile further until a Sensor Suite is fitted.', vision: 1 },
];

/** Chapter 3: the same for everyone. */
export const CLAIM_CHAPTER: ContractId = 'claiming_the_magpie';

/**
 * The prologue as steps. Chapters are played as contracts; the others are scenes with a
 * choice. 'done' is the ship hub.
 */
export type PrologueStep = 'last_job' | 'break' | 'getting_out' | 'companion' | 'claiming' | 'ship' | 'done';
export const PROLOGUE_STEPS: PrologueStep[] = ['last_job', 'break', 'getting_out', 'companion', 'claiming', 'ship', 'done'];

/** Everyone aboard has this much XP when the prologue ends (level 2). */
export const PROLOGUE_XP = 150;

/** A spoken line in a scene. 'captain' is the player's captain. */
export interface SceneLine {
  speaker: string;
  line: string;
}

/** Lines before each step (scenes) or each chapter (the chapter card). */
export const SCENES: Record<Exclude<PrologueStep, 'done'>, { title: string; lines: SceneLine[] }> = {
  last_job: {
    title: 'Chapter 1: The last job',
    lines: [{ speaker: 'captain', line: 'One more shift. Then the money, then out.' }],
  },
  break: {
    title: 'The break',
    lines: [
      { speaker: 'captain', line: 'The job paid. For a while that was enough.' },
      { speaker: 'captain', line: 'Then it all went wrong in one afternoon.' },
    ],
  },
  getting_out: {
    title: 'Chapter 2: Getting out',
    lines: [
      { speaker: 'Rook', line: 'You awake? Good. I\'m Rook. That\'s Sabine. We were hoping you\'d be the one with a plan.' },
      { speaker: 'Sabine', line: 'The lock on this cell is older than I am. Let\'s go.' },
    ],
  },
  companion: {
    title: 'Room for two',
    lines: [
      { speaker: 'Sabine', line: 'The shuttle seats two. Somebody stays and holds the door.' },
      { speaker: 'Rook', line: 'Then pick, captain. Quickly. We\'ll argue about it later.' },
    ],
  },
  claiming: {
    title: 'Chapter 3: Claiming the Magpie',
    lines: [
      { speaker: 'captain', line: 'A salvage hauler, adrift and dark. Reactor dead, scavs aboard. Registry says: Magpie.' },
      { speaker: 'captain', line: 'If we can restart her, she\'s ours.' },
    ],
  },
  ship: {
    title: 'The Magpie',
    lines: [
      { speaker: 'captain', line: 'Reactor\'s humming. The lights came on one deck at a time.' },
      { speaker: 'captain', line: 'There\'s enough spare power for one more system. And enough paint for the hull.' },
    ],
  },
};
