/**
 * Story beats (content/stories.ts) during an expedition: each fires once, as a `story`
 * event, when its trigger happens. Beats whose speaker is not in the party are skipped.
 */
import { CREW, getContract, STORIES, type BeatSpeaker, type BeatTrigger, type StoryBeat } from '../content';
import { DISCIPLINES, type CrewId } from '../types';
import { CAPTAIN_ID } from '../progression/captain';
import type { ExpeditionState, ExploreEvent } from './state';
import { visibleTiles } from './vision';

/** A spoken line, ready to show. `crewId` is set when a crew member in the party speaks. */
export interface StoryLine {
  speaker: string;
  crewId?: CrewId;
  line: string;
}

/** The client's name without the bracketed note ("Taro Lindqvist (by beacon)" -> "Taro Lindqvist"). */
export function clientName(client: string): string {
  return client.replace(/\s*\(.*\)\s*$/, '');
}

/** Who says a beat in this party, or null if that crew member or class is not along. */
export function beatSpeaker(exp: ExpeditionState, speaker: BeatSpeaker): { name: string; crewId?: CrewId } | null {
  if (speaker === 'client') return { name: clientName(getContract(exp.contractId).client) };
  const crewSpeaker = (id: CrewId | undefined) => {
    const c = exp.crew.find((x) => x.id === id);
    return c ? { name: c.name, crewId: c.id } : null;
  };
  if (speaker === 'lead') return crewSpeaker(exp.crew[0]?.id);
  if (speaker === 'captain') return crewSpeaker(exp.captain ? CAPTAIN_ID : undefined);
  if ((DISCIPLINES as string[]).includes(speaker)) return crewSpeaker(exp.crew.find((c) => c.discipline === speaker)?.id);
  if (CREW.some((s) => s.id === speaker)) return crewSpeaker(speaker);
  // A named character. If it is a crew member who is along (Taro on his own contract), show them.
  const along = exp.crew.find((c) => c.name === speaker || c.name.split(' ')[0] === speaker);
  return along ? { name: speaker, crewId: along.id } : { name: speaker };
}

/** Does the beat's life-path condition hold for this party's captain? */
export function beatApplies(exp: ExpeditionState, beat: StoryBeat): boolean {
  const want = beat.if;
  if (!want) return true;
  if (want.choice && exp.choices?.[want.choice.id] !== want.choice.option) return false;
  if (!want.origin && !want.career && !want.break && !want.companion && want.choice) return true;
  const c = exp.captain;
  if (!c) return false;
  return (
    (!want.origin || want.origin === c.origin) &&
    (!want.career || want.career === c.career) &&
    (!want.break || want.break === c.break) &&
    (!want.companion || want.companion === c.companion)
  );
}

/** Fire the unseen beats whose trigger matches, in order. */
function fire(exp: ExpeditionState, match: (t: BeatTrigger) => boolean): ExploreEvent[] {
  const beats = STORIES[exp.contractId] ?? [];
  const events: ExploreEvent[] = [];
  beats.forEach((beat, i) => {
    const seen = (exp.beatsSeen ??= []);
    if (seen.includes(i) || !match(beat.trigger)) return;
    seen.push(i);
    if (!beatApplies(exp, beat)) return;
    const who = beatSpeaker(exp, beat.speaker);
    if (!who) return;
    events.push({ type: 'story', beat: i, speaker: who.name, ...(who.crewId ? { crewId: who.crewId } : {}), line: beat.line });
  });
  return events;
}

/** Lines for the start of the contract (and any group in sight from the airlock). */
export function arrivalBeats(exp: ExpeditionState): ExploreEvent[] {
  return [...fire(exp, (t) => t.on === 'arrive'), ...sightBeats(exp)];
}

/** Lines for groups the crew can see for the first time. */
export function sightBeats(exp: ExpeditionState): ExploreEvent[] {
  const beats = STORIES[exp.contractId] ?? [];
  const waiting = beats.some((b, i) => b.trigger.on === 'see' && !(exp.beatsSeen ?? []).includes(i));
  if (!waiting) return [];
  const visible = visibleTiles(exp);
  const inSight = new Set(exp.hostiles.filter((h) => h.alive && visible.has(h.pos.y * exp.map.width + h.pos.x)).map((h) => h.group));
  return fire(exp, (t) => t.on === 'see' && inSight.has(t.group));
}

export function collectBeats(exp: ExpeditionState, objectiveId: string): ExploreEvent[] {
  return fire(exp, (t) => t.on === 'collect' && t.objective === objectiveId);
}

export function reachBeats(exp: ExpeditionState, mark: number): ExploreEvent[] {
  return fire(exp, (t) => t.on === 'reach' && t.mark === mark);
}

export function defeatBeats(exp: ExpeditionState, groups: number[]): ExploreEvent[] {
  return fire(exp, (t) => t.on === 'defeat' && groups.includes(t.group));
}

/** The lines after a successful extraction (for the debrief). Does not change the state. */
export function epilogue(exp: ExpeditionState): StoryLine[] {
  const out: StoryLine[] = [];
  for (const beat of STORIES[exp.contractId] ?? []) {
    if (beat.trigger.on !== 'extract' || !beatApplies(exp, beat)) continue;
    const who = beatSpeaker(exp, beat.speaker);
    if (who) out.push({ speaker: who.name, ...(who.crewId ? { crewId: who.crewId } : {}), line: beat.line });
  }
  return out;
}
