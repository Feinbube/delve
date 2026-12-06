import type { CrewId, Discipline, SkillId, UnitStats } from '../types';

export interface DisciplineDef {
  id: Discipline;
  name: string;
  role: string;
  glyph: string;
  stats: UnitStats;
}

export const DISCIPLINE_DEFS: Record<Discipline, DisciplineDef> = {
  vanguard: {
    id: 'vanguard',
    name: 'Vanguard',
    role: 'Frontline bruiser. Shields, melee, crowd control.',
    glyph: 'V',
    stats: {
      maxHp: 36,
      maxShield: 10,
      defense: 15,
      speed: 5,
      initiative: 0,
      accuracy: 5,
      power: 3,
      saves: { body: 4, reflex: 0, mind: 1 },
    },
  },
  marksman: {
    id: 'marksman',
    name: 'Marksman',
    role: 'Long-range damage and target marking.',
    glyph: 'M',
    stats: {
      maxHp: 27,
      maxShield: 6,
      defense: 13,
      speed: 6,
      initiative: 3,
      accuracy: 6,
      power: 3,
      saves: { body: 1, reflex: 4, mind: 1 },
    },
  },
  engineer: {
    id: 'engineer',
    name: 'Engineer',
    role: 'Energy weapons, grenades and shield support.',
    glyph: 'E',
    stats: {
      maxHp: 28,
      maxShield: 8,
      defense: 13,
      speed: 6,
      initiative: 1,
      accuracy: 5,
      power: 3,
      saves: { body: 1, reflex: 2, mind: 3 },
    },
  },
  medic: {
    id: 'medic',
    name: 'Medic',
    role: 'Healing, buffs and toxins.',
    glyph: '+',
    stats: {
      maxHp: 28,
      maxShield: 6,
      defense: 13,
      speed: 6,
      initiative: 2,
      accuracy: 5,
      power: 3,
      saves: { body: 2, reflex: 1, mind: 3 },
    },
  },
  psion: {
    id: 'psion',
    name: 'Psion',
    role: 'Psionic damage that ignores shields, teleports and control.',
    glyph: 'Ψ',
    stats: {
      maxHp: 24,
      maxShield: 6,
      defense: 12,
      speed: 6,
      initiative: 2,
      accuracy: 5,
      power: 4,
      saves: { body: 0, reflex: 2, mind: 5 },
    },
  },
};

/**
 * Skills the ship's archive starts with: two weapon skills, a heal and one utility per
 * discipline. Everything else — second/third utilities, every elite, all xeno skills —
 * has to be siphoned from hostiles during delves.
 */
export const STARTER_SKILLS: SkillId[] = [
  'shock_maul',
  'breach_shotgun',
  'adrenal_surge',
  'bulwark',
  'rail_rifle',
  'quickdraw',
  'field_dressing',
  'target_paint',
  'arc_caster',
  'rivet_driver',
  'shield_projector',
  'frag_grenade',
  'needle_pistol',
  'sedative_jab',
  'triage',
  'combat_stim',
  'mind_spike',
  'kinetic_wave',
  'psychic_mending',
  'phase_step',
];

export interface CrewSeed {
  id: CrewId;
  name: string;
  discipline: Discipline;
  bio: string;
}

/** The starting roster: more crew than fit in one delve party (max 5). */
export const STARTING_CREW: CrewSeed[] = [
  { id: 'rook', name: 'Rook Adeyemi', discipline: 'vanguard', bio: 'Ex-dockyard security. Walks into fire so others don\'t have to.' },
  { id: 'dutch', name: 'Dutch Halloran', discipline: 'vanguard', bio: 'Salvage diver with more titanium than bone.' },
  { id: 'sabine', name: 'Sabine Kessler', discipline: 'marksman', bio: 'Former orbital marksman. Counts every round.' },
  { id: 'kaia', name: 'Kaia Moreno', discipline: 'marksman', bio: 'Bounty hunter who took the ship\'s contract for the archive access.' },
  { id: 'taro', name: 'Taro Lindqvist', discipline: 'engineer', bio: 'Keeps the ship flying with tape and spite.' },
  { id: 'mireille', name: 'Mireille Osei', discipline: 'medic', bio: 'Trauma surgeon. Calm in every crisis but her own.' },
  { id: 'vestari', name: "Ves'tari", discipline: 'psion', bio: 'Signal-touched psion who hunts the cult that made her.' },
];
