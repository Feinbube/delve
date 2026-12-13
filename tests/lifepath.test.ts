import { describe, expect, it } from 'vitest';
import {
  advancePrologue,
  applyResult,
  autopilot,
  beginLifePath,
  boardContracts,
  BREAKS,
  CAPTAIN_ID,
  captainsLog,
  CAREERS,
  chooseBreak,
  chooseCompanion,
  chooseShip,
  COMPANIONS,
  createNewMeta,
  crewStats,
  expeditionPerks,
  firstVisit,
  getBreak,
  getCareer,
  getMember,
  getParley,
  getTree,
  inPrologue,
  LIVERIES,
  newCaptain,
  nodeStatus,
  ORIGINS,
  parleyBlocker,
  PROLOGUE_XP,
  prologueChapter,
  prologueParty,
  prologueStep,
  quickStart,
  REPAIRS,
  sealedRoom,
  setBarSlot,
  startExpedition,
  STARTING_SUPPLIES,
  unlockNode,
  updateCaptain,
  validateBar,
  type Appearance,
  type CareerId,
  type LifePath,
  type MetaState,
} from '../src/core';

const APPEARANCE: Appearance = { skin: '#c48e6a', hair: 'crop', hairColor: '#2a1a12', eyes: '#3a2a18', facial: null, eyewear: null, mark: null, gear: null, outfit: '#4a6a96', trim: '#d08a3a' };

const path = (p: Partial<LifePath> = {}): LifePath => ({
  name: 'Ash Varga',
  appearance: APPEARANCE,
  origin: 'dockside',
  career: 'marine',
  break: 'claim',
  companion: 'rook',
  livery: 'magpie',
  repair: 'lockers',
  ...p,
});

/** Play the current chapter with the autopilot and settle it. */
function playChapter(meta: MetaState, seed: number): boolean {
  const id = prologueChapter(meta)!;
  const exp = startExpedition(meta, id, prologueParty(meta), seed);
  autopilot(exp, { maxMoves: 300 });
  return applyResult(meta, exp).completed;
}

