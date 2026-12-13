/**
 * Headless balance simulation: the AI plays whole campaigns.
 *
 *   npm run sim                         # 8 campaigns
 *   npm run sim -- --runs 20 --seed 7
 *   npm run sim -- --difficulty veteran   # or story
 *   npm run sim -- --trace voice_signal   # also print each try of one contract
 *   npm run sim -- --stop-tier 2          # stop once every tier 1-2 contract was tried
 *
 * Each campaign starts from a quick-started captain (origin, career, break, companion and
 * repair picked from the run number, so runs are repeatable) and plays like a sensible player: take the next
 * contract on the board, slot Neural Siphon when there is a Hunt, spend skill points,
 * install implants, socket artifacts, and replay a finished contract for XP after a wipe. The combat AI
 * plays both sides. Prints, per contract, how often the crew pulls it off and how long
 * fights take: the numbers to watch when tuning content.
 */
import {
  applyResult,
  autopilot,
  autoSpend,
  equipArtifact,
  BAR_SIZE,
  BOARD_CONTRACTS,
  boardContracts,
  BREAKS,
  CAREERS,
  COMPANIONS,
  getContract,
  getEnemy,
  getSkill,
  getTree,
  implantSockets,
  installImplant,
  secondaryBlocker,
  setSecondary,
  levelOf,
  LIVERIES,
  ORIGINS,
  partySize,
  quickStart,
  recordLaunch,
  REPAIRS,
  setBarSlot,
  startExpedition,
  type CombatEvent,
  type ContractDef,
  type CrewMember,
  type Difficulty,
  type Discipline,
  type LifePath,
  type MetaState,
  type SkillId,
  unlockedSkills,
  validateBar,
} from '../src/core';

/** Prologue chapters are played before the hub opens: the sim starts after them. */
const CONTRACTS = BOARD_CONTRACTS;

