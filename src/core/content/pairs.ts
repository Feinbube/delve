import { MELEE } from '../geometry';
import type { DamageBonus, DamageType, Discipline, EffectDef, ResolutionDef, SaveKind, SkillDef, SkillId, StatusId } from '../types';

/**
 * Pair techniques: multiclassing's reward. Every pairing of two classes (primary and
 * secondary, in either order) teaches one technique that neither class knows alone. A crew
 * member learns it the moment they take the secondary class, and loses it when they drop
 * it. No foe carries them, so the only way to collect all 21 is to try the pairings.
 */

type Spec = Omit<SkillDef, 'cost' | 'cooldown' | 'capturable' | 'tags' | 'range' | 'discipline'> &
  Partial<Pick<SkillDef, 'cost' | 'cooldown' | 'tags' | 'range'>>;

const skill = (d: Spec): SkillDef => ({ cost: 'action', cooldown: 2, range: 0, ...d, discipline: 'any', capturable: false, tags: ['pair', ...(d.tags ?? [])] });
const attack: ResolutionDef = { kind: 'attack' };
const save = (kind: SaveKind, onSave: 'half' | 'negate' = 'half'): ResolutionDef => ({ kind: 'save', save: kind, onSave });
const auto: ResolutionDef = { kind: 'auto' };
const dmg = (dice: string, damageType: DamageType, extra: { scaling?: boolean; bonus?: DamageBonus; drain?: number } = {}): EffectDef => ({ type: 'damage', dice, damageType, ...extra });
const scaled = (dice: string, damageType: DamageType, extra: { bonus?: DamageBonus; drain?: number } = {}): EffectDef => dmg(dice, damageType, { scaling: true, ...extra });
const status = (id: StatusId, duration: number): EffectDef => ({ type: 'applyStatus', status: id, duration });
const heal = (dice: string): EffectDef => ({ type: 'heal', dice, scaling: true });
const foe = { kind: 'unit', who: 'enemy' } as const;
const ally = { kind: 'unit', who: 'ally' } as const;

export interface PairDef {
  classes: [Discipline, Discipline];
  /** A title for the pairing ("Vanguard/Medic: Battle Surgeon"). */
  title: string;
  skill: SkillId;
}

