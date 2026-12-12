/**
 * Life aboard the Magpie. The crew go about their day between stations (consoles,
 * the archive, bunks, planters, the workbench, the reactor), climb the ladder between
 * decks, sleep, and mutter the odd line. A ship's cat and a maintenance drone keep them
 * company. Client-side flavour only: nothing here reads or changes game rules.
 */
import { currentSetting, type CrewId, type Discipline } from '../../core';
import { textSprite, textWidth } from './font';
import { crewLook } from './looks';
import { buildSprite, cached, flipped, hash2 } from './pixels';
import { crewColors, crewFrame, crewFrameFlash, type Pose } from './sprites';

const SHIP_WIDTH = 420;
export const DECK_FLOOR = { upper: 88, lower: 128 } as const;
type Deck = keyof typeof DECK_FLOOR;
/** The ladder between decks, at the bridge end. */
export const LADDER_X = 73;

type Act = 'type' | 'gaze' | 'study' | 'sleep' | 'tend' | 'weld' | 'check' | 'idle';

interface Spot {
  x: number;
  deck: Deck;
  act: Act;
  face: 1 | -1;
  /** Where the sleeper lies (top-left of the mattress). */
  bunk?: { x: number; y: number };
}

/** Stations, in the order a fresh crew takes them. */
const SPOTS: Spot[] = [
  { x: 104, deck: 'upper', act: 'type', face: 1 },
  { x: 150, deck: 'upper', act: 'study', face: 1 },
  { x: 289, deck: 'upper', act: 'tend', face: 1 },
  { x: 178, deck: 'lower', act: 'weld', face: 1 },
  { x: 262, deck: 'lower', act: 'check', face: 1 },
  { x: 206, deck: 'upper', act: 'sleep', face: 1, bunk: { x: 196, y: 74 } },
  { x: 92, deck: 'upper', act: 'gaze', face: -1 },
  { x: 318, deck: 'lower', act: 'check', face: -1 },
  { x: 180, deck: 'upper', act: 'study', face: -1 },
  { x: 152, deck: 'lower', act: 'idle', face: -1 },
  { x: 262, deck: 'upper', act: 'sleep', face: -1, bunk: { x: 252, y: 60 } },
  { x: 327, deck: 'upper', act: 'tend', face: -1 },
  { x: 124, deck: 'upper', act: 'type', face: 1 },
  { x: 90, deck: 'lower', act: 'idle', face: -1 },
  { x: 238, deck: 'upper', act: 'idle', face: 1 },
  { x: 206, deck: 'upper', act: 'sleep', face: 1, bunk: { x: 196, y: 60 } },
  { x: 262, deck: 'upper', act: 'sleep', face: -1, bunk: { x: 252, y: 74 } },
  { x: 206, deck: 'lower', act: 'idle', face: 1 },
];

const WALK = 0.024; // px per ms
const CLIMB = 0.016;
const SHIFT = 4200; // ms between someone getting up to do something else
const BARK_EVERY = 5600;
const BARK_MS = 3200;

export interface LifeMember {
  id: CrewId;
  name: string;
  discipline: Discipline;
}

export interface LifeLook {
  crew: LifeMember[];
  plants: number;
  core: number;
}

interface Agent {
  spot: number;
  from: number;
  depart: number;
}

interface Leg {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  ms: number;
  climb: boolean;
}

interface Place {
  x: number;
  floor: number;
  face: 1 | -1;
  moving: 'walk' | 'climb' | null;
  spot: Spot | null;
}

// Kept between visits to the hub, so the crew carry on where they were.
const agents = new Map<string, Agent>();
let lastTick = Number.NaN;

