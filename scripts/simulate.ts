/**
 * Headless balance simulation: the AI plays whole delves for the crew.
 *
 *   npm run sim                       # 40 runs, default party
 *   npm run sim -- --runs 200 --party rook,sabine,taro --push 2
 *
 * --push N  keep descending until deck N's boss is dead (otherwise extract at the
 *           first opportunity). Prints survival, fight win rates by faction/room kind,
 *           and which skills get captured — the numbers to watch when tuning content.
 */
import {
  autoResolve,
  canDescend,
  canExtract,
  createNewMeta,
  currentRoom,
  descend,
  enterRoom,
  extract,
  finishCombat,
  getSkill,
  nextRooms,
  pick,
  settleRun,
  startRun,
  createRng,
  type RunState,
} from '../src/core';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

const runs = Number(arg('runs', '40'));
const party = arg('party', 'rook,sabine,taro,mireille,vestari').split(',');
const pushTo = Number(arg('push', '1'));
const baseSeed = Number(arg('seed', '1'));

const fights = new Map<string, { won: number; total: number; rounds: number }>();
const captured = new Map<string, number>();
let siphonAttempts = 0;
let siphonSuccesses = 0;
let propsDestroyed = 0;
let falls = 0;
let reactions = 0;
let extractions = 0;
let deepest = 0;
let roomsTotal = 0;

function record(key: string, won: boolean, rounds: number) {
  const entry = fights.get(key) ?? { won: 0, total: 0, rounds: 0 };
  entry.total++;
  entry.rounds += rounds;
  if (won) entry.won++;
  fights.set(key, entry);
}

function playRun(run: RunState, seed: number): void {
  const choose = createRng(seed ^ 0x5eed);
  for (let step = 0; step < 200; step++) {
    if (run.phase === 'extracted' || run.phase === 'wiped') return;
    if (canDescend(run) && run.depth < pushTo) {
      descend(run);
      continue;
    }
    if (canExtract(run) && (run.depth >= pushTo || currentRoom(run).kind === 'boss')) {
      if (currentRoom(run).kind === 'boss' || run.depth >= pushTo) {
        // Extract at the first opportunity on the target deck.
        extract(run);
        return;
      }
    }
    const options = nextRooms(run);
    if (options.length === 0) {
      if (canExtract(run)) extract(run);
      return;
    }
    const room = pick(choose, options);
    enterRoom(run, room.id);
    if (run.combat) {
      const events = autoResolve(run.combat, 1000);
      for (const e of events) {
        if (e.type === 'siphonAttempt') {
          siphonAttempts++;
          if (e.success) siphonSuccesses++;
        } else if (e.type === 'propDestroyed') propsDestroyed++;
        else if (e.type === 'fell' && !e.survived) falls++;
        else if (e.type === 'surfaceReaction') reactions++;
      }
      record(`${run.deck.faction.padEnd(10)} ${room.kind}`, run.combat.outcome === 'victory', run.combat.round);
      finishCombat(run);
    }
  }
}

const started = performance.now();
for (let i = 0; i < runs; i++) {
  const meta = createNewMeta();
  const run = startRun(meta, party, baseSeed + i);
  playRun(run, baseSeed + i);
  if (run.phase !== 'extracted' && run.phase !== 'wiped') continue;
  const summary = settleRun(meta, run);
  if (summary.outcome === 'extracted') extractions++;
  deepest = Math.max(deepest, summary.depth);
  roomsTotal += summary.roomsCleared;
  for (const id of summary.archived) captured.set(id, (captured.get(id) ?? 0) + 1);
}
const elapsed = ((performance.now() - started) / 1000).toFixed(1);

const pct = (a: number, b: number) => `${((100 * a) / Math.max(1, b)).toFixed(0)}%`.padStart(4);
console.log(`\n${runs} runs | party: ${party.join(', ')} | push to deck ${pushTo} | ${elapsed}s`);
console.log(`extracted ${pct(extractions, runs)} | avg rooms cleared ${(roomsTotal / runs).toFixed(1)} | deepest deck ${deepest}\n`);
console.log(
  `siphons ${siphonSuccesses}/${siphonAttempts} succeeded | props destroyed ${propsDestroyed} | foes lost to the void ${falls} | surface reactions ${reactions}\n`,
);
console.log('fight results (faction / room kind):');
for (const [key, f] of [...fights].sort()) {
  console.log(`  ${key.padEnd(20)} won ${pct(f.won, f.total)} of ${String(f.total).padStart(4)}  avg ${(f.rounds / f.total).toFixed(1)} rounds`);
}
console.log('\nskills archived (times):');
for (const [id, n] of [...captured].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${getSkill(id).name.padEnd(20)} ${n}`);
}
