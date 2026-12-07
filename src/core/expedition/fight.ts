/**
 * Fights happen in place, on the site map, with the crew and the groups involved.
 */
import { expireSurface } from '../combat/environment';
import { applyCommand, createCombat, validateCommand } from '../combat/engine';
import type { CombatEvent, CombatState, HuntTarget, UnitSpawn } from '../combat/state';
import { getContract, getEnemy } from '../content';
import { octile, type Vec } from '../geometry';
import { forkSeed } from '../rng';
import type { SkillId } from '../types';
import type { ExpeditionState, ExploreEvent } from './state';
import { hostileSees, JOIN_RADIUS, reveal, spotter, watchingHostiles } from './vision';

/** XP for each threat point of hostiles defeated. */
export const XP_PER_THREAT = 5;

/**
 * Groups drawn into a fight: the ones that started it, every group that can see a crew
 * member, and (repeatedly) any group within JOIN_RADIUS of a group already in.
 */
export function involvedGroups(exp: ExpeditionState, seed: number[]): number[] {
  const live = watchingHostiles(exp);
  const inFight = new Set(seed);
  for (const h of live) if (exp.crew.some((c) => hostileSees(exp, h, c.pos))) inFight.add(h.group);
  let grew = true;
  while (grew) {
    grew = false;
    for (const h of live) {
      if (inFight.has(h.group)) continue;
      if (live.some((o) => inFight.has(o.group) && octile(o.pos, h.pos) <= JOIN_RADIUS)) {
        inFight.add(h.group);
        grew = true;
      }
    }
  }
  return [...inFight].sort((a, b) => a - b);
}

function buildCombat(exp: ExpeditionState, groups: number[], ambush?: { opener: string }): { state: CombatState; events: CombatEvent[] } {
  const units: UnitSpawn[] = exp.crew.map((c) => ({
    id: c.id,
    name: c.name,
    faction: 'crew',
    sourceId: c.id,
    tier: 'crew',
    glyph: c.glyph,
    pos: { ...c.pos },
    stats: structuredClone(c.stats),
    skills: [...c.skills],
    hp: c.hp,
    ...(c.artifact ? { artifact: c.artifact } : {}),
    ...(exp.perks?.summonTurns ? { summonTurns: exp.perks.summonTurns } : {}),
  }));
  const hostiles = exp.hostiles.filter((h) => h.alive && groups.includes(h.group));
  for (const h of hostiles) {
    units.push({
      id: h.id,
      name: h.name,
      faction: 'hostile',
      sourceId: h.template,
      tier: h.tier,
      glyph: h.glyph,
      pos: { ...h.pos },
      stats: structuredClone(h.stats),
      skills: [...h.skills],
      hp: h.hp,
    });
  }
  // Fork the seed from a copy so a rejected ambush leaves the expedition untouched.
  const rng = structuredClone(exp.rng);
  const seed = forkSeed(rng);
  const combat = createCombat({
    map: exp.map,
    units,
    seed,
    archive: [...exp.known, ...exp.haul.patterns],
    hunts: openHunts(exp, hostiles.map((h) => h.id)),
    ...(ambush ? { opener: ambush.opener, surprised: hostiles.map((h) => h.id) } : {}),
  });
  return combat;
}

function commitFight(exp: ExpeditionState, groups: number[], combat: { state: CombatState; events: CombatEvent[] }, ambush: boolean): ExploreEvent {
  forkSeed(exp.rng);
  exp.combat = combat.state;
  exp.fightGroups = groups;
  exp.phase = 'combat';
  exp.stats.fights += 1;
  if (ambush) exp.stats.ambushes += 1;
  return { type: 'fightStarted', groups, ambush, events: combat.events };
}

/** Start a fight because a group spotted the crew. */
export function startFight(exp: ExpeditionState, seedGroups: number[]): ExploreEvent {
  const groups = involvedGroups(exp, seedGroups);
  return commitFight(exp, groups, buildCombat(exp, groups), false);
}

/** Groups an ambush on `target` would draw in: the target's group, or groups near the blast. */
function ambushGroups(exp: ExpeditionState, target: Vec): number[] {
  const live = watchingHostiles(exp);
  const hit = live.find((h) => h.pos.x === target.x && h.pos.y === target.y);
  if (hit) return [hit.group];
  return [...new Set(live.filter((h) => octile(h.pos, target) <= JOIN_RADIUS).map((h) => h.group))];
}

/** Why this ambush can't happen, or null if it can. */
export function ambushBlocker(exp: ExpeditionState, crewId: string, skillId: SkillId, target: Vec, option?: SkillId): string | null {
  if (exp.phase !== 'explore') return 'Already fighting';
  if (!exp.crew.some((c) => c.id === crewId)) return 'Unknown crew member';
  const groups = ambushGroups(exp, target);
  if (groups.length === 0) return 'No enemies close enough to ambush';
  const combat = buildCombat(exp, involvedGroups(exp, groups), { opener: crewId });
  return validateCommand(combat.state, { type: 'useSkill', unitId: crewId, skillId, target, ...(option ? { option } : {}) });
}

