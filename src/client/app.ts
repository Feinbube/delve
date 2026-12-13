import {
  GATE_CHOICE,
  pendingCrossroads,
  unheardLog,
  beginLifePath,
  CAPTAIN_ID,
  chooseBreak,
  chooseCompanion,
  chooseShip,
  FINALE,
  applyResult,
  hintSeen,
  inPrologue,
  markHintSeen,
  partySize,
  quickStart,
  applySetting,
  currentSetting,
  recordLaunch,
  startExpedition,
  type BreakId,
  type CaptainInput,
  type ContractId,
  type CrewId,
  type ExpeditionResult,
  type ExpeditionState,
  type LifePath,
  type LiveryId,
  type MetaState,
  type RepairId,
  type Setting,
} from '../core';
import { setCaptainLook } from './art/looks';
import { clear } from './dom';
import { loadExpedition, loadMeta, saveExpedition, saveMeta, wipeSave } from './save';
import { CreatorScreen } from './screens/creator';
import { renderDebrief } from './screens/debrief';
import { renderEnding } from './screens/ending';
import { ExpeditionScreen } from './screens/expedition';
import { PrologueScreen } from './screens/prologue';
import { ShipScreen, type Station } from './screens/ship';
import { TitleScreen } from './screens/title';
import { CrossroadsScreen, LogScreen } from './screens/saga';

/** A choice made on a prologue scene. */
export type PrologueChoice = { step: 'break'; break: BreakId } | { step: 'companion'; companion: CrewId } | { step: 'ship'; livery: LiveryId; repair: RepairId };

export interface Screen {
  el: HTMLElement;
  dispose?: () => void;
}

/**
 * Top-level controller. Owns the save and routes to a screen: the title, the creator, the
 * prologue's scenes, an expedition in progress, the debrief after one, or the Magpie (hub
 * with its stations).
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
  /** The title shows once per visit, until the player picks something. */
  title = true;
  /** The ending shows after the finale's debrief. */
  ending = false;
  /** The creator is open (a new game). */
  creator = false;
  /** No save was found: the title's Start opens the creator. */
  fresh: boolean;
  /** The setting a new game will use (picked in the creator). */
  newSetting: Setting = 'scifi';
  private screen: Screen | null = null;
  private lastKind = '';

  constructor(private readonly root: HTMLElement) {
    const loaded = loadMeta();
    this.meta = loaded.meta;
    this.notice = loaded.notice;
    this.fresh = loaded.fresh;
    this.newSetting = this.meta.setting ?? 'scifi';
    applySetting(this.newSetting);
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
    document.body.classList.toggle('fantasy', currentSetting() === 'fantasy');
    setCaptainLook(this.meta.captain);
    this.screen = this.buildScreen();
    // Fade in when the kind of screen changes, not on every re-render within one.
    const kind = this.title
      ? 'title'
      : this.creator
        ? 'creator'
        : this.result
          ? 'debrief'
          : this.ending
            ? 'ending'
            : this.exp
              ? 'expedition'
              : inPrologue(this.meta)
                ? `prologue:${this.meta.prologue?.step}`
                : 'ship';
    if (kind !== this.lastKind) this.screen.el.classList.add('screen-enter');
    this.lastKind = kind;
    this.root.append(this.screen.el);
  }

  private buildScreen(): Screen {
    if (this.title) return new TitleScreen(this);
    if (this.creator) return new CreatorScreen(this);
    if (this.result) return { el: renderDebrief(this, this.result) };
    if (this.ending) {
      // The gate's question comes before the ending it decides.
      if (this.meta.choices?.[GATE_CHOICE.id] === undefined) return new CrossroadsScreen(this, GATE_CHOICE);
      return { el: renderEnding(this) };
    }
    if (this.exp) return new ExpeditionScreen(this, this.exp);
    if (inPrologue(this.meta)) return new PrologueScreen(this);
    // Between contracts: the black box, then any crossroads, before the hub.
    const log = unheardLog(this.meta);
    if (log) return new LogScreen(this, log);
    const crossroads = pendingCrossroads(this.meta);
    if (crossroads) return new CrossroadsScreen(this, crossroads);
    return new ShipScreen(this);
  }

  go(station: Station): void {
    this.title = false;
    this.station = station;
    this.refresh();
  }

  leaveTitle(): void {
    this.title = false;
    this.refresh();
  }

  launch(contractId: ContractId, party: CrewId[]): void {
    this.title = false;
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
    if (result?.prologue) {
      // Back to the prologue's next scene (or the same chapter after a wipe).
      this.refresh();
      return;
    }
    if (result?.completed && result.contractId === FINALE) {
      this.ending = true;
      this.station = 'board';
      this.refresh();
      return;
    }
    if (result?.levelUps.length) {
      this.station = 'crew';
      this.crewId = result.levelUps[0]!.crewId;
    } else this.station = 'board';
    this.refresh();
  }

  closeEnding(): void {
    this.ending = false;
    this.refresh();
  }

  dismissNotice(): void {
    this.notice = null;
    this.refresh();
  }

  /** New game: the creator. The old save stays until the creator is finished. */
  openCreator(): void {
    this.title = false;
    this.creator = true;
    this.refresh();
  }

  closeCreator(): void {
    this.creator = false;
    // The creator may have previewed the other setting: back to the save's.
    this.newSetting = this.meta.setting ?? 'scifi';
    applySetting(this.newSetting);
    this.title = true;
    this.refresh();
  }

  /** The creator is done: a new save at Chapter 1. */
  beginLifePath(input: CaptainInput): void {
    this.replaceSave(beginLifePath(input));
  }

  /** The quick start: a new save at the hub, the same as playing the prologue through. */
  quickStart(path: LifePath): void {
    this.replaceSave(quickStart(path));
    this.station = 'crew';
    this.crewId = CAPTAIN_ID;
    this.refresh();
  }

  /** A choice on a prologue scene: the break, the first crewmate, the ship. */
  prologueChoice(choice: PrologueChoice): void {
    if (choice.step === 'break') chooseBreak(this.meta, choice.break);
    else if (choice.step === 'companion') chooseCompanion(this.meta, choice.companion);
    else {
      chooseShip(this.meta, choice.livery, choice.repair);
      // The guided first visit starts in the crew quarters.
      this.station = 'crew';
      this.crewId = CAPTAIN_ID;
    }
    this.resetParty();
    this.refresh();
  }

  /** The creator's setting choice: the creator re-renders in its words. */
  pickSetting(setting: Setting): void {
    this.newSetting = setting;
    applySetting(setting);
    document.body.classList.toggle('fantasy', setting === 'fantasy');
  }

  private replaceSave(meta: MetaState): void {
    wipeSave();
    meta.setting = this.newSetting;
    applySetting(this.newSetting);
    this.meta = meta;
    this.fresh = false;
    this.notice = null;
    this.exp = null;
    this.result = null;
    this.ending = false;
    this.creator = false;
    this.title = false;
    this.contractId = null;
    this.crewId = meta.roster[0]?.id ?? null;
    this.station = 'board';
    this.hintsShown.clear();
    this.resetParty();
    this.refresh();
  }

  /** Has this tutorial hint been shown (this visit, or ever on this save)? */
  hintSeen(key: string): boolean {
    return this.hintsShown.has(key) || hintSeen(this.meta, key);
  }

  markHint(key: string): void {
    this.hintsShown.add(key);
    markHintSeen(this.meta, key);
  }

  /** Settings: show every hint again. */
  resetHints(): void {
    this.hintsShown.clear();
    this.meta.seenHints = [];
    this.persist();
  }
}
