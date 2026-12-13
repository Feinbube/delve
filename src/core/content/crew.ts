import type { CrewId, Discipline, UnitStats } from '../types';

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
  biomancer: {
    id: 'biomancer',
    name: 'Biomancer',
    role: 'Grows and commands beasts. A bonded pet, pack commands, tangling growth.',
    glyph: '♣',
    stats: {
      maxHp: 30,
      maxShield: 4,
      defense: 13,
      speed: 6,
      initiative: 2,
      accuracy: 5,
      power: 3,
      saves: { body: 3, reflex: 1, mind: 2 },
    },
  },
  necrotech: {
    id: 'necrotech',
    name: 'Necrotech',
    role: 'Raises the fallen to fight for you. Corpse bursts, minion sacrifice, life drain.',
    glyph: '☠',
    stats: {
      maxHp: 26,
      maxShield: 6,
      defense: 12,
      speed: 6,
      initiative: 1,
      accuracy: 5,
      power: 4,
      saves: { body: 2, reflex: 0, mind: 4 },
    },
  },
};

export interface CrewSeed {
  id: CrewId;
  name: string;
  discipline: Discipline;
  bio: string;
}

/** Everyone who can serve on the Magpie. Most join through rescue contracts. */
export const CREW: CrewSeed[] = [
  { id: 'rook', name: 'Rook Adeyemi', discipline: 'vanguard', bio: 'Ex-dockyard security. Walks into fire so others don\'t have to.' },
  { id: 'sabine', name: 'Sabine Kessler', discipline: 'marksman', bio: 'Former orbital marksman. Counts every round.' },
  { id: 'taro', name: 'Taro Lindqvist', discipline: 'engineer', bio: 'Keeps ships flying with tape and spite. Stranded when his last crew ran.' },
  { id: 'mireille', name: 'Mireille Osei', discipline: 'medic', bio: 'Trauma surgeon. Calm in every crisis but her own.' },
  { id: 'vestari', name: "Ves'tari", discipline: 'psion', bio: 'Signal-touched psion who hunts the cult that made her.' },
  { id: 'kaia', name: 'Kaia Moreno', discipline: 'marksman', bio: 'Bounty hunter who owes the wrong people.' },
  { id: 'dutch', name: 'Dutch Halloran', discipline: 'vanguard', bio: 'Salvage diver with more titanium than bone.' },
  { id: 'wren', name: 'Wren Achterberg', discipline: 'marksman', bio: 'Prison-ship sharpshooter. Never says what she was in for.' },
  { id: 'juno', name: 'Juno Strand', discipline: 'engineer', bio: 'Demolitions tech who sealed herself in a fuse vault when the walkers woke.' },
  { id: 'oren', name: 'Oren Haskell', discipline: 'medic', bio: 'Field medic, struck off for treating the wrong side. Still treats everyone.' },
  { id: 'brann', name: 'Brann Okafor', discipline: 'vanguard', bio: 'Breach-team sergeant, the last of his squad. Hits doors and foes the same way.' },
  { id: 'sable', name: 'Sable', discipline: 'psion', bio: 'Choir defector who still hears the hymn at night, and answers it with violence.' },
  { id: 'hal', name: 'Hal Brask', discipline: 'engineer', bio: 'Ironmark combat engineer, jailed for refusing to breach a hab with families inside. Knows every Company trick.' },
  { id: 'tamsin', name: 'Tamsin Vael', discipline: 'biomancer', bio: 'Xeno-handler from a frontier gene farm. Raised a splice wolf from a vat and never learned to trust people half as much.' },
  { id: 'corvin', name: 'Corvin Hask', discipline: 'necrotech', bio: 'Morgue technician who wired the dead to walk when the morgue was overrun. The board revoked his licence; the survivors did not complain.' },
  { id: 'isolde', name: 'Isolde Rhee', discipline: 'medic', bio: 'Xenoarchaeologist and field surgeon. Went into the Lattice tombs after a drone and came out reading their walls.' },
];

/** The crew the Magpie starts with. */
export const STARTING_ROSTER: CrewId[] = ['rook', 'sabine'];