function route(a: Spot, b: Spot): Leg[] {
  const walk = (x0: number, x1: number, y: number): Leg => ({ x0, y0: y, x1, y1: y, ms: Math.abs(x1 - x0) / WALK, climb: false });
  const fa = DECK_FLOOR[a.deck];
  const fb = DECK_FLOOR[b.deck];
  if (a.deck === b.deck) return [walk(a.x, b.x, fa)];
  return [walk(a.x, LADDER_X, fa), { x0: LADDER_X, y0: fa, x1: LADDER_X, y1: fb, ms: Math.abs(fb - fa) / CLIMB, climb: true }, walk(LADDER_X, b.x, fb)];
}

function travelMs(a: Agent): number {
  if (a.from === a.spot) return 0;
  return route(SPOTS[a.from]!, SPOTS[a.spot]!).reduce((s, l) => s + l.ms, 0);
}

function placeOf(a: Agent, now: number): Place {
  const to = SPOTS[a.spot]!;
  let t = now - a.depart;
  if (a.from !== a.spot && t >= 0) {
    for (const leg of route(SPOTS[a.from]!, to)) {
      if (t < leg.ms) {
        const p = leg.ms > 0 ? t / leg.ms : 1;
        return {
          x: leg.x0 + (leg.x1 - leg.x0) * p,
          floor: leg.y0 + (leg.y1 - leg.y0) * p,
          face: leg.x1 < leg.x0 ? -1 : 1,
          moving: leg.climb ? 'climb' : 'walk',
          spot: null,
        };
      }
      t -= leg.ms;
    }
  }
  const at = a.from !== a.spot && now < a.depart ? SPOTS[a.from]! : to;
  return { x: at.x, floor: DECK_FLOOR[at.deck], face: at.face, moving: null, spot: at };
}

/** Bring the agents in line with the roster, then let the clock run. */
function sync(crew: LifeMember[], now: number): void {
  const ids = new Set(crew.map((c) => c.id));
  for (const id of [...agents.keys()]) if (!ids.has(id)) agents.delete(id);
  for (const c of crew) {
    if (agents.has(c.id)) continue;
    const taken = new Set([...agents.values()].map((a) => a.spot));
    const free = SPOTS.findIndex((_, i) => !taken.has(i));
    // More crew than stations: share one that is not a bunk.
    const spot = free >= 0 ? free : agents.size % 5;
    agents.set(c.id, { spot, from: spot, depart: -Infinity });
  }
  const k = Math.floor(now / SHIFT);
  if (Number.isNaN(lastTick)) lastTick = k;
  for (let tick = Math.max(lastTick + 1, k - 4); tick <= k; tick++) {
    const at = tick * SHIFT;
    const order = crew.map((c) => c.id);
    const settled = order.filter((id) => {
      const a = agents.get(id)!;
      return a.depart + travelMs(a) < at;
    });
    if (settled.length === 0) continue;
    const id = settled[Math.floor(hash2(tick, 1, 77) * settled.length)]!;
    const a = agents.get(id)!;
    // Sleepers like their bunks.
    if (SPOTS[a.spot]!.act === 'sleep' && hash2(tick, 2, 77) < 0.55) continue;
    const taken = new Set([...agents.values()].map((x) => x.spot));
    const free = SPOTS.map((_, i) => i).filter((i) => !taken.has(i));
    if (free.length === 0) continue;
    const next = free[Math.floor(hash2(tick, 3, 77) * free.length)]!;
    agents.set(id, { from: a.spot, spot: next, depart: at + 400 });
  }
  lastTick = k;
}

// ---------------------------------------------------------------------------
// Barks
// ---------------------------------------------------------------------------

