import type { BurstDef, ComboDef, CrewId, DamageType, Discipline, EnemyTemplate, PropDef, PropId, SkillDef, SkillId, StatusDef, StatusId, SummonDef, SummonId, SurfaceDef, SurfaceId, TemplateId } from '../types';
import { DISCIPLINES } from '../types';
import { ARTIFACTS, type ArtifactDef } from './artifacts';
import { CONTRACTS, type ContractDef, type ContractId, type Reward } from './contracts';
import { CREW, STARTING_ROSTER, type CrewSeed } from './crew';
import { ENEMIES } from './enemies';
import { IMPLANTS, MODULES, PLANTS, type ImplantDef, type ModuleDef, type PlantDef } from './items';
import { BREAKS, CAREERS, CLAIM_CHAPTER, COMPANIONS, LIVERIES, ORIGINS, REPAIRS, type BreakDef, type BreakId, type CareerDef, type CareerId, type LiveryDef, type LiveryId, type OriginDef, type OriginId, type RepairDef, type RepairId } from './lifepath';
import { SITE_LAYOUTS, type SiteLayoutDef, type SiteLayoutId } from './sites';
import { PARLEYS, type ParleyDef, type ParleyId } from './parleys';
import { STORIES } from './stories';
import { PROPS } from './props';
import { SET_PIECES, type SetPieceDef, type SetPieceId } from './setpieces';
import { SKILLS } from './skills';
import { COMBOS, STATUSES, SURFACES } from './statuses';
import { SUMMONS } from './summons';
import { TREES, type ClassTree, type TreeNode } from './trees';
import { PAIRS } from './pairs';

export { ENEMIES } from './enemies';
export { PROPS } from './props';
export { SKILLS } from './skills';
export { COMBOS, STATUSES, SURFACES } from './statuses';
export { SUMMONS, WHOLE_FIGHT } from './summons';
export { CREW, DISCIPLINE_DEFS, STARTING_ROSTER, type CrewSeed, type DisciplineDef } from './crew';
export * from './items';
export * from './trees';
export * from './contracts';
export * from './artifacts';
export * from './setpieces';
export * from './supplies';
export * from './parleys';
export * from './stories';
export * from './saga';
export * from './talks';
export * from './paths';
export * from './lifepath';
export * from './sites';
export * from './factions';
export * from './pairs';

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
const summons = indexById(SUMMONS, 'summon');
const props = indexById(PROPS, 'prop');
const crewSeeds = indexById(CREW, 'crew');
const implants = indexById(IMPLANTS, 'implant');
const plants = indexById(PLANTS, 'plant');
const modules = indexById(MODULES, 'module');
const contracts = indexById(CONTRACTS, 'contract');
const artifacts = indexById(ARTIFACTS, 'artifact');
const setPieces = indexById(SET_PIECES, 'set piece');
const parleys = indexById(PARLEYS, 'parley');
const origins = indexById(ORIGINS, 'origin');
const careers = indexById(CAREERS, 'career');
const breaks = indexById(BREAKS, 'break');
const liveries = indexById(LIVERIES, 'livery');
const repairs = indexById(REPAIRS, 'repair');
const siteLayouts = indexById(SITE_LAYOUTS, 'site layout');
const nodes = indexById(
  TREES.flatMap((t) => t.nodes),
  'tree node',
);

function lookup<T>(map: Map<string, T>, id: string, kind: string): T {
  const found = map.get(id);
  if (!found) throw new Error(`Unknown ${kind}: ${id}`);
  return found;
}

export const getSkill = (id: SkillId): SkillDef => lookup(skills, id, 'skill');
/** Companion skills (pets, drones, minions): their summon starts every fight beside the user. */
export const isCompanionSkill = (id: SkillId): boolean => skills.get(id)?.companion === true;
export const getStatus = (id: StatusId): StatusDef => lookup(statuses, id, 'status');
export const getSurface = (id: SurfaceId): SurfaceDef => lookup(surfaces, id, 'surface');
/** The combo this damage type sets off on a target with these statuses, if any. */
export const comboFor = (statusIds: readonly StatusId[], damageType: DamageType): ComboDef | null =>
  COMBOS.find((c) => c.damageType === damageType && statusIds.includes(c.status)) ?? null;
