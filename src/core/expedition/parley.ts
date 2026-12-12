/**
 * Parleys (content/parleys.ts): a group that talks spotted the crew and the expedition
 * waits in the 'parley' phase until the player picks an option.
 */
import { DISCIPLINE_DEFS, getCrewSeed, getOrigin, getParley, getSkill, type ParleyDef, type ParleyOption } from '../content';
import { CAPTAIN_ID } from '../progression/captain';
import type { SkillId } from '../types';
import { engage, startFight, startParleyAmbush } from './fight';
import type { ExpeditionCrew, ExpeditionHostile, ExpeditionState, ExploreEvent } from './state';
import { spotter } from './vision';

/** The parley waiting for a choice, if any. */
export function pendingParley(exp: ExpeditionState): ParleyDef | null {
  return exp.phase === 'parley' && exp.parley ? getParley(exp.parley.parley) : null;
}

function beltTotal(exp: ExpeditionState, item: SkillId): number {
  return exp.crew.reduce((n, c) => n + (c.belt?.[item] ?? 0), 0);
}

/**
 * Who speaks for the crew on this option: the named crew member, someone with the class
 * or skill it needs (the one who was spotted if they qualify), else the one who was spotted.
 */
export function parleySpeaker(exp: ExpeditionState, option: ParleyOption): ExpeditionCrew | null {
  const spotted = exp.crew.find((c) => c.id === exp.parley?.crewId) ?? exp.crew[0] ?? null;
  const r = option.requires;
  if (!r) return spotted;
  const fits = (c: ExpeditionCrew) =>
    (!r.crew || c.id === r.crew) &&
    (!r.discipline || c.discipline === r.discipline) &&
    (!r.skill || c.skills.includes(r.skill)) &&
    (!r.origin || (c.id === CAPTAIN_ID && exp.captain?.origin === r.origin));
  if (spotted && fits(spotted)) return spotted;
  return exp.crew.find(fits) ?? null;
}

/** Why this option can't be picked, or null. */
export function parleyBlocker(exp: ExpeditionState, option: ParleyOption): string | null {
  const r = option.requires;
  if (r && !parleySpeaker(exp, option)) {
    if (r.crew) return `Needs ${getCrewSeed(r.crew).name} in the party`;
    if (r.discipline) {
      const name = DISCIPLINE_DEFS[r.discipline].name;
      return `Needs ${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name} in the party`;
    }
    if (r.skill) return `Needs ${getSkill(r.skill).name} on someone's bar`;
    if (r.origin) return `Needs a captain from ${getOrigin(r.origin).name}`;
  }
  const cost = option.cost;
  if (cost?.medgel && exp.medgel < cost.medgel) return `Needs ${cost.medgel} med-gel`;
  if (cost?.item && beltTotal(exp, cost.item) < (cost.count ?? 1)) return `Needs ${cost.count ?? 1} ${getSkill(cost.item).name} on a belt`;
  return null;
}

/** Take `count` of an item from the belts, the speaker's first. */
function spendItem(exp: ExpeditionState, speakerId: string, item: SkillId, count: number): void {
  const order = [...exp.crew].sort((a, b) => (a.id === speakerId ? -1 : b.id === speakerId ? 1 : 0));
  let left = count;
  for (const c of order) {
    const have = c.belt?.[item] ?? 0;
    if (!c.belt || have <= 0 || left <= 0) continue;
    const take = Math.min(have, left);
    left -= take;
    if (have - take > 0) c.belt[item] = have - take;
    else delete c.belt[item];
  }
}

/**
 * A hostile that stands down walks back to its post the way it came (a patrol stops
 * patrolling) and stays there, so it never parks in a corridor or on an objective.
 */
function goHome(h: ExpeditionHostile): void {
  const r = h.route;
  if (!r) return;
  const back = r.tiles.slice(0, r.at + 1).reverse();
  if (back.length > 1) h.route = { kind: 'investigate', tiles: back, at: 0, dir: 1 };
  else delete h.route;
}

/**
 * Settle the pending parley with option `index`. Costs are paid, deserters walk off, the
 * map is shared or a gift handed over, then the group fights, is ambushed, or stands down
 * (it stays where it is and ignores the crew until attacked).
 */
export function chooseParley(exp: ExpeditionState, index: number): ExploreEvent[] {
  const pending = exp.parley;
  const def = pendingParley(exp);
  if (!pending || !def) throw new Error('No parley to answer');
  const option = def.options[index];
  if (!option) throw new Error(`No parley option ${index}`);
  const blocked = parleyBlocker(exp, option);
  if (blocked) throw new Error(`Cannot pick that: ${blocked}`);
  const speaker = parleySpeaker(exp, option)!;
  const group = exp.groups[pending.group]!;

  if (option.cost?.medgel) exp.medgel -= option.cost.medgel;
  if (option.cost?.item) spendItem(exp, speaker.id, option.cost.item, option.cost.count ?? 1);

  const fled: string[] = [];
  if (option.desert) {
    const members = exp.hostiles.filter((h) => h.alive && h.group === group.id);
    for (const h of members.slice(1)) {
      if (h.tier !== 'minion' && h.tier !== 'standard') continue;
      h.alive = false;
      h.fled = true;
      delete h.route;
      fled.push(h.id);
    }
  }
  if (option.reveal) exp.explored.fill(1);
  if (option.gift) speaker.belt = { ...speaker.belt, [option.gift.item]: (speaker.belt?.[option.gift.item] ?? 0) + option.gift.count };

  exp.parley = null;
  exp.phase = 'explore';
  const events: ExploreEvent[] = [
    {
      type: 'parleyed',
      group: group.id,
      option: index,
      result: option.result,
      speaker: speaker.id,
      fled,
      revealed: !!option.reveal,
      ...(option.gift ? { gift: { crewId: speaker.id, item: option.gift.item, count: option.gift.count } } : {}),
    },
  ];
  if (option.result === 'standDown') {
    group.calm = true;
    for (const h of exp.hostiles) if (h.group === group.id) goHome(h);
    // Someone else may have the crew in sight already.
    const seen = spotter(exp, exp.crew);
    if (seen) events.push(...engage(exp, seen));
  } else if (option.result === 'ambush') {
    events.push(startParleyAmbush(exp, group.id, speaker.id));
  } else {
    events.push(startFight(exp, [group.id]));
  }
  return events;
}
