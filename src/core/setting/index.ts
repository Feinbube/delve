/**
 * Settings: the same game told as sci-fi (the default) or fantasy.
 *
 * A setting only changes words. Rules, numbers and ids are identical, so saves, tests and
 * the balance sim cover both. `applySetting` rewrites the display text of the content
 * tables in place (names, descriptions, briefings, story lines...) and remembers the
 * originals, so switching back restores them exactly. It is the one piece of module state
 * in the core: it holds words only, never anything the rules read, and it involves no
 * randomness or time, so the core stays deterministic.
 *
 * Fantasy text comes from three layers, most specific first:
 * 1. hand-written text for a content id (fantasy/text.ts),
 * 2. fantasy names by id (fantasy/names.ts); every sci-fi name that appears inside other
 *    text is swapped for its fantasy name too,
 * 3. the glossary (fantasy/glossary.ts) for any remaining sci-fi words.
 */
import { ARTIFACTS } from '../content/artifacts';
import { CONTRACTS } from '../content/contracts';
import { CREW, DISCIPLINE_DEFS } from '../content/crew';
import { ENEMIES } from '../content/enemies';
import { FACTION_NAMES } from '../content/factions';
import { CORE_TIERS, IMPLANTS, MODULES, PLANTS } from '../content/items';
import { BREAKS, CAREERS, LIVERIES, ORIGINS, REPAIRS, SCENES } from '../content/lifepath';
import { PARLEYS } from '../content/parleys';
import { PROPS } from '../content/props';
import { SET_PIECES } from '../content/setpieces';
import { SITE_LAYOUTS } from '../content/sites';
import { SKILLS } from '../content/skills';
import { STORIES } from '../content/stories';
import { BLACK_BOX, CROSSROADS, ENDING_CODA, ENDINGS, GATE_CHOICE } from '../content/saga';
import { TALKS } from '../content/talks';
import { PATHS } from '../content/paths';
import { COMBOS, STATUSES, SURFACES } from '../content/statuses';
import { SUMMONS } from '../content/summons';
import { TREES } from '../content/trees';
import { THEME_NAMES } from '../expedition/state';
import { FANTASY_CLEANUPS, FANTASY_GLOSSARY } from './fantasy/glossary';
import { FANTASY_NAMES } from './fantasy/names';
import { FANTASY_TEXT } from './fantasy/text';

export type Setting = 'scifi' | 'fantasy';
export const SETTINGS: readonly { id: Setting; name: string; blurb: string }[] = [
  { id: 'scifi', name: 'Sci-fi', blurb: 'A salvage ship and its crew strip derelicts at the edge of the lanes.' },
  { id: 'fantasy', name: 'Fantasy', blurb: 'A delvers\' caravan and its company plunder barrows, keeps and drowned temples.' },
];

/** Keys whose string values are display text. Anything else (ids, colours, dice) is left alone. */
const TEXT_KEYS = new Set([
  'name', 'description', 'bio', 'blurb', 'briefing', 'client', 'lesson', 'text', 'label', 'born', 'tag',
  'contact', 'place', 'opening', 'say', 'reply', 'speaker', 'line', 'title', 'role', 'verb', 'detail', 'question', 'reason',
]);
/** Looks like an id or a keyword, not prose. */
const ID_LIKE = /^[a-z0-9_.]+$/;

type Undo = [Record<string, unknown>, string, string];
let undo: Undo[] = [];
let current: Setting = 'scifi';

export function currentSetting(): Setting {
  return current;
}

function set(obj: Record<string, unknown>, key: string, value: string): void {
  const old = obj[key];
  if (typeof old !== 'string' || old === value) return;
  undo.push([obj, key, old]);
  obj[key] = value;
}

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function keepCase(source: string, replacement: string): string {
  // "the Hollow" -> "the Hollow", not "The Hollow": a lower-case first word stays lower case.
  const first = source.split(' ')[0]!;
  if (first !== source && first === first.toLowerCase() && replacement.split(' ')[0]!.toLowerCase() === first) {
    return first + replacement.slice(first.length);
  }
  if (source.length > 1 && source === source.toUpperCase() && source !== source.toLowerCase()) return replacement.toUpperCase();
  if (source[0] && source[0] === source[0].toUpperCase() && source[0] !== source[0].toLowerCase()) return replacement[0]!.toUpperCase() + replacement.slice(1);
  return replacement;
}

const glossary = [...FANTASY_GLOSSARY].sort((a, b) => b[0].length - a[0].length);
const glossaryRe = new RegExp(`(?<![\\w-])(${glossary.map(([w]) => escape(w)).join('|')})(?![\\w-])`, 'gi');
const glossaryMap = new Map(glossary.map(([w, r]) => [w.toLowerCase(), r]));

