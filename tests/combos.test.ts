import { describe, expect, it } from 'vitest';
import { activeUnit, applyCommand, COMBOS, comboOn, createCombat, getSkill, getStatus, mapFromAscii, SKILLS, type CombatSetup, type UnitStats } from '../src/core';

const stats = (o: Partial<UnitStats> = {}): UnitStats => ({
  maxHp: 300, maxShield: 0, defense: 0, speed: 6, initiative: 0, accuracy: 30, power: 0,
  saves: { body: 0, reflex: 0, mind: 0 }, ...o,
} as UnitStats);

/** A kinetic, energy, thermal and psionic attack skill with plain damage, for each combo. */
function attackFor(type: string) {
  return SKILLS.find((s) => s.resolution.kind === 'attack' && !s.windup && s.cost === 'action' && s.targeting.kind === 'unit' && !s.targeting.area && s.range >= 2 && s.effects[0]!.type === 'damage' && (s.effects[0] as { damageType: string }).damageType === type);
}

describe('status combos', () => {
  it('every combo names real statuses', () => {
    for (const c of COMBOS) {
      getStatus(c.status);
      if (c.applies) getStatus(c.applies.status);
    }
  });

  for (const combo of COMBOS) {
    it(`${combo.name} goes off, uses up ${combo.status} and shows in the preview`, () => {
      const skill = attackFor(combo.damageType);
      expect(skill, `an attack dealing ${combo.damageType}`).toBeDefined();
      const setup: CombatSetup = {
        map: mapFromAscii(['.....', '.....', '.....']),
        seed: 3,
        units: [
          { id: 'a', name: 'A', faction: 'crew', sourceId: 'a', glyph: 'A', pos: { x: 0, y: 1 }, stats: stats({ initiative: 50 }), skills: [skill!.id] },
          { id: 'b', name: 'B', faction: 'hostile', sourceId: 'b', tier: 'standard', glyph: 'B', pos: { x: 2, y: 1 }, stats: stats(), skills: [] },
        ],
      } as CombatSetup;
      const { state } = createCombat(setup);
      expect(activeUnit(state)!.id).toBe('a');
      const target = state.units[1]!;
      target.statuses.push({ id: combo.status, turnsLeft: 3, sourceId: null });
      expect(comboOn(target, { damageType: combo.damageType })?.id).toBe(combo.id);
      let events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: skill!.id, target: { ...target.pos } });
      // A natural 1 still misses: try again next turn until it lands.
      for (let i = 0; i < 10 && !events.some((e) => e.type === 'combo'); i++) {
        applyCommand(state, { type: 'endTurn', unitId: 'a' });
        applyCommand(state, { type: 'endTurn', unitId: 'b' });
        events = applyCommand(state, { type: 'useSkill', unitId: 'a', skillId: skill!.id, target: { ...target.pos } });
      }
      expect(events.some((e) => e.type === 'combo' && e.combo === combo.id)).toBe(true);
      expect(target.statuses.some((s) => s.id === combo.status)).toBe(false);
      if (combo.applies) expect(target.statuses.some((s) => s.id === combo.applies!.status)).toBe(true);
      expect(getSkill(skill!.id)).toBeDefined();
    });
  }
});
