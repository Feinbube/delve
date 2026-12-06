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

export function saveMeta(meta: MetaState): void {
  localStorage.setItem(META_KEY, JSON.stringify(meta));
}

/** Runs are saved too (combat included — state is plain data), so a refresh resumes mid-fight. */
export function loadRun(): RunState | null {
  return read<RunState>(RUN_KEY);
}

export function saveRun(run: RunState | null): void {
  if (run) localStorage.setItem(RUN_KEY, JSON.stringify(run));
  else localStorage.removeItem(RUN_KEY);
}

export function wipeSave(): void {
  localStorage.removeItem(META_KEY);
  localStorage.removeItem(RUN_KEY);
}
