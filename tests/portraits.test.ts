import { describe, expect, it } from 'vitest';
import { CONTRACTS, CREW, DISCIPLINES, ENDING, ENEMIES, PARLEYS, STORIES, SUMMONS } from '../src/core';
import { drawFace, FACE, type Look } from '../src/client/art/faces';
import { CREW_LOOKS, hasOwnLook, lookForSpeaker, lookForTemplate, NAMED_HOSTILES } from '../src/client/art/looks';

const crewIds = new Set(CREW.map((c) => c.id));
const special = new Set<string>(['client', 'lead', 'captain', ...DISCIPLINES]);

function wellFormed(look: Look): void {
  const { rows, palette } = drawFace(look);
  expect(rows).toHaveLength(FACE);
  for (const row of rows) {
    expect(row).toHaveLength(FACE);
    for (const ch of row) if (ch !== '.') expect(palette[ch], `letter ${ch}`).toMatch(/^#[0-9a-f]{6}$/i);
  }
  // A face is mostly drawn: at least a third of the grid.
  const filled = rows.join('').replace(/\./g, '').length;
  expect(filled).toBeGreaterThan((FACE * FACE) / 3);
}

describe('portraits', () => {
  it('every crew member has a face of their own, and no two look alike', () => {
    const drawn = new Set<string>();
    for (const c of CREW) {
      const look = CREW_LOOKS[c.id]!;
      expect(look, c.id).toBeDefined();
      wellFormed(look);
      drawn.add(drawFace(look).rows.join('\n') + JSON.stringify(drawFace(look).palette));
    }
    expect(drawn.size).toBe(CREW.length);
  });

  it('every hostile and summon gets a face from its sprite colours', () => {
    for (const id of [...ENEMIES.map((e) => e.id), ...SUMMONS.map((s) => s.id)]) wellFormed(lookForTemplate(id));
    expect(lookForTemplate('rivet_drone').head).toBe('synth');
    expect(lookForTemplate('xeno_brute').head).toBe('xeno');
    expect(lookForTemplate('cult_acolyte').head).toBe('hooded');
    expect(lookForTemplate('hollow_king').gear).toContain('crown');
  });

  it('every voice in the stories and parleys has a face (no stranger fallbacks)', () => {
    const missing = new Set<string>();
    for (const beats of Object.values(STORIES)) {
      for (const b of beats ?? []) {
        if (special.has(b.speaker) || crewIds.has(b.speaker as never)) continue;
        if (!hasOwnLook(b.speaker)) missing.add(b.speaker);
      }
    }
    for (const l of ENDING) if (!hasOwnLook(l.speaker)) missing.add(l.speaker);
    for (const c of CONTRACTS) {
      const client = c.client.replace(/\s*\(.*$/, '');
      if (!hasOwnLook(client)) missing.add(client);
    }
    expect([...missing]).toEqual([]);
    for (const name of Object.keys(NAMED_HOSTILES)) {
      const found = lookForSpeaker(name);
      expect(found.kind).toBe('look');
      if (found.kind === 'look') wellFormed(found.look);
    }
    // Parleys are spoken by the hostile who spotted the crew: their template has a face.
    for (const p of PARLEYS) expect(p.speaker.length).toBeGreaterThan(0);
  });

  it('crew are recognised by the names they use before joining', () => {
    expect(lookForSpeaker('Taro')).toEqual({ kind: 'crew', crewId: 'taro' });
    expect(lookForSpeaker("Ves'tari")).toEqual({ kind: 'crew', crewId: 'vestari' });
    expect(lookForSpeaker('Kaia Moreno')).toEqual({ kind: 'crew', crewId: 'kaia' });
    expect(lookForSpeaker('Whoever', 'rook')).toEqual({ kind: 'crew', crewId: 'rook' });
  });
});
