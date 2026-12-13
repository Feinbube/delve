/**
 * The saga's rules: which black box entry or crossroads waits for the player, what a choice
 * does, how choices move the threat of later contracts, and the ending they add up to.
 * Content is in content/saga.ts.
 */
import { BLACK_BOX, CROSSROADS, ENDING_CODA, ENDINGS, GATE_CHOICE, type BlackBoxLog, type CrossroadsDef, type CrossroadsOption, type ThreatShift } from '../content/saga';
import type { ContractDef } from '../content/contracts';
import type { SceneLine } from '../content/lifepath';
import { bondOf, CREW, TALK_AFTER_OUTINGS, TALKS, type BondDef, type TalkDef } from '../content';
import { DISCIPLINES, type CrewId, type Discipline } from '../types';
import { grantReward } from '../expedition/results';
import { CAPTAIN_ID } from './captain';
import type { MetaState } from './meta';

const completed = (meta: MetaState, id: string) => meta.contracts[id]?.completed === true;

export function getCrossroads(id: string): CrossroadsDef {
  const def = id === GATE_CHOICE.id ? GATE_CHOICE : CROSSROADS.find((c) => c.id === id);
  if (!def) throw new Error(`Unknown crossroads: ${id}`);
  return def;
}

/** Black box entries the ship can play: their contract came home. */
export function blackBox(meta: MetaState): BlackBoxLog[] {
  return BLACK_BOX.filter((log) => completed(meta, log.after));
}

/** The next black box entry nobody has listened to yet, if any. */
export function unheardLog(meta: MetaState): BlackBoxLog | null {
  return blackBox(meta).find((log) => !meta.heardLogs?.includes(log.id)) ?? null;
}

export function hearLog(meta: MetaState, id: string): void {
  const heard = (meta.heardLogs ??= []);
  if (!heard.includes(id)) heard.push(id);
}

/** A crossroads waiting for an answer (not the gate: the ending asks that one). */
export function pendingCrossroads(meta: MetaState): CrossroadsDef | null {
  return (
    CROSSROADS.find(
      (c) => completed(meta, c.after) && meta.choices?.[c.id] === undefined && (!c.requires?.crew || meta.roster.some((m) => m.id === c.requires!.crew)),
    ) ?? null
  );
}

/** The option chosen at a crossroads, if it was answered. */
export function chosen(meta: MetaState, crossroadsId: string): CrossroadsOption | null {
  const pick = meta.choices?.[crossroadsId];
  if (pick === undefined) return null;
  return getCrossroads(crossroadsId).options.find((o) => o.id === pick) ?? null;
}

/** Answer a crossroads: record it and pay its rewards. Answers are final. */
export function chooseCrossroads(meta: MetaState, crossroadsId: string, optionId: string): CrossroadsOption {
  const def = getCrossroads(crossroadsId);
  const option = def.options.find((o) => o.id === optionId);
  if (!option) throw new Error(`Unknown option ${optionId} at ${crossroadsId}`);
  if (meta.choices?.[crossroadsId] !== undefined) throw new Error(`Already answered: ${crossroadsId}`);
  (meta.choices ??= {})[crossroadsId] = optionId;
  for (const reward of option.rewards ?? []) grantReward(meta, reward);
  return option;
}

/** Threat changes from choices that apply to this contract, with their reasons. */
export function threatShifts(meta: Pick<MetaState, 'choices'>, contract: ContractDef): ThreatShift[] {
  const out: ThreatShift[] = [];
  for (const [id, pick] of Object.entries(meta.choices ?? {})) {
    const option = getCrossroads(id).options.find((o) => o.id === pick);
    for (const t of option?.threat ?? []) {
      if (t.contracts?.includes(contract.id) || (t.faction && t.faction === contract.faction)) out.push(t);
    }
  }
  return out;
}

/** The ending the save has earned: the gate's answer (closed if unanswered), each crossroads' lines, the coda. */
export function endingFor(meta: MetaState): { title: string; lines: SceneLine[] } {
  const gate = meta.choices?.[GATE_CHOICE.id] ?? 'close';
  const base = ENDINGS[gate] ?? ENDINGS.close!;
  const choices = CROSSROADS.flatMap((c) => chosen(meta, c.id)?.ending ?? []);
  return { title: base.title, lines: [...base.lines, ...choices, ...ENDING_CODA] };
}

/** A scene line ready to show: who says it (a crew member's id when one of them does). */
export interface SpokenLine {
  name: string;
  crewId?: CrewId;
  line: string;
}

/**
 * Resolve speakers: 'captain', a crew id or a class speak only if aboard (a class: the first
 * crew member of it who is not the captain, else the captain); anything else is a name.
 */
export function speakLines(meta: MetaState, lines: SceneLine[]): SpokenLine[] {
  const out: SpokenLine[] = [];
  for (const l of lines) {
    if (l.speaker === 'captain') {
      if (meta.captain) out.push({ name: meta.captain.name, crewId: CAPTAIN_ID, line: l.line });
      continue;
    }
    if ((DISCIPLINES as readonly string[]).includes(l.speaker)) {
      const of = meta.roster.filter((m) => m.discipline === (l.speaker as Discipline));
      const who = of.find((m) => m.id !== CAPTAIN_ID) ?? of[0];
      if (who) out.push({ name: who.name, crewId: who.id, line: l.line });
      continue;
    }
    const member = meta.roster.find((m) => m.id === l.speaker);
    if (member) {
      out.push({ name: member.name, crewId: member.id, line: l.line });
      continue;
    }
    if (isCrewId(l.speaker)) continue; // A recruit who is not aboard says nothing.
    const named = meta.roster.find((m) => m.name === l.speaker || m.name.split(' ')[0] === l.speaker);
    out.push({ name: l.speaker, ...(named ? { crewId: named.id } : {}), line: l.line });
  }
  return out;
}

function isCrewId(id: string): boolean {
  return CREW.some((c) => c.id === id);
}

/** Crew who want a word: aboard, home from enough contracts, no bond yet. */
export function pendingTalks(meta: MetaState): TalkDef[] {
  return TALKS.filter((t) => {
    const m = meta.roster.find((x) => x.id === t.crew);
    return m !== undefined && !m.bond && (m.outings ?? 0) >= TALK_AFTER_OUTINGS;
  });
}

/** Answer a crew member's talk: the bond is theirs for good. */
export function chooseBond(meta: MetaState, crew: CrewId, bondId: string): BondDef {
  const member = meta.roster.find((m) => m.id === crew);
  if (!member) throw new Error(`Not aboard: ${crew}`);
  if (member.bond) throw new Error(`${member.name} already has a bond`);
  const bond = bondOf(crew, bondId);
  if (!bond) throw new Error(`Unknown bond ${bondId} for ${crew}`);
  member.bond = bond.id;
  return bond;
}
