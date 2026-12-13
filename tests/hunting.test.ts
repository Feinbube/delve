import { describe, expect, it } from 'vitest';
import { ARCHIVE_MILESTONES, claimMilestones, collectedPatterns, createNewMeta, getContract, huntLead, MAX_TRACKED, SKILLS, STARTER_SKILLS, toggleTracked, trackedOn } from '../src/core';

const collectable = SKILLS.filter((s) => s.capturable && !STARTER_SKILLS.includes(s.id)).map((s) => s.id);

describe('the hunt for patterns', () => {
  it('a lead names carriers and contracts', () => {
    const meta = createNewMeta();
    const lead = huntLead(meta, 'grapple_out', () => true);
    expect(lead.carriers.map((c) => c.template)).toContain('shrike_captain');
    expect(lead.contracts.map((c) => c.contract.id)).toContain('scrap_armada');
    expect(lead.known).toBe(false);
  });

  it('follows up to three unknown patterns and marks contracts that hold them', () => {
    const meta = createNewMeta();
    toggleTracked(meta, 'grapple_out');
    expect(trackedOn(meta, getContract('scrap_armada'))).toEqual(['grapple_out']);
    for (const id of collectable.slice(0, MAX_TRACKED - 1)) if (id !== 'grapple_out') toggleTracked(meta, id);
    expect(() => toggleTracked(meta, collectable.find((id) => !meta.tracked!.includes(id))!)).toThrow();
    toggleTracked(meta, 'grapple_out');
    expect(meta.tracked).not.toContain('grapple_out');
    expect(() => toggleTracked(meta, STARTER_SKILLS[0]!)).toThrow();
  });

  it('milestones pay once as the archive fills', () => {
    const meta = createNewMeta();
    expect(collectedPatterns(meta)).toBe(0);
    meta.known.push(...collectable.slice(0, 10));
    const psi = meta.inventory.psi;
    const runes = meta.inventory.runes;
    const paid = claimMilestones(meta, (r) => {
      if (r.kind === 'psi') meta.inventory.psi += r.count;
      if (r.kind === 'rune') meta.inventory.runes += 1;
    });
    expect(paid.map((m) => m.count)).toEqual([5, 10]);
    expect(meta.inventory.psi).toBe(psi + 1);
    expect(meta.inventory.runes).toBe(runes + 1);
    expect(claimMilestones(meta, () => {})).toEqual([]);
    expect(ARCHIVE_MILESTONES.at(-1)!.count).toBeLessThanOrEqual(collectable.length);
  });
});
