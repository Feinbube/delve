import { contractMedgel, CORE_TIERS, firstVisit, getCrewSeed, getLivery, MODULES, partySize, sealedRoom, SKILLS, type MetaState } from '../../core';
import type { App, Screen } from '../app';
import { ShipArt, SHIP_H, SHIP_W, type Hotspot, type ShipLook, type ShipStation } from '../art/ship';
import { audio } from '../audio/engine';
import { music } from '../audio/music';
import { h } from '../dom';
import { renderBoard } from './board';
import { renderCrew } from './crew';
import { settingsButton } from './settings';
import { renderArchive, renderShipStatus, sealedPanel } from './stations';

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
  private readonly art: ShipArt;
  private readonly stage = h('div', { class: 'ship-stage' });
  private hover: Hotspot | null = null;
  private frame = 0;
  private disposed = false;
  private readonly resize: ResizeObserver;

  constructor(app: App) {
    const meta = app.meta;
    music.setMood('hub');
    this.art = new ShipArt(shipLook(meta));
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
        ? 'Everyone is level 2 now. Open the crew quarters: spend the first skill points, put the new skill on the bar and check the belt.'
        : guide === 'board'
          ? `Now the bridge: take the first contract from the bounty board.${left ? ` It goes back for ${left}.` : ''}`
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
          res('Core', CORE_TIERS[meta.ship.core - 1]!.name, `Party of ${partySize(meta)}`),
          res('Med-gel', String(medgel), 'per contract'),
          res('Psi', String(meta.inventory.psi), 'points'),
          res('Runes', String(meta.inventory.runes), 'void'),
          res('Implants', String(meta.inventory.implants.length), 'unfitted'),
          res('Artifacts', String(meta.inventory.artifacts.length), 'spare'),
          res('Modules', `${meta.ship.modules.length}/${MODULES.length}`, 'restored'),
          res('Patterns', String(meta.known.length), 'known'),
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
      this.stage,
      panel,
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
    // Integer scales keep the pixel art crisp; the hub never takes more than ~40% of the height.
    const w = this.stage.clientWidth - 8;
    const k = Math.max(1, Math.min(4, Math.floor(w / SHIP_W), Math.floor((window.innerHeight * 0.42) / SHIP_H)));
    this.art.canvas.style.width = `${SHIP_W * k}px`;
    this.art.canvas.style.height = `${SHIP_H * k}px`;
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
