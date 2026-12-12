import { describe, expect, it } from 'vitest';
import {
  arrivalBeats,
  collectBeats,
  CONTRACTS,
  createNewMeta,
  defeatBeats,
  newCrewMember,
  previewResult,
  sightBeats,
  startExpedition,
  STORIES,
  visibleTiles,
  quickStart,
  type Appearance,
  type CrewId,
  type ExpeditionState,
} from '../src/core';

const APPEARANCE: Appearance = { skin: '#c48e6a', hair: 'crop', hairColor: '#2a1a12', eyes: '#3a2a18', facial: null, eyewear: null, mark: null, gear: null, outfit: '#4a6a96', trim: '#d08a3a' };

function launch(contractId: string, recruits: CrewId[] = []): { exp: ExpeditionState; meta: ReturnType<typeof createNewMeta> } {
  const meta = createNewMeta();
  for (const id of recruits) meta.roster.push(newCrewMember(id));
  return { meta, exp: startExpedition(meta, contractId, meta.roster.map((m) => m.id).slice(0, 3)) };
}

const lines = (events: ReturnType<typeof arrivalBeats>) => events.flatMap((e) => (e.type === 'story' ? [`${e.speaker}: ${e.line}`] : []));

describe('story beats', () => {
  it('every contract has a story: an arrival, a few beats on the way, and an epilogue', () => {
    for (const c of CONTRACTS) {
      const beats = STORIES[c.id] ?? [];
      expect(beats.length, c.id).toBeGreaterThanOrEqual(4);
      expect(beats.some((b) => b.trigger.on === 'arrive'), c.id).toBe(true);
      expect(beats.some((b) => b.trigger.on === 'extract'), c.id).toBe(true);
    }
  });

  it('arrival lines fire once, client first', () => {
    const { exp } = launch('firebug_nest');
    const first = arrivalBeats(exp);
    expect(lines(first)[0]).toMatch(/^Dock Authority: /);
    expect(arrivalBeats(exp)).toEqual([]);
    expect(JSON.parse(JSON.stringify(exp.beatsSeen))).toEqual(exp.beatsSeen);
  });

  it('lines can depend on the captain: who speaks, and which companion came along', () => {
    const path = { name: 'Ash', appearance: APPEARANCE, origin: 'dockside', career: 'marine', break: 'debt', livery: 'magpie', repair: 'lockers' } as const;
    const withSabine = quickStart({ ...path, companion: 'sabine' });
    const a = startExpedition(withSabine, 'shakedown', withSabine.roster.map((m) => m.id));
    const said = arrivalBeats(a);
    expect(said.find((e) => e.type === 'story' && e.crewId === 'captain')).toBeDefined();
    expect(lines(said).some((l) => l.startsWith('Sabine Kessler: Hold on, Rook'))).toBe(true);
    expect(lines(said).some((l) => l.includes('keep your head down'))).toBe(false);
    expect(lines(collectBeats(a, 'nav'))[0]).toMatch(/^Rook: /);
    // Without a captain (a save from before the life path), captain lines are skipped.
    const legacy = launch('shakedown').exp;
    const old = lines(arrivalBeats(legacy));
    expect(old).toHaveLength(1);
    expect(old[0]).toMatch(/^Magpie ops: /);
  });

  it('a class line is skipped when nobody of that class came along', () => {
    const { exp } = launch('the_bruiser');
    expect(exp.crew.some((c) => c.discipline === 'psion')).toBe(false);
    const said = lines(collectBeats(exp, 'tether'));
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/^Magpie ops: /);
    expect(collectBeats(exp, 'tether')).toEqual([]);

    const withPsion = launch('the_bruiser', ['vestari']).exp;
    expect(lines(collectBeats(withPsion, 'tether'))[0]).toMatch(/^Ves'tari: /);
  });

  it('a group is introduced the first time the crew sees it', () => {
    const { exp } = launch('the_bruiser');
    arrivalBeats(exp);
    expect(sightBeats(exp)).toEqual([]);
    const knuckles = exp.hostiles.find((h) => h.key === 'knuckles')!;
    // Stand right next to Knuckles.
    exp.crew[0]!.pos = { x: knuckles.pos.x - 1, y: knuckles.pos.y };
    if (!visibleTiles(exp).has(knuckles.pos.y * exp.map.width + knuckles.pos.x)) exp.crew[0]!.pos = { x: knuckles.pos.x + 1, y: knuckles.pos.y };
    expect(lines(sightBeats(exp))).toEqual([expect.stringMatching(/^Knuckles: /)]);
    expect(sightBeats(exp)).toEqual([]);
  });

  it('defeat beats name the group; named characters on their own contract show as crew', () => {
    const { exp } = launch('warlords_den');
    expect(lines(defeatBeats(exp, [0]))).toEqual([]);
    expect(lines(defeatBeats(exp, [3]))).toHaveLength(1);

    const taro = launch('foundry_heart', ['taro']).exp;
    const arrival = arrivalBeats(taro).find((e) => e.type === 'story' && e.speaker === 'Taro');
    expect(arrival).toMatchObject({ crewId: 'taro' });
  });

  it('the debrief carries the epilogue', () => {
    const { exp, meta } = launch('shakedown');
    expect(previewResult(meta, exp).epilogue).toEqual([]);
    exp.objectives.find((o) => o.id === 'nav')!.done = true;
    exp.haul.objectives.push('nav');
    const result = previewResult(meta, exp);
    expect(result.epilogue?.[0]?.speaker).toBe('Magpie ops');
    expect(previewResult(meta, exp, 'wiped').epilogue).toBeUndefined();
  });
});
