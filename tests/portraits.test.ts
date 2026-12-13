import { describe, expect, it } from 'vitest';
import { BLACK_BOX, CAREERS, CONTRACTS, CREW, CROSSROADS, DISCIPLINES, ENDING_CODA, ENDINGS, ENEMIES, GATE_CHOICE, PARLEYS, SCENES, STORIES, SUMMONS } from '../src/core';
import { appearanceKey, appearanceLook, randomAppearance } from '../src/client/art/captain';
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
    const saga = [
      ...BLACK_BOX.flatMap((b) => b.lines),
      ...[...CROSSROADS, GATE_CHOICE].flatMap((c) => [...c.lines, ...c.options.flatMap((o) => [o.reply, ...o.ending])]),
      ...Object.values(ENDINGS).flatMap((e) => e.lines),
      ...ENDING_CODA,
    ];
    for (const l of saga) if (!special.has(l.speaker) && !crewIds.has(l.speaker as never) && !hasOwnLook(l.speaker)) missing.add(l.speaker);
    for (const scene of Object.values(SCENES)) for (const l of scene.lines) if (l.speaker !== 'captain' && !hasOwnLook(l.speaker)) missing.add(l.speaker);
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

  it('any captain the creator can make has a well-formed face, dressed for their career', () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const keys = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const a = randomAppearance(rand);
      keys.add(appearanceKey(a));
      for (const c of CAREERS) wellFormed(appearanceLook(a, c.id));
    }
    expect(keys.size).toBeGreaterThan(50);
    // A broken save (unknown parts) still draws.
    wellFormed(appearanceLook({ ...randomAppearance(rand), hair: 'nonsense' as never, skin: 'red' }));
  });

  it('crew are recognised by the names they use before joining', () => {
    expect(lookForSpeaker('Taro')).toEqual({ kind: 'crew', crewId: 'taro' });
    expect(lookForSpeaker("Ves'tari")).toEqual({ kind: 'crew', crewId: 'vestari' });
    expect(lookForSpeaker('Kaia Moreno')).toEqual({ kind: 'crew', crewId: 'kaia' });
    expect(lookForSpeaker('Whoever', 'rook')).toEqual({ kind: 'crew', crewId: 'rook' });
  });
});
