import type { Discipline, SkillId, StatBonus } from '../types';

/**
 * Paths: at level PATH_LEVEL every crew member picks one of two for their class, for good
 * (a respec lets them pick again). Each path is a build direction: a stat package and a
 * skill they learn on the spot, no pattern needed.
 */
export const PATH_LEVEL = 4;

export interface PathDef {
  id: string;
  name: string;
  description: string;
  bonus: StatBonus;
  skill: SkillId;
}

export const PATHS: Record<Discipline, [PathDef, PathDef]> = {
  vanguard: [
    { id: 'juggernaut', name: 'Juggernaut', description: 'Soak it up: +8 max HP and +1 Defense. Learns Stand Fast.', bonus: { maxHp: 8, defense: 1 }, skill: 'stand_fast' },
    { id: 'breaker', name: 'Breaker', description: 'Hit first and hardest: +1 power and +1 speed. Learns Cleave.', bonus: { power: 1, speed: 1 }, skill: 'cleave' },
  ],
  marksman: [
    { id: 'sharpshooter', name: 'Sharpshooter', description: 'One shot, one kill: +1 accuracy and +1 power. Learns AP Round.', bonus: { accuracy: 1, power: 1 }, skill: 'ap_round' },
    { id: 'skirmisher', name: 'Skirmisher', description: 'Never where they aim: +1 speed, +1 Defense and +4 max HP. Learns Tactical Retreat.', bonus: { speed: 1, defense: 1, maxHp: 4 }, skill: 'tactical_retreat' },
  ],
  engineer: [
    { id: 'demolitionist', name: 'Demolitionist', description: 'More boom: +1 power and +4 max HP. Learns Cluster Bomb.', bonus: { power: 1, maxHp: 4 }, skill: 'cluster_bomb' },
    { id: 'technician', name: 'Technician', description: 'Shields and current: +6 shield and +1 Defense. Learns Chain Lightning.', bonus: { maxShield: 6, defense: 1 }, skill: 'chain_lightning' },
  ],
  medic: [
    { id: 'surgeon', name: 'Surgeon', description: 'Nobody dies today: +1 power and +2 Mind saves. Learns Trauma Injector.', bonus: { power: 1, saves: { mind: 2 } }, skill: 'trauma_injector' },
    { id: 'chemist', name: 'Chemist', description: 'Poison is a kind of medicine: +1 accuracy and +4 max HP. Learns Toxin Dart.', bonus: { accuracy: 1, maxHp: 4 }, skill: 'toxin_dart' },
  ],
  psion: [
    { id: 'mindbreaker', name: 'Mindbreaker', description: 'Turn minds inside out: +1 power and +1 accuracy. Learns Psychic Lash.', bonus: { power: 1, accuracy: 1 }, skill: 'psychic_lash' },
    { id: 'warper', name: 'Warper', description: 'Bend the room: +1 speed, +1 Defense and +4 shield. Learns Displacement.', bonus: { speed: 1, defense: 1, maxShield: 4 }, skill: 'displacement' },
  ],
  biomancer: [
    { id: 'packleader', name: 'Packleader', description: 'Fight through the pack: +1 power and +2 initiative. Learns Rallying Howl.', bonus: { power: 1, initiative: 2 }, skill: 'rallying_howl' },
    { id: 'shapeshifter', name: 'Shapeshifter', description: 'Become the beast: +6 max HP and +1 speed. Learns Feral Graft.', bonus: { maxHp: 6, speed: 1 }, skill: 'feral_form' },
  ],
  necrotech: [
    { id: 'gravelord', name: 'Gravelord', description: 'Command the dead: +1 power and +2 Mind saves. Learns Dark Frenzy.', bonus: { power: 1, saves: { mind: 2 } }, skill: 'dark_frenzy' },
    { id: 'bloodletter', name: 'Bloodletter', description: 'Live off the living: +5 max HP and +1 accuracy. Learns Life Leech.', bonus: { maxHp: 5, accuracy: 1 }, skill: 'life_leech' },
  ],
};

export const pathOf = (discipline: Discipline, id: string | undefined): PathDef | null => (id ? PATHS[discipline].find((p) => p.id === id) ?? null : null);
