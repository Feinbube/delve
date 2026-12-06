import { describe, expect, it } from 'vitest';
import {
  archiveSkills,
  createNewMeta,
  equippableSkills,
  loadoutSkills,
  setSlot,
  STARTER_SKILLS,
  validateLoadout,
} from '../src/core';

describe('meta progression', () => {
  it('starts with a valid, auto-filled loadout for every crew member', () => {
    const meta = createNewMeta();
    expect(meta.roster.length).toBeGreaterThan(5);
    for (const member of meta.roster) {
      expect(validateLoadout(meta, member)).toEqual([]);
      expect(member.loadout.weapon.every(Boolean)).toBe(true);
      expect(member.loadout.heal[0]).toBeTruthy();
      // Elite slots start empty: elites must be captured.
      expect(member.loadout.elite[0]).toBeNull();
    }
    expect(meta.archive).toEqual(STARTER_SKILLS);
  });

  it('rejects skills that are not captured, wrong discipline, wrong slot or duplicated', () => {
    const meta = createNewMeta();
    const rook = meta.roster.find((c) => c.id === 'rook')!; // vanguard
    const bad = structuredClone(rook.loadout);
    bad.elite = ['seismic_slam']; // not captured yet
    expect(validateLoadout(meta, rook, bad).join()).toMatch(/not been captured/);

    const wrongDiscipline = structuredClone(rook.loadout);
    wrongDiscipline.weapon = ['rail_rifle', null];
    expect(validateLoadout(meta, rook, wrongDiscipline).join()).toMatch(/does not fit/);

    const wrongSlot = structuredClone(rook.loadout);
    wrongSlot.utility = ['shock_maul', null, null];
    expect(validateLoadout(meta, rook, wrongSlot).join()).toMatch(/does not fit/);

    const noWeapon = structuredClone(rook.loadout);
    noWeapon.weapon = [null, null];
    expect(validateLoadout(meta, rook, noWeapon).join()).toMatch(/weapon/);
  });

  it('xeno skills are equippable by any discipline once captured', () => {
    const meta = createNewMeta();
    const sabine = meta.roster.find((c) => c.id === 'sabine')!;
    expect(equippableSkills(meta, sabine, 'utility').map((s) => s.id)).not.toContain('pounce');
    archiveSkills(meta, ['pounce', 'pounce']);
    expect(meta.archive.filter((s) => s === 'pounce')).toHaveLength(1);
    expect(equippableSkills(meta, sabine, 'utility').map((s) => s.id)).toContain('pounce');
  });

  it('moving a skill to another slot clears its old position', () => {
    const meta = createNewMeta();
    const rook = meta.roster.find((c) => c.id === 'rook')!;
    const first = rook.loadout.weapon[0]!;
    setSlot(meta, 'rook', 'weapon', 1, first);
    expect(rook.loadout.weapon).toEqual([null, first]);
    expect(loadoutSkills(rook.loadout).filter((s) => s === first)).toHaveLength(1);
  });
});
