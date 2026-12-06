import type { BurstDef, EnemyTemplate, PropDef, PropId, SkillDef, SkillId, StatusDef, StatusId, SurfaceDef, SurfaceId, TemplateId } from '../types';
import { ENEMIES } from './enemies';
import { PROPS } from './props';
import { SKILLS } from './skills';
import { STATUSES, SURFACES } from './statuses';

export { ENEMIES } from './enemies';
export { PROPS } from './props';
export { SKILLS } from './skills';
export { STATUSES, SURFACES } from './statuses';
export { DISCIPLINE_DEFS, STARTER_SKILLS, STARTING_CREW } from './crew';

function indexById<T extends { id: string }>(items: T[], kind: string): Map<string, T> {
  const map = new Map<string, T>();
  for (const item of items) {
    if (map.has(item.id)) throw new Error(`Duplicate ${kind} id: ${item.id}`);
    map.set(item.id, item);
  }
  return map;
}

const skills = indexById(SKILLS, 'skill');
const statuses = indexById(STATUSES, 'status');
const surfaces = indexById(SURFACES, 'surface');
const enemies = indexById(ENEMIES, 'enemy');
const props = indexById(PROPS, 'prop');

function lookup<T>(map: Map<string, T>, id: string, kind: string): T {
  const found = map.get(id);
  if (!found) throw new Error(`Unknown ${kind}: ${id}`);
  return found;
}

export const getSkill = (id: SkillId): SkillDef => lookup(skills, id, 'skill');
export const getStatus = (id: StatusId): StatusDef => lookup(statuses, id, 'status');
export const getSurface = (id: SurfaceId): SurfaceDef => lookup(surfaces, id, 'surface');
export const getEnemy = (id: TemplateId): EnemyTemplate => lookup(enemies, id, 'enemy');
export const getProp = (id: PropId): PropDef => lookup(props, id, 'prop');
export const hasSkill = (id: SkillId): boolean => skills.has(id);

/** Skills every unit has without slotting them. */
export const UNIVERSAL_SKILLS_HOSTILE: SkillId[] = ['dash', 'shove', 'interact'];
export const UNIVERSAL_SKILLS_CREW: SkillId[] = ['dash', 'shove', 'interact', 'siphon', 'stabilize'];

/**
 * Cross-reference check for content. Returns a list of problems (empty = OK).
 * Run by the test suite so broken data fails CI instead of crashing a delve.
 */
export function validateContent(): string[] {
  const problems: string[] = [];
  for (const skill of SKILLS) {
    for (const effect of [...skill.effects, ...(skill.selfEffects ?? [])]) {
      if (effect.type === 'applyStatus' && !statuses.has(effect.status)) {
        problems.push(`${skill.id}: unknown status ${effect.status}`);
      }
      if (effect.type === 'createSurface' && !surfaces.has(effect.surface)) {
        problems.push(`${skill.id}: unknown surface ${effect.surface}`);
      }
    }
    if (skill.slot === 'universal' && skill.capturable) problems.push(`${skill.id}: universal skills cannot be capturable`);
    if (skill.targeting.kind !== 'self' && skill.range <= 0) problems.push(`${skill.id}: targeted skill needs range > 0`);
  }
  for (const surface of SURFACES) {
    if (surface.applies && !statuses.has(surface.applies.status)) {
      problems.push(`surface ${surface.id}: unknown status ${surface.applies.status}`);
    }
  }
  const checkBurst = (owner: string, burst: BurstDef) => {
    if (burst.status && !statuses.has(burst.status.status)) problems.push(`${owner}: unknown status ${burst.status.status}`);
    if (burst.surface && !surfaces.has(burst.surface.surface)) problems.push(`${owner}: unknown surface ${burst.surface.surface}`);
  };
  for (const prop of PROPS) {
    if (prop.burst) checkBurst(`prop ${prop.id}`, prop.burst);
    if (prop.interaction) checkBurst(`prop ${prop.id}`, prop.interaction.burst);
    if (prop.hp === null && prop.burst) problems.push(`prop ${prop.id}: indestructible props cannot burst`);
    if (!prop.burst && !prop.interaction) problems.push(`prop ${prop.id}: does nothing`);
  }
  for (const enemy of ENEMIES) {
    for (const id of enemy.skills) {
      const skill = skills.get(id);
      if (!skill) problems.push(`${enemy.id}: unknown skill ${id}`);
      else if (skill.slot === 'universal') problems.push(`${enemy.id}: universal skill ${id} listed explicitly`);
      else if (skill.slot === 'elite' && enemy.tier !== 'elite' && enemy.tier !== 'boss') {
        problems.push(`${enemy.id}: elite skill ${id} on a non-elite enemy`);
      }
    }
  }
  return problems;
}
