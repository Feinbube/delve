import { describe, expect, it } from 'vitest';
import { DISCIPLINE_DEFS, DISCIPLINES, ENEMIES, SUMMONS } from '../src/core';
import { artRows, hovers, poseRows, POSES } from '../src/client/art/sprites';

const units = [
  ...DISCIPLINES.map((d) => ({ faction: 'crew' as const, sourceId: `class:${d}`, glyph: DISCIPLINE_DEFS[d].glyph })),
  ...ENEMIES.map((e) => ({ faction: 'hostile' as const, sourceId: e.id, glyph: e.glyph })),
  ...SUMMONS.map((s) => ({ faction: 'crew' as const, sourceId: s.id, glyph: s.glyph })),
];

describe('animation frames', () => {
  it('every pose of every sprite has the same size, so frames line up', () => {
    for (const u of units) {
      const rows = artRows(u);
      const width = Math.max(...rows.map((r) => r.length));
      for (const pose of POSES) {
        const frame = poseRows(rows, pose);
        expect(frame.length, `${u.sourceId} ${pose}`).toBe(rows.length + 1);
        for (const r of frame) expect(r.length, `${u.sourceId} ${pose}`).toBe(width + 2);
      }
    }
  });

  it('idle is the template itself, padded', () => {
    for (const u of units) {
      const rows = artRows(u);
      const width = Math.max(...rows.map((r) => r.length));
      expect(poseRows(rows, 'idle')).toEqual(['.'.repeat(width + 2), ...rows.map((r) => `.${r.padEnd(width, '.')}.`)]);
    }
  });

  it('the other poses actually move something', () => {
    for (const u of units) {
      const rows = artRows(u);
      const idle = poseRows(rows, 'idle').join('\n');
      expect(poseRows(rows, 'breathe').join('\n'), `${u.sourceId} breathe`).not.toBe(idle);
      expect(poseRows(rows, 'lean').join('\n'), `${u.sourceId} lean`).not.toBe(idle);
      expect(poseRows(rows, 'recoil').join('\n'), `${u.sourceId} recoil`).not.toBe(idle);
      if (!hovers(u)) expect(poseRows(rows, 'walkA').join('\n'), `${u.sourceId} walk`).not.toBe(poseRows(rows, 'walkB').join('\n'));
    }
  });
});