/**
 * Open a fight with a skill used before the enemies know you are there: the involved
 * groups are Surprised (they lose their first turn) and the ambusher acts first.
 * Returns the fight's opening events followed by the ambush skill's events.
 */
export function ambush(exp: ExpeditionState, crewId: string, skillId: SkillId, target: Vec, option?: SkillId): { start: ExploreEvent; opening: CombatEvent[] } {
  const problem = ambushBlocker(exp, crewId, skillId, target, option);
  if (problem) throw new Error(`Cannot ambush: ${problem}`);
  const groups = involvedGroups(exp, ambushGroups(exp, target));
  const combat = buildCombat(exp, groups, { opener: crewId });
  const start = commitFight(exp, groups, combat, true);
  const opening = applyCommand(exp.combat!, { type: 'useSkill', unitId: crewId, skillId, target, ...(option ? { option } : {}) });
  return { start, opening };
}

/**
 * Bring a finished fight back into the expedition. Victory: HP carries over (downed crew
 * get up with 1 HP), destroyed props stay destroyed, temporary surfaces burn out,
 * patterns go into the haul and complete Hunts. Defeat: the crew is wiped.
 */
export function finishFight(exp: ExpeditionState): ExploreEvent[] {
  const combat = exp.combat;
  if (!combat || combat.outcome === 'ongoing') throw new Error('No finished fight');
  exp.stats.rounds += combat.round;
  if (combat.outcome === 'defeat') {
    exp.phase = 'wiped';
    exp.combat = null;
    return [{ type: 'fightEnded', outcome: 'defeat', xp: 0 }];
  }

  const map = combat.map;
  for (const [key, surface] of Object.entries(map.surfaces)) {
    let s = surface;
    while (s.turnsLeft !== null) {
      expireSurface(map, key, s);
      const next = map.surfaces[key];
      if (!next) break;
      s = next;
    }
  }
  exp.map = map;

  for (const c of exp.crew) {
    const unit = combat.units.find((u) => u.id === c.id)!;
    c.pos = { ...unit.pos };
    c.hp = unit.state === 'active' ? unit.hp : Math.max(1, Math.floor(c.stats.maxHp * (exp.perks?.downedHp ?? 0)));
  }
  let xp = 0;
  for (const h of exp.hostiles) {
    const unit = combat.units.find((u) => u.id === h.id);
    if (!unit) continue;
    h.pos = { ...unit.pos };
    h.hp = unit.hp;
    if (unit.state !== 'active' && h.alive) {
      h.alive = false;
      xp += getEnemy(h.template).threat * XP_PER_THREAT;
    }
  }
  exp.killXp += xp;
  for (const g of exp.groups) {
    if (exp.hostiles.every((h) => h.group !== g.id || !h.alive)) g.defeated = true;
  }

  const events: ExploreEvent[] = [{ type: 'fightEnded', outcome: 'victory', xp }];
  for (const record of combat.siphoned) {
    if (!exp.haul.patterns.includes(record.skillId)) exp.haul.patterns.push(record.skillId);
  }
  exp.combat = null;
  exp.fightGroups = [];
  exp.phase = 'explore';
  events.push(...completeHunts(exp));
  reveal(exp);

  // Anyone else watching starts the next fight right away.
  const seen = spotter(exp, exp.crew);
  if (seen) events.push({ type: 'spotted', hostileId: seen.hostile.id, crewId: seen.crewId }, startFight(exp, [seen.hostile.group]));
  return events;
}

/** Open Hunt objectives whose named carrier is among `ids`. */
function openHunts(exp: ExpeditionState, ids: string[]): HuntTarget[] {
  const contract = getContract(exp.contractId);
  const out: HuntTarget[] = [];
  for (const o of exp.objectives) {
    const def = contract.objectives.find((d) => d.id === o.id);
    if (o.done || def?.kind !== 'hunt') continue;
    const carrier = exp.hostiles.find((h) => h.key === def.carrier && ids.includes(h.id));
    if (carrier) out.push({ unitId: carrier.id, skillId: def.skill });
  }
  return out;
}

/** Mark Hunt objectives whose pattern is in the haul. */
export function completeHunts(exp: ExpeditionState): ExploreEvent[] {
  const events: ExploreEvent[] = [];
  const contract = getContract(exp.contractId);
  for (const o of exp.objectives) {
    if (o.done) continue;
    const def = contract.objectives.find((d) => d.id === o.id);
    if (def?.kind === 'hunt' && exp.haul.patterns.includes(def.skill)) {
      o.done = true;
      exp.haul.objectives.push(o.id);
      events.push({ type: 'collected', objectiveId: o.id, by: null });
    }
  }
  return events;
}
