import { afterEach, describe, expect, it } from 'vitest';
import {
  applySetting,
  ARTIFACTS,
  autopilot,
  CONTRACTS,
  CORE_TIERS,
  CREW,
  createNewMeta,
  DISCIPLINE_DEFS,
  BLACK_BOX,
  CROSSROADS,
  ENDING_CODA,
  ENDINGS,
  GATE_CHOICE,
  TALKS,
  ENEMIES,
  FACTION_NAMES,
  fantasyWords,
  IMPLANTS,
  MODULES,
  PARLEYS,
  PLANTS,
  PROPS,
  SCENES,
  SET_PIECES,
  SKILLS,
  startExpedition,
  STATUSES,
  STORIES,
  SUMMONS,
  SURFACES,
  THEME_NAMES,
  TREES,
  BREAKS,
  CAREERS,
  LIVERIES,
  ORIGINS,
  REPAIRS,
} from '../src/core';
import { FANTASY_GLOSSARY } from '../src/core/setting/fantasy/glossary';
import { FANTASY_NAMES } from '../src/core/setting/fantasy/names';

const ALL = {
  SKILLS, STATUSES, SURFACES, ENEMIES, SUMMONS, PROPS, CREW, IMPLANTS, PLANTS, MODULES, ARTIFACTS, CONTRACTS,
  ORIGINS, CAREERS, BREAKS, LIVERIES, REPAIRS, PARLEYS, SET_PIECES, TREES, STORIES, SCENES, BLACK_BOX, CROSSROADS, GATE_CHOICE, ENDINGS, ENDING_CODA, TALKS,
  DISCIPLINE_DEFS, THEME_NAMES, FACTION_NAMES, CORE_TIERS,
};

/** Every non-string leaf, and the paths of string leaves (values blanked). */
function shape(v: unknown): unknown {
  if (typeof v === 'string') return '<text>';
  if (Array.isArray(v)) return v.map(shape);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)]));
  return v;
}

/** Ids and keywords: strings that are not display text. */
function ids(v: unknown, path = '', out: string[] = []): string[] {
  if (typeof v === 'string') {
    if (/^[a-z0-9_.]+$/.test(v)) out.push(`${path}=${v}`);
  } else if (Array.isArray(v)) v.forEach((x, i) => ids(x, `${path}.${i}`, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) ids(x, `${path}.${k}`, out);
  return out;
}

afterEach(() => applySetting('scifi'));

describe('settings', () => {
  it('fantasy changes only words, and switching back restores every original', () => {
    const before = JSON.stringify(ALL);
    const beforeShape = JSON.stringify(shape(ALL));
    const beforeIds = ids(ALL);
    applySetting('fantasy');
    const fantasy = JSON.stringify(ALL);
    expect(fantasy).not.toBe(before);
    expect(JSON.stringify(shape(ALL))).toBe(beforeShape);
    expect(ids(ALL)).toEqual(beforeIds);
    applySetting('scifi');
    expect(JSON.stringify(ALL)).toBe(before);
    applySetting('fantasy');
    expect(JSON.stringify(ALL)).toBe(fantasy);
  });

  it('names fantasy content by ids that exist', () => {
    const tables: Record<string, { id: string }[]> = {
      skills: SKILLS, statuses: STATUSES, surfaces: SURFACES, enemies: ENEMIES, summons: SUMMONS, props: PROPS,
      implants: IMPLANTS, plants: PLANTS, modules: MODULES, artifacts: ARTIFACTS, setPieces: SET_PIECES,
      contracts: CONTRACTS, nodes: TREES.flatMap((t) => t.nodes), disciplines: Object.values(DISCIPLINE_DEFS),
    };
    for (const [table, items] of Object.entries(tables)) {
      const known = new Set(items.map((i) => i.id));
      for (const id of Object.keys(FANTASY_NAMES[table] ?? {})) expect(known.has(id), `${table}:${id}`).toBe(true);
    }
    for (const id of Object.keys(FANTASY_NAMES.themes!)) expect(id in THEME_NAMES, id).toBe(true);
    for (const id of Object.keys(FANTASY_NAMES.factions!)) expect(id in FACTION_NAMES, id).toBe(true);
  });

  it('reads as fantasy: the key words and names change', () => {
    applySetting('fantasy');
    const skill = SKILLS.find((s) => s.id === 'siphon')!;
    expect(skill.name).toBe('Soul-Drink');
    expect(DISCIPLINE_DEFS.vanguard.name).toBe('Warden');
    expect(SKILLS.find((s) => s.id === 'rail_rifle')!.description).toContain('physical');
    expect(SKILLS.find((s) => s.id === 'bulwark')!.description).toContain('wards');
    expect(THEME_NAMES.airlock).toBe('Entrance');
    const text = [...SKILLS, ...STATUSES, ...ENEMIES, ...CONTRACTS].map((d) => `${d.name} ${'description' in d ? d.description : ''} ${'briefing' in d ? d.briefing : ''}`).join('\n');
    for (const word of ['kinetic', 'med-gel', 'Neural Siphon', 'Scav ']) expect(text, word).not.toContain(word);
  });

  it('gives skills and items fantasy words', () => {
    applySetting('fantasy');
    const SCI_FI = /\b(gun|rifle|cannon|exo-suit|drone|sensor|plasma|laser|cyber\w*|nanite\w*|reactor|electrif\w*|space|turret|carbine|pistol|sidearm|grenade|airburst|thermite|cryo|ammo|implant|module|ship|station|hull|conduit|shrapnel)\b/i;
    const items = [...SKILLS, ...SURFACES, ...IMPLANTS, ...PLANTS, ...MODULES, ...ARTIFACTS, ...PROPS, ...SUMMONS] as { id: string; name: string; description?: string }[];
    const hits = items.filter((d) => SCI_FI.test(`${d.name} ${d.description ?? ''}`)).map((d) => d.id);
    expect(hits).toEqual([]);
  });

  it('the glossary is idempotent and its replacements contain no source words', () => {
    applySetting('fantasy');
    const texts: string[] = [];
    const walk = (v: unknown): void => {
      if (typeof v === 'string') {
        if (!/^[a-z0-9_.]+$/.test(v)) texts.push(v);
      } else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    walk(ALL);
    for (const t of texts) expect(fantasyWords(t)).toBe(t);
    for (const [, to] of FANTASY_GLOSSARY) expect(fantasyWords(to), to).toBe(to);
  });

  it('plays the same in both settings', () => {
    const play = () => {
      const meta = createNewMeta();
      const exp = startExpedition(meta, CONTRACTS.find((c) => !c.prologue)!.id, meta.roster.map((m) => m.id), 3);
      const phase = autopilot(exp, { maxMoves: 300 });
      return { phase, stats: exp.stats, hp: exp.crew.map((c) => c.hp) };
    };
    const scifi = play();
    applySetting('fantasy');
    expect(play()).toEqual(scifi);
  });
});
