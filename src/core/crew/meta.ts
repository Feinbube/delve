/**
 * Persistent (between-run) state: the crew roster, their loadouts, and the ship's
 * Skill Archive of captured skills. This is the save file.
 *
 * Progression is horizontal, GW-style: crew stats stay flat; power comes from the
 * breadth of skills in the archive and how well a loadout combines them.
 */
import { DISCIPLINE_DEFS, getSkill, hasSkill, STARTER_SKILLS, STARTING_CREW } from '../content';
import type { CrewId, Discipline, SkillDef, SkillId, SkillSlot, UnitStats } from '../types';

export type LoadoutSlot = Exclude<SkillSlot, 'universal'>;

/** Slot layout of every skill bar: 2 weapon, 1 heal, 3 utility, 1 elite. */
export const SLOT_LAYOUT: Record<LoadoutSlot, number> = { weapon: 2, heal: 1, utility: 3, elite: 1 };
export const LOADOUT_SLOTS: LoadoutSlot[] = ['weapon', 'heal', 'utility', 'elite'];

export type Loadout = Record<LoadoutSlot, (SkillId | null)[]>;

export interface CrewMember {
  id: CrewId;
  name: string;
  discipline: Discipline;
  bio: string;
  loadout: Loadout;
}

export interface MetaStats {
  runs: number;
  extractions: number;
  wipes: number;
  deepestDeck: number;
}

export interface MetaState {
  version: 1;
  roster: CrewMember[];
  /** The ship's Skill Archive: every skill the crew can slot. */
  archive: SkillId[];
  stats: MetaStats;
}

export const MAX_PARTY_SIZE = 5;

export function emptyLoadout(): Loadout {
  return { weapon: [null, null], heal: [null], utility: [null, null, null], elite: [null] };
}

export function crewStats(member: Pick<CrewMember, 'discipline'>): UnitStats {
  return structuredClone(DISCIPLINE_DEFS[member.discipline].stats);
}

/** Can this crew member slot this skill at all (ignoring whether it's been captured)? */
export function canEquip(discipline: Discipline, skill: SkillDef, slot: LoadoutSlot): boolean {
  return skill.slot === slot && (skill.discipline === 'any' || skill.discipline === discipline);
}

/** Skills from the archive this crew member could put in the given slot. */
export function equippableSkills(meta: MetaState, member: CrewMember, slot: LoadoutSlot): SkillDef[] {
  return meta.archive.map(getSkill).filter((s) => canEquip(member.discipline, s, slot));
}

/** Fill empty slots with the first fitting archive skills (used for new crew/new saves). */
export function autoFillLoadout(meta: MetaState, member: CrewMember): Loadout {
  const loadout = structuredClone(member.loadout);
  const used = new Set(loadoutSkills(loadout));
  for (const slot of LOADOUT_SLOTS) {
    const bar = loadout[slot];
    for (let i = 0; i < bar.length; i++) {
      if (bar[i]) continue;
      const pickSkill = equippableSkills(meta, member, slot).find((s) => !used.has(s.id));
      if (pickSkill) {
        bar[i] = pickSkill.id;
        used.add(pickSkill.id);
      }
    }
  }
  return loadout;
}

export function loadoutSkills(loadout: Loadout): SkillId[] {
  return LOADOUT_SLOTS.flatMap((slot) => loadout[slot]).filter((s): s is SkillId => !!s);
}

/** Problems with a loadout (empty = valid). */
export function validateLoadout(meta: MetaState, member: CrewMember, loadout: Loadout = member.loadout): string[] {
  const problems: string[] = [];
  const archive = new Set(meta.archive);
  const seen = new Set<SkillId>();
  for (const slot of LOADOUT_SLOTS) {
    const bar = loadout[slot];
    if (!bar || bar.length !== SLOT_LAYOUT[slot]) {
      problems.push(`${slot}: expected ${SLOT_LAYOUT[slot]} slots`);
      continue;
    }
    for (const id of bar) {
      if (!id) continue;
      if (!hasSkill(id)) {
        problems.push(`${slot}: unknown skill ${id}`);
        continue;
      }
      const skill = getSkill(id);
      if (!archive.has(id)) problems.push(`${skill.name} has not been captured yet`);
      if (!canEquip(member.discipline, skill, slot)) problems.push(`${skill.name} does not fit ${member.name}'s ${slot} slot`);
      if (seen.has(id)) problems.push(`${skill.name} is slotted twice`);
      seen.add(id);
    }
  }
  if (!loadout.weapon?.some(Boolean)) problems.push(`${member.name} needs at least one weapon skill`);
  return problems;
}

export function setSlot(meta: MetaState, crewId: CrewId, slot: LoadoutSlot, index: number, skillId: SkillId | null): void {
  const member = meta.roster.find((c) => c.id === crewId);
  if (!member) throw new Error(`Unknown crew ${crewId}`);
  if (index < 0 || index >= member.loadout[slot].length) throw new Error(`Bad slot index ${index} for ${slot}`);
  if (skillId) {
    // Moving a skill within the bar: clear its old position.
    for (const s of LOADOUT_SLOTS) member.loadout[s] = member.loadout[s].map((id) => (id === skillId ? null : id));
  }
  member.loadout[slot][index] = skillId;
}

export function createNewMeta(): MetaState {
  const meta: MetaState = {
    version: 1,
    roster: STARTING_CREW.map((seed) => ({ ...seed, loadout: emptyLoadout() })),
    archive: [...STARTER_SKILLS],
    stats: { runs: 0, extractions: 0, wipes: 0, deepestDeck: 0 },
  };
  for (const member of meta.roster) member.loadout = autoFillLoadout(meta, member);
  return meta;
}

/** Add newly captured skills to the archive. Returns the ones that were actually new. */
export function archiveSkills(meta: MetaState, skills: SkillId[]): SkillId[] {
  const added: SkillId[] = [];
  for (const id of skills) {
    if (!meta.archive.includes(id)) {
      meta.archive.push(id);
      added.push(id);
    }
  }
  return added;
}