/** Fantasy wording for a piece of text with no hand-written version: the glossary alone. */
export function fantasyWords(text: string): string {
  let out = text.replace(glossaryRe, (m) => keepCase(m, glossaryMap.get(m.toLowerCase()) ?? m));
  if (out === text) return text;
  for (const [re, to] of FANTASY_CLEANUPS) out = out.replace(re, to);
  return fixArticles(out);
}

/** Sci-fi name -> fantasy name, for names that appear inside other text. Built from the originals. */
function nameSwaps(): [RegExp, Map<string, string>] {
  const swaps = new Map<string, string>();
  // Every name is listed, changed or not, so the glossary never rewrites part of a name.
  const add = (from: string | undefined, to: string | undefined) => {
    if (!from || ID_LIKE.test(from)) return;
    // A tree node shares its skill's name: the skill's fantasy name wins over the glossary.
    if (to === undefined && swaps.has(from.toLowerCase())) return;
    swaps.set(from.toLowerCase(), to ?? fantasyWords(from));
  };
  const byId = (items: { id: string; name: string }[], names: Record<string, string> | undefined) => {
    for (const item of items) add(item.name, names?.[item.id]);
  };
  byId(SKILLS, FANTASY_NAMES.skills);
  byId(STATUSES, FANTASY_NAMES.statuses);
  byId(SURFACES, FANTASY_NAMES.surfaces);
  byId(ENEMIES, FANTASY_NAMES.enemies);
  byId(SUMMONS, FANTASY_NAMES.summons);
  byId(PROPS, FANTASY_NAMES.props);
  byId(IMPLANTS, FANTASY_NAMES.implants);
  byId(PLANTS, FANTASY_NAMES.plants);
  byId(MODULES, FANTASY_NAMES.modules);
  byId(ARTIFACTS, FANTASY_NAMES.artifacts);
  byId(SET_PIECES, FANTASY_NAMES.setPieces);
  byId(TREES.flatMap((t) => t.nodes), FANTASY_NAMES.nodes);
  byId(Object.values(DISCIPLINE_DEFS), FANTASY_NAMES.disciplines);
  for (const c of CORE_TIERS) add(c.name, FANTASY_NAMES.cores?.[String(c.tier)]);
  for (const [id, name] of Object.entries(FACTION_NAMES)) add(name, FANTASY_NAMES.factions?.[id]);
  const names = [...swaps.keys()].sort((a, b) => b.length - a.length);
  return [new RegExp(`(?<![\\w-])(${names.map(escape).join('|')})(?![\\w-])`, 'gi'), swaps];
}

let swapCache: [RegExp, Map<string, string>] | null = null;

/** Sci-fi text -> fantasy text: swap known names (protected from the glossary), then the glossary. */
function convert(text: string): string {
  swapCache ??= nameSwaps();
  const [re, swaps] = swapCache;
  const kept: string[] = [];
  const marked = text.replace(re, (m) => {
    const to = swaps.get(m.toLowerCase()) ?? m;
    // A name written in lower case is used as a common noun ("a shock maul"): keep it so.
    kept.push(to.toLowerCase() === m.toLowerCase() ? m : m === m.toLowerCase() ? to.toLowerCase() : keepCase(m, to));
    return `\u0001${kept.length - 1}\u0001`;
  });
  let out = fantasyWords(marked).replace(/\u0001(\d+)\u0001/g, (_, i: string) => kept[Number(i)]!);
  if (out === text) return text;
  for (const [re, to] of FANTASY_CLEANUPS) out = out.replace(re, to);
  return fixArticles(out);
}

/** "a oil cask" -> "an oil cask" and back, after words were swapped. */
function fixArticles(text: string): string {
  return text.replace(/(?<![\w-])(a|an|A|An) (?=(\w))/g, (_m, art: string, next: string) => {
    // "a unit" and "an unusual" both exist: leave articles before a u alone.
    if (/[uU]/.test(next)) return `${art} `;
    const vowel = /[aeioAEIO]/.test(next);
    const want = vowel ? 'an' : 'a';
    return `${art[0] === 'A' ? want[0]!.toUpperCase() + want.slice(1) : want} `;
  });
}

/** Write hand-written text (deep, string leaves only) and remember which leaves it set. */
function writeText(target: unknown, patch: unknown, done: Set<string>, path: string): void {
  if (!target || typeof target !== 'object' || !patch || typeof patch !== 'object') return;
  for (const [key, value] of Object.entries(patch as Record<string, unknown>)) {
    const t = target as Record<string, unknown>;
    if (typeof value === 'string') {
      set(t, key, value);
      done.add(`${path}.${key}`);
    } else writeText(t[key], value, done, `${path}.${key}`);
  }
}