export const PAIR_SKILLS: SkillDef[] = [
  skill({
    id: 'pin_and_pound',
    name: 'Pin and Pound',
    description: 'Pair technique. Range 4: 1d8 + power kinetic and Rooted 1 turn. The next kinetic hit Nails it Down.',
    slot: 'utility',
    range: 4,
    targeting: foe,
    resolution: attack,
    effects: [scaled('1d8', 'kinetic'), status('rooted', 1)],
    tags: ['ranged', 'control'],
  }),
  skill({
    id: 'breach_charge',
    name: 'Breach Charge',
    description: 'Pair technique. Melee: a shaped charge on the shield arm. 2d6 + power thermal and the foe is knocked 2 tiles back.',
    slot: 'utility',
    range: MELEE,
    targeting: foe,
    resolution: attack,
    effects: [scaled('2d6', 'thermal'), { type: 'push', distance: 2 }],
    tags: ['melee'],
  }),
  skill({
    id: 'battle_triage',
    name: 'Battle Triage',
    description: 'Pair technique. Bonus action, melee: patch up an adjacent ally (or you) for 1d8 + power and Fortify them 1 turn (+2 Defense).',
    slot: 'heal',
    cost: 'bonus',
    range: MELEE,
    targeting: ally,
    resolution: auto,
    effects: [heal('1d8'), status('fortified', 1)],
    tags: ['heal'],
  }),
  skill({
    id: 'kinetic_slam',
    name: 'Kinetic Slam',
    description: 'Pair technique. Melee: a blow with a mind behind it. 2d6 + power psionic (ignores shields) and the foe is pushed 2 tiles.',
    slot: 'utility',
    range: MELEE,
    targeting: foe,
    resolution: attack,
    effects: [scaled('2d6', 'psionic'), { type: 'push', distance: 2 }],
    tags: ['melee'],
  }),
  skill({
    id: 'mauling_charge',
    name: 'Mauling Charge',
    description: 'Pair technique. Melee: grab and maul. 1d10 + power kinetic, Rooted 1 turn and Bleeding 2 turns.',
    slot: 'utility',
    range: MELEE,
    targeting: foe,
    resolution: attack,
    effects: [scaled('1d10', 'kinetic'), status('rooted', 1), status('bleeding', 2)],
    tags: ['melee', 'control'],
  }),
  skill({
    id: 'blood_oath',
    name: 'Blood Oath',
    description: 'Pair technique. Melee: 2d6 + power toxic (ignores shields); you heal half the HP damage dealt.',
    slot: 'utility',
    range: MELEE,
    targeting: foe,
    resolution: attack,
    effects: [scaled('2d6', 'toxic', { drain: 0.5 })],
    tags: ['melee'],
  }),
  skill({
    id: 'smart_round',
    name: 'Smart Round',
    description: 'Pair technique. Range 10: a self-guiding round. 2d6 + power energy (double against shields), +2 to hit, and Shocked 1 turn.',
    slot: 'utility',
    range: 10,
    targeting: foe,
    resolution: { kind: 'attack', accuracy: 2 },
    effects: [scaled('2d6', 'energy'), status('shocked', 1)],
    tags: ['ranged'],
  }),
  skill({
    id: 'tranq_shot',
    name: 'Tranquilliser Shot',
    description: 'Pair technique. Range 8: 1d6 toxic and Dazed 2 turns (its attacks roll twice and keep the worst).',
    slot: 'utility',
    range: 8,
    targeting: foe,
    resolution: attack,
    effects: [dmg('1d6', 'toxic'), status('dazed', 2)],
    tags: ['ranged', 'control'],
  }),
  skill({
    id: 'mindsight_shot',
    name: 'Mindsight Shot',
    description: 'Pair technique. Range 10: aim at the mind, not the body. 1d10 + power psionic (ignores shields), +3 to hit.',
    slot: 'utility',
    range: 10,
    targeting: foe,
    resolution: { kind: 'attack', accuracy: 3 },
    effects: [scaled('1d10', 'psionic')],
    tags: ['ranged'],
  }),
  skill({
    id: 'hunting_party',
    name: 'Hunting Party',
    description: 'Pair technique. Bonus action, range 10: Mark a foe 2 turns (-2 Defense), then every summon of yours that can reach it strikes it at once.',
    slot: 'utility',
    cost: 'bonus',
    cooldown: 3,
    range: 10,
    targeting: foe,
    resolution: auto,
    effects: [status('marked', 2), { type: 'command' }],
    tags: ['command'],
  }),
  skill({
    id: 'rot_round',
    name: 'Rot Round',
    description: 'Pair technique. Range 8: 1d8 + power toxic (ignores shields) and Poisoned 2 turns.',
    slot: 'utility',
    range: 8,
    targeting: foe,
    resolution: attack,
    effects: [scaled('1d8', 'toxic'), status('poisoned', 2)],
    tags: ['ranged', 'toxin'],
  }),
  skill({
    id: 'field_hospital',
    name: 'Field Hospital',
    description: 'Pair technique. Range 4, 3x3: allies in the area heal 1d6 + power and gain 1d6 shield.',
    slot: 'heal',
    cooldown: 3,
    range: 4,
    targeting: { kind: 'tile', area: { shape: 'circle', radius: MELEE } },
    affects: 'allies',
    resolution: auto,
    effects: [heal('1d6'), { type: 'shield', dice: '1d6' }],
    tags: ['heal', 'area'],
  }),
  skill({
    id: 'psi_amplifier',
    name: 'Psi Amplifier',
    description: 'Pair technique. Range 6, 3x3: a coil that hums in the skull. 2d6 energy and Dazed 1 turn (Mind half, not dazed).',
    slot: 'utility',
    cooldown: 3,
    range: 6,
    targeting: { kind: 'tile', area: { shape: 'circle', radius: MELEE } },
    resolution: save('mind'),
    effects: [dmg('2d6', 'energy'), status('dazed', 1)],
    tags: ['area', 'control'],
  }),
  skill({
    id: 'bio_bomb',
    name: 'Bio-Bomb',
    description: 'Pair technique. Range 6, 3x3: a seed charge. 2d6 kinetic (Reflex half) and Overgrowth for 3 turns.',
    slot: 'utility',
    cooldown: 3,
    range: 6,
    targeting: { kind: 'tile', area: { shape: 'circle', radius: MELEE } },
    resolution: save('reflex'),
    effects: [dmg('2d6', 'kinetic'), { type: 'createSurface', surface: 'overgrowth', duration: 3 }],
    tags: ['area', 'surface'],
  }),
  skill({
    id: 'galvanic_raise',
    name: 'Galvanic Raise',
    description: 'Pair technique. Bonus action, range 6: jolt a corpse back up on your side for 2 turns (half HP, own skills). One at a time.',
    slot: 'utility',
    cost: 'bonus',
    cooldown: 3,
    range: 6,
    targeting: { kind: 'tile', corpse: true },
    resolution: auto,
    effects: [{ type: 'raise', duration: 2, limit: 1 }],
    tags: ['summon', 'undead'],
  }),
  skill({
    id: 'soothing_mind',
    name: 'Soothing Mind',
    description: 'Pair technique. Range 6: an ally (or you) heals 2d6 + power and every debuff on them ends.',
    slot: 'heal',
    cooldown: 3,
    range: 6,
    targeting: ally,
    resolution: auto,
    effects: [heal('2d6'), { type: 'cleanse' }],
    tags: ['heal'],
  }),
  skill({
    id: 'verdant_bloom',
    name: 'Verdant Bloom',
    description: 'Pair technique. You and allies within 2 (summons too) heal 1d8 + power and Regenerate 2 turns.',
    slot: 'heal',
    cooldown: 3,
    targeting: { kind: 'self', area: { shape: 'circle', radius: 2 } },
    affects: 'allies',
    resolution: auto,
    effects: [heal('1d8'), status('regenerating', 2)],
    tags: ['heal', 'area'],
  }),
  skill({
    id: 'plague_doctor',
    name: 'Plague Doctor',
    description: 'Pair technique. Range 6: Poisoned 2 turns and Weakened 2 turns (Body negates). Toxic damage on a Weakened foe sets off Rot.',
    slot: 'utility',
    range: 6,
    targeting: foe,
    resolution: save('body', 'negate'),
    effects: [status('poisoned', 2), status('weakened', 2)],
    tags: ['ranged', 'control'],
  }),
  skill({
    id: 'mind_meld',
    name: 'Mind Meld',
    description: 'Pair technique. Bonus action, range 6: share your will with an ally (a summon too): Empowered 2 turns (+2 power) and Hasted 1 turn.',
    slot: 'utility',
    cost: 'bonus',
    cooldown: 3,
    range: 6,
    targeting: ally,
    resolution: auto,
    effects: [status('empowered', 2), status('hasted', 1)],
    tags: ['buff', 'command'],
  }),
  skill({
    id: 'soul_rend',
    name: 'Soul Rend',
    description: 'Pair technique. Range 6: 2d8 + power psionic (ignores shields), +2d6 against a foe below half HP.',
    slot: 'utility',
    cooldown: 3,
    range: 6,
    targeting: foe,
    resolution: attack,
    effects: [scaled('2d8', 'psionic', { bonus: { when: 'wounded', dice: '2d6' } })],
    tags: ['ranged', 'finisher'],
  }),
  skill({
    id: 'rot_and_bloom',
    name: 'Rot and Bloom',
    description: 'Pair technique. Range 5: a corpse breaks down into new growth. Allies within 1 tile of it heal 2d6 + power, and the body is used up.',
    slot: 'heal',
    cooldown: 3,
    range: 5,
    targeting: { kind: 'tile', area: { shape: 'circle', radius: MELEE }, corpse: true },
    affects: 'allies',
    resolution: auto,
    effects: [{ type: 'consumeCorpse' }, heal('2d6'), { type: 'createSurface', surface: 'overgrowth', duration: 2 }],
    tags: ['heal', 'area', 'undead'],
  }),
];

