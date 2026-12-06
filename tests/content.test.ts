import { describe, expect, it } from 'vitest';
import { ENEMIES, getSkill, SKILLS, STARTER_SKILLS, validateContent } from '../src/core';

describe('content', () => {
  it('cross-references cleanly', () => {
    expect(validateContent()).toEqual([]);
  });

  it('every capturable skill can actually be obtained', () => {
    const fromEnemies = new Set(ENEMIES.flatMap((e) => e.skills));
    const obtainable = new Set([...STARTER_SKILLS, ...fromEnemies]);
    const missing = SKILLS.filter((s) => s.capturable && !obtainable.has(s.id)).map((s) => s.id);
    expect(missing).toEqual([]);
  });

  it('elite skills are only carried by elites and bosses', () => {
    for (const enemy of ENEMIES) {
      const elites = enemy.skills.filter((id) => getSkill(id).slot === 'elite');
      if (enemy.tier === 'elite' || enemy.tier === 'boss') expect(elites.length).toBeGreaterThan(0);
      else expect(elites).toEqual([]);
    }
  });

  it('starter skills never include elites', () => {
    expect(STARTER_SKILLS.map(getSkill).filter((s) => s.slot === 'elite')).toEqual([]);
  });
});
