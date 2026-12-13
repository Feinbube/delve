import { describe, expect, it } from 'vitest';
import { choosePath, createNewMeta, crewStats, getSkill, PATHS, pathPending, respec, unlockedSkills, validateBar, XP_THRESHOLDS } from '../src/core';

describe('level-4 paths', () => {
  it('every class has two paths with real skills', () => {
    for (const [, paths] of Object.entries(PATHS)) {
      expect(paths).toHaveLength(2);
      for (const p of paths) expect(getSkill(p.skill).slot).not.toBe('elite');
    }
  });

  it('opens at level 4, adds stats and the skill, and a respec frees it again', () => {
    const meta = createNewMeta();
    const m = meta.roster[0]!;
    expect(pathPending(m)).toBe(false);
    expect(() => choosePath(meta, m.id, PATHS[m.discipline][0].id)).toThrow();
    m.xp = XP_THRESHOLDS[3]!;
    expect(pathPending(m)).toBe(true);
    const before = crewStats(m);
    const path = PATHS[m.discipline][0];
    choosePath(meta, m.id, path.id);
    expect(pathPending(m)).toBe(false);
    expect(crewStats(m).maxHp).toBe(before.maxHp + (path.bonus.maxHp ?? 0));
    expect(unlockedSkills(m)).toContain(path.skill);
    expect(m.bar).toContain(path.skill);
    expect(validateBar(m)).toEqual([]);
    expect(() => choosePath(meta, m.id, PATHS[m.discipline][1].id)).toThrow();
    respec(meta, m.id);
    expect(m.path).toBeUndefined();
    expect(m.bar).not.toContain(path.skill);
  });
});