describe('the captain and the life path', () => {
  it('every combination of choices gives a valid captain', () => {
    let n = 0;
    for (const o of ORIGINS)
      for (const c of CAREERS)
        for (const b of BREAKS)
          for (const companion of COMPANIONS)
            for (const l of LIVERIES)
              for (const r of REPAIRS) {
                const meta = quickStart(path({ origin: o.id, career: c.id, break: b.id, companion, livery: l.id, repair: r.id }));
                const captain = getMember(meta, CAPTAIN_ID);
                expect(captain.discipline).toBe(c.discipline);
                expect(captain.origin).toBe(o.id);
                expect(captain.artifact).toBe(b.keepsake);
                expect(validateBar(captain)).toEqual([]);
                expect(meta.roster.map((m) => m.id)).toEqual([CAPTAIN_ID, companion]);
                expect(meta.roster.every((m) => m.xp === PROLOGUE_XP)).toBe(true);
                expect(meta.captain).toMatchObject({ origin: o.id, career: c.id, break: b.id, companion, livery: l.id, repair: r.id });
                expect(meta.captain!.leftBehind).toBe(COMPANIONS.find((x) => x !== companion));
                expect(prologueStep(meta)).toBe('done');
                n++;
              }
    expect(n).toBe(5 * CAREERS.length * 4 * 2 * 5 * 3);
  });

  it('the career sets the class and its four starting skills; the origin adds its trait', () => {
    for (const c of CAREERS) {
      const captain = newCaptain({ name: 'x', appearance: APPEARANCE, origin: 'dockside', career: c.id });
      const starts = getTree(c.discipline).nodes.filter((n) => n.start).map((n) => n.id);
      expect(captain.nodes).toEqual(starts);
    }
    const plain = crewStats({ ...newCaptain({ name: 'x', appearance: APPEARANCE, origin: 'dockside', career: 'marine' }), origin: undefined });
    const hardy = crewStats(newCaptain({ name: 'x', appearance: APPEARANCE, origin: 'frontier', career: 'marine' }));
    expect(hardy.maxHp).toBe(plain.maxHp + 3);
    const streetwise = crewStats(newCaptain({ name: 'x', appearance: APPEARANCE, origin: 'dockside', career: 'marine' }));
    expect(streetwise.initiative).toBe(plain.initiative + 1);
  });

  it('names are tidied, and the mirror changes name and face', () => {
    const meta = beginLifePath({ name: '   ', appearance: APPEARANCE, origin: 'choir', career: 'medic' });
    expect(meta.captain!.name).toBe('Captain');
    updateCaptain(meta, { name: '  Mara   Quill ', appearance: { ...APPEARANCE, hair: 'bun' } });
    expect(meta.captain!.name).toBe('Mara Quill');
    expect(getMember(meta, CAPTAIN_ID).name).toBe('Mara Quill');
    expect(meta.captain!.appearance.hair).toBe('bun');
  });

  it('steps run in order: a choice out of turn is refused, a wipe keeps the chapter', () => {
    const meta = beginLifePath({ name: 'x', appearance: APPEARANCE, origin: 'choir', career: 'medic' });
    expect(prologueChapter(meta)).toBe(getCareer('medic').chapter);
    expect(prologueParty(meta)).toEqual([CAPTAIN_ID]);
    expect(() => chooseBreak(meta, 'void')).toThrow();
    advancePrologue(meta, getCareer('medic').chapter, false);
    expect(prologueStep(meta)).toBe('last_job');
    advancePrologue(meta, 'shakedown', true);
    expect(prologueStep(meta)).toBe('last_job');
    advancePrologue(meta, getCareer('medic').chapter, true);
    expect(prologueStep(meta)).toBe('break');
    chooseBreak(meta, 'void');
    expect(prologueChapter(meta)).toBe(getBreak('void').chapter);
    expect(prologueParty(meta)).toEqual([CAPTAIN_ID, 'rook', 'sabine']);
    expect(() => chooseShip(meta, 'rust', 'lockers')).toThrow();
  });

  it('the repairs: a plant, stocked lockers, or scanners until a Sensor Suite', () => {
    const fern = quickStart(path({ repair: 'hydroponics' }));
    expect(fern.ship.plants).toContain('patch_fern');
    const lockers = quickStart(path({ repair: 'lockers' }));
    expect(lockers.inventory.supplies['hand_grenade']).toBe((STARTING_SUPPLIES['hand_grenade'] ?? 0) + 2);
    expect(lockers.inventory.supplies['stim_shot']).toBe((STARTING_SUPPLIES['stim_shot'] ?? 0) + 2);
    const scanners = quickStart(path({ repair: 'scanners' }));
    expect(expeditionPerks(scanners).vision).toBe(1);
    scanners.ship.modules.push('sensor_suite');
    expect(expeditionPerks(scanners).vision).toBe(2);
  });

  it('the hub and the board never show prologue chapters', () => {
    for (const meta of [createNewMeta(), quickStart(path())]) {
      expect(boardContracts(meta).some((e) => e.contract.prologue)).toBe(false);
    }
  });

  it('origin options in a parley need the captain along, born in the right place', () => {
    const turnkey = getParley('brig_turnkey');
    const consortium = turnkey.options.find((o) => o.requires?.origin === 'consortium')!;
    const meta = beginLifePath({ name: 'x', appearance: APPEARANCE, origin: 'consortium', career: 'marine' });
    meta.prologue = { step: 'break' };
    chooseBreak(meta, 'claim');
    const exp = startExpedition(meta, getBreak('claim').chapter, prologueParty(meta), 0);
    expect(parleyBlocker(exp, consortium)).toBeNull();
    const without = startExpedition(meta, getBreak('claim').chapter, ['rook', 'sabine'], 0);
    expect(parleyBlocker(without, consortium)).toMatch(/captain/i);
    const other = quickStart(path({ origin: 'frontier' }));
    const exp2 = startExpedition(other, 'shakedown', prologueParty(other), 0);
    expect(parleyBlocker(exp2, consortium)).toMatch(/Consortium/);
  });

  it('a save without a captain has no prologue, no log and every room open', () => {
    const meta = createNewMeta();
    expect(inPrologue(meta)).toBe(false);
    expect(prologueStep(meta)).toBeNull();
    expect(captainsLog(meta)).toBeNull();
    expect(firstVisit(meta)).toBeNull();
    expect(sealedRoom(meta, 'archive')).toBeNull();
    expect(sealedRoom(meta, 'modules')).toBeNull();
  });

  it('the first hour: a guided visit, rooms that open as they matter, a log that ticks itself', () => {
    const meta = quickStart(path({ repair: 'hydroponics' }));
    expect(firstVisit(meta)).toBe('crew');
    expect(sealedRoom(meta, 'archive')).not.toBeNull();
    expect(sealedRoom(meta, 'hydroponics')).toBeNull();
    expect(sealedRoom(meta, 'modules')).not.toBeNull();
    const log = () => Object.fromEntries(captainsLog(meta)!.map((i) => [i.id, i.done]));
    expect(Object.values(log()).some(Boolean)).toBe(false);
    // Spend points on the captain's tree: at level 2 only passives are open.
    const captain = getMember(meta, CAPTAIN_ID);
    const nodes = getTree(captain.discipline).nodes;
    const passive = nodes.find((n) => nodeStatus(meta, captain, n).state === 'available')!;
    unlockNode(meta, CAPTAIN_ID, passive.id);
    expect(log().points).toBe(true);
    expect(firstVisit(meta)).toBe('board');
    // A siphoned pattern opens the archive and a skill node.
    const patterned = nodes.find((n) => n.key?.kind === 'pattern' && n.parent !== null && captain.nodes.includes(n.parent))!;
    if (patterned.grants.kind !== 'skill') throw new Error('pattern nodes grant skills');
    meta.known.push(patterned.grants.skill);
    expect(log().capture).toBe(true);
    expect(sealedRoom(meta, 'archive')).toBeNull();
    captain.xp = 1000;
    unlockNode(meta, CAPTAIN_ID, patterned.id);
    expect(log().unlock).toBe(true);
    expect(log().bar).toBe(false);
    setBarSlot(captain, captain.bar.indexOf(null), patterned.grants.skill);
    expect(log().bar).toBe(true);
    meta.contracts['shakedown'] = { completed: false, collected: [], attempts: 1 };
    expect(log().contract).toBe(true);
    expect(firstVisit(meta)).toBeNull();
  });

  it('the shakedown brings back whoever stayed behind', () => {
    const meta = quickStart(path({ companion: 'sabine' }));
    for (let seed = 0; seed < 6 && !meta.roster.some((m) => m.id === 'rook'); seed++) {
      const exp = startExpedition(meta, 'shakedown', prologueParty(meta), seed);
      autopilot(exp);
      applyResult(meta, exp);
    }
    expect(meta.roster.map((m) => m.id)).toContain('rook');
    expect(getMember(meta, 'rook').xp).toBeGreaterThanOrEqual(PROLOGUE_XP);
  });
});