export const getEnemy = (id: TemplateId): EnemyTemplate => lookup(enemies, id, 'enemy');
export const getSummon = (id: SummonId): SummonDef => lookup(summons, id, 'summon');
export const isSummonId = (id: string): boolean => summons.has(id);
export const getProp = (id: PropId): PropDef => lookup(props, id, 'prop');
export const hasSkill = (id: SkillId): boolean => skills.has(id);
export const getCrewSeed = (id: CrewId): CrewSeed => lookup(crewSeeds, id, 'crew member');
export const getImplant = (id: string): ImplantDef => lookup(implants, id, 'implant');
export const getPlant = (id: string): PlantDef => lookup(plants, id, 'plant');
export const getModule = (id: string): ModuleDef => lookup(modules, id, 'module');
export const getContract = (id: ContractId): ContractDef => lookup(contracts, id, 'contract');
export const getArtifact = (id: string): ArtifactDef => lookup(artifacts, id, 'artifact');
export const getSetPiece = (id: SetPieceId): SetPieceDef => lookup(setPieces, id, 'set piece');
export const getParley = (id: ParleyId): ParleyDef => lookup(parleys, id, 'parley');
export const getNode = (id: string): TreeNode => lookup(nodes, id, 'tree node');
export const getOrigin = (id: OriginId): OriginDef => lookup(origins, id, 'origin');
export const getCareer = (id: CareerId): CareerDef => lookup(careers, id, 'career');
export const getBreak = (id: BreakId): BreakDef => lookup(breaks, id, 'break');
export const getLivery = (id: LiveryId): LiveryDef => lookup(liveries, id, 'livery');
export const getRepair = (id: RepairId): RepairDef => lookup(repairs, id, 'repair');
export const getSiteLayout = (id: SiteLayoutId): SiteLayoutDef => lookup(siteLayouts, id, 'site layout');
/** Contracts on the bounty board (the prologue's chapters never are). */
export const BOARD_CONTRACTS: ContractDef[] = CONTRACTS.filter((c) => !c.prologue);
export const getTree = (discipline: Discipline): ClassTree => TREES.find((t) => t.discipline === discipline)!;

/** Patterns the ship knows from the start: every class's starting skills. */
export const STARTER_SKILLS: SkillId[] = TREES.flatMap((t) => t.nodes.filter((n) => n.start && n.grants.kind === 'skill')).map((n) =>
  n.grants.kind === 'skill' ? n.grants.skill : '',
);

/** Every skill a crew member of this class can learn from their tree. */
export function treeSkills(discipline: Discipline): SkillId[] {
  return getTree(discipline).nodes.flatMap((n) => (n.grants.kind === 'skill' ? [n.grants.skill] : []));
}

/** Contracts whose enemies carry this skill (a pattern can be siphoned there). */
export function patternSources(skill: SkillId): ContractDef[] {
  return BOARD_CONTRACTS.filter((c) =>
    c.groups.some((g) => g.members.some((m) => getEnemy(typeof m === 'string' ? m : m.template).skills.includes(skill))),
  );
}

/** Contracts that reward this key: a schematic or pattern for a skill, a void rune or psi points. */
export function keySources(key: { kind: 'pattern'; skill: SkillId } | { kind: 'rune' } | { kind: 'psi' }): ContractDef[] {
  return BOARD_CONTRACTS.filter((c) =>
    c.objectives.some((o) =>
      o.rewards.some((r) => {
        if (key.kind === 'pattern') return (r.kind === 'pattern' || r.kind === 'schematic') && r.skill === key.skill;
        return r.kind === key.kind;
      }),
    ),
  );
}

