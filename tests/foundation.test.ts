import { describe, expect, it } from 'vitest';
import {
  averageDice,
  createRng,
  floodFill,
  hasLineOfSight,
  isBehindCover,
  mapFromAscii,
  nextFloat,
  nextInt,
  parseDice,
  pathTo,
  rollDice,
  vecKey,
} from '../src/core';

describe('rng', () => {
  it('is deterministic for a seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = Array.from({ length: 20 }, () => nextFloat(a));
    const seqB = Array.from({ length: 20 }, () => nextFloat(b));
    expect(seqA).toEqual(seqB);
  });

  it('keeps integers within inclusive bounds', () => {
    const rng = createRng('bounds');
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const v = nextInt(rng, 1, 6);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
      seen.add(v);
    }
    expect(seen.size).toBe(6);
  });
});

describe('dice', () => {
  it('parses expressions', () => {
    expect(parseDice('2d6+3')).toEqual({ count: 2, sides: 6, bonus: 3 });
    expect(parseDice('d8')).toEqual({ count: 1, sides: 8, bonus: 0 });
    expect(parseDice('1d4-1')).toEqual({ count: 1, sides: 4, bonus: -1 });
    expect(parseDice('5')).toEqual({ count: 0, sides: 0, bonus: 5 });
    expect(() => parseDice('banana')).toThrow();
  });

  it('averages and rolls within range', () => {
    expect(averageDice('2d6+3')).toBe(10);
    const rng = createRng(7);
    for (let i = 0; i < 500; i++) {
      const r = rollDice(rng, '2d6+3');
      expect(r).toBeGreaterThanOrEqual(5);
      expect(r).toBeLessThanOrEqual(15);
    }
  });

  it('doubles dice but not the bonus on crits', () => {
    const rng = createRng(3);
    for (let i = 0; i < 200; i++) {
      const r = rollDice(rng, '1d4+10', 2);
      expect(r).toBeGreaterThanOrEqual(12);
      expect(r).toBeLessThanOrEqual(18);
    }
  });
});

describe('grid', () => {
  const map = mapFromAscii([
    '#######',
    '#.....#',
    '#..#..#',
    '#..c..#',
    '#.....#',
    '#######',
  ]);

  it('walls block sight, cover does not', () => {
    expect(hasLineOfSight(map, { x: 1, y: 2 }, { x: 5, y: 2 })).toBe(false);
    expect(hasLineOfSight(map, { x: 1, y: 3 }, { x: 5, y: 3 })).toBe(true);
  });

  it('detects half cover between attacker and target', () => {
    expect(isBehindCover(map, { x: 1, y: 3 }, { x: 4, y: 3 })).toBe(true);
    expect(isBehindCover(map, { x: 5, y: 3 }, { x: 4, y: 3 })).toBe(false);
    expect(isBehindCover(map, { x: 4, y: 1 }, { x: 4, y: 3 })).toBe(false);
  });

  it('charges 1.5 for diagonals and forbids corner cutting', () => {
    const nodes = floodFill(map, { x: 1, y: 1 }, { budget: Infinity });
    expect(nodes.get(vecKey({ x: 2, y: 2 }))!.cost).toBe(1.5);
    expect(nodes.get(vecKey({ x: 5, y: 1 }))!.cost).toBe(4);
    // (2,1) -> (3,2) is a wall; (2,2) -> (3,3) is cover: neither may be cut diagonally.
    const path = pathTo(nodes, { x: 4, y: 3 })!;
    expect(path.at(-1)).toEqual({ x: 4, y: 3 });
    expect(path.some((p) => p.x === 3 && (p.y === 2 || p.y === 3))).toBe(false);
  });

  it('respects movement budgets', () => {
    const nodes = floodFill(map, { x: 1, y: 1 }, { budget: 2 });
    expect(nodes.has(vecKey({ x: 3, y: 1 }))).toBe(true);
    expect(nodes.has(vecKey({ x: 4, y: 1 }))).toBe(false);
  });
});
