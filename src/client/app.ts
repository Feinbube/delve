import { settleRun, startRun, type CrewId, type MetaState, type RunState, type RunSummary } from '../core';
import { clear } from './dom';
import { loadMeta, loadRun, saveMeta, saveRun, wipeSave } from './save';
import { CombatScreen } from './screens/combat';
import { renderDebrief } from './screens/debrief';
import { renderDeck } from './screens/deck';
import { renderHangar } from './screens/hangar';

export interface Screen {
  el: HTMLElement;
  dispose?: () => void;
}

/**
 * Top-level controller. Owns the save data and routes to a screen based on state:
 * no run -> hangar; run on the map -> deck; run in combat -> combat; run over -> debrief.
 */
export class App {
  meta: MetaState = loadMeta();
  run: RunState | null = loadRun();
  summary: RunSummary | null = null;
  /** Hangar UI state, kept across screens. */
  party: CrewId[] = [];
  focusedCrew: CrewId | null = null;
  private screen: Screen | null = null;

  constructor(private readonly root: HTMLElement) {
    this.party = this.meta.roster.slice(0, 4).map((c) => c.id);
    this.focusedCrew = this.party[0] ?? null;
  }

  persist(): void {
    saveMeta(this.meta);
    saveRun(this.run);
  }

  /** Re-render the screen appropriate for the current state. */
  refresh(): void {
    if (this.run && (this.run.phase === 'extracted' || this.run.phase === 'wiped')) {
      this.summary = settleRun(this.meta, this.run);
      this.run = null;
    }
    this.persist();
    this.screen?.dispose?.();
    clear(this.root);
    this.screen = this.buildScreen();
    this.root.append(this.screen.el);
  }

  private buildScreen(): Screen {
    if (this.summary) return { el: renderDebrief(this, this.summary) };
    if (!this.run) return { el: renderHangar(this) };
    if (this.run.phase === 'combat' && this.run.combat) return new CombatScreen(this, this.run);
    return { el: renderDeck(this, this.run) };
  }

  launch(seed: number): void {
    this.run = startRun(this.meta, this.party, seed);
    this.refresh();
  }

  closeDebrief(): void {
    this.summary = null;
    this.refresh();
  }

  resetSave(): void {
    wipeSave();
    this.meta = loadMeta();
    this.run = null;
    this.summary = null;
    this.party = this.meta.roster.slice(0, 4).map((c) => c.id);
    this.focusedCrew = this.party[0] ?? null;
    this.refresh();
  }
}
