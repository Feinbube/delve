/**
 * The prologue between chapters: a scene (lines with portraits) and either the next
 * chapter's card (briefing, party, Start) or a choice (the break, Rook or Sabine, the
 * livery and first repair). Rules live in core/progression/captain.ts; this only shows
 * them and calls the App.
 */
import {
  BREAKS,
  CAPTAIN_ID,
  COMPANIONS,
  contractRecord,
  getContract,
  isChapterStep,
  LIVERIES,
  prologueChapter,
  prologueParty,
  prologueStep,
  REPAIRS,
  SCENES,
  type BreakId,
  type CrewId,
  type LiveryId,
  type MetaState,
  type PrologueStep,
  type RepairId,
  type SceneLine,
} from '../../core';
import type { App, Screen } from '../app';
import { crewPortrait, portraitImg, speakerPortrait } from '../art/portraits';
import { ShipArt, SHIP_H, SHIP_W } from '../art/ship';
import { audio } from '../audio/engine';
import { music } from '../audio/music';
import { clear, h } from '../dom';
import { breakCard, companionCard, liveryCard, repairCard } from './creator';
import { settingsButton } from './settings';
import { shipLook } from './ship';

/** The road so far, shown as a strip of steps at the top. */
const ROAD: { step: PrologueStep; label: string }[] = [
  { step: 'last_job', label: 'The last job' },
  { step: 'break', label: 'The break' },
  { step: 'getting_out', label: 'Getting out' },
  { step: 'companion', label: 'Room for two' },
  { step: 'claiming', label: 'Claiming the Magpie' },
  { step: 'ship', label: 'The ship' },
];

function road(current: PrologueStep): HTMLElement {
  const at = ROAD.findIndex((r) => r.step === current);
  return h('ol', { class: 'road' }, ...ROAD.map((r, i) => h('li', { class: i < at ? 'done' : i === at ? 'on' : '' }, r.label)));
}

/** A scene line: the captain speaks with their own face and name. */
export function sceneLine(meta: MetaState, l: SceneLine): HTMLElement {
  const captain = l.speaker === 'captain';
  const name = captain ? (meta.captain?.name ?? 'Captain') : l.speaker;
  const face = captain ? crewPortrait(CAPTAIN_ID) : speakerPortrait(l.speaker);
  return h('div', { class: 'epi-line' }, portraitImg(face, 2, true), h('p', null, h('b', null, name), `“${l.line}”`));
}

export class PrologueScreen implements Screen {
  el = h('div', { class: 'screen prologue' });
  private livery: LiveryId;
  private repair: RepairId | null = null;
  private companion: CrewId | null = null;
  private breakId: BreakId | null = null;
  private art: ShipArt | null = null;

  constructor(private readonly app: App) {
    music.setMood('hub');
    this.livery = app.meta.captain?.livery ?? 'magpie';
    this.render();
  }

  private render(): void {
    const meta = this.app.meta;
    const step = prologueStep(meta) ?? 'last_job';
    if (step === 'done') return;
    const scene = SCENES[step];
    clear(this.el);
    this.el.append(
      h('header', { class: 'prologue-top' }, h('h1', null, meta.captain?.name.toUpperCase() ?? 'PROLOGUE'), road(step), settingsButton({ onNewGame: () => this.app.openCreator(), onResetHints: () => this.app.resetHints() })),
      h(
        'section',
        { class: 'panel scene' },
        h('div', { class: 'banner-kicker' }, 'Prologue'),
        h('h2', null, scene.title),
        h('div', { class: 'epilogue' }, ...scene.lines.map((l) => sceneLine(meta, l))),
        isChapterStep(step) ? this.chapter() : this.choice(step),
      ),
    );
  }