const LINES: Record<Act, string[]> = {
  type: ['NEW CONTRACTS IN.', 'PLOTTING A COURSE.', 'COMMS ARE QUIET.', 'WHO TOUCHED THE NAV?', 'BOARD LOOKS BUSY.'],
  gaze: ['PRETTY OUT THERE.', 'MISS SOLID GROUND.', 'IS THAT A STORM?', 'SO MANY STARS.'],
  study: ['FASCINATING.', 'THIS PATTERN HUMS.', 'SO MUCH TO LEARN.', 'WHO WROTE THIS?'],
  tend: ['GROW LITTLE ONE.', 'NEEDS MORE LIGHT.', 'TOMATOES SOON!', 'DON\'T EAT THAT.'],
  weld: ['ALMOST... THERE.', 'HAND ME THE SPANNER.', 'OW! HOT.', 'GOOD AS NEW.'],
  check: ['CORE LOOKS STABLE.', 'READINGS NOMINAL.', 'SHE PURRS.', 'BIT WARM IN HERE.'],
  idle: ['COFFEE IS COLD AGAIN.', 'ANYONE SEEN MY WRENCH?', 'QUIET DAY.', 'WHAT\'S FOR DINNER?'],
  sleep: [],
};

/** The same moments at the inn. */
const FANTASY_LINES: Record<Act, string[]> = {
  type: ['NEW BOUNTIES UP.', 'WHO PINNED THIS?', 'THE ROADS ARE QUIET.', 'BOARD LOOKS BUSY.', 'THIS ONE PAYS GOLD.'],
  gaze: ['LOVELY EVENING.', 'RAIN BY MORNING.', 'IS THAT SMOKE?', 'SO MANY STARS.'],
  study: ['FASCINATING.', 'THIS PAGE HUMS.', 'SO MUCH TO LEARN.', 'WHO WROTE THIS?'],
  tend: ['GROW LITTLE ONE.', 'NEEDS MORE SUN.', 'MINT SOON!', 'DON\'T EAT THAT.'],
  weld: ['ALMOST... THERE.', 'PASS THE TONGS.', 'OW! HOT.', 'GOOD AS NEW.'],
  check: ['FIRE\'S STEADY.', 'MORE LOGS.', 'SHE GLOWS.', 'BIT WARM IN HERE.'],
  idle: ['ALE IS WARM AGAIN.', 'ANYONE SEEN MY DAGGER?', 'QUIET DAY.', 'WHAT\'S FOR SUPPER?'],
  sleep: [],
};

const first = (name: string) => (name.split(' ')[0] ?? name).toUpperCase();

function barkFor(look: LifeLook, who: LifeMember, act: Act, seed: number): string {
  const others = look.crew.filter((c) => c.id !== who.id);
  const other = others[Math.floor(hash2(seed, 5, 13) * others.length)];
  const fantasy = currentSetting() === 'fantasy';
  const pool = [...(fantasy ? FANTASY_LINES : LINES)[act]];
  if (act === 'tend' && look.plants === 0) pool.splice(0, pool.length, 'THESE NEED SEEDS.', 'BARE SOIL...', 'PLANT SOMETHING?');
  if (act === 'check' && look.core >= 3) pool.push(fantasy ? 'LISTEN TO IT CRACKLE.' : 'LISTEN TO HER SING.');
  if (other) {
    const asleep = SPOTS[agents.get(other.id)?.spot ?? 0]?.act === 'sleep';
    pool.push(asleep ? `${first(other.name)} SNORES.` : `WHERE IS ${first(other.name)}?`, `NICE WORK ${first(other.name)}.`);
  }
  return pool[Math.floor(hash2(seed, 6, 13) * pool.length)] ?? 'HM.';
}

// ---------------------------------------------------------------------------
// The cat and the drone
// ---------------------------------------------------------------------------

const CAT_PAL = { k: '#d88a3a', K: '#9a5a22', e: '#7dff9a' };
const CAT: Record<'walkA' | 'walkB' | 'sit' | 'sitB', string[]> = {
  walkA: ['k......k.k', '.k.....kkk', '..KkkkkkKe', '..kkkkkkk.', '..k.k..k.k'],
  walkB: ['.k.....k.k', 'k......kkk', '..KkkkkkKe', '..kkkkkkk.', '...k.k..k.'],
  sit: ['......k.k', '......kkk', '.....kKke', 'k...kkkk.', '.kkkkkKk.'],
  sitB: ['......k.k', '......kkk', '.....kKke', '....kkkk.', 'kkkkkkKk.'],
};
const catSprite = (frame: keyof typeof CAT, flip: boolean) => {
  const base = cached(`cat:${frame}`, () => buildSprite(CAT[frame], CAT_PAL));
  return flip ? cached(`cat:${frame}:flip`, () => flipped(base)) : base;
};