/** Contracts that pay a reward matching `match` (implants, plants, modules, artifacts...). */
export function rewardSources(match: (r: Reward) => boolean): ContractDef[] {
  return BOARD_CONTRACTS.filter((c) => c.objectives.some((o) => o.rewards.some(match)));
}

/** Skills every unit has without slotting them. */
export const UNIVERSAL_SKILLS_HOSTILE: SkillId[] = ['dash', 'shove', 'interact'];
export const UNIVERSAL_SKILLS_CREW: SkillId[] = ['dash', 'shove', 'interact', 'stabilize'];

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
      if (effect.type === 'summon') {
        if (!summons.has(effect.summon)) problems.push(`${skill.id}: unknown summon ${effect.summon}`);
        if (skill.targeting.kind !== 'tile' || !skill.targeting.requireEmpty) problems.push(`${skill.id}: summons need an empty target tile`);
        if (effect.duration < 1) problems.push(`${skill.id}: summon needs a duration`);
      }
    }
    if (skill.slot === 'universal' && skill.capturable) problems.push(`${skill.id}: universal skills cannot be capturable`);
    if (skill.targeting.kind !== 'self' && skill.range <= 0) problems.push(`${skill.id}: targeted skill needs range > 0`);
    if (skill.slot === 'elite' && !skill.windup) problems.push(`${skill.id}: elite skills must be telegraphed (windup)`);
    if (skill.slot === 'item' && (skill.capturable || skill.cooldown > 0 || skill.windup)) problems.push(`${skill.id}: items are not capturable, have no cooldown and no wind-up`);
  }
  for (const combo of COMBOS) {
    for (const id of [combo.status, combo.applies?.status]) if (id && !statuses.has(id)) problems.push(`combo ${combo.id}: unknown status ${id}`);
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
      else if (skill.slot === 'item') problems.push(`${enemy.id}: item ${id} belongs in items, not skills`);
      else if (skill.slot === 'elite' && enemy.tier !== 'elite' && enemy.tier !== 'boss') {
        problems.push(`${enemy.id}: elite skill ${id} on a non-elite enemy`);
      }
    }
  }
  for (const enemy of ENEMIES) {
    for (const [id, charges] of Object.entries(enemy.items ?? {})) {
      if (skills.get(id)?.slot !== 'item') problems.push(`${enemy.id}: ${id} is not an item`);
      if (charges < 1) problems.push(`${enemy.id}: item ${id} needs charges`);
    }
  }
  for (const artifact of ARTIFACTS) {
    for (const t of artifact.triggers) {
      const status = t.on === 'damage' ? (['wounded', 'casting', 'shielded'].includes(t.bonus.when) ? null : t.bonus.when) : 'effect' in t && t.effect.type === 'status' ? t.effect.status : null;
      if (status && !statuses.has(status)) problems.push(`artifact ${artifact.id}: unknown status ${status}`);
    }
  }
  for (const summon of SUMMONS) {
    if (enemies.has(summon.id)) problems.push(`summon ${summon.id}: shares an id with an enemy`);
    for (const id of summon.skills) {
      const skill = skills.get(id);
      if (!skill) problems.push(`summon ${summon.id}: unknown skill ${id}`);
      else if (skill.effects.some((e) => e.type === 'summon' || e.type === 'siphon')) problems.push(`summon ${summon.id}: summons cannot summon or siphon (${id})`);
    }
  }
  for (const skill of SKILLS) {
    const t = skill.targeting;
    const raises = skill.effects.some((e) => e.type === 'raise' || e.type === 'consumeCorpse');
    if (raises && (t.kind !== 'tile' || !t.corpse)) problems.push(`${skill.id}: raising or using a corpse needs a corpse target`);
    if (skill.effects.some((e) => e.type === 'consumeSummon') && (t.kind !== 'tile' || !t.ownSummon)) problems.push(`${skill.id}: spending a summon needs an own-summon target`);
    if (skill.effects.some((e) => e.type === 'command') && (t.kind !== 'unit' || t.who !== 'enemy')) problems.push(`${skill.id}: a command needs an enemy target`);
  }
  for (const summon of SUMMONS) {
    for (const id of summon.skills) if (skills.get(id)?.effects.some((e) => e.type === 'raise' || e.type === 'command')) problems.push(`summon ${summon.id}: summons cannot raise or command (${id})`);
  }
  // Multiclassing: one technique for every pair of classes, none for a class with itself.
  const pairKeys = new Set<string>();
  for (const p of PAIRS) {
    const key = [...p.classes].sort().join('+');
    if (p.classes[0] === p.classes[1]) problems.push(`pair ${key}: needs two classes`);
    if (pairKeys.has(key)) problems.push(`pair ${key}: listed twice`);
    pairKeys.add(key);
    const skill = skills.get(p.skill);
    if (!skill) problems.push(`pair ${key}: unknown skill ${p.skill}`);
    else if (skill.capturable || skill.discipline !== 'any' || skill.slot === 'elite') problems.push(`pair ${key}: ${p.skill} must be an uncapturable, non-elite 'any' skill`);
  }
  const want = (DISCIPLINES.length * (DISCIPLINES.length - 1)) / 2;
  if (pairKeys.size !== want) problems.push(`pairs: ${pairKeys.size} of ${want} class pairings have a technique`);
  problems.push(...validateProgression());
  problems.push(...validateLifePath());
  return problems;
}

