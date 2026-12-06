import {
  ENEMIES,
  getSkill,
  getStatus,
  getSurface,
  getUnit,
  MELEE,
  type CombatEvent,
  type CombatState,
  type SkillDef,
} from '../core';

export const COST_LABEL = { action: 'Action', bonus: 'Bonus' } as const;

export function rangeLabel(skill: SkillDef): string {
  if (skill.targeting.kind === 'self') return 'self';
  if (skill.range <= MELEE) return 'melee';
  return `range ${skill.range}`;
}

export function skillMeta(skill: SkillDef): string {
  const parts = [COST_LABEL[skill.cost], rangeLabel(skill)];
  if (skill.cooldown > 1) parts.push(`cd ${skill.cooldown}`);
  if (skill.resolution.kind === 'save') parts.push(`${skill.resolution.save} save`);
  return parts.join(' · ');
}

export function skillTooltip(skill: SkillDef): string {
  return `${skill.name} (${skill.slot}, ${skill.discipline})\n${skillMeta(skill)}\n${skill.description}`;
}

/** Which hostiles carry a skill — shown in the archive so players know where to hunt. */
export function skillSources(skillId: string): string[] {
  return ENEMIES.filter((e) => e.skills.includes(skillId)).map((e) => e.name);
}

/** One log line per interesting event. */
export function describeEvent(state: CombatState, e: CombatEvent): string | null {
  const name = (id: string) => {
    try {
      return getUnit(state, id).name;
    } catch {
      return id;
    }
  };
  switch (e.type) {
    case 'roundStarted':
      return `— Round ${e.round} —`;
    case 'turnSkipped':
      return `${name(e.unitId)} is stunned and loses the turn.`;
    case 'skillUsed': {
      const skill = getSkill(e.skillId);
      if (skill.id === 'dash') return `${name(e.unitId)} dashes.`;
      return `${name(e.unitId)} uses ${skill.name}.`;
    }
    case 'reactionAttack':
      return `${name(e.unitId)} takes an opportunity attack on ${name(e.targetId)}!`;
    case 'attackRoll': {
      const adv = e.advantage > 0 ? ' (adv)' : e.advantage < 0 ? ' (dis)' : '';
      const verdict = e.crit ? 'CRIT!' : e.hit ? 'hit' : 'miss';
      return `  roll ${e.rolls.join('/')}${adv} → ${e.total} vs DEF ${e.defense}: ${verdict}`;
    }
    case 'saveRoll':
      return `  ${name(e.targetId)} ${e.save} save ${e.natural} → ${e.total} vs DC ${e.dc}: ${e.success ? 'saved' : 'failed'}`;
    case 'damaged': {
      const parts = [];
      if (e.shieldLost) parts.push(`${e.shieldLost} shield`);
      parts.push(`${e.hpLost} HP`);
      return `  ${name(e.unitId)} takes ${parts.join(' + ')} (${e.damageType}).`;
    }
    case 'healed':
      return e.amount > 0 ? `  ${name(e.unitId)} heals ${e.amount}.` : null;
    case 'shielded':
      return e.amount > 0 ? `  ${name(e.unitId)} gains ${e.amount} shield.` : null;
    case 'statusApplied':
      return `  ${name(e.unitId)} is ${getStatus(e.status).name} (${e.turns}).`;
    case 'statusRemoved':
      return e.reason === 'cleansed' ? `  ${name(e.unitId)} is cleansed of ${getStatus(e.status).name}.` : null;
    case 'forcedMove':
      return `  ${name(e.unitId)} is thrown back.`;
    case 'surfaceCreated':
      return `  ${getSurface(e.surface).name} spreads.`;
    case 'downed':
      return `${name(e.unitId)} is DOWN!`;
    case 'killed':
      return `${name(e.unitId)} is destroyed.`;
    case 'revived':
      return `${name(e.unitId)} is back on their feet (${e.hp} HP).`;
    case 'siphoned':
      return `${name(e.unitId)} siphons ${name(e.targetId)}'s neural pattern!`;
    case 'combatEnded':
      return e.outcome === 'victory' ? '=== VICTORY ===' : '=== THE CREW HAS FALLEN ===';
    default:
      return null;
  }
}
