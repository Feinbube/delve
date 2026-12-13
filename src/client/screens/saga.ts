/**
 * The saga between contracts: a black box entry to listen to, or a crossroads to answer.
 * Shown over the hub when one is waiting. No rules here: core/progression/saga.ts decides.
 */
import {
  BLACK_BOX,
  blackBox,
  chosen,
  CROSSROADS,
  GATE_CHOICE,
  PREVIOUS_PILOT,
  chooseCrossroads,
  hearLog,
  rewardLabel,
  speakLines,
  type BlackBoxLog,
  type CrossroadsDef,
  type CrossroadsOption,
  type MetaState,
  type SceneLine,
} from '../../core';
import type { App, Screen } from '../app';
import { audio } from '../audio/engine';
import { music } from '../audio/music';
import { portraitImg, speakerPortrait } from '../art/portraits';
import { clear, h } from '../dom';

/** Scene lines with faces, the way the prologue shows them. */
export function spokenLines(meta: MetaState, lines: SceneLine[]): HTMLElement[] {
  return speakLines(meta, lines).map((l) => h('div', { class: 'epi-line' }, portraitImg(speakerPortrait(l.name, l.crewId), 2, true), h('p', null, h('b', null, l.name), `“${l.line}”`)));
}

/** A black box entry. */
export class LogScreen implements Screen {
  el: HTMLElement;
  constructor(app: App, log: BlackBoxLog) {
    music.setMood('hub');
    const n = BLACK_BOX.findIndex((l) => l.id === log.id) + 1;
    this.el = h(
      'div',
      { class: 'screen saga' },
      h(
        'section',
        { class: 'panel scene saga-panel' },
        h('div', { class: 'banner-kicker' }, `The Magpie's black box · entry ${n} of ${BLACK_BOX.length}`),
        h('h2', null, log.title),
        h('div', { class: 'epilogue' }, ...spokenLines(app.meta, log.lines)),
        h(
          'div',
          { class: 'actions' },
          h(
            'button',
            {
              class: 'primary',
              autofocus: true,
              onclick: () => {
                hearLog(app.meta, log.id);
                audio.play('click');
                app.refresh();
              },
            },
            'Close the log',
          ),
          h('small', { class: 'muted' }, 'Every entry can be read again on the Ship screen.'),
        ),
      ),
    );
  }
}

/** A crossroads: the scene, the question, the options; then the answer and what it did. */
export class CrossroadsScreen implements Screen {
  el = h('div', { class: 'screen saga' });
  private answer: CrossroadsOption | null = null;

  constructor(
    private readonly app: App,
    private readonly def: CrossroadsDef,
    /** Called once the player moves on after answering. */
    private readonly done: () => void = () => app.refresh(),
  ) {
    music.setMood('hub');
    this.render();
  }

  private render(): void {
    const { app, def } = this;
    clear(this.el);
    const answer = this.answer;
    this.el.append(
      h(
        'section',
        { class: 'panel scene saga-panel' },
        h('div', { class: 'banner-kicker' }, 'Crossroads'),
        h('h2', null, def.title),
        h('div', { class: 'epilogue' }, ...spokenLines(app.meta, def.lines)),
        answer
          ? h(
              'div',
              null,
              h('h3', null, answer.label),
              h('div', { class: 'epilogue' }, ...spokenLines(app.meta, [answer.reply])),
              answer.rewards?.length ? h('p', { class: 'muted' }, `You get: ${answer.rewards.map((r) => rewardLabel(r, app.meta)).join(', ')}.`) : null,
              h('div', { class: 'actions' }, h('button', { class: 'primary', autofocus: true, onclick: () => this.done() }, 'Back to the Magpie')),
            )
          : h(
              'div',
              null,
              h('h3', null, def.question),
              h(
                'div',
                { class: 'pick-grid two crossroads' },
                ...def.options.map((o) =>
                  h(
                    'button',
                    {
                      class: 'pick-card',
                      onclick: () => {
                        this.answer = chooseCrossroads(app.meta, def.id, o.id);
                        app.persist();
                        audio.play('objective');
                        this.render();
                      },
                    },
                    h('b', null, o.label),
                    h('p', null, o.detail),
                  ),
                ),
              ),
              h('p', { class: 'muted' }, 'This choice is final.'),
            ),
      ),
    );
  }
}

/** The black box on the ship screen: every entry heard so far, to read again; and the choices made. */
export function sagaPanel(app: App): HTMLElement | null {
  const meta = app.meta;
  const logs = blackBox(meta).filter((l) => meta.heardLogs?.includes(l.id));
  const choices = [...CROSSROADS, GATE_CHOICE].flatMap((c) => {
    const o = chosen(meta, c.id);
    return o ? [h('li', null, h('b', null, `${c.title}: `), o.label)] : [];
  });
  if (logs.length === 0 && choices.length === 0) return null;
  return h(
    'section',
    { class: 'panel saga-log' },
    h('h2', null, `Black box · ${logs.length} of ${BLACK_BOX.length} entries`),
    logs.length ? h('p', { class: 'muted' }, `The voice is ${PREVIOUS_PILOT}, who flew the Magpie before you.`) : null,
    ...logs.map((l) => h('details', null, h('summary', null, l.title), h('div', { class: 'epilogue' }, ...spokenLines(meta, l.lines)))),
    choices.length ? h('h3', null, 'Choices made') : null,
    choices.length ? h('ul', { class: 'choices-made' }, ...choices) : null,
  );
}
