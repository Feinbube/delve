/**
 * The title: the Magpie drifting over a gas giant, the logo, and Continue / New game /
 * How to play / Settings. The first click also wakes the sound.
 */
import { getContract, inPrologue } from '../../core';
import type { App, Screen } from '../app';
import { textSprite } from '../art/font';
import { canvas, ctx2d, spriteImg } from '../art/pixels';
import { ShipArt, SHIP_H, SHIP_W } from '../art/ship';
import { music } from '../audio/music';
import { h } from '../dom';
import { showHelp } from './help';
import { settingsButton } from './settings';
import { shipLook } from './ship';

/** DELVE in the pixel font: a pale top row, gold, then ember at the foot of the letters. */
function logo(): HTMLCanvasElement {
  const text = textSprite('DELVE', '#ffd24a');
  const c = canvas(text.width, text.height);
  const ctx = ctx2d(c);
  ctx.drawImage(text, 0, 0);
  // Letters alone (no outline), copied in for a band of rows each.
  const band = (color: string, y: number, rows: number) => ctx.drawImage(textSprite('DELVE', color, 'rgba(0,0,0,0)'), 0, y, c.width, rows, 0, y, c.width, rows);
  band('#fff4cf', 1, 1);
  band('#ff9a3a', 4, 2);
  return c;
}

export class TitleScreen implements Screen {
  el: HTMLElement;
  private readonly art: ShipArt;
  private readonly stage = h('div', { class: 'title-stage' });
  private frame = 0;
  private disposed = false;
  private readonly resize: ResizeObserver;

  constructor(app: App) {
    music.setMood('title');
    this.art = new ShipArt(shipLook(app.meta));
    this.art.canvas.className = 'ship-canvas';
    this.stage.append(this.art.canvas);
    const started = !app.fresh && (app.exp !== null || app.meta.stats.launched > 0 || app.meta.captain !== undefined);
    const resume = app.exp
      ? `Back to ${getContract(app.exp.contractId).name}`
      : inPrologue(app.meta)
        ? `${app.meta.captain?.name ?? 'Captain'}: the prologue`
        : app.meta.captain
          ? `Captain ${app.meta.captain.name}, ${app.meta.roster.length} aboard`
          : `${app.meta.roster.length} crew aboard`;
    const newGame = () => window.confirm('Start a new game? You make a new captain. The current save is replaced once you finish the creator.') && app.openCreator();
    this.el = h(
      'div',
      { class: 'screen title' },
      h('div', { class: 'title-logo' }, spriteImg(logo(), 9, 'px logo')),
      h('p', { class: 'title-tag' }, 'Salvage, tactics and stolen skills aboard the Magpie.'),
      app.notice ? h('p', { class: 'notice' }, app.notice) : null,
      this.stage,
      h(
        'nav',
        { class: 'title-menu' },
        h('button', { class: 'primary', autofocus: true, onclick: () => (started ? app.leaveTitle() : app.openCreator()) }, started ? 'Continue' : 'Start', h('small', null, started ? resume : 'Make your captain')),
        started ? h('button', { onclick: newGame }, 'New game', h('small', null, 'A new captain')) : null,
        h('button', { onclick: () => showHelp() }, 'How to play', h('small', null, 'Rules and keys (?)')),
        settingsButton(),
      ),
      h('p', { class: 'title-foot muted' }, 'Sound starts with your first click or key press. M mutes.'),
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
    this.art.draw(now, null);
    this.frame = requestAnimationFrame(this.loop);
  };

  private fit(): void {
    const w = this.stage.clientWidth - 8;
    const k = Math.max(1, Math.min(3, Math.floor(w / SHIP_W), Math.floor((window.innerHeight * 0.5) / SHIP_H)));
    this.art.canvas.style.width = `${SHIP_W * k}px`;
    this.art.canvas.style.height = `${SHIP_H * k}px`;
  }
}