  /** The chapter's card: briefing, who goes, Start (or Try again after a wipe). */
  private chapter(): HTMLElement {
    const meta = this.app.meta;
    const id = prologueChapter(meta);
    if (!id) return h('p', { class: 'warn' }, 'This chapter is missing.');
    const contract = getContract(id);
    const record = contractRecord(meta, id);
    const retry = record.attempts > 0 && !record.completed;
    const party = prologueParty(meta);
    return h(
      'div',
      { class: 'chapter-card' },
      h('h3', null, contract.name),
      h('p', { class: 'briefing' }, contract.briefing),
      contract.tutorial ? h('div', { class: 'lesson' }, h('b', null, 'You learn: '), contract.tutorial.lesson) : null,
      h(
        'div',
        { class: 'party-picks' },
        ...party.map((cid) => {
          const m = meta.roster.find((r) => r.id === cid)!;
          return h('div', { class: 'party-pick on' }, portraitImg(crewPortrait(cid), 2, true), h('span', null, m.name));
        }),
      ),
      retry ? h('p', { class: 'muted' }, 'A wipe restarts the chapter. Nothing is lost.') : null,
      h(
        'div',
        { class: 'actions' },
        h(
          'button',
          {
            class: 'primary',
            onclick: () => {
              audio.play('launch');
              this.app.launch(id, party);
            },
          },
          retry ? 'Try again' : 'Start the chapter',
        ),
        h('small', { class: 'muted' }, 'Chapters pay no XP of their own: the prologue ends with everyone at level 2.'),
      ),
    );
  }

  private choice(step: PrologueStep): HTMLElement {
    switch (step) {
      case 'break':
        return h(
          'div',
          null,
          h('p', { class: 'muted' }, 'What ended that life? It decides where Chapter 2 starts, the keepsake you carry (an artifact) and which faction remembers you.'),
          h('div', { class: 'pick-grid' }, ...BREAKS.map((b) => breakCard(b.id, this.breakId === b.id, () => ((this.breakId = b.id), audio.play('tick'), this.render())))),
          h('div', { class: 'actions' }, h('button', { class: 'primary', disabled: !this.breakId, onclick: () => this.breakId && this.app.prologueChoice({ step: 'break', break: this.breakId }) }, 'That is how it ended')),
        );
      case 'companion':
        return h(
          'div',
          null,
          h('p', { class: 'muted' }, 'Who comes with you? The other holds the door and is taken. Your first contract goes back for them.'),
          h('div', { class: 'pick-grid two' }, ...COMPANIONS.map((c) => companionCard(c, this.companion === c, () => ((this.companion = c), audio.play('tick'), this.render())))),
          h('div', { class: 'actions' }, h('button', { class: 'primary', disabled: !this.companion, onclick: () => this.companion && this.app.prologueChoice({ step: 'companion', companion: this.companion }) }, 'Into the shuttle')),
        );
      case 'ship':
        return this.shipChoice();
      default:
        return h('div', null);
    }
  }

  /** Paint and the first repair, with the ship drawn in the chosen colours. */
  private shipChoice(): HTMLElement {
    const meta = this.app.meta;
    const l = LIVERIES.find((x) => x.id === this.livery)!;
    this.art = new ShipArt({ ...shipLook(meta), hull: l.hull, trim: l.trim });
    this.art.draw(performance.now(), null);
    const k = Math.max(1, Math.min(2, Math.floor((window.innerWidth - 80) / SHIP_W)));
    this.art.canvas.className = 'ship-canvas';
    this.art.canvas.style.width = `${SHIP_W * k}px`;
    this.art.canvas.style.height = `${SHIP_H * k}px`;
    return h(
      'div',
      null,
      h('div', { class: 'ship-stage' }, this.art.canvas),
      h('h3', null, 'Livery'),
      h('div', { class: 'pick-grid liveries' }, ...LIVERIES.map((x) => liveryCard(x.id, this.livery === x.id, () => ((this.livery = x.id), audio.play('tick'), this.render())))),
      h('h3', null, 'The first repair'),
      h('div', { class: 'pick-grid' }, ...REPAIRS.map((r) => repairCard(r.id, this.repair === r.id, () => ((this.repair = r.id), audio.play('tick'), this.render())))),
      h(
        'div',
        { class: 'actions' },
        h(
          'button',
          { class: 'primary', disabled: !this.repair, onclick: () => this.repair && this.app.prologueChoice({ step: 'ship', livery: this.livery, repair: this.repair }) },
          'She is ours',
        ),
        h('small', { class: 'muted' }, 'The name stays: MAGPIE was painted on the hull when you found her.'),
      ),
    );
  }
}