/** Convert every text leaf under `obj` that was not hand-written. */
function convertAll(obj: unknown, done: Set<string>, path: string, seen: WeakSet<object>): void {
  if (!obj || typeof obj !== 'object' || seen.has(obj)) return;
  seen.add(obj);
  const o = obj as Record<string, unknown>;
  const isObjective = typeof o.label === 'string' && typeof o.kind === 'string';
  for (const [key, value] of Object.entries(o)) {
    const at = `${path}.${key}`;
    if (typeof value === 'string') {
      const text = TEXT_KEYS.has(key) || (key === 'item' && isObjective);
      if (text && !done.has(at) && !ID_LIKE.test(value)) set(o, key, convert(value));
    } else if (Array.isArray(value) && value.every((v) => typeof v === 'string') && key === 'branches') {
      value.forEach((v, i) => set(value as unknown as Record<string, unknown>, String(i), FANTASY_NAMES.branches?.[v] ?? convert(v)));
    } else convertAll(value, done, at, seen);
  }
}

/** Fantasy names by id, then hand-written text, then conversion of everything else. */
function applyFantasy(): void {
  const done = new Set<string>();
  const seen = new WeakSet<object>();
  const tables: [string, { id: string }[]][] = [
    ['skills', SKILLS], ['statuses', STATUSES], ['surfaces', SURFACES], ['combos', COMBOS], ['enemies', ENEMIES], ['summons', SUMMONS],
    ['props', PROPS], ['crew', CREW], ['implants', IMPLANTS], ['plants', PLANTS], ['modules', MODULES],
    ['artifacts', ARTIFACTS], ['contracts', CONTRACTS], ['origins', ORIGINS], ['careers', CAREERS], ['breaks', BREAKS],
    ['liveries', LIVERIES], ['repairs', REPAIRS], ['parleys', PARLEYS], ['setPieces', SET_PIECES],
    ['siteLayouts', SITE_LAYOUTS], ['nodes', TREES.flatMap((t) => t.nodes)], ['paths', Object.values(PATHS).flat()], ['disciplines', Object.values(DISCIPLINE_DEFS)],
  ];
  swapCache ??= nameSwaps();
  for (const [table, items] of tables) {
    for (const item of items) {
      const path = `${table}:${item.id}`;
      const name = FANTASY_NAMES[table]?.[item.id];
      if (name) {
        set(item as unknown as Record<string, unknown>, 'name', name);
        done.add(`${path}.name`);
      }
      writeText(item, FANTASY_TEXT[table]?.[item.id], done, path);
      convertAll(item, done, path, seen);
    }
  }
  const records: [string, Record<string, string>][] = [['themes', THEME_NAMES], ['factions', FACTION_NAMES]];
  for (const [table, record] of records) {
    for (const id of Object.keys(record)) set(record, id, FANTASY_NAMES[table]?.[id] ?? convert(record[id]!));
  }
  for (const c of CORE_TIERS) set(c as unknown as Record<string, unknown>, 'name', FANTASY_NAMES.cores?.[String(c.tier)] ?? convert(c.name));
  writeText(STORIES, FANTASY_TEXT.stories, done, 'stories');
  convertAll(STORIES, done, 'stories', seen);
  writeText(SCENES, FANTASY_TEXT.scenes, done, 'scenes');
  convertAll(SCENES, done, 'scenes', seen);
  const saga: [string, unknown][] = [['blackBox', BLACK_BOX], ['crossroads', CROSSROADS], ['gate', GATE_CHOICE], ['endings', ENDINGS], ['coda', ENDING_CODA], ['talks', TALKS]];
  for (const [key, obj] of saga) {
    writeText(obj, FANTASY_TEXT[key], done, key);
    convertAll(obj, done, key, seen);
  }
  for (const tree of TREES) convertAll(tree, done, `tree:${tree.discipline}`, seen);
}

/**
 * Switch the content's display text to a setting. Cheap when the setting is already
 * active. Call it when a save is loaded or a new game picks its setting.
 */
export function applySetting(setting: Setting): void {
  if (setting === current) return;
  // Back to the sci-fi originals first, newest change last undone first.
  for (let i = undo.length - 1; i >= 0; i--) {
    const [obj, key, old] = undo[i]!;
    obj[key] = old;
  }
  undo = [];
  current = setting;
  if (setting === 'fantasy') applyFantasy();
}

/** Display text for the active setting: the glossary for fantasy, the text itself for sci-fi. */
export function settingText(text: string): string {
  return current === 'fantasy' ? fantasyWords(text) : text;
}
