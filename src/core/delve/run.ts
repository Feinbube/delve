/**
 * A delve run: the party's trip down the derelict, from launch to extraction or wipe.
 *
 * Loop:  map -> enterRoom -> (combat -> finishCombat -> loot/imprint choices) -> map ...
 * Exits: extract() at an extraction point or after a deck boss (keeps captured skills),
 *        or a party wipe (loses everything captured this run).
 *
 * Loadouts are frozen when the run starts: the skill bar you bring is the one you fight with.
 */
import { createCombat } from '../combat/engine';
import type { CombatEvent, CombatState, UnitSpawn } from '../combat/state';
import { DISCIPLINE_DEFS, ENEMIES, getEnemy, getSkill } from '../content';
import { archiveSkills, crewStats, loadoutSkills, MAX_PARTY_SIZE, validateLoadout, type MetaState } from '../crew/meta';
import { createRng, chance, forkSeed, nextInt, pick, shuffle, type RngState } from '../rng';
import type { CrewId, Discipline, SkillId, TemplateId, UnitStats } from '../types';
import { generateDeck, getRoom, type Deck, type Room } from './deck';
import { enemySpawns, generateRoomLayout, pickEnemies, threatBudget } from './encounter';

export interface RunMember {
  crewId: CrewId;
  name: string;
  discipline: Discipline;
  stats: UnitStats;
  /** Frozen skill bar for this run. */
  skills: SkillId[];
  hp: number;
}

/** After a fight, one choice per siphoned foe: pick one of its skills to imprint. */
export interface ImprintChoice {
  templateId: TemplateId;
  templateName: string;
  options: SkillId[];
}

export type RunPhase = 'map' | 'combat' | 'loot' | 'extracted' | 'wiped';

export interface RunState {
  seed: number;
  rng: RngState;
  depth: number;
  deck: Deck;
  roomId: string;
  party: RunMember[];
  /** Consumable: heal a crew member for half their max HP between fights. */
  medgel: number;
  /** Rises with every room entered; feeds the threat budget. Push your luck. */
  alert: number;
  /** Captured this run; only archived on extraction. */
  pendingImprints: SkillId[];
  imprintChoices: ImprintChoice[];
  /** Archive at launch plus pending imprints — used to offer only new skills. */
  knownSkills: SkillId[];
  phase: RunPhase;
  combat: CombatState | null;
  roomsCleared: number;
  log: string[];
}

export function startRun(meta: MetaState, partyIds: CrewId[], seed: number): RunState {
  if (partyIds.length < 1 || partyIds.length > MAX_PARTY_SIZE) {
    throw new Error(`A delve party needs 1-${MAX_PARTY_SIZE} crew members`);
  }
  if (new Set(partyIds).size !== partyIds.length) throw new Error('Duplicate crew member in party');
  const party: RunMember[] = partyIds.map((id) => {
    const member = meta.roster.find((c) => c.id === id);
    if (!member) throw new Error(`Unknown crew member ${id}`);
    const problems = validateLoadout(meta, member);
    if (problems.length > 0) throw new Error(`${member.name}'s loadout is invalid: ${problems.join('; ')}`);
    const stats = crewStats(member);
    return { crewId: id, name: member.name, discipline: member.discipline, stats, skills: loadoutSkills(member.loadout), hp: stats.maxHp };
  });
  const rng = createRng(seed);
  const deck = generateDeck(rng, 1);
  return {
    seed,
    rng,
    depth: 1,
    deck,
    roomId: deck.entryId,
    party,
    medgel: 1,
    alert: 0,
    pendingImprints: [],
    imprintChoices: [],
    knownSkills: [...meta.archive],
    phase: 'map',
    combat: null,
    roomsCleared: 0,
    log: [`Deck 1: ${deck.faction} signatures detected.`],
  };
}

export function currentRoom(run: RunState): Room {
  return getRoom(run.deck, run.roomId);
}

export function nextRooms(run: RunState): Room[] {
  if (run.phase !== 'map') return [];
  return currentRoom(run).next.map((id) => getRoom(run.deck, id));
}

