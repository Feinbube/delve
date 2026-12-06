import { createNewMeta, type MetaState, type RunState } from '../core';

const META_KEY = 'delve.meta.v1';
const RUN_KEY = 'delve.run.v1';

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function loadMeta(): MetaState {
  const meta = read<MetaState>(META_KEY);
  return meta && meta.version === 1 ? meta : createNewMeta();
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

export function saveMeta(meta: MetaState): void {
  write(META_KEY, JSON.stringify(meta));
}

/** Runs are saved too (combat included — state is plain data), so a refresh resumes mid-fight. */
export function loadRun(): RunState | null {
  return read<RunState>(RUN_KEY);
}

export function saveRun(run: RunState | null): void {
  write(RUN_KEY, run ? JSON.stringify(run) : null);
}

export function wipeSave(): void {
  write(META_KEY, null);
  write(RUN_KEY, null);
}
