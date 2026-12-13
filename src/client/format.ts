import {
  WHOLE_FIGHT,
  ENEMIES,
  FACTION_NAMES,
  getArtifact,
  getProp,
  getSkill,
  getStatus,
  getSurface,
  getUnit,
  MELEE,
  type CombatEvent,
  type CombatState,
  type SkillDef,
  COMBOS,
} from '../core';

/** Faction display names (from the core, so the setting can rename them). */
export const FACTION_NAME = FACTION_NAMES;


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
      return e.reason === 'surprised' ? `${name(e.unitId)} is caught off guard and loses the turn.` : `${name(e.unitId)} is stunned and loses the turn.`;
    case 'windup':
      return e.skillId === 'siphon'
        ? `${name(e.unitId)} starts siphoning ${e.targetUnitId ? name(e.targetUnitId) : 'a foe'}. It completes next turn unless interrupted.`
        : `${name(e.unitId)} winds up ${getSkill(e.skillId).name}! It lands on their next turn.`;
    case 'interrupted': {
      const why = { stunned: 'stunned', downed: 'downed', moved: 'knocked off balance', targetLost: 'target lost' }[e.reason];
      return `${name(e.unitId)}'s ${getSkill(e.skillId).name} is interrupted (${why}).`;
    }
    case 'skillUsed': {
      const skill = getSkill(e.skillId);
      if (skill.id === 'dash') return `${name(e.unitId)} dashes.`;
      return `${name(e.unitId)} uses ${skill.name}.`;
    }
    case 'reactionAttack':
      return `${name(e.unitId)} takes an opportunity attack on ${name(e.targetId)}!`;
    case 'attackRoll': {
      const adv = e.advantage > 0 ? ' (adv)' : e.advantage < 0 ? ' (dis)' : '';
      const verdict = e.crit ? 'CRIT!' : e.hit ? 'hit' : e.graze ? 'graze' : 'miss';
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
      if (e.reason === 'cleansed') return `  ${name(e.unitId)} is cleansed of ${getStatus(e.status).name}.`;
      if (e.reason === 'stripped') return `  ${name(e.unitId)} loses ${getStatus(e.status).name}.`;
      if (e.reason === 'consumed') return `  ${getStatus(e.status).name} on ${name(e.unitId)} is spent.`;
      return null;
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
    case 'artifactTriggered':
      return `  ${name(e.unitId)}'s ${getArtifact(e.artifactId).name} answers.`;
    case 'summoned':
      return `  ${name(e.ownerId)} calls ${/^[AEIOU]/i.test(name(e.unitId)) ? 'an' : 'a'} ${name(e.unitId)} (${e.turns >= WHOLE_FIGHT ? 'for the fight' : `${e.turns} turns`}).`;
    case 'unsummoned':
      return e.reason === 'expired'
        ? `  ${name(e.unitId)} powers down.`
        : e.reason === 'ownerDown'
          ? `  ${name(e.unitId)} collapses with its summoner.`
          : e.reason === 'spent'
            ? `  ${name(e.unitId)} is spent.`
            : `  ${name(e.unitId)} is recalled.`;
    case 'raised':
      return `  ${name(e.corpseId)} rises for ${name(e.ownerId)} (${e.turns} turns).`;
    case 'corpseSpent':
      return `  What was left of ${name(e.corpseId)} is used up.`;
    case 'siphoned':
      return `${name(e.unitId)} rips ${getSkill(e.skillId).name} out of ${name(e.targetId)}${e.isNew ? ': NEW pattern!' : ' (already known)'}`;
    case 'echoGained':
      return `  ${name(e.unitId)} can use ${getSkill(e.skillId).name} as an echo this fight${e.replaced ? ` (replaces ${getSkill(e.replaced).name})` : ''}.`;
    case 'fell':
      return e.survived ? `${name(e.unitId)} goes over the edge and catches the ledge!` : `${name(e.unitId)} is lost to the void.`;
    case 'propDamaged':
      return `  ${getProp(e.propId).name} takes ${e.amount} (${e.hpLeft} left).`;
    case 'propDestroyed':
      return `  ${getProp(e.propId).name} is wrecked.`;
    case 'burst': {
      const def = getProp(e.propId);
      return def.hp === null ? `  The ${def.name.toLowerCase()} discharges.` : `${def.name} DETONATES!`;
    }
    case 'interacted':
      return `${name(e.unitId)}: ${e.verb} (${getProp(e.propId).name}).`;
    case 'surfaceReaction':
      switch (e.reaction) {
        case 'ignite':
          return `The oil ignites! (${e.tiles.length} tiles)`;
        case 'electrify':
          return `The coolant is electrified! (${e.tiles.length} tiles)`;
        case 'quench':
          return '  Fire hisses out into steam.';
        default:
          return '  Coolant boils into steam.';
      }
    case 'combo': {
      const c = COMBOS.find((x) => x.id === e.combo);
      return c ? `  ✦ ${c.name.toUpperCase()} on ${name(e.unitId)}!` : null;
    }
    case 'hazard':
      return e.kind === 'overload' ? `${e.name}! It hits everyone in the room.` : e.kind === 'flood' ? `${e.name} spreads.` : `${e.name}! Debris crashes down.`;
    case 'hazardMarked':
      return e.kind === 'overload'
        ? `  ${e.name} builds: it goes off at the start of round ${e.round}.`
        : `  ${e.name}: ${e.tiles.length} tiles marked for round ${e.round}. Step off them.`;
    case 'combatEnded':
      return e.outcome === 'victory' ? '=== VICTORY ===' : '=== THE CREW HAS FALLEN ===';
    default:
      return null;
  }
}