const CAT_SEG = 7000;
const CAT_SPEED = 0.035;
const catX = (k: number) => 140 + hash2(k, 5, 91) * 205;

// ---------------------------------------------------------------------------

/** Where everyone is at `now` (advancing the schedule). No drawing: tests use it too. */
export function lifeAt(crew: LifeMember[], now: number): { id: CrewId; x: number; floor: number; moving: 'walk' | 'climb' | null; act: Act | null; spot: number }[] {
  sync(crew, now);
  return crew.map((m) => {
    const a = agents.get(m.id)!;
    const p = placeOf(a, now);
    return { id: m.id, x: p.x, floor: p.floor, moving: p.moving, act: p.spot?.act ?? null, spot: a.spot };
  });
}

export function drawLife(ctx: CanvasRenderingContext2D, look: LifeLook, now: number): void {
  sync(look.crew, now);
  drawSleepers(ctx, look, now);
  drawCat(ctx, now);
  const placed = look.crew.map((m, i) => ({ m, i, p: placeOf(agents.get(m.id)!, now) }));
  placed.sort((a, b) => a.p.x - b.p.x);
  for (const { m, i, p } of placed) if (p.spot?.act !== 'sleep' || p.moving) drawMember(ctx, m, i, p, now);
  drawDrone(ctx, now);
  drawBark(ctx, look, placed, now);
}

function drawSleepers(ctx: CanvasRenderingContext2D, look: LifeLook, now: number): void {
  look.crew.forEach((m, i) => {
    const p = placeOf(agents.get(m.id)!, now);
    const bunk = p.moving ? undefined : p.spot?.bunk;
    if (!bunk) return;
    const { main, dark } = crewColors(m.discipline, m.id);
    const face = crewLook(m.id);
    const breathe = Math.floor(now / 900 + i) % 2;
    // Blanket over a body, head on the pillow.
    ctx.fillStyle = dark;
    ctx.fillRect(bunk.x + 6, bunk.y - 3 - breathe, 13, 3 + breathe);
    ctx.fillStyle = main;
    ctx.fillRect(bunk.x + 6, bunk.y - 3 - breathe, 13, 1);
    ctx.fillStyle = face?.skin ?? '#c99a74';
    ctx.fillRect(bunk.x + 2, bunk.y - 4, 4, 3);
    ctx.fillStyle = face?.hair?.color ?? '#2a2018';
    if (face?.hair && face.hair.style !== 'bald') ctx.fillRect(bunk.x + 1, bunk.y - 4, 3, 2);
    for (let z = 0; z < 2; z++) {
      const t = (now / 1600 + z * 0.5 + i * 0.27) % 1;
      ctx.globalAlpha = 1 - t;
      ctx.drawImage(textSprite('Z', '#cfe8ff'), Math.round(bunk.x + 4 + t * 9), Math.round(bunk.y - 9 - t * 4));
    }
    ctx.globalAlpha = 1;
  });
}

function actPose(act: Act, now: number, i: number): Pose {
  const breath = (now + i * 431) % 1600 < 1050 ? 'idle' : 'breathe';
  switch (act) {
    case 'type':
      return Math.floor(now / 1200 + i) % 3 !== 0 && Math.floor(now / 170) % 2 === 0 ? 'lean' : 'idle';
    case 'weld':
      return Math.floor(now / 1500 + i) % 4 !== 0 ? 'lean' : breath;
    case 'tend':
      return 'breathe';
    default:
      return breath;
  }
}