/** The life path: every choice points at content that exists, every chapter is a prologue contract. */
function validateLifePath(): string[] {
  const problems: string[] = [];
  const chapter = (owner: string, id: ContractId) => {
    const c = contracts.get(id);
    if (!c) problems.push(`${owner}: unknown chapter ${id}`);
    else if (!c.prologue) problems.push(`${owner}: chapter ${id} is not marked prologue`);
  };
  for (const c of CAREERS) chapter(`career ${c.id}`, c.chapter);
  for (const b of BREAKS) {
    chapter(`break ${b.id}`, b.chapter);
    if (!artifacts.has(b.keepsake)) problems.push(`break ${b.id}: unknown keepsake ${b.keepsake}`);
    if (contracts.get(b.chapter) && contracts.get(b.chapter)!.faction !== b.faction) problems.push(`break ${b.id}: chapter is not ${b.faction}`);
  }
  chapter('chapter 3', CLAIM_CHAPTER);
  for (const r of REPAIRS) {
    if (r.plant && !plants.has(r.plant)) problems.push(`repair ${r.id}: unknown plant ${r.plant}`);
    for (const item of Object.keys(r.supplies ?? {})) if (skills.get(item)?.slot !== 'item') problems.push(`repair ${r.id}: ${item} is not an item`);
  }
  for (const id of COMPANIONS) if (!crewSeeds.has(id)) problems.push(`companion ${id}: unknown crew`);
  const used = new Set([...CAREERS.map((c) => c.chapter), ...BREAKS.map((b) => b.chapter), CLAIM_CHAPTER]);
  for (const c of CONTRACTS) {
    if (c.prologue && !used.has(c.id)) problems.push(`${c.id}: prologue contract no step plays`);
    if (c.prologue && c.objectives.some((o) => o.kind === 'hunt' || o.rewards.length > 0)) problems.push(`${c.id}: prologue chapters pay nothing (the quick start must match)`);
  }
  for (const l of SITE_LAYOUTS) {
    if (!CONTRACTS.some((c) => c.site.layout === l.id)) problems.push(`site layout ${l.id}: no contract uses it`);
  }
  for (const c of CONTRACTS) if (c.site.layout && !siteLayouts.has(c.site.layout)) problems.push(`${c.id}: unknown site layout ${c.site.layout}`);
  return problems;
}

