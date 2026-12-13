/**
 * Fights happen in place, on the site map, with the crew and the groups involved.
 */
import { expireSurface } from '../combat/environment';
import { applyCommand, createCombat, validateCommand } from '../combat/engine';
import type { CombatEvent, CombatState, HuntTarget, UnitSpawn } from '../combat/state';
import { getContract, getEnemy, getParley } from '../content';
import { octile, vecKey, type Vec } from '../geometry';
import { floodFill, pathTo } from '../grid/path';
import { forkSeed } from '../rng';
import type { FightRule, SkillId } from '../types';
import type { ExpeditionHostile, ExpeditionState, ExploreEvent } from './state';
import { offerSpoils } from './spoils';
import { collectBeats, defeatBeats, sightBeats } from './story';
import { hostileSees, JOIN_RADIUS, liveHostiles, reveal, spotter, watchingHostiles } from './vision';

/** XP for each threat point of hostiles defeated. */
export const XP_PER_THREAT = 5;
/** Groups within this walking distance of a fight hear it and come to look. */
export const NOISE_RANGE = 14;

/**
 * Groups drawn into a fight: the ones that started it, every group that can see a crew
 * member, and (repeatedly) any group within JOIN_RADIUS of a group already in.
 */
export function involvedGroups(exp: ExpeditionState, seed: number[]): number[] {
  // Watching groups, plus the seed groups even if they had stood down (they are attacked).
  const live = liveHostiles(exp).filter((h) => seed.includes(h.group) || !exp.groups[h.group]!.calm);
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

/**
 * `ambush.surprised`: the groups that lose their first turn (default: all of them).
 */
function buildCombat(exp: ExpeditionState, groups: number[], ambush?: { opener: string; surprised?: number[] }): { state: CombatState; events: CombatEvent[] } {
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
    ...(c.belt ? { items: { ...c.belt } } : {}),
    ...(exp.perks?.summonTurns ? { summonTurns: exp.perks.summonTurns } : {}),
  }));
  const hostiles = exp.hostiles.filter((h) => h.alive && groups.includes(h.group));
  // Hostiles on the move can end up sharing a tile: spread them out for the fight.
  const taken = new Set(exp.crew.map((c) => vecKey(c.pos)));
  const spotFor = (p: Vec): Vec => {
    if (!taken.has(vecKey(p))) return p;
    const free = [...floodFill(exp.map, p, { budget: 4 }).values()].sort((a, b) => a.cost - b.cost).find((n) => !taken.has(vecKey(n.pos)));
    return free ? free.pos : p;
  };
  for (const h of hostiles) {
    const pos = spotFor(h.pos);
    taken.add(vecKey(pos));
    units.push({
      id: h.id,
      name: h.name,
      faction: 'hostile',
      sourceId: h.template,
      tier: h.tier,
      glyph: h.glyph,
      pos: { ...pos },
      stats: structuredClone(h.stats),
      skills: [...h.skills],
      hp: h.hp,
      ...(h.charges ? { items: { ...h.charges } } : {}),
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
    rules: fightRules(exp, groups),
    ...(ambush ? { opener: ambush.opener, surprised: hostiles.filter((h) => !ambush.surprised || ambush.surprised.includes(h.group)).map((h) => h.id) } : {}),
  });
  return combat;
}

/** Set-piece rules of the groups in the fight (one per rule name). */
function fightRules(exp: ExpeditionState, groups: number[]): FightRule[] {
  const contract = getContract(exp.contractId);
  const out: FightRule[] = [];
  for (const g of groups) {
    const rule = contract.groups[g]?.rule;
    if (rule && !out.some((r) => r.name === rule.name)) out.push(rule);
  }
  return out;
}

function commitFight(exp: ExpeditionState, groups: number[], combat: { state: CombatState; events: CombatEvent[] }, ambush: boolean): ExploreEvent {
  forkSeed(exp.rng);
  const heard = raiseNoise(exp, groups);
  for (const h of exp.hostiles) if (groups.includes(h.group)) delete h.route;
  // Attacking a group that stood down ends the truce.
  for (const g of groups) delete exp.groups[g]!.calm;
  exp.parley = null;
  exp.combat = combat.state;
  exp.fightGroups = groups;
  exp.phase = 'combat';
  exp.stats.fights += 1;
  if (ambush) exp.stats.ambushes += 1;
  return { type: 'fightStarted', groups, ambush, events: combat.events, ...(heard.length ? { heard } : {}) };
}

/**
 * A fight is loud. Groups not in it but within NOISE_RANGE walking distance of the crew
 * leave their posts (or their patrol) and walk to where it happened, one tile per tick;
 * they stop there and keep watch. Returns those groups.
 */