function drawMember(ctx: CanvasRenderingContext2D, m: LifeMember, i: number, p: Place, now: number): void {
  const pose: Pose =
    p.moving === 'walk' ? (Math.floor(now / 130) % 2 === 0 ? 'walkA' : 'walkB') : p.moving === 'climb' ? (Math.floor(now / 220) % 2 === 0 ? 'walkA' : 'walkB') : actPose(p.spot!.act, now, i);
  const sprite = crewFrame(m.discipline, pose, p.face < 0, m.id);
  const X = Math.round(p.x - sprite.width / 2);
  const Y = Math.round(p.floor - sprite.height);
  if (!p.moving || p.moving === 'walk') {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(X + 4, Math.round(p.floor) - 1, sprite.width - 8, 1);
  }
  ctx.drawImage(sprite, X, Y);
  if (p.moving || !p.spot) return;
  const hand = { x: Math.round(p.x + p.face * 6), y: Math.round(p.floor - 9) };
  switch (p.spot.act) {
    case 'weld':
      if (pose === 'lean') {
        for (let s = 0; s < 4; s++) {
          const h = hash2(Math.floor(now / 60), s, i);
          ctx.fillStyle = h < 0.3 ? '#ffffff' : h < 0.7 ? '#ffd24a' : '#ff9a3a';
          ctx.fillRect(hand.x + p.face * (2 + Math.round(h * 5)), hand.y - 2 + Math.round(hash2(s, Math.floor(now / 60), 4) * 6), 1, 1);
        }
        if (Math.floor(now / 60) % 3 === 0) {
          ctx.fillStyle = 'rgba(180,230,255,0.35)';
          ctx.fillRect(hand.x + p.face * 2 - 2, hand.y - 3, 5, 5);
        }
      }
      break;
    case 'tend':
      for (let d = 0; d < 2; d++) {
        const t = (now / 700 + d * 0.5) % 1;
        ctx.fillStyle = '#7fd4ff';
        ctx.fillRect(hand.x + p.face * 2, Math.round(hand.y + t * 8), 1, 1);
      }
      break;
    case 'check':
      ctx.fillStyle = Math.floor(now / 500 + i) % 4 === 0 ? '#e6fbff' : '#4fd8ff';
      ctx.fillRect(Math.round(p.x + p.face * 4), hand.y, 2, 2);
      break;
    case 'type':
    case 'study':
      // A glow from the screen on whoever works it.
      ctx.globalAlpha = 0.18 + 0.06 * Math.sin(now / 300 + i);
      ctx.drawImage(crewFrameFlash(m.discipline, pose, p.face < 0, p.spot.act === 'study' ? '#c07cff' : '#4fd8ff', m.id), X, Y);
      ctx.globalAlpha = 1;
      break;
    default:
      break;
  }
}

function drawCat(ctx: CanvasRenderingContext2D, now: number): void {
  const k = Math.floor(now / CAT_SEG);
  const x0 = catX(k);
  const x1 = catX(k + 1);
  const walked = (now - k * CAT_SEG) * CAT_SPEED;
  const dist = Math.abs(x1 - x0);
  const moving = walked < dist;
  const x = moving ? x0 + Math.sign(x1 - x0) * walked : x1;
  const flip = x1 < x0;
  const frame = moving ? (Math.floor(now / 140) % 2 === 0 ? 'walkA' : 'walkB') : Math.floor(now / 700) % 3 === 0 ? 'sitB' : 'sit';
  const sprite = catSprite(frame, flip);
  const floor = DECK_FLOOR.upper;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(Math.round(x - 4), floor - 1, 8, 1);
  ctx.drawImage(sprite, Math.round(x - sprite.width / 2), floor - sprite.height);
  if (!moving && hash2(k, 9, 91) < 0.35 && now - k * CAT_SEG - dist / CAT_SPEED < 1400) {
    ctx.drawImage(textSprite('MRRP', '#ffd9a8'), Math.round(x - 8), floor - sprite.height - 8);
  }
}

