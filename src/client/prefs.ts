/** Display preferences, kept in localStorage (sound has its own, in audio/engine). */
export interface Prefs {
  /** Screen shake on explosions and heavy hits. */
  shake: boolean;
  /** Tutorial hints during contracts. */
  hints: boolean;
}

const KEY = 'delve.prefs';

function load(): Prefs {
  const defaults: Prefs = { shake: true, hints: true };
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...defaults, ...(JSON.parse(raw) as Partial<Prefs>) } : defaults;
  } catch {
    return defaults;
  }
}

export const prefs: Prefs = load();

export function setPrefs(patch: Partial<Prefs>): void {
  Object.assign(prefs, patch);
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // Private mode or full storage: the choice lasts for this visit.
  }
}
