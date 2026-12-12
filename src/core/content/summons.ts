import type { SkillDef, SummonDef, UnitStats } from '../types';

/**
 * Summons: units that only exist while a skill keeps them on the field. Crew and hostiles
 * call them with the same skills (a captured Spawn Brood gives the crew skitterlings).
 *
 * Rules (combat/resolve.ts#summonUnits):
 * - A summon fights on its caster's side, acts right after the caster in the order and is
 *   run by the AI. It lasts `duration` of its own turns.
 * - It collapses when its caster goes down, and casting the skill again replaces the pack.
 * - It never counts for victory or defeat, carries nothing to siphon and gives no XP.
 * - Companions (pets, drones, minions) are summons that stay the whole fight: a unit with a
 *   companion skill on its bar starts every fight with one beside it (combat/engine.ts).
 */

/** A companion's duration: longer than any fight, so it stays until the fight ends. */
export const WHOLE_FIGHT = 99;

function stats(s: Partial<UnitStats> & Pick<UnitStats, 'maxHp' | 'defense'>): UnitStats {
  return { maxShield: 0, speed: 5, initiative: 1, accuracy: 3, power: 1, saves: { body: 0, reflex: 0, mind: 0 }, ...s };
}

const MACHINE = { toxic: 'immune', psionic: 'immune', energy: 'vulnerable' } as const;

export const SUMMONS: SummonDef[] = [
  {
    id: 'autoturret',
    name: 'Auto-Turret',
    glyph: 'T',
    description: 'Bolted-down twin carbine. Does not move; shoots twice a turn.',
    threat: 3,
    stats: stats({ maxHp: 12, maxShield: 6, defense: 14, speed: 0, initiative: 2, accuracy: 4, saves: { body: 2, reflex: -2, mind: 5 }, affinities: MACHINE }),
    skills: ['burst_carbine'],
  },
  {
    id: 'combat_drone',
    name: 'Combat Drone',
    glyph: 'd',
    description: 'Hovering arc emitter that harasses from range.',
    threat: 2,
    stats: stats({ maxHp: 8, defense: 14, speed: 6, initiative: 3, accuracy: 4, saves: { body: 0, reflex: 3, mind: 5 }, affinities: MACHINE }),
    skills: ['arc_caster'],
  },
  {
    id: 'medi_drone',
    name: 'Medi-Drone',
    glyph: 'm',
    description: 'Hovering nanite pump: patches up and shields its side.',
    threat: 2,
    stats: stats({ maxHp: 8, defense: 13, speed: 6, initiative: 2, saves: { body: 0, reflex: 3, mind: 5 }, affinities: MACHINE }),
    skills: ['repair_swarm'],
  },
  {
    id: 'skitterling',
    name: 'Skitterling',
    glyph: 's',
    description: 'Fresh-hatched brood. Fast, frail, all claws.',
    threat: 1,
    stats: stats({ maxHp: 6, defense: 12, speed: 6, initiative: 3, power: 0, saves: { body: 0, reflex: 2, mind: -2 } }),
    skills: ['rending_claws'],
  },
  {
    id: 'faithful',
    name: 'Risen Faithful',
    glyph: 'f',
    description: 'A mind called out of the static, wearing whatever body answered.',
    threat: 2,
    stats: stats({ maxHp: 12, defense: 11, accuracy: 3, saves: { body: 1, reflex: 0, mind: 2 } }),
    skills: ['shock_maul'],
  },
  {
    id: 'phantom',
    name: 'Psi Phantom',
    glyph: 'p',
    description: 'A projected double: hard to hit, hits the mind.',
    threat: 2,
    stats: stats({ maxHp: 7, defense: 15, speed: 6, initiative: 4, accuracy: 4, saves: { body: 0, reflex: 3, mind: 3 }, affinities: { kinetic: 'resist', psionic: 'vulnerable' } }),
    skills: ['mind_spike'],
  },
  {
    id: 'war_hound',
    name: 'Attack Hound',
    glyph: 'h',
    description: 'Cyber-hound with a steel jaw. Runs you down.',
    threat: 2,
    stats: stats({ maxHp: 12, defense: 13, speed: 7, initiative: 4, accuracy: 4, saves: { body: 1, reflex: 2, mind: -1 } }),
    skills: ['rending_claws', 'pounce'],
  },
  {
    id: 'spore_pod',
    name: 'Spore Pod',
    glyph: 'o',
    description: 'Rooted fungal sac. Spits acid and bursts into blinding spores.',
    threat: 2,
    stats: stats({ maxHp: 10, defense: 10, speed: 0, initiative: 0, power: 1, saves: { body: 2, reflex: -3, mind: 0 }, affinities: { toxic: 'immune', thermal: 'vulnerable' } }),
    skills: ['acid_spit', 'spore_burst'],
  },
];

const summonSkill = (d: Omit<SkillDef, 'cost' | 'capturable' | 'resolution' | 'targeting'> & Partial<Pick<SkillDef, 'cost' | 'targeting'>>): SkillDef => ({
  cost: 'action',
  capturable: true,
  resolution: { kind: 'auto' },
  targeting: { kind: 'tile', requireEmpty: true },
  ...d,
});

