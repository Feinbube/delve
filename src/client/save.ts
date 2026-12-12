import { createNewMeta, isCurrentSave, META_VERSION, normalizeMeta, type ExpeditionState, type MetaState } from '../core';

const META_KEY = `delve.meta.v${META_VERSION}`;
const EXP_KEY = `delve.expedition.v${META_VERSION}`;
/** Keys of earlier builds: replaced (with a notice) rather than migrated. */
const OLD_KEYS = ['delve.meta.v1', 'delve.run.v1'];

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Storage can be unavailable (private mode, sandboxed frames): the game still runs, unsaved. */
function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

export interface Loaded {
  meta: MetaState;
  /** Set when an old save was found and retired. */
  notice: string | null;
  /** No current save was found (a first visit, or an old save was retired). */
  fresh: boolean;
}

export function loadMeta(): Loaded {
  const meta = read<unknown>(META_KEY);
  if (isCurrentSave(meta)) return { meta: normalizeMeta(meta), notice: null, fresh: false };
  const old = OLD_KEYS.some((k) => read(k) !== null);
  for (const k of OLD_KEYS) write(k, null);
  return {
    meta: createNewMeta(),
    notice: old ? 'Delve has changed a lot since your last visit: contracts, skill trees and levels replace the old decks. Your old save was retired.' : null,
    fresh: true,
  };
}

export function saveMeta(meta: MetaState): void {
  write(META_KEY, JSON.stringify(meta));
}

/** Expeditions are saved too (fights included: state is plain data), so a reload resumes. */
export function loadExpedition(): ExpeditionState | null {
  return read<ExpeditionState>(EXP_KEY);
}

export function saveExpedition(exp: ExpeditionState | null): void {
  write(EXP_KEY, exp ? JSON.stringify(exp) : null);
}

export function wipeSave(): void {
  write(META_KEY, null);
  write(EXP_KEY, null);
}
