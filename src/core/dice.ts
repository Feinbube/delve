import { nextInt, type RngState } from './rng';

/**
 * Dice expressions such as "2d6+3", "1d8", "4", "1d4-1".
 * Parsed once and cached; rolling and averaging are cheap.
 */
export interface DiceSpec {
  count: number;
  sides: number;
  bonus: number;
}

const cache = new Map<string, DiceSpec>();
const DICE_RE = /^\s*(?:(\d*)d(\d+))?\s*([+-]\s*\d+)?\s*$/i;

export function parseDice(expr: string): DiceSpec {
  const cached = cache.get(expr);
  if (cached) return cached;
  const trimmed = expr.trim();
  let spec: DiceSpec;
  if (/^-?\d+$/.test(trimmed)) {
    spec = { count: 0, sides: 0, bonus: Number(trimmed) };
  } else {
    const m = DICE_RE.exec(trimmed);
    if (!m || m[2] === undefined) throw new Error(`Invalid dice expression: "${expr}"`);
    spec = {
      count: m[1] ? Number(m[1]) : 1,
      sides: Number(m[2]),
      bonus: m[3] ? Number(m[3].replace(/\s+/g, '')) : 0,
    };
  }
  cache.set(expr, spec);
  return spec;
}

/** Roll a dice expression. `diceMultiplier` doubles the dice (not the bonus) on crits. */
export function rollDice(rng: RngState, expr: string, diceMultiplier = 1): number {
  const spec = parseDice(expr);
  let total = spec.bonus;
  for (let i = 0; i < spec.count * diceMultiplier; i++) total += nextInt(rng, 1, spec.sides);
  return Math.max(0, total);
}

/** The lowest a dice expression can roll. */
export function minDice(expr: string): number {
  const spec = parseDice(expr);
  return Math.max(0, spec.count + spec.bonus);
}

export function averageDice(expr: string): number {
  const spec = parseDice(expr);
  return spec.count * ((spec.sides + 1) / 2) + spec.bonus;
}

export function maxDice(expr: string): number {
  const spec = parseDice(expr);
  return spec.count * spec.sides + spec.bonus;
}

export function rollD20(rng: RngState): number {
  return nextInt(rng, 1, 20);
}