function drawDrone(ctx: CanvasRenderingContext2D, now: number): void {
  const span = 200;
  const period = 18000;
  const t = (now % period) / period;
  const p = t < 0.5 ? t * 2 : 2 - t * 2;
  const eased = p * p * (3 - 2 * p);
  const x = Math.round(140 + eased * span);
  const y = Math.round(101 + Math.sin(now / 380) * 1.5);
  if (currentSetting() === 'fantasy') {
    // A will-o'-wisp drifts about the ground floor instead of the drone.
    const g = ctx.createRadialGradient(x, y, 0, x, y, 6);
    g.addColorStop(0, 'rgba(160,255,200,0.5)');
    g.addColorStop(1, 'rgba(160,255,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 6, y - 6, 12, 12);
    ctx.fillStyle = '#e0fff0';
    ctx.fillRect(x, y, 2, 2);
    ctx.fillStyle = 'rgba(160,255,200,0.6)';
    ctx.fillRect(x + (t < 0.5 ? -2 : 3), y + 1 + Math.round(Math.sin(now / 200)), 1, 1);
    return;
  }
  ctx.fillStyle = '#07090f';
  ctx.fillRect(x - 4, y - 2, 9, 5);
  ctx.fillStyle = '#8a96a8';
  ctx.fillRect(x - 3, y - 1, 7, 3);
  ctx.fillStyle = '#c9d3e0';
  ctx.fillRect(x - 3, y - 1, 7, 1);
  ctx.fillStyle = Math.floor(now / 400) % 2 === 0 ? '#ff5a4a' : '#7dff9a';
  ctx.fillRect(x + (t < 0.5 ? 2 : -2), y, 1, 1);
  ctx.fillStyle = 'rgba(79,216,255,0.6)';
  ctx.fillRect(x, y + 2, 1, 1);
  // Now and then it scans the deck.
  if (Math.floor(now / 2600) % 3 === 0) {
    ctx.fillStyle = 'rgba(79,216,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(x, y + 2);
    ctx.lineTo(x - 6, DECK_FLOOR.lower - 1);
    ctx.lineTo(x + 7, DECK_FLOOR.lower - 1);
    ctx.fill();
  }
}

function drawBark(ctx: CanvasRenderingContext2D, look: LifeLook, placed: { m: LifeMember; i: number; p: Place }[], now: number): void {
  const k = Math.floor(now / BARK_EVERY);
  const since = now - k * BARK_EVERY;
  if (since > BARK_MS || hash2(k, 4, 13) < 0.25) return;
  const awake = placed.filter(({ p }) => !p.moving && p.spot && p.spot.act !== 'sleep');
  if (awake.length === 0) return;
  // Choose by roster order, not by screen position, so the speaker holds still.
  awake.sort((a, b) => a.i - b.i);
  const who = awake[Math.floor(hash2(k, 8, 13) * awake.length)]!;
  const text = barkFor(look, who.m, who.p.spot!.act, k);
  const tw = textWidth(text);
  const w = tw + 6;
  const hgt = 9;
  const headTop = Math.round(who.p.floor - 20);
  const bx = Math.round(Math.max(2, Math.min(SHIP_WIDTH - w - 2, who.p.x - w / 2)));
  const pop = Math.min(1, since / 120);
  const by = headTop - hgt - 3 + Math.round((1 - pop) * 2);
  ctx.globalAlpha = since > BARK_MS - 300 ? (BARK_MS - since) / 300 : 1;
  ctx.fillStyle = '#07090f';
  ctx.fillRect(bx - 1, by - 1, w + 2, hgt + 2);
  ctx.fillStyle = '#dff8ff';
  ctx.fillRect(bx, by, w, hgt);
  // The tail points at the speaker.
  const tx = Math.round(Math.max(bx + 2, Math.min(bx + w - 3, who.p.x)));
  ctx.fillRect(tx, by + hgt, 2, 1);
  ctx.fillRect(tx, by + hgt + 1, 1, 1);
  ctx.drawImage(textSprite(text, '#0b0f17', '#dff8ff'), bx + 2, by + 1);
  ctx.globalAlpha = 1;
}
