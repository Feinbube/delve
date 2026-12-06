import {
  applyResult,
  partySize,
  recordLaunch,
  startExpedition,
  type ContractId,
  type CrewId,
  type ExpeditionResult,
  type ExpeditionState,
  type MetaState,
} from '../core';
import { clear } from './dom';
import { loadExpedition, loadMeta, saveExpedition, saveMeta, wipeSave } from './save';
import { renderDebrief } from './screens/debrief';
import { ExpeditionScreen } from './screens/expedition';
import { ShipScreen, type Station } from './screens/ship';

export interface Screen {
  el: HTMLElement;
  dispose?: () => void;
}

/**
 * Top-level controller. Owns the save and routes to a screen: the Magpie (hub with its
 * stations), an expedition in progress, or the debrief after one.
 */
export class App {
  meta: MetaState;
  exp: ExpeditionState | null = loadExpedition();
  result: ExpeditionResult | null = null;
  notice: string | null;
  /** Ship UI state, kept across screens. */
  station: Station = 'board';
  contractId: ContractId | null = null;
  crewId: CrewId | null = null;
  party: CrewId[] = [];
  /** Tutorial hints already shown this session. */
  hintsShown = new Set<string>();
  private screen: Screen | null = null;

  constructor(private readonly root: HTMLElement) {
    const loaded = loadMeta();
    this.meta = loaded.meta;
    this.notice = loaded.notice;
    if (this.exp && this.exp.contractId === undefined) this.exp = null;
    this.crewId = this.meta.roster[0]?.id ?? null;
    this.resetParty();
  }

  resetParty(): void {
    this.party = this.meta.roster.slice(0, partySize(this.meta)).map((m) => m.id);
  }

  persist(): void {
    saveMeta(this.meta);
    saveExpedition(this.exp);
  }

  /** Re-render the screen for the current state. */
  refresh(): void {
    this.persist();
    this.screen?.dispose?.();
    clear(this.root);
    this.screen = this.buildScreen();
    this.root.append(this.screen.el);
  }

  private buildScreen(): Screen {
    if (this.result) return { el: renderDebrief(this, this.result) };
    if (this.exp) return new ExpeditionScreen(this, this.exp);
    return new ShipScreen(this);
  }

  go(station: Station): void {
    this.station = station;
    this.refresh();
  }

  launch(contractId: ContractId, party: CrewId[]): void {
    const seed = this.meta.stats.launched;
    this.exp = startExpedition(this.meta, contractId, party, seed);
    recordLaunch(this.meta);
    this.refresh();
  }

  /** The expedition is over (extracted or wiped): settle it and show the debrief. */
  finishExpedition(): void {
    if (!this.exp) return;
    this.result = applyResult(this.meta, this.exp);
    this.exp = null;
    this.refresh();
  }

  closeDebrief(): void {
    const result = this.result;
    this.result = null;
    // Freshly recruited crew and bigger cores change who can come along.
    this.resetParty();
    if (result?.levelUps.length) {
      this.station = 'crew';
      this.crewId = result.levelUps[0]!.crewId;
    } else this.station = 'board';
    this.refresh();
  }

  dismissNotice(): void {
    this.notice = null;
    this.refresh();
  }

  resetSave(): void {
    wipeSave();
    this.meta = loadMeta().meta;
    this.exp = null;
    this.result = null;
    this.contractId = null;
    this.crewId = this.meta.roster[0]?.id ?? null;
    this.station = 'board';
    this.hintsShown.clear();
    this.resetParty();
    this.refresh();
  }
}