export const SUMMON_SKILLS: SkillDef[] = [
  summonSkill({
    id: 'deploy_turret',
    name: 'Deploy Turret',
    description: 'Range 3: bolt down an Auto-Turret (12 HP, 6 shield, twin carbine) for 3 turns.',
    slot: 'utility',
    discipline: 'engineer',
    cooldown: 4,
    range: 3,
    effects: [{ type: 'summon', summon: 'autoturret', duration: 3 }],
    tags: ['summon', 'tech'],
  }),
  summonSkill({
    id: 'combat_drone',
    name: 'Combat Drone',
    description: 'Bonus action, range 4: launch a Combat Drone (8 HP, arc caster) for 3 turns.',
    slot: 'utility',
    discipline: 'engineer',
    cost: 'bonus',
    cooldown: 4,
    range: 4,
    effects: [{ type: 'summon', summon: 'combat_drone', duration: 3 }],
    tags: ['summon', 'tech'],
  }),
  summonSkill({
    id: 'drone_swarm',
    name: 'Drone Swarm',
    description: 'ELITE, telegraphed. Range 4: launch three Combat Drones around the target tile for 2 turns.',
    slot: 'elite',
    discipline: 'engineer',
    cooldown: 5,
    range: 4,
    windup: true,
    effects: [{ type: 'summon', summon: 'combat_drone', duration: 2, count: 3 }],
    tags: ['summon', 'tech'],
  }),
  summonSkill({
    id: 'medi_drone',
    name: 'Medi-Drone',
    description: 'Range 3: launch a Medi-Drone that heals and shields your side for 3 turns.',
    slot: 'heal',
    discipline: 'medic',
    cooldown: 4,
    range: 3,
    effects: [{ type: 'summon', summon: 'medi_drone', duration: 3 }],
    tags: ['summon', 'tech'],
  }),
  summonSkill({
    id: 'spore_pod',
    name: 'Spore Pod',
    description: 'Range 4: seed a Spore Pod (10 HP, rooted) that spits acid and bursts spores for 3 turns.',
    slot: 'utility',
    discipline: 'medic',
    cooldown: 4,
    range: 4,
    effects: [{ type: 'summon', summon: 'spore_pod', duration: 3 }],
    tags: ['summon', 'xeno', 'toxin'],
  }),
  summonSkill({
    id: 'unleash_hound',
    name: 'Unleash Hound',
    description: 'Range 3: let loose an Attack Hound (12 HP, speed 7, claws and pounce) for 3 turns.',
    slot: 'utility',
    discipline: 'marksman',
    cooldown: 4,
    range: 3,
    effects: [{ type: 'summon', summon: 'war_hound', duration: 3 }],
    tags: ['summon'],
  }),
  summonSkill({
    id: 'spawn_brood',
    name: 'Spawn Brood',
    description: 'Range 2: two Skitterlings (6 HP, claws) hatch on and beside the target tile for 3 turns.',
    slot: 'utility',
    discipline: 'any',
    cooldown: 4,
    range: 2,
    effects: [{ type: 'summon', summon: 'skitterling', duration: 3, count: 2 }],
    tags: ['summon', 'xeno'],
  }),
  summonSkill({
    id: 'call_the_faithful',
    name: 'Call the Faithful',
    description: 'Range 3: a Risen Faithful (12 HP, shock maul) answers the call for 3 turns.',
    slot: 'utility',
    discipline: 'psion',
    cooldown: 4,
    range: 3,
    effects: [{ type: 'summon', summon: 'faithful', duration: 3 }],
    tags: ['summon', 'psionic'],
  }),
  summonSkill({
    id: 'phantom_double',
    name: 'Phantom Double',
    description: 'Bonus action, range 4: project a Psi Phantom (7 HP, defense 15, mind spike) for 2 turns.',
    slot: 'utility',
    discipline: 'psion',
    cost: 'bonus',
    cooldown: 4,
    range: 4,
    effects: [{ type: 'summon', summon: 'phantom', duration: 2 }],
    tags: ['summon', 'psionic'],
  }),
  // Companions: pets, drones and minions that fight beside their owner from the first turn.
  summonSkill({
    id: 'wingman_drone',
    name: 'Wingman Drone',
    description: 'Companion: a Combat Drone (8 HP, arc caster) flies beside you from the start of every fight until it ends. Range 3: call it back if it falls.',
    slot: 'utility',
    discipline: 'engineer',
    companion: true,
    cooldown: 4,
    range: 3,
    effects: [{ type: 'summon', summon: 'combat_drone', duration: WHOLE_FIGHT }],
    tags: ['summon', 'tech', 'companion'],
  }),
  summonSkill({
    id: 'loyal_hound',
    name: 'Loyal Hound',
    description: 'Companion: an Attack Hound (12 HP, speed 7, claws and pounce) runs at your side from the start of every fight until it ends. Range 3: call it back if it falls.',
    slot: 'utility',
    discipline: 'marksman',
    companion: true,
    cooldown: 4,
    range: 3,
    effects: [{ type: 'summon', summon: 'war_hound', duration: WHOLE_FIGHT }],
    tags: ['summon', 'companion'],
  }),
  summonSkill({
    id: 'nurse_drone',
    name: 'Nurse Drone',
    description: 'Companion: a Medi-Drone (8 HP) heals and shields your side from the start of every fight until it ends. Range 3: call it back if it falls.',
    slot: 'heal',
    discipline: 'medic',
    companion: true,
    cooldown: 4,
    range: 3,
    effects: [{ type: 'summon', summon: 'medi_drone', duration: WHOLE_FIGHT }],
    tags: ['summon', 'tech', 'companion'],
  }),
  summonSkill({
    id: 'bound_thrall',
    name: 'Bound Thrall',
    description: 'Companion: a Risen Faithful (12 HP, shock maul) serves you from the start of every fight until it ends. Range 3: call it back if it falls.',
    slot: 'utility',
    discipline: 'psion',
    companion: true,
    cooldown: 4,
    range: 3,
    effects: [{ type: 'summon', summon: 'faithful', duration: WHOLE_FIGHT }],
    tags: ['summon', 'psionic', 'companion'],
  }),
];
