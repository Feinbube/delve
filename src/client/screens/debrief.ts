import { getCrewSeed, getContract, getSkill, rewardLabel, type ExpeditionResult } from '../../core';
import type { App } from '../app';
import { audio } from '../audio/engine';
import { music } from '../audio/music';
import { portraitImg, speakerPortrait } from '../art/portraits';
import { h } from '../dom';
import { icon } from './combatHud';

export function renderDebrief(app: App, result: ExpeditionResult): HTMLElement {
  const extracted = result.outcome === 'extracted';
  const contract = getContract(result.contractId);
  music.setMood('hub');
  if (extracted) {
    audio.play('launch');
    if (result.completed) window.setTimeout(() => music.sting('victory'), 900);
    if (result.levelUps.length > 0) window.setTimeout(() => audio.play('levelup'), result.completed ? 2600 : 1200);
  }
  return h(
    'div',
    { class: 'screen debrief' },
    h(
      'section',
      { class: 'panel center' },
      h('div', { class: 'banner-kicker' }, contract.name),
      h('h1', null, extracted ? (result.completed ? 'CONTRACT COMPLETE' : 'EXTRACTED') : 'CREW LOST'),
      extracted && result.epilogue?.length
        ? h('div', { class: 'epilogue' }, ...result.epilogue.map((l) => h('div', { class: 'epi-line' }, portraitImg(speakerPortrait(l.speaker, l.crewId), 2, true), h('p', null, h('b', null, l.speaker), `“${l.line}”`))))
        : null,
      extracted
        ? h(
            'div',
            null,
            h('h3', null, 'Objectives'),
            result.objectives.length
              ? h(
                  'div',
                  { class: 'debrief-list' },
                  ...result.objectives.map((o) =>
                    h('div', { class: 'objective done' }, h('span', { class: 'obj-mark' }, '✓'), h('div', null, h('b', null, o.def.label), h('small', null, o.paid ? o.def.rewards.map(rewardLabel).join(', ') : 'Collected before: XP only'))),
                  ),
                )
              : h('p', { class: 'muted' }, 'No objectives came home.'),
            h('h3', null, 'Patterns'),
            result.patterns.length
              ? h(
                  'div',
                  { class: 'archive-skills center' },
                  ...result.patterns.map((p) => h('span', { class: `chip ${p.isNew ? 'huntable' : ''}` }, icon(p.skill, 2), getSkill(p.skill).name, p.isNew ? h('span', { class: 'badge new' }, 'NEW') : null)),
                )
              : h('p', { class: 'muted' }, 'None siphoned.'),
            h('h3', null, 'Supplies'),
            Object.keys(result.supplies).length
              ? h(
                  'div',
                  { class: 'archive-skills center' },
                  ...Object.entries(result.supplies).map(([id, n]) => h('span', { class: 'chip' }, icon(id, 2), `${getSkill(id).name} ×${n}`)),
                )
              : h('p', { class: 'muted' }, 'Nothing came back to the stores.'),
            h('h3', null, 'Experience'),
            h('p', null, `+${result.xp} XP for every crew member on the contract.`),
            ...result.levelUps.map((l) => h('p', { class: 'levelup' }, `${getCrewSeed(l.crewId).name} reached level ${l.to}! A skill point waits in the crew screen.`)),
          )
        : h('p', { class: 'muted' }, 'The Magpie pulled the crew out of the wreck, but the haul is gone and nobody learned much. Change the bar, level up on an easier contract, and try again.'),
      h('button', { class: 'primary', onclick: () => app.closeDebrief() }, 'Back to the Magpie'),
    ),
  );
}
