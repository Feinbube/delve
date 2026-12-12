/**
 * Which sound goes with what: pure lookups from skills, statuses and surfaces to sound
 * effect ids. The director and the screens call these at the moment the picture shows the
 * thing, so the sound and the animation land together. No Web Audio here, so tests can
 * check the mapping covers all content.
 */
import { getStatus, MELEE, type DamageType, type SkillDef } from '../../core';
import type { SfxId } from './sfx';

export const SHOT_BY_TYPE: Record<DamageType, SfxId> = {
  kinetic: 'shot_kinetic',
  energy: 'shot_energy',
  thermal: 'shot_thermal',
  toxic: 'shot_toxic',
  psionic: 'shot_psionic',
};

/**
 * The sound a skill makes as it is used (the impact comes from the events that follow:
 * damage, heals, explosions). Null for skills that make no sound of their own.
 */
export function skillSound(skill: SkillDef): SfxId | null {
  if (skill.id === 'dash' || skill.id === 'siphon' || skill.id === 'interact') return null;
  const damage = skill.effects.find((x) => x.type === 'damage');
  const t = skill.targeting;
  if (skill.effects.some((x) => x.type === 'teleport')) return 'teleport';
  if (skill.effects.some((x) => x.type === 'summon')) return 'summon';
  if (t.kind === 'self') {
    if (damage) return 'blast';
    if (skill.effects.some((x) => x.type === 'heal' || x.type === 'revive')) return null;
    if (skill.effects.some((x) => x.type === 'shield')) return null;
    return 'buff';
  }
  if (t.kind === 'unit') {
    const harmful = t.who === 'enemy';
    if (!harmful) return damage ? SHOT_BY_TYPE[damage.type === 'damage' ? damage.damageType : 'energy'] : 'beam';
    if (skill.range <= MELEE) return 'melee';
    return damage?.type === 'damage' ? SHOT_BY_TYPE[damage.damageType] : 'beam';
  }
  // Ground-targeted.
  const area = t.area;
  if (area?.shape === 'cone' || area?.shape === 'line') return damage?.type === 'damage' ? SHOT_BY_TYPE[damage.damageType] : 'blast';
  return 'throw';
}

/** What a thrown skill sounds like where it lands. */
export function landingSound(skill: SkillDef): SfxId {
  const damage = skill.effects.some((x) => x.type === 'damage');
  return damage ? 'blast' : 'splash';
}

/** A status landing: bright for buffs, falling for debuffs. */
export function statusSound(statusId: string): SfxId {
  try {
    return getStatus(statusId).kind === 'buff' ? 'buff' : 'debuff';
  } catch {
    return 'debuff';
  }
}

export function reactionSound(reaction: 'ignite' | 'electrify' | 'quench' | 'boil'): SfxId {
  return reaction === 'ignite' ? 'ignite' : reaction === 'electrify' ? 'zap' : 'steam';
}

export function surfaceSound(surface: string): SfxId {
  return surface === 'fire' ? 'ignite' : surface === 'shock' ? 'zap' : surface === 'steam' ? 'steam' : 'splash';
}

/** Damage taken: shields ring, big hits thud harder. */
export function damageSound(hpLost: number, shieldLost: number): SfxId {
  if (hpLost <= 0 && shieldLost > 0) return 'hit_shield';
  return hpLost >= 10 ? 'hit_heavy' : 'hit';
}