/** A life path for run `n`: every origin, career, break, companion and repair comes up in turn. */
function lifePath(n: number): LifePath {
  const pick = <T>(list: readonly T[], i: number): T => list[i % list.length]!;
  return {
    name: `Sim ${n}`,
    appearance: { skin: '#c48e6a', hair: 'crop', hairColor: '#2a1a12', eyes: '#3a2a18', facial: null, eyewear: null, mark: null, gear: null, outfit: '#4a6a96', trim: '#d08a3a' },
    origin: pick(ORIGINS, n * 2).id,
    career: pick(CAREERS, n).id,
    break: pick(BREAKS, n).id,
    companion: pick(COMPANIONS, n),
    livery: pick(LIVERIES, n).id,
    repair: pick(REPAIRS, n).id,
  };
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

const runs = Number(arg('runs', '8'));
const baseSeed = Number(arg('seed', '1'));
const maxExpeditions = Number(arg('max', '70'));
const trace = arg('trace', '');
const difficulty = arg('difficulty', 'standard') as Difficulty;
const stopTier = Number(arg('stop-tier', '0'));

interface ContractStats {
  attempts: number;
  successes: number;
  wipes: number;
  firstTry: number;
  firstTotal: number;
  fights: number;
  rounds: number;
  level: number;
  /** Party XP before the try (summed; uncapped, unlike the level). */
  xp: number;
  captures: number;
}
const perContract = new Map<string, ContractStats>(CONTRACTS.map((c) => [c.id, { attempts: 0, successes: 0, wipes: 0, firstTry: 0, firstTotal: 0, fights: 0, rounds: 0, level: 0, xp: 0, captures: 0 }]));
const counters = { siphons: 0, interrupts: 0, windups: 0, reactions: 0, props: 0, falls: 0, ambushes: 0, parleys: 0, standDowns: 0, heard: 0, itemsUsed: 0 };
let finished = 0;
let expeditionsToFinish = 0;
const finalLevels: number[] = [];
const careers: string[] = [];

function countEvents(events: CombatEvent[]): void {
  for (const e of events) {
    if (e.type === 'siphoned') counters.siphons++;
    else if (e.type === 'interrupted') counters.interrupts++;
    else if (e.type === 'windup') counters.windups++;
    else if (e.type === 'surfaceReaction') counters.reactions++;
    else if (e.type === 'propDestroyed') counters.props++;
    else if (e.type === 'fell' && !e.survived) counters.falls++;
    if (e.type === 'skillUsed' && getSkill(e.skillId).slot === 'item') counters.itemsUsed++;
  }
}

/** Skills that Stun or Root (elites must be held still to be siphoned). */
function holdSkill(id: SkillId): boolean {
  return getSkill(id).effects.some((e) => e.type === 'applyStatus' && (e.status === 'stunned' || e.status === 'rooted'));
}

/** Crew who can Stun or Root from their bar. */
function canHold(member: CrewMember): boolean {
  return member.bar.some((id) => id && holdSkill(id));
}

/**
 * A player puts a newly unlocked Stun or Root on the bar, swapping out a secondary-class
 * skill if the bar is full (autoSpend only fills empty slots).
 */
function slotHolds(member: CrewMember): void {
  const secondary = new Set(member.secondary ? getTree(member.secondary).nodes.flatMap((n) => (n.grants.kind === 'skill' ? [n.grants.skill] : [])) : []);
  for (const id of unlockedSkills(member)) {
    if (member.bar.includes(id) || !holdSkill(id)) continue;
    const free = member.bar.indexOf(null);
    const swappable = member.bar.map((s, i) => (s !== null && secondary.has(s) && !holdSkill(s) && getSkill(s).slot !== 'weapon' ? i : -1)).filter((i) => i >= 0);
    const swap = free >= 0 ? free : (swappable.at(-1) ?? -1);
    if (swap < 0) continue;
    const bar = [...member.bar];
    bar[swap] = id;
    if (validateBar(member, bar).length === 0) member.bar = bar;
  }
}

/** Hunts whose carrier is an elite or a boss. */
function eliteHunt(contract: ContractDef): boolean {
  return contract.objectives.some(
    (o) =>
      o.kind === 'hunt' &&
      contract.groups.some((g) => g.members.some((m) => typeof m !== 'string' && m.key === o.carrier && ['elite', 'boss'].includes(getEnemy(m.template).tier))),
  );
}

/**
 * Pick the party: one of each class first (roster order), then the rest in roster order,
 * as a player who brings a medic would. Bring someone who can Stun or Root to an elite Hunt.
 */
function pickParty(meta: MetaState, contract: ContractDef): CrewMember[] {
  const size = partySize(meta);
  const party: CrewMember[] = [];
  for (const m of meta.roster) if (party.length < size && !party.some((p) => p.discipline === m.discipline)) party.push(m);
  for (const m of meta.roster) if (party.length < size && !party.includes(m)) party.push(m);
  if (eliteHunt(contract) && !party.some(canHold)) {
    const holder = meta.roster.find((m) => !party.includes(m) && canHold(m));
    // The holder takes a damage dealer's place, not the medic's.
    const out = party.map((m, i) => (m.discipline === 'medic' ? -1 : i)).filter((i) => i >= 0).at(-1) ?? party.length - 1;
    if (holder) party[out] = holder;
  }
  return party;
}

/** Slot Neural Siphon, preferring someone who can also Stun or Root (one-turn combo). */
function slotSiphon(party: CrewMember[], contract: ContractDef): void {
  for (const m of party) if (m.bar.includes('siphon')) setBarSlot(m, m.bar.indexOf('siphon'), null);
  const member = (eliteHunt(contract) ? party.find(canHold) : undefined) ?? party.find((m) => m.bar.includes(null)) ?? party[0]!;
  const free = member.bar.indexOf(null);
  // A full bar gives up its last skill that is neither a weapon nor a Stun or Root.
  const spare = member.bar.map((s, i) => (s !== null && !holdSkill(s) && getSkill(s).slot !== 'weapon' ? i : -1)).filter((i) => i >= 0).at(-1);
  setBarSlot(member, free >= 0 ? free : (spare ?? BAR_SIZE - 1), 'siphon');
}

/** The secondary class a sensible player picks at level 4 (PRG-16). */
const SECONDARY: Record<Discipline, Discipline> = { vanguard: 'medic', marksman: 'engineer', engineer: 'marksman', medic: 'vanguard', psion: 'medic', biomancer: 'medic', necrotech: 'vanguard' };

function levelUp(meta: MetaState): void {
  for (const m of meta.roster) {
    if (!m.secondary && !secondaryBlocker(m, SECONDARY[m.discipline])) setSecondary(meta, m.id, SECONDARY[m.discipline]);
    autoSpend(meta, m.id);
    slotHolds(m);
  }
  for (const artifact of [...meta.inventory.artifacts]) {
    const m = meta.roster.find((x) => x.artifact === null);
    if (m) equipArtifact(meta, m.id, artifact);
  }
  for (const implant of [...meta.inventory.implants]) {
    const m = meta.roster.find((x) => x.implants.length < implantSockets(x));
    if (m) installImplant(meta, m.id, implant);
  }
}

function nextContract(meta: MetaState, lastFailed: string | null): ContractDef | null {
  const board = boardContracts(meta).filter((e) => e.status.available);
  const attempts = (c: ContractDef) => meta.contracts[c.id]?.attempts ?? 0;
  // The least-tried open contract (board order breaks ties).
  const fresh = board.filter((e) => !e.status.completed).sort((a, b) => attempts(a.contract) - attempts(b.contract))[0];
  if (!fresh) return null;
  if (lastFailed && attempts(fresh.contract) > 0) {
    // Everything open has beaten us once: grind XP on the hardest finished contract.
    const done = board.filter((e) => e.status.completed).sort((a, b) => b.contract.tier - a.contract.tier)[0];
    if (done) return done.contract;
  }
  return fresh.contract;
}

const started = performance.now();
for (let run = 0; run < runs; run++) {
  const path = lifePath(baseSeed + run);
  const meta = quickStart(path);
  meta.difficulty = difficulty;
  let lastFailed: string | null = null;
  let expeditions = 0;
  for (; expeditions < maxExpeditions; expeditions++) {
    if (stopTier && CONTRACTS.every((c) => c.tier > stopTier || (meta.contracts[c.id]?.attempts ?? 0) > 0)) break;
    const contract = nextContract(meta, lastFailed);
    if (!contract) break;
    const party = pickParty(meta, contract);
    if (contract.objectives.some((o) => o.kind === 'hunt')) slotSiphon(party, contract);
    const stats = perContract.get(contract.id)!;
    const first = (meta.contracts[contract.id]?.attempts ?? 0) === 0;
    const exp = startExpedition(meta, contract.id, party.map((m) => m.id), baseSeed * 1000 + run * 100 + expeditions);
    recordLaunch(meta);
    const fates: string[] = [];
    const carriers = new Set(exp.hostiles.filter((h) => h.key && contract.objectives.some((o) => o.kind === 'hunt' && o.carrier === h.key)).map((h) => h.id));
    autopilot(exp, {
      onExploreEvents: (events) => {
        for (const e of events) {
          if (e.type === 'parleyed') {
            counters.parleys++;
            if (e.result === 'standDown') counters.standDowns++;
          }
          if (e.type === 'fightStarted') counters.heard += e.heard?.length ?? 0;
          if (contract.id !== trace) continue;
          if (e.type === 'fightStarted') fates.push(`fight g${e.groups.join('+')}${e.ambush ? ' (ambush)' : ''}${e.heard ? `, heard by g${e.heard.join('+')}` : ''}`);
          if (e.type === 'parleyed') fates.push(`parley g${e.group}: ${e.result}`);
        }
      },
      onCombatEvents: (events) => {
        countEvents(events);
        if (contract.id !== trace) return;
        let last = '';
        let round = 0;
        for (const e of events) {
          if (e.type === 'roundStarted') round = e.round;
          if (e.type === 'skillUsed') last = e.skillId;
          else if (e.type === 'damaged' && carriers.has(e.unitId)) last = `${last}/${e.hpLost}+${e.shieldLost}`;
          else if (e.type === 'statusApplied' && carriers.has(e.unitId)) fates.push(`r${round} ${e.status}`);
          if (e.type === 'killed' && carriers.has(e.unitId)) fates.push(`r${round} ${e.unitId} killed by ${e.byId ?? 'the room'} (${last})`);
          else if (e.type === 'fell' && carriers.has(e.unitId) && !e.survived) fates.push(`${e.unitId} fell`);
          else if (e.type === 'windup' && e.skillId === 'siphon') fates.push(`siphon on ${e.targetUnitId}`);
          else if (e.type === 'interrupted' && e.skillId === 'siphon') fates.push(`siphon interrupted (${e.reason})`);
          else if (e.type === 'siphoned') fates.push(`siphoned ${e.targetId}`);
        }
      },
    });
    if (contract.id === trace) {
      const bars = party.map((m) => `${m.id} L${levelOf(m.xp)}${m.bar.includes('siphon') ? '*' : ''}${canHold(m) ? ' (holds)' : ''}`).join(', ');
      console.log(`[${contract.id}] run ${run} try ${(meta.contracts[contract.id]?.attempts ?? 0) + 1}: ${exp.phase}; done ${exp.objectives.filter((o) => o.done).map((o) => o.id).join('/') || '-'}; ${bars}; ${fates.join('; ') || 'no carrier events'}`);
    }
    const result = applyResult(meta, exp);
    stats.attempts++;
    stats.fights += exp.stats.fights;
    stats.rounds += exp.stats.rounds;
    stats.level += party.reduce((sum, m) => sum + levelOf(m.xp - result.xp), 0) / party.length;
    stats.xp += party.reduce((sum, m) => sum + m.xp - result.xp, 0) / party.length;
    stats.captures += exp.haul.patterns.length;
    counters.ambushes += exp.stats.ambushes;
    if (result.outcome === 'wiped') stats.wipes++;
    const success = result.completed;
    if (success) stats.successes++;
    if (first) {
      stats.firstTotal++;
      if (success) stats.firstTry++;
    }
    lastFailed = success ? null : contract.id;
    levelUp(meta);
  }
  if (CONTRACTS.every((c) => meta.contracts[c.id]?.completed)) {
    finished++;
    expeditionsToFinish += expeditions;
  }
  finalLevels.push(...meta.roster.map((m) => levelOf(m.xp)));
  careers.push(`${path.career}${CONTRACTS.every((c) => meta.contracts[c.id]?.completed) ? '' : ' (unfinished)'}`);
}
const elapsed = ((performance.now() - started) / 1000).toFixed(1);

const pct = (a: number, b: number) => (b === 0 ? '   -' : `${((100 * a) / b).toFixed(0)}%`.padStart(4));
const avg = (a: number, b: number) => (b === 0 ? '  -' : (a / b).toFixed(1).padStart(4));
console.log(`\n${runs} campaigns | ${difficulty} | ${elapsed}s | captains: ${careers.join(', ')}`);
console.log(
  `finished ${pct(finished, runs)} | expeditions to finish ${avg(expeditionsToFinish, finished)} | final crew level ${avg(finalLevels.reduce((a, b) => a + b, 0), finalLevels.length)}`,
);
console.log(
  `siphons ${counters.siphons} | interrupts ${counters.interrupts} of ${counters.windups} wind-ups | reactions ${counters.reactions} | props destroyed ${counters.props} | foes lost to the void ${counters.falls}`,
);
console.log(
  `ambushes ${counters.ambushes} | parleys ${counters.parleys} (${counters.standDowns} stood down) | groups drawn by noise ${counters.heard} | items used ${counters.itemsUsed}`,
);
const tierLine = (pick: (c: (typeof CONTRACTS)[number]) => boolean) => {
  const picked = CONTRACTS.filter(pick).map((c) => perContract.get(c.id)!);
  return pct(
    picked.reduce((a, s) => a + s.firstTry, 0),
    picked.reduce((a, s) => a + s.firstTotal, 0),
  ).trim();
};
const tiers = [...new Set(CONTRACTS.map((c) => c.tier))].sort();
console.log(
  `first try by tier: ${tiers.map((t) => `T${t} ${tierLine((c) => c.tier === t)}`).join(' / ')} | tier 1 without tutorials ${tierLine((c) => c.tier === 1 && !c.tutorial)}\n`,
);
console.log('contract              tier  tries  success  first-try  wipes  fights  rounds/fight  party lvl  party xp  patterns');
for (const c of CONTRACTS) {
  const s = perContract.get(c.id)!;
  console.log(
    `${getContract(c.id).name.padEnd(22)} ${String(c.tier).padStart(3)} ${String(s.attempts).padStart(6)}  ${pct(s.successes, s.attempts)}     ${pct(s.firstTry, s.firstTotal)}    ${pct(s.wipes, s.attempts)}   ${avg(s.fights, s.attempts)}     ${avg(s.rounds, s.fights)}         ${avg(s.level, s.attempts)}   ${String(Math.round(s.xp / Math.max(1, s.attempts))).padStart(7)}     ${avg(s.captures, s.attempts)}`,
  );
}