export function raiseNoise(exp: ExpeditionState, fighting: number[]): number[] {
  const origin = exp.crew[0]!.pos;
  // The noise carries from everyone in the fight.
  const sources = [origin, ...exp.hostiles.filter((h) => h.alive && fighting.includes(h.group)).map((h) => h.pos)];
  const earshot = new Set<string>();
  for (const src of sources) for (const key of floodFill(exp.map, src, { budget: NOISE_RANGE }).keys()) earshot.add(key);
  const heard = new Set<number>();
  for (const h of watchingHostiles(exp)) {
    if (fighting.includes(h.group) || !earshot.has(vecKey(h.pos))) continue;
    heard.add(h.group);
  }
  if (heard.size === 0) return [];
  // Spots around the noise: free floor nearest the crew, one per investigator.
  const taken = new Set([...exp.crew.map((c) => vecKey(c.pos)), ...exp.hostiles.filter((h) => h.alive).map((h) => vecKey(h.pos))]);
  const spots = [...floodFill(exp.map, origin, { budget: 5 }).values()].sort((a, b) => a.cost - b.cost).map((n) => n.pos);
  for (const h of watchingHostiles(exp)) {
    if (!heard.has(h.group)) continue;
    const spot = spots.find((p) => !taken.has(vecKey(p)));
    if (!spot) continue;
    const path = pathTo(floodFill(exp.map, h.pos, { budget: Infinity }), spot);
    if (!path || path.length === 0) continue;
    taken.add(vecKey(spot));
    h.route = { kind: 'investigate', tiles: [{ ...h.pos }, ...path], at: 0, dir: 1 };
  }
  return [...heard].sort((a, b) => a - b);
}

/** Start a fight because a group spotted the crew. */
export function startFight(exp: ExpeditionState, seedGroups: number[]): ExploreEvent {
  const groups = involvedGroups(exp, seedGroups);
  return commitFight(exp, groups, buildCombat(exp, groups), false);
}

/**
 * A fight that opens out of a parley gone wrong for them: `group` is Surprised (others drawn
 * in are not) and `opener` acts first.
 */
export function startParleyAmbush(exp: ExpeditionState, group: number, opener: string): ExploreEvent {
  const groups = involvedGroups(exp, [group]);
  return commitFight(exp, groups, buildCombat(exp, groups, { opener, surprised: [group] }), true);
}

/**
 * A hostile spotted the crew. If its group talks first (a parley it hasn't had yet) and no
 * other group is watching the crew, the expedition waits on the parley; otherwise the
 * fight starts.
 */
export function engage(exp: ExpeditionState, seen: { hostile: ExpeditionHostile; crewId: string }): ExploreEvent[] {
  const events: ExploreEvent[] = [{ type: 'spotted', hostileId: seen.hostile.id, crewId: seen.crewId }];
  const group = exp.groups[seen.hostile.group]!;
  const parley = getContract(exp.contractId).groups[group.id]?.parley;
  const othersWatching = watchingHostiles(exp).some((h) => h.group !== group.id && exp.crew.some((c) => hostileSees(exp, h, c.pos)));
  if (parley && !group.talked && !othersWatching) {
    getParley(parley);
    group.talked = true;
    exp.phase = 'parley';
    exp.parley = { group: group.id, parley, crewId: seen.crewId, hostileId: seen.hostile.id };
    events.push({ type: 'parley', group: group.id, parley, crewId: seen.crewId, hostileId: seen.hostile.id });
    return events;
  }
  events.push(startFight(exp, [group.id]));
  return events;
}

/** Groups an ambush on `target` would draw in: the target's group, or groups near the blast. */
function ambushGroups(exp: ExpeditionState, target: Vec): number[] {
  const live = liveHostiles(exp);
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
    if (c.belt && unit.charges) c.belt = keptItems(unit.charges);
  }
  let xp = 0;
  const beatenIds: string[] = [];
  for (const h of exp.hostiles) {
    const unit = combat.units.find((u) => u.id === h.id);
    if (!unit) continue;
    h.pos = { ...unit.pos };
    h.hp = unit.hp;
    if (h.charges && unit.charges) h.charges = keptItems(unit.charges);
    if (unit.state !== 'active' && h.alive) {
      h.alive = false;
      beatenIds.push(h.id);
      xp += getEnemy(h.template).threat * XP_PER_THREAT;
    }
  }
  exp.killXp += xp;
  const beaten: number[] = [];
  for (const g of exp.groups) {
    if (!g.defeated && exp.hostiles.every((h) => h.group !== g.id || !h.alive)) {
      g.defeated = true;
      beaten.push(g.id);
    }
  }

  const events: ExploreEvent[] = [{ type: 'fightEnded', outcome: 'victory', xp }];
  for (const record of combat.siphoned) {
    if (!exp.haul.patterns.includes(record.skillId)) exp.haul.patterns.push(record.skillId);
  }
  exp.combat = null;
  exp.fightGroups = [];
  exp.phase = 'explore';
  events.push(...completeHunts(exp), ...defeatBeats(exp, beaten));
  // After the Hunts: a pattern that just completed one is not offered again.
  offerSpoils(exp, beatenIds, xp);
  reveal(exp);
  events.push(...sightBeats(exp));

  // Anyone else watching starts the next fight (or parley) right away.
  const seen = spotter(exp, exp.crew);
  if (seen) events.push(...engage(exp, seen));
  return events;
}

/** Items with charges left (used-up ones drop off the belt). */
function keptItems(charges: Record<string, number>): Record<string, number> {
  return Object.fromEntries(Object.entries(charges).filter(([, n]) => n > 0));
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
      events.push({ type: 'collected', objectiveId: o.id, by: null }, ...collectBeats(exp, o.id));
    }
  }
  return events;
}
