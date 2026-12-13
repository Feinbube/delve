import { describe, expect, it } from 'vitest';
import {
  applyResult,
  chooseBond,
  CREW,
  crewStats,
  pendingTalks,
  TALKS,
  BLACK_BOX,
  blackBox,
  chooseCrossroads,
  CONTRACTS,
  createNewMeta,
  CROSSROADS,
  effectiveThreat,
  endingFor,
  ENDINGS,
  GATE_CHOICE,
  getContract,
  hearLog,
  newCrewMember,
  pendingCrossroads,
  speakLines,
  startExpedition,
  arrivalBeats,
  threatShifts,
  unheardLog,
  type MetaState,
} from '../src/core';

const complete = (meta: MetaState, id: string) => {
  meta.contracts[id] = { completed: true, attempts: 1, collected: [] };
};

describe('the saga content', () => {
  it('names real contracts, and every option has a reply', () => {
    const ids = new Set(CONTRACTS.map((c) => c.id));
    for (const log of BLACK_BOX) expect(ids.has(log.after), log.id).toBe(true);
    for (const c of [...CROSSROADS, GATE_CHOICE]) {
      expect(ids.has(c.after), c.id).toBe(true);
      expect(c.options.length).toBeGreaterThanOrEqual(2);
      for (const o of c.options) {
        expect(o.reply.line.length).toBeGreaterThan(0);
        for (const t of o.threat ?? []) for (const id of t.contracts ?? []) expect(ids.has(id), `${c.id}/${o.id}: ${id}`).toBe(true);
      }
    }
    for (const o of GATE_CHOICE.options) expect(ENDINGS[o.id], o.id).toBeDefined();
  });
});

describe('the black box', () => {
  it('opens an entry once its contract is completed, one at a time', () => {
    const meta = createNewMeta();
    expect(unheardLog(meta)).toBeNull();
    complete(meta, BLACK_BOX[0]!.after);
    expect(unheardLog(meta)?.id).toBe(BLACK_BOX[0]!.id);
    hearLog(meta, BLACK_BOX[0]!.id);
    expect(unheardLog(meta)).toBeNull();
    expect(blackBox(meta).map((l) => l.id)).toEqual([BLACK_BOX[0]!.id]);
  });
});

describe('crossroads', () => {
  it('wait for an answer after their contract, then pay and move threat', () => {
    const meta = createNewMeta();
    const box = CROSSROADS.find((c) => c.id === 'the_box')!;
    expect(pendingCrossroads(meta)).toBeNull();
    complete(meta, box.after);
    expect(pendingCrossroads(meta)?.id).toBe('the_box');
    const port = getContract('free_port');
    const marshal = CONTRACTS.find((c) => c.faction === 'ironmark')!;
    const before = { port: effectiveThreat(meta, port), marshal: effectiveThreat(meta, marshal) };
    chooseCrossroads(meta, 'the_box', 'company');
    expect(pendingCrossroads(meta)).toBeNull();
    expect(meta.ship.modules).toContain('machine_shop');
    expect(effectiveThreat(meta, port)).toBe(before.port + 2);
    expect(effectiveThreat(meta, marshal)).toBe(Math.max(1, before.marshal - 1));
    expect(threatShifts(meta, port)[0]!.reason).toMatch(/box/);
    expect(() => chooseCrossroads(meta, 'the_box', 'traders')).toThrow(/Already answered/);
  });

  it('about a recruit wait until that recruit is aboard', () => {
    const meta = createNewMeta();
    const song = CROSSROADS.find((c) => c.id === 'sables_song')!;
    complete(meta, song.after);
    expect(pendingCrossroads(meta)).toBeNull();
    meta.roster.push(newCrewMember('sable'));
    expect(pendingCrossroads(meta)?.id).toBe('sables_song');
  });

  it('change arrival lines on later contracts', () => {
    const meta = createNewMeta();
    meta.choices = { the_box: 'traders' };
    const exp = startExpedition(meta, 'free_port', meta.roster.map((m) => m.id));
    const lines = arrivalBeats(exp).map((e) => (e.type === 'story' ? e.line : ''));
    expect(lines.some((l) => /Saint Agathe/.test(l))).toBe(true);
    meta.choices = { the_box: 'company' };
    const exp2 = startExpedition(meta, 'free_port', meta.roster.map((m) => m.id));
    const lines2 = arrivalBeats(exp2).map((e) => (e.type === 'story' ? e.line : ''));
    expect(lines2.some((l) => /who sold/.test(l))).toBe(true);
    expect(lines2.some((l) => /trader gun/.test(l))).toBe(false);
  });
});

describe('the ending', () => {
  it('follows the answer at the gate and adds each crossroads line', () => {
    const meta = createNewMeta();
    expect(endingFor(meta).title).toBe(ENDINGS.close!.title);
    meta.choices = { the_gate: 'hold', the_curator: 'sleep' };
    const ending = endingFor(meta);
    expect(ending.title).toBe(ENDINGS.hold!.title);
    expect(ending.lines.some((l) => /still sleeps/.test(l.line))).toBe(true);
  });
});

describe('scene speakers', () => {
  it('skip crew who are not aboard and give the captain their name', () => {
    const meta = createNewMeta();
    const lines = speakLines(meta, [
      { speaker: 'sable', line: 'not aboard' },
      { speaker: 'Ione Marsh', line: 'named' },
      { speaker: meta.roster[0]!.id, line: 'aboard' },
    ]);
    expect(lines.map((l) => l.line)).toEqual(['named', 'aboard']);
    expect(lines[1]!.crewId).toBe(meta.roster[0]!.id);
  });
});

describe('talk aboard', () => {
  it('every recruit has one talk with two bonds', () => {
    const recruits = CREW.map((c) => c.id).filter((id) => id !== 'captain');
    for (const id of recruits) {
      const talk = TALKS.find((t) => t.crew === id);
      expect(talk, id).toBeDefined();
      expect(new Set(talk!.bonds.map((b) => b.id)).size).toBe(2);
    }
  });

  it('opens after two contracts home, and the bond adds to their stats', () => {
    const meta = createNewMeta();
    const m = meta.roster[0]!;
    expect(pendingTalks(meta)).toEqual([]);
    const exp = startExpedition(meta, 'shakedown', [m.id]);
    exp.phase = 'extracted';
    applyResult(meta, exp);
    const exp2 = startExpedition(meta, 'shakedown', [m.id]);
    exp2.phase = 'extracted';
    applyResult(meta, exp2);
    expect(m.outings).toBe(2);
    expect(pendingTalks(meta).map((t) => t.crew)).toContain(m.id);
    const talk = TALKS.find((t) => t.crew === m.id)!;
    const before = crewStats(m);
    const bond = chooseBond(meta, m.id, talk.bonds[0]!.id);
    expect(pendingTalks(meta).map((t) => t.crew)).not.toContain(m.id);
    const after = crewStats(m);
    for (const [k, v] of Object.entries(bond.bonus)) {
      if (typeof v === 'number') expect((after as unknown as Record<string, number>)[k]).toBe((before as unknown as Record<string, number>)[k]! + v);
    }
    expect(() => chooseBond(meta, m.id, talk.bonds[1]!.id)).toThrow(/already/);
  });
});
