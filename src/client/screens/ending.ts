import { CONTRACTS, endingFor, levelOf, speakLines, type MetaState } from '../../core';
import type { App } from '../app';
import { music } from '../audio/music';
import { crewPortrait, portraitImg, speakerPortrait } from '../art/portraits';
import { h } from '../dom';

/** What the campaign added up to, for the closing card. */
function tally(meta: MetaState): [string, string][] {
  const done = CONTRACTS.filter((c) => meta.contracts[c.id]?.completed).length;
  return [
    ['Contracts completed', `${done} of ${CONTRACTS.length}`],
    ['Expeditions', `${meta.stats.launched} launched, ${meta.stats.extractions} extracted, ${meta.stats.wipes} lost`],
    ['Patterns in the archive', `${meta.known.length}`],
    ['Crew', `${meta.roster.length}`],
  ];
}

/** The ending: shown once the finale comes home, then back to the board. */
export function renderEnding(app: App): HTMLElement {
  music.setMood('hub');
  window.setTimeout(() => music.sting('victory'), 400);
  const meta = app.meta;
  const ending = endingFor(meta);
  return h(
    'div',
    { class: 'screen debrief ending' },
    h(
      'section',
      { class: 'panel center' },
      h('div', { class: 'banner-kicker' }, 'The Heart of the Gate'),
      h('h1', null, ending.title),
      h(
        'div',
        { class: 'epilogue' },
        ...speakLines(meta, ending.lines).map((l, i) =>
          h('div', { class: 'epi-line', style: { animationDelay: `${0.5 + i * 0.9}s` } }, portraitImg(speakerPortrait(l.name, l.crewId), 2, true), h('p', null, h('b', null, l.name), `“${l.line}”`)),
        ),
      ),
      h('h3', null, 'The crew of the Magpie'),
      h(
        'div',
        { class: 'ending-crew' },
        ...meta.roster.map((m) => h('div', { class: 'ending-member' }, portraitImg(crewPortrait(m.id), 2, true), h('b', null, m.name), h('small', null, `Level ${levelOf(m.xp)}`))),
      ),
      h('div', { class: 'debrief-list' }, ...tally(meta).map(([k, v]) => h('div', null, h('b', null, `${k}: `), v))),
      h('p', { class: 'muted' }, 'The campaign is over, but the Drift is not. Every contract stays on the board.'),
      h('button', { class: 'primary', onclick: () => app.closeEnding() }, 'Keep flying'),
    ),
  );
}
