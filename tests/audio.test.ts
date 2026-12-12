import { describe, expect, it } from 'vitest';
import { SKILLS, STATUSES } from '../src/core';
import { damageSound, landingSound, reactionSound, SHOT_BY_TYPE, skillSound, statusSound, surfaceSound } from '../src/client/audio/cues';
import { composeBar, composeSting, degree, LOOP_BARS, MOODS, STEPS, type Mood } from '../src/client/audio/compose';
import { SFX_IDS } from '../src/client/audio/sfx';

const known = new Set<string>(SFX_IDS);
const DRUMS = new Set(['kick', 'snare', 'hat', 'tom', 'crash']);

describe('sound cues', () => {
  it('every skill makes a known sound (or none on purpose)', () => {
    for (const skill of SKILLS) {
      const id = skillSound(skill);
      if (id !== null) expect(known.has(id), `${skill.id} -> ${id}`).toBe(true);
      expect(known.has(landingSound(skill))).toBe(true);
    }
  });

  it('weapons sound like their damage type', () => {
    for (const id of Object.values(SHOT_BY_TYPE)) expect(known.has(id)).toBe(true);
    const melee = SKILLS.find((s) => s.targeting.kind === 'unit' && s.targeting.who === 'enemy' && s.range <= 1.5 && s.effects.some((e) => e.type === 'damage'));
    expect(melee && skillSound(melee)).toBe('melee');
  });

  it('statuses, surfaces, reactions and damage all map to known sounds', () => {
    for (const s of STATUSES) expect(known.has(statusSound(s.id))).toBe(true);
    expect(statusSound(STATUSES.find((s) => s.kind === 'buff')!.id)).toBe('buff');
    expect(statusSound(STATUSES.find((s) => s.kind === 'debuff')!.id)).toBe('debuff');
    for (const s of ['fire', 'oil', 'toxic', 'coolant', 'smoke', 'shock', 'steam']) expect(known.has(surfaceSound(s))).toBe(true);
    for (const r of ['ignite', 'electrify', 'quench', 'boil'] as const) expect(known.has(reactionSound(r))).toBe(true);
    expect(damageSound(0, 5)).toBe('hit_shield');
    expect(damageSound(4, 0)).toBe('hit');
    expect(damageSound(14, 0)).toBe('hit_heavy');
  });
});

describe('music', () => {
  const moods = Object.keys(MOODS) as Mood[];

  it('every bar of every mood is well formed and stays in key', () => {
    for (const mood of moods) {
      const def = MOODS[mood];
      const inKey = new Set(def.scale.map((s) => s % 12));
      for (let bar = 0; bar < LOOP_BARS; bar++) {
        const notes = composeBar(mood, bar);
        expect(notes.length, `${mood} bar ${bar}`).toBeGreaterThan(0);
        for (const n of notes) {
          expect(n.step).toBeGreaterThanOrEqual(0);
          expect(n.step).toBeLessThan(STEPS);
          expect(n.len).toBeGreaterThan(0);
          expect(n.vel).toBeGreaterThan(0);
          expect(n.vel).toBeLessThanOrEqual(1);
          if (DRUMS.has(n.inst)) continue;
          const pc = (((n.midi - def.root) % 12) + 12) % 12;
          expect(inKey.has(pc), `${mood} bar ${bar}: ${n.inst} ${n.midi}`).toBe(true);
          expect(n.midi).toBeGreaterThan(20);
          expect(n.midi).toBeLessThan(110);
        }
      }
    }
  });

  it('moods loop: the same bar always sounds the same', () => {
    for (const mood of moods) for (const bar of [0, 5, 17]) expect(composeBar(mood, bar + LOOP_BARS)).toEqual(composeBar(mood, bar));
  });

  it('fights have drums, the title has none, and bars vary', () => {
    const drums = (mood: Mood) => composeBar(mood, 1).some((n) => DRUMS.has(n.inst));
    expect(drums('combat')).toBe(true);
    expect(drums('boss')).toBe(true);
    expect(drums('title')).toBe(false);
    for (const mood of moods) {
      const distinct = new Set(Array.from({ length: 8 }, (_, b) => JSON.stringify(composeBar(mood, b))));
      expect(distinct.size, mood).toBeGreaterThan(2);
    }
    expect(MOODS.boss.bpm).toBeGreaterThan(MOODS.combat.bpm);
    expect(MOODS.combat.bpm).toBeGreaterThan(MOODS.hub.bpm);
  });

  it('stings are short phrases', () => {
    for (const kind of ['victory', 'defeat'] as const) {
      const { bpm, notes } = composeSting(kind);
      expect(bpm).toBeGreaterThan(40);
      expect(notes.length).toBeGreaterThan(3);
    }
    expect(degree([0, 2, 3, 5, 7, 8, 10], 7)).toBe(12);
  });
});