export const PAIRS: PairDef[] = [
  { classes: ['vanguard', 'marksman'], title: 'Shock Trooper', skill: 'pin_and_pound' },
  { classes: ['vanguard', 'engineer'], title: 'Sapper', skill: 'breach_charge' },
  { classes: ['vanguard', 'medic'], title: 'Battle Surgeon', skill: 'battle_triage' },
  { classes: ['vanguard', 'psion'], title: 'Mind Knight', skill: 'kinetic_slam' },
  { classes: ['vanguard', 'biomancer'], title: 'Beast Knight', skill: 'mauling_charge' },
  { classes: ['vanguard', 'necrotech'], title: 'Death Knight', skill: 'blood_oath' },
  { classes: ['marksman', 'engineer'], title: 'Gunsmith', skill: 'smart_round' },
  { classes: ['marksman', 'medic'], title: 'Tranquilliser', skill: 'tranq_shot' },
  { classes: ['marksman', 'psion'], title: 'Seer Sniper', skill: 'mindsight_shot' },
  { classes: ['marksman', 'biomancer'], title: 'Huntmaster', skill: 'hunting_party' },
  { classes: ['marksman', 'necrotech'], title: 'Plague Hunter', skill: 'rot_round' },
  { classes: ['engineer', 'medic'], title: 'Field Engineer', skill: 'field_hospital' },
  { classes: ['engineer', 'psion'], title: 'Technomancer', skill: 'psi_amplifier' },
  { classes: ['engineer', 'biomancer'], title: 'Gene Smith', skill: 'bio_bomb' },
  { classes: ['engineer', 'necrotech'], title: 'Galvanist', skill: 'galvanic_raise' },
  { classes: ['medic', 'psion'], title: 'Mind Healer', skill: 'soothing_mind' },
  { classes: ['medic', 'biomancer'], title: 'Grower', skill: 'verdant_bloom' },
  { classes: ['medic', 'necrotech'], title: 'Plague Doctor', skill: 'plague_doctor' },
  { classes: ['psion', 'biomancer'], title: 'Beast Mind', skill: 'mind_meld' },
  { classes: ['psion', 'necrotech'], title: 'Soul Reaper', skill: 'soul_rend' },
  { classes: ['biomancer', 'necrotech'], title: 'Rot Warden', skill: 'rot_and_bloom' },
];

/** The pairing of two classes (either order), or null for a single class. */
export function pairOf(a: Discipline, b: Discipline | null | undefined): PairDef | null {
  if (!b || a === b) return null;
  return PAIRS.find((p) => (p.classes[0] === a && p.classes[1] === b) || (p.classes[0] === b && p.classes[1] === a)) ?? null;
}