/** Enter an adjacent room. Fights return their opening combat events. */
export function enterRoom(run: RunState, roomId: string): CombatEvent[] {
  if (!nextRooms(run).some((r) => r.id === roomId)) throw new Error(`Room ${roomId} is not reachable`);
  const room = getRoom(run.deck, roomId);
  run.roomId = roomId;
  room.visited = true;
  run.alert += 1;

  switch (room.kind) {
    case 'combat':
    case 'elite':
    case 'boss':
      return startRoomCombat(run, room);
    case 'cache': {
      const gel = nextInt(run.rng, 1, 2);
      run.medgel += gel;
      run.log.push(`Supply cache: +${gel} med-gel.`);
      if (chance(run.rng, 0.35)) {
        const shard = randomUnknownFactionSkill(run);
        if (shard) {
          run.pendingImprints.push(shard);
          run.knownSkills.push(shard);
          run.log.push(`Recovered a neural data shard: ${getSkill(shard).name}.`);
        }
      }
      run.roomsCleared += 1;
      return [];
    }
    case 'medbay':
      for (const m of run.party) m.hp = Math.min(m.stats.maxHp, m.hp + Math.ceil(m.stats.maxHp / 2));
      run.log.push('Medbay: the crew patch themselves up.');
      run.roomsCleared += 1;
      return [];
    case 'extraction':
      run.log.push('Extraction point secured. You may leave with your spoils.');
      run.roomsCleared += 1;
      return [];
    case 'entry':
      return [];
  }
}

function randomUnknownFactionSkill(run: RunState): SkillId | null {
  const known = new Set(run.knownSkills);
  const candidates = ENEMIES.filter((e) => e.faction === run.deck.faction && e.tier !== 'boss' && e.tier !== 'elite')
    .flatMap((e) => e.skills)
    .filter((id) => !known.has(id) && getSkill(id).capturable);
  return candidates.length > 0 ? pick(run.rng, [...new Set(candidates)]) : null;
}

function startRoomCombat(run: RunState, room: Room): CombatEvent[] {
  const seed = forkSeed(run.rng);
  const roomRng = createRng(seed);
  const layout = generateRoomLayout(roomRng);
  const budget = threatBudget(run.depth, room.kind, run.alert);
  const templates = pickEnemies(roomRng, run.deck.faction, room.kind, budget);
  const crewTiles = shuffle(roomRng, [...layout.crewSpawns]);
  const crew: UnitSpawn[] = run.party.map((m, i) => ({
    id: m.crewId,
    name: m.name,
    faction: 'crew',
    sourceId: m.crewId,
    tier: 'crew',
    glyph: DISCIPLINE_DEFS[m.discipline].glyph,
    pos: crewTiles[i % crewTiles.length]!,
    stats: m.stats,
    skills: m.skills,
    hp: Math.max(1, m.hp),
  }));
  const hostiles = enemySpawns(roomRng, templates, layout.hostileSpawns, run.depth);
  const { state, events } = createCombat({ seed: forkSeed(roomRng), map: layout.map, units: [...crew, ...hostiles] });
  run.combat = state;
  run.phase = 'combat';
  run.log.push(`${room.kind === 'boss' ? 'Boss fight' : 'Contact'}: ${templates.map((t) => t.name).join(', ')}.`);
  return events;
}

/** Wrap up a finished fight: carry HP over, offer imprints, or end the run on a wipe. */
export function finishCombat(run: RunState): void {
  const combat = run.combat;
  if (!combat || run.phase !== 'combat') throw new Error('No combat to finish');
  if (combat.outcome === 'ongoing') throw new Error('Combat is still ongoing');
  const room = currentRoom(run);
  run.combat = null;

  if (combat.outcome === 'defeat') {
    run.phase = 'wiped';
    run.log.push(`The crew fell on deck ${run.depth}. ${run.pendingImprints.length} captured skill(s) lost.`);
    return;
  }

  for (const member of run.party) {
    const unit = combat.units.find((u) => u.id === member.crewId);
    // Downed crew get back up after the fight, barely.
    if (unit) member.hp = unit.state === 'active' ? unit.hp : 1;
  }
  run.roomsCleared += 1;
  if (room.kind === 'elite' || room.kind === 'boss') run.medgel += 1;

  const known = new Set(run.knownSkills);
  const offered = new Set<SkillId>();
  for (const siphon of combat.siphoned) {
    const options = siphon.skills.filter((id) => !known.has(id) && !offered.has(id));
    if (options.length === 0) continue;
    options.forEach((id) => offered.add(id));
    run.imprintChoices.push({ templateId: siphon.templateId, templateName: getEnemy(siphon.templateId).name, options });
  }
  run.phase = run.imprintChoices.length > 0 ? 'loot' : 'map';
  run.log.push(room.kind === 'boss' ? `Deck ${run.depth} boss defeated!` : 'Room cleared.');
}

