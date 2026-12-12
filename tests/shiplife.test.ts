import { describe, expect, it } from 'vitest';
import { CREW } from '../src/core';
import { DECK_FLOOR, LADDER_X, lifeAt } from '../src/client/art/shiplife';

describe('life aboard the ship', () => {
  it('the crew move between stations, use the ladder, and never leave the decks', () => {
    const crew = CREW.map((c) => ({ id: c.id, name: c.name, discipline: c.discipline }));
    let climbed = false;
    let moved = 0;
    let slept = false;
    const start = new Map<string, number>();
    for (let now = 0; now < 10 * 60_000; now += 250) {
      const places = lifeAt(crew, now);
      const spots = places.map((p) => p.spot);
      expect(new Set(spots).size, 'two crew headed for one station').toBe(spots.length);
      for (const p of places) {
        expect(p.x).toBeGreaterThanOrEqual(LADDER_X);
        expect(p.x).toBeLessThanOrEqual(354);
        expect(p.floor).toBeGreaterThanOrEqual(DECK_FLOOR.upper);
        expect(p.floor).toBeLessThanOrEqual(DECK_FLOOR.lower);
        if (p.moving === 'climb') {
          climbed = true;
          expect(p.x).toBe(LADDER_X);
        }
        if (p.act === 'sleep') slept = true;
        if (!start.has(p.id)) start.set(p.id, p.spot);
        else if (start.get(p.id) !== p.spot) moved++;
      }
    }
    expect(climbed).toBe(true);
    expect(slept).toBe(true);
    expect(moved).toBeGreaterThan(0);
  });

  it('a small crew settles in without errors', () => {
    const crew = CREW.slice(0, 2).map((c) => ({ id: c.id, name: c.name, discipline: c.discipline }));
    const places = lifeAt(crew, 1_000_000);
    expect(places).toHaveLength(2);
  });
});