/** Trees, crew, items and contracts: every reference resolves and every key can be obtained. */
function validateProgression(): string[] {
  const problems: string[] = [];
  const starters = new Set(STARTER_SKILLS);
  for (const t of TREES) {
    const ids = new Set(t.nodes.map((n) => n.id));
    if (t.nodes.filter((n) => n.start).length !== 5) problems.push(`${t.discipline} tree: needs exactly 5 starting nodes`);
    const seen = new Set<SkillId>();
    for (const n of t.nodes) {
      if (n.parent && !ids.has(n.parent)) problems.push(`${n.id}: unknown parent ${n.parent}`);
      if (n.parent && getNode(n.parent).branch !== n.branch) problems.push(`${n.id}: parent is in another branch`);
      if (n.start && (n.cost !== 0 || n.key)) problems.push(`${n.id}: starting nodes are free and need no key`);
      if (n.grants.kind === 'skill') {
        const skillId = n.grants.skill;
        if (!skills.has(skillId)) {
          problems.push(`${n.id}: unknown skill ${skillId}`);
          continue;
        }
        if (seen.has(skillId)) problems.push(`${n.id}: ${skillId} appears twice in the tree`);
        seen.add(skillId);
        const skill = getSkill(skillId);
        if (skill.slot === 'elite' && n.cost !== 2) problems.push(`${n.id}: elite skills cost 2 points`);
        if (n.key?.kind === 'pattern' && keySources({ kind: 'pattern', skill: skillId }).length === 0 && patternSources(skillId).length === 0) {
          problems.push(`${n.id}: no contract provides the ${skillId} pattern`);
        }
        if (!n.start && !n.key) problems.push(`${n.id}: skill nodes past the start need a key`);
        if (n.start && !starters.has(skillId)) problems.push(`${n.id}: starting skill missing from STARTER_SKILLS`);
      }
      if (n.key?.kind === 'rune' && keySources({ kind: 'rune' }).length === 0) problems.push(`${n.id}: no contract gives void runes`);
      if (n.key?.kind === 'psi' && keySources({ kind: 'psi' }).length === 0) problems.push(`${n.id}: no contract gives psi points`);
    }
  }
  for (const id of STARTING_ROSTER) if (!crewSeeds.has(id)) problems.push(`starting roster: unknown crew ${id}`);
  for (const c of CONTRACTS) {
    const keys = new Set<string>();
    for (const g of c.groups) {
      if (g.at < 0 || g.at > 1) problems.push(`${c.id}: group position must be 0-1`);
      for (const m of g.members) {
        const template = typeof m === 'string' ? m : m.template;
        if (!enemies.has(template)) problems.push(`${c.id}: unknown enemy ${template}`);
        else if (getEnemy(template).faction !== c.faction && getEnemy(template).faction !== c.mixed) problems.push(`${c.id}: ${template} is not ${c.faction}`);
        if (typeof m !== 'string' && m.key) keys.add(m.key);
      }
      if (g.parley) {
        if (!parleys.has(g.parley)) problems.push(`${c.id}: unknown parley ${g.parley}`);
        // A group that can stand down never holds a Hunt carrier: hunts need a fight.
        if (g.members.some((m) => typeof m !== 'string' && m.key)) problems.push(`${c.id}: parley group ${g.parley} holds a named foe`);
      }
    }
    if (c.objectives.filter((o) => o.primary).length !== 1) problems.push(`${c.id}: needs exactly one primary objective`);
    for (const o of c.objectives) {
      if (o.kind === 'hunt') {
        if (!keys.has(o.carrier)) problems.push(`${c.id}/${o.id}: no group member with key ${o.carrier}`);
        const carrier = c.groups.flatMap((g) => g.members).find((m) => typeof m !== 'string' && m.key === o.carrier);
        if (carrier && typeof carrier !== 'string' && enemies.has(carrier.template) && !getEnemy(carrier.template).skills.includes(o.skill)) {
          problems.push(`${c.id}/${o.id}: ${carrier.template} does not carry ${o.skill}`);
        }
      }
      for (const r of o.rewards) {
        if ((r.kind === 'pattern' || r.kind === 'schematic') && !skills.has(r.skill)) problems.push(`${c.id}: unknown skill ${r.skill}`);
        if (r.kind === 'implant' && !implants.has(r.implant)) problems.push(`${c.id}: unknown implant ${r.implant}`);
        if (r.kind === 'plant' && !plants.has(r.plant)) problems.push(`${c.id}: unknown plant ${r.plant}`);
        if (r.kind === 'recruit' && !crewSeeds.has(r.crew)) problems.push(`${c.id}: unknown recruit ${r.crew}`);
      }
    }
    for (const req of c.requires.contracts) if (!contracts.has(req)) problems.push(`${c.id}: requires unknown contract ${req}`);
    if (c.requires.core < c.tier) problems.push(`${c.id}: tier ${c.tier} contracts need core ${c.tier}`);
  }
  for (const p of PARLEYS) {
    if (!CONTRACTS.some((c) => c.groups.some((g) => g.parley === p.id))) problems.push(`parley ${p.id}: no group uses it`);
    if (!p.options.some((o) => !o.requires && !o.cost)) problems.push(`parley ${p.id}: needs an option anyone can pick`);
    for (const o of p.options) {
      const r = o.requires;
      if (r?.skill && !skills.has(r.skill)) problems.push(`parley ${p.id}: unknown skill ${r.skill}`);
      if (r?.crew && !crewSeeds.has(r.crew)) problems.push(`parley ${p.id}: unknown crew ${r.crew}`);
      if (r?.origin && !origins.has(r.origin)) problems.push(`parley ${p.id}: unknown origin ${r.origin}`);
      for (const item of [o.cost?.item, o.gift?.item]) if (item && skills.get(item)?.slot !== 'item') problems.push(`parley ${p.id}: ${item} is not an item`);
      if (o.cost?.item && !(o.cost.count && o.cost.count > 0)) problems.push(`parley ${p.id}: item cost needs a count`);
      if (o.desert && o.result === 'standDown') problems.push(`parley ${p.id}: deserting only matters before a fight`);
    }
  }
  const disciplines: string[] = [...DISCIPLINES];
  for (const c of CONTRACTS) {
    const beats = STORIES[c.id] ?? [];
    if (!beats.some((b) => b.trigger.on === 'arrive')) problems.push(`${c.id}: no arrival story beat`);
    for (const b of beats) {
      const t = b.trigger;
      if ((t.on === 'see' || t.on === 'defeat') && !c.groups[t.group]) problems.push(`${c.id}: story beat for missing group ${t.group}`);
      if (t.on === 'collect' && !c.objectives.some((o) => o.id === t.objective)) problems.push(`${c.id}: story beat for unknown objective ${t.objective}`);
      if (t.on === 'reach' && !(c.site.layout && t.mark < (siteLayouts.get(c.site.layout)?.rows.join('').split('*').length ?? 1) - 1)) problems.push(`${c.id}: story beat for missing mark ${t.mark}`);
      if (b.if?.origin && !origins.has(b.if.origin)) problems.push(`${c.id}: story beat for unknown origin ${b.if.origin}`);
      if (b.if?.break && !breaks.has(b.if.break)) problems.push(`${c.id}: story beat for unknown break ${b.if.break}`);
      if (b.if?.career && !careers.has(b.if.career)) problems.push(`${c.id}: story beat for unknown career ${b.if.career}`);
      const s = b.speaker;
      const known = s === 'client' || s === 'lead' || s === 'captain' || disciplines.includes(s) || crewSeeds.has(s) || /^[A-Z]/.test(s);
      if (!known) problems.push(`${c.id}: unknown story speaker ${s}`);
    }
  }
  for (const id of Object.keys(STORIES)) if (!contracts.has(id)) problems.push(`stories: unknown contract ${id}`);
  for (const seed of CREW) {
    const recruitable = STARTING_ROSTER.includes(seed.id) || COMPANIONS.includes(seed.id) || CONTRACTS.some((c) => c.objectives.some((o) => o.rewards.some((r) => r.kind === 'recruit' && r.crew === seed.id)));
    if (!recruitable) problems.push(`crew ${seed.id}: never joins`);
  }
  return problems;
}