/** Resolve the first pending imprint choice. `null` discards it. */
export function chooseImprint(run: RunState, skillId: SkillId | null): void {
  if (run.phase !== 'loot') throw new Error('No imprint to choose');
  const choice = run.imprintChoices.shift()!;
  if (skillId !== null) {
    if (!choice.options.includes(skillId)) throw new Error(`${skillId} is not an option`);
    run.pendingImprints.push(skillId);
    run.knownSkills.push(skillId);
    run.log.push(`Imprinted ${getSkill(skillId).name} from ${choice.templateName}.`);
  }
  // A later choice may have offered the same skill: drop options that are now known.
  for (const c of run.imprintChoices) c.options = c.options.filter((id) => id !== skillId);
  run.imprintChoices = run.imprintChoices.filter((c) => c.options.length > 0);
  if (run.imprintChoices.length === 0) run.phase = 'map';
}

export function useMedgel(run: RunState, crewId: CrewId): void {
  if (run.phase !== 'map') throw new Error('Med-gel can only be used between fights');
  if (run.medgel <= 0) throw new Error('No med-gel left');
  const member = run.party.find((m) => m.crewId === crewId);
  if (!member) throw new Error(`Unknown crew member ${crewId}`);
  member.hp = Math.min(member.stats.maxHp, member.hp + Math.ceil(member.stats.maxHp / 2));
  run.medgel -= 1;
}

export function bossDefeated(run: RunState): boolean {
  return run.roomId === run.deck.bossId && run.phase !== 'combat';
}

export function canExtract(run: RunState): boolean {
  return run.phase === 'map' && (currentRoom(run).kind === 'extraction' || bossDefeated(run));
}

export function extract(run: RunState): void {
  if (!canExtract(run)) throw new Error('Cannot extract here');
  run.phase = 'extracted';
  run.log.push(`Extracted from deck ${run.depth} with ${run.pendingImprints.length} new skill(s).`);
}

export function canDescend(run: RunState): boolean {
  return run.phase === 'map' && bossDefeated(run);
}

/** Go deeper: a new deck, harder foes, and everything captured still at stake. */
export function descend(run: RunState): void {
  if (!canDescend(run)) throw new Error('Defeat the deck boss before descending');
  run.depth += 1;
  run.deck = generateDeck(run.rng, run.depth);
  run.roomId = run.deck.entryId;
  run.alert = Math.floor(run.alert / 2);
  run.log.push(`Deck ${run.depth}: ${run.deck.faction} signatures detected.`);
}

export interface RunSummary {
  outcome: 'extracted' | 'wiped';
  depth: number;
  roomsCleared: number;
  archived: SkillId[];
  lost: SkillId[];
}

/** Apply a finished run to the persistent meta state. */
export function settleRun(meta: MetaState, run: RunState): RunSummary {
  if (run.phase !== 'extracted' && run.phase !== 'wiped') throw new Error('Run is not over');
  meta.stats.runs += 1;
  meta.stats.deepestDeck = Math.max(meta.stats.deepestDeck, run.depth);
  if (run.phase === 'extracted') {
    meta.stats.extractions += 1;
    const archived = archiveSkills(meta, run.pendingImprints);
    return { outcome: 'extracted', depth: run.depth, roomsCleared: run.roomsCleared, archived, lost: [] };
  }
  meta.stats.wipes += 1;
  return { outcome: 'wiped', depth: run.depth, roomsCleared: run.roomsCleared, archived: [], lost: [...run.pendingImprints] };
}
