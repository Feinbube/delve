/**
 * Supplies: grenades, stims and other one-use items. Each is a skill (slot 'item') like any
 * other, so crew and hostiles use the same rules; what makes it an item is that the unit
 * carries it with charges (`CombatUnit.charges`) instead of a cooldown. Crew carry them on
 * a belt filled from the ship's stores at launch; some hostiles carry a few of their own.
 */
import { MELEE } from '../geometry';
import type { Discipline, SkillDef, SkillId } from '../types';

const item = (d: Omit<SkillDef, 'slot' | 'discipline' | 'cooldown' | 'capturable' | 'tags'>): SkillDef => ({
  slot: 'item',
  discipline: 'any',
  cooldown: 0,
  capturable: false,
  tags: ['item'],
  ...d,
});

const blast = { kind: 'tile', area: { shape: 'circle', radius: MELEE } } as const;

export const SUPPLY_SKILLS: SkillDef[] = [
  item({
    id: 'hand_grenade',
    name: 'Hand Grenade',
    description: 'Item. 3x3 blast, 2d6 kinetic (Reflex half).',
    cost: 'action',
    range: 6,
    targeting: blast,
    resolution: { kind: 'save', save: 'reflex', onSave: 'half' },
    effects: [{ type: 'damage', dice: '2d6', damageType: 'kinetic' }],
  }),
  item({
    id: 'stun_grenade',
    name: 'Stun Grenade',
    description: 'Item, bonus action. 3x3: Dazed for 2 turns (Reflex negates).',
    cost: 'bonus',
    range: 6,
    targeting: blast,
    resolution: { kind: 'save', save: 'reflex', onSave: 'negate' },
    effects: [{ type: 'applyStatus', status: 'dazed', duration: 2 }],
  }),
  item({
    id: 'emp_grenade',
    name: 'EMP Grenade',
    description: 'Item. 3x3 blast, 1d6 energy, +2d6 against shields (Reflex half).',
    cost: 'action',
    range: 6,
    targeting: blast,
    resolution: { kind: 'save', save: 'reflex', onSave: 'half' },
    effects: [{ type: 'damage', dice: '1d6', damageType: 'energy', bonus: { when: 'shielded', dice: '2d6' } }],
  }),
  item({
    id: 'stim_shot',
    name: 'Stim Shot',
    description: 'Item, bonus action. You or an adjacent ally heals 2d6 and is Hasted for 1 turn.',
    cost: 'bonus',
    range: MELEE,
    targeting: { kind: 'unit', who: 'ally' },
    resolution: { kind: 'auto' },
    effects: [
      { type: 'heal', dice: '2d6' },
      { type: 'applyStatus', status: 'hasted', duration: 1 },
    ],
  }),
  item({
    id: 'smoke_bomb',
    name: 'Smoke Bomb',
    description: 'Item, bonus action. Smoke on a 3x3 area for 3 rounds: it blocks sight.',
    cost: 'bonus',
    range: 6,
    targeting: blast,
    resolution: { kind: 'auto' },
    effects: [{ type: 'createSurface', surface: 'smoke', duration: 3 }],
  }),
  item({
    id: 'shield_cell',
    name: 'Shield Cell',
    description: 'Item, bonus action. You gain a 2d6 shield.',
    cost: 'bonus',
    range: 0,
    targeting: { kind: 'self' },
    resolution: { kind: 'auto' },
    effects: [{ type: 'shield', dice: '2d6' }],
  }),
];

export const SUPPLY_IDS: SkillId[] = SUPPLY_SKILLS.map((s) => s.id);

/** Item kinds a crew member carries, and charges of each taken from the stores at launch. */
export const BELT_SLOTS = 2;
export const BELT_CHARGES = 2;

/** A new ship's stores. */
export const STARTING_SUPPLIES: Record<SkillId, number> = { hand_grenade: 4, stim_shot: 4, stun_grenade: 2, smoke_bomb: 2 };

/** What the quartermaster restocks after every extraction. */
export const RESTOCK: Record<SkillId, number> = { hand_grenade: 1, stim_shot: 1 };

/** What each class packs until you change it. */
export const DEFAULT_BELTS: Record<Discipline, SkillId[]> = {
  vanguard: ['stim_shot', 'hand_grenade'],
  marksman: ['hand_grenade', 'stun_grenade'],
  engineer: ['hand_grenade', 'smoke_bomb'],
  medic: ['stim_shot', 'smoke_bomb'],
  psion: ['stun_grenade', 'stim_shot'],
  biomancer: ['stim_shot', 'smoke_bomb'],
  necrotech: ['stun_grenade', 'stim_shot'],
};
