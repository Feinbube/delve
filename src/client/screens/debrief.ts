import { getSkill, type RunSummary } from '../../core';
import type { App } from '../app';
import { skillIcon } from '../art/icons';
import { spriteImg } from '../art/pixels';
import { h } from '../dom';

export function renderDebrief(app: App, summary: RunSummary): HTMLElement {
  const extracted = summary.outcome === 'extracted';
  return h(
    'div',
    { class: 'screen debrief' },
    h(
      'section',
      { class: 'panel center' },
      h('h1', null, extracted ? 'EXTRACTED' : 'CREW LOST'),
      h('p', null, `Deck ${summary.depth} · ${summary.roomsCleared} rooms cleared`),
      extracted
        ? h(
            'div',
            null,
            h('h3', null, summary.archived.length > 0 ? 'New skills archived' : 'No new skills this time'),
            h('div', { class: 'archive-skills' }, ...summary.archived.map((id) => h('span', { class: `chip slot-${getSkill(id).slot}` }, spriteImg(skillIcon(id), 2, 'px icon'), getSkill(id).name))),
          )
        : h(
            'div',
            null,
            h('p', { class: 'muted' }, 'The crew was recovered by the ship, but their neural imprints were not.'),
            summary.lost.length > 0
              ? h('div', { class: 'archive-skills' }, ...summary.lost.map((id) => h('span', { class: 'chip unknown' }, getSkill(id).name)))
              : null,
          ),
      h('button', { class: 'primary', onclick: () => app.closeDebrief() }, 'Return to hangar'),
    ),
  );
}
