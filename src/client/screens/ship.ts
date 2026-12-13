import { pathPending, pendingTalks, contractMedgel, CORE_TIERS, firstVisit, getCrewSeed, getLivery, MODULES, partySize, sealedRoom, SKILLS, type MetaState } from '../../core';
import type { App, Screen } from '../app';
import { hubArt, type HubArt, SHIP_H, SHIP_W, shipCssSize, type Hotspot, type ShipLook, type ShipStation } from '../art/ship';
import { audio } from '../audio/engine';
import { music } from '../audio/music';
import { h } from '../dom';
import { renderBoard } from './board';
import { renderCrew } from './crew';
import { settingsButton } from './settings';
import { renderArchive, renderShipStatus, sealedPanel } from './stations';
import { sagaPanel } from './saga';

export type Station = ShipStation;

/** What the ship picture shows of the save. */
export function shipLook(meta: MetaState): ShipLook {
  const livery = meta.captain?.livery ? getLivery(meta.captain.livery) : null;
  return {
    hull: livery?.hull,
    trim: livery?.trim,
    crew: meta.roster.map((m) => ({ id: m.id, name: m.name, discipline: m.discipline })),
    core: meta.ship.core,
    plants: meta.ship.plants.length,
    patterns: meta.known.length,
    patternsTotal: SKILLS.filter((s) => s.capturable).length,
    implants: meta.inventory.implants.length,
    runes: meta.inventory.runes,
    psi: meta.inventory.psi,
  };
}

const TABS: { station: Station; label: string }[] = [
  { station: 'board', label: 'Bounty board' },
  { station: 'crew', label: 'Crew' },
  { station: 'archive', label: 'Archive' },
  { station: 'ship', label: 'Ship' },
];

/**
 * The hub: the Magpie in cross-section on top (click a room to open its station),
 * the station's panel below.
 */
export class ShipScreen implements Screen {
  el: HTMLElement;
  private readonly art: HubArt;
  private readonly stage = h('div', { class: 'ship-stage' });
  private hover: Hotspot | null = null;
  private frame = 0;
  private disposed = false;
  private readonly resize: ResizeObserver;

  constructor(app: App) {
    const meta = app.meta;
    music.setMood('hub');
    this.art = hubArt(shipLook(meta));
    const c = this.art.canvas;
    c.className = 'ship-canvas';
    c.addEventListener('mousemove', (ev) => {
      const spot = this.spotAt(ev);
      if (spot && spot !== this.hover) audio.play('tick');
      this.hover = spot;
      c.style.cursor = this.hover ? 'pointer' : 'default';
    });
    c.addEventListener('mouseleave', () => (this.hover = null));
    c.addEventListener('click', (ev) => {
      const spot = this.spotAt(ev);
      if (spot) app.go(spot.station);
    });
    this.stage.append(c);

    const medgel = contractMedgel(meta);
    const archiveSealed = sealedRoom(meta, 'archive');
    const panel =
      app.station === 'board'
        ? renderBoard(app)
        : app.station === 'crew'
          ? renderCrew(app)
          : app.station === 'archive'
            ? archiveSealed
              ? sealedPanel('Pattern archive', archiveSealed)
              : renderArchive(app)
            : renderShipStatus(app);
    // The guided first visit: the crew quarters, then the bridge.
    const guide = firstVisit(meta);
    const left = meta.captain?.leftBehind ? getCrewSeed(meta.captain.leftBehind).name.split(' ')[0] : null;
    const guideText =
      guide === 'crew'
        ? 'Everyone is level 2 now. Open the crew quarters: spend the first skill points and put the new skill on the bar.'
        : guide === 'board'
          ? `Now the bridge: take the first contract from the bounty board.${left ? ` It goes back for ${left}.` : ''}`
          : null;
    const talks = pendingTalks(meta);
    const pathing = meta.roster.filter(pathPending);
    const talkText = guideText
      ? null
      : talks.length
        ? `${talks.map((t) => getCrewSeed(t.crew).name.split(' ')[0]).join(' and ')} ${talks.length === 1 ? 'wants' : 'want'} a word. Crew quarters.`
        : pathing.length
          ? `${pathing.map((m) => m.name.split(' ')[0]).join(' and ')} reached level 4: a path to choose in the crew quarters.`
          : null;
    this.el = h(
      'div',
      { class: 'screen ship' },
      h(
        'header',
        { class: 'ship-top' },
        h('h1', null, 'THE MAGPIE'),
        h(
          'div',
          { class: 'resources' },
          // Only what the ship has: empty counters are noise until the first find.
          res('Core', CORE_TIERS[meta.ship.core - 1]!.name, `Party of ${partySize(meta)}`),
          res('Med-gel', String(medgel), 'per contract'),
          res('Patterns', String(meta.known.length), 'known'),
          meta.inventory.psi > 0 ? res('Psi', String(meta.inventory.psi), 'points') : null,
          meta.inventory.runes > 0 ? res('Runes', String(meta.inventory.runes), 'void') : null,
          meta.inventory.implants.length > 0 ? res('Implants', String(meta.inventory.implants.length), 'unfitted') : null,
          meta.inventory.artifacts.length > 0 ? res('Artifacts', String(meta.inventory.artifacts.length), 'spare') : null,
          meta.ship.modules.length > 0 ? res('Modules', `${meta.ship.modules.length}/${MODULES.length}`, 'restored') : null,
        ),
        h(
          'nav',
          { class: 'tabs' },
          ...TABS.map((t) =>
            h(
              'button',
              {
                class: `tab${app.station === t.station ? ' on' : ''}${guide === t.station && app.station !== t.station ? ' glow' : ''}${t.station === 'archive' && archiveSealed ? ' sealed' : ''}`,
                title: t.station === 'archive' && archiveSealed ? `Sealed. ${archiveSealed}` : undefined,
                onclick: () => app.go(t.station),
              },
              t.label,
            ),
          ),
        ),
        settingsButton({ onNewGame: () => app.openCreator(), onResetHints: () => app.resetHints() }),
      ),
      app.notice ? h('div', { class: 'notice' }, h('span', null, app.notice), h('button', { class: 'small', onclick: () => app.dismissNotice() }, 'OK')) : null,
      guideText ? h('div', { class: 'guide' }, h('b', null, 'First visit'), h('span', null, guideText)) : null,
      talkText ? h('button', { class: 'guide talk-call', onclick: () => ((app.crewId = talks[0]!.crew), app.go('crew')) }, h('b', null, 'Aboard'), h('span', null, talkText)) : null,
      this.stage,
      panel,
      app.station === 'ship' ? sagaPanel(app) : null,
    );
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(this.stage);
    this.frame = requestAnimationFrame(this.loop);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.resize.disconnect();
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.art.draw(now, this.hover);
    this.frame = requestAnimationFrame(this.loop);
  };

  private fit(): void {
    // Integer scales keep the pixel art crisp; the hub is a banner over the station, not the page.
    const size = shipCssSize(this.stage.clientWidth - 8, window.innerHeight * 0.3, 4);
    this.art.canvas.style.width = `${size.w}px`;
    this.art.canvas.style.height = `${size.h}px`;
  }

  private spotAt(ev: MouseEvent): Hotspot | null {
    const rect = this.art.canvas.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * SHIP_W;
    const y = ((ev.clientY - rect.top) / rect.height) * SHIP_H;
    return this.art.hotspotAt(x, y);
  }
}

function res(label: string, value: string, sub: string): HTMLElement {
  return h('div', { class: 'res' }, h('small', null, label), h('b', null, value), h('small', null, sub));
}