describe('the prologue chapters', () => {
  const careers: CareerId[] = CAREERS.map((c) => c.id);

  it('the autopilot finishes Chapter 1 for every career', { timeout: 120_000 }, () => {
    for (const career of careers) {
      let done = 0;
      for (let seed = 0; seed < 5; seed++) {
        const meta = beginLifePath({ name: 'x', appearance: APPEARANCE, origin: ORIGINS[seed]!.id, career });
        if (playChapter(meta, seed)) {
          done++;
          expect(prologueStep(meta)).toBe('break');
          expect(getMember(meta, CAPTAIN_ID).xp).toBe(0);
        } else expect(prologueStep(meta)).toBe('last_job');
      }
      expect(done, career).toBeGreaterThanOrEqual(3);
    }
  });

  it('the autopilot finishes Chapter 2 for every break, and Chapter 3 with either companion', { timeout: 120_000 }, () => {
    for (const b of BREAKS) {
      let done = 0;
      for (let seed = 0; seed < 3; seed++) {
        const meta = beginLifePath({ name: 'x', appearance: APPEARANCE, origin: ORIGINS[seed]!.id, career: careers[seed]! });
        meta.prologue = { step: 'break' };
        chooseBreak(meta, b.id);
        if (playChapter(meta, seed)) done++;
      }
      expect(done, b.id).toBeGreaterThanOrEqual(2);
    }
    for (const companion of COMPANIONS) {
      let done = 0;
      for (let seed = 0; seed < 5; seed++) {
        const meta = beginLifePath({ name: 'x', appearance: APPEARANCE, origin: ORIGINS[seed]!.id, career: careers[seed]! });
        meta.prologue = { step: 'break' };
        chooseBreak(meta, BREAKS[seed % BREAKS.length]!.id);
        meta.prologue = { step: 'companion' };
        chooseCompanion(meta, companion);
        if (playChapter(meta, seed)) done++;
      }
      expect(done, companion).toBeGreaterThanOrEqual(4);
    }
  });

  it('the played prologue gives the same save as the quick start', { timeout: 120_000 }, () => {
    for (const p of [path(), path({ origin: 'freighter', career: 'yard', break: 'tomb', companion: 'sabine', livery: 'void', repair: 'scanners' })]) {
      const played = beginLifePath(p);
      for (let tries = 0; prologueStep(played) === 'last_job' && tries < 6; tries++) playChapter(played, tries);
      chooseBreak(played, p.break);
      for (let tries = 0; prologueStep(played) === 'getting_out' && tries < 6; tries++) playChapter(played, tries);
      chooseCompanion(played, p.companion);
      for (let tries = 0; prologueStep(played) === 'claiming' && tries < 6; tries++) playChapter(played, tries);
      chooseShip(played, p.livery, p.repair);
      const quick = quickStart(p);
      const keep = (m: MetaState) => ({ roster: m.roster, inventory: m.inventory, ship: m.ship, captain: m.captain, prologue: m.prologue, known: m.known });
      expect(keep(played)).toEqual(keep(quick));
    }
  });
});
