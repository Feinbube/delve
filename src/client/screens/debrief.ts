import { getContract, getSkill, levelProgress, rewardLabel, type CrewId, type ExpeditionResult, type MetaState } from '../../core';
import type { App } from '../app';
import { audio } from '../audio/engine';
import { music } from '../audio/music';
import { crewPortrait, portraitImg, speakerPortrait } from '../art/portraits';
import { h } from '../dom';
import { icon } from './combatHud';

/** A prologue chapter's debrief: no XP or haul, just the story and what comes next. */
function prologueDebrief(app: App, result: ExpeditionResult): HTMLElement {
  const extracted = result.outcome === 'extracted';
  const contract = getContract(result.contractId);
  if (extracted && result.completed) window.setTimeout(() => music.sting('victory'), 600);
  return h(
    'div',
    { class: 'screen debrief' },
    h(
      'section',
      { class: 'panel center' },
      h('div', { class: 'banner-kicker' }, `Prologue · ${contract.name}`),
      h('h1', null, !extracted ? 'CREW LOST' : result.completed ? 'CHAPTER COMPLETE' : 'NOT YET'),
      extracted && result.epilogue?.length
        ? h('div', { class: 'epilogue' }, ...result.epilogue.map((l) => h('div', { class: 'epi-line' }, portraitImg(speakerPortrait(l.speaker, l.crewId), 2, true), h('p', null, h('b', null, l.speaker), `“${l.line}”`))))
        : null,
      h(
        'p',
        { class: 'muted' },
        !extracted
          ? 'A wipe restarts the chapter. Nothing is lost.'
          : result.completed
            ? 'Chapters pay no XP of their own: the prologue ends with everyone at level 2.'
            : `The chapter needs its main objective: ${contract.objectives.find((o) => o.primary)?.label ?? 'the job'}. Try again.`,
      ),
      extracted && result.patterns.some((p) => p.isNew)
        ? h(
            'div',
            { class: 'archive-skills center' },
            h('span', { class: 'muted' }, 'Kept for the archive:'),
            ...result.patterns.filter((p) => p.isNew).map((p) => h('span', { class: 'chip huntable' }, icon(p.skill, 2), getSkill(p.skill).name, h('span', { class: 'badge new' }, 'NEW'))),
          )
        : null,
      h('button', { class: 'primary', onclick: () => app.closeDebrief() }, extracted && result.completed ? 'Continue' : 'Back to the chapter'),
    ),
  );
}

export function renderDebrief(app: App, result: ExpeditionResult): HTMLElement {
  const extracted = result.outcome === 'extracted';
  const contract = getContract(result.contractId);
  music.setMood('hub');
  if (result.prologue) return prologueDebrief(app, result);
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
                    h('div', { class: 'objective done' }, h('span', { class: 'obj-mark' }, '✓'), h('div', null, h('b', null, o.def.label), h('small', null, o.paid ? o.def.rewards.map((r) => rewardLabel(r, app.meta)).join(', ') : 'Collected before: XP only'))),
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
              : h('p', { class: 'muted' }, 'None siphoned or captured.'),
            h('h3', null, 'Supplies'),
            Object.keys(result.supplies).length
              ? h(
                  'div',
                  { class: 'archive-skills center' },
                  ...Object.entries(result.supplies).map(([id, n]) => h('span', { class: 'chip' }, icon(id, 2), `${getSkill(id).name} ×${n}`)),
                )
              : h('p', { class: 'muted' }, 'Nothing came back to the stores.'),
            h('h3', null, 'Experience'),
            h('p', null, `+${result.xp} XP for every crew member on the contract${result.spoilsXp > 0 ? ` (${result.spoilsXp} of it taken as spoils)` : ''}.`),
            crewRows(app.meta, result, result.crew, result.xp),
            ...(result.benchXp > 0
              ? [
                  h('p', null, `+${result.benchXp} XP for the crew who trained aboard.`),
                  crewRows(app.meta, result, app.meta.roster.map((m) => m.id).filter((id) => !result.crew.includes(id)), result.benchXp),
                ]
              : []),
          )
        : result.xp > 0 || result.patterns.length > 0
          ? h(
              'div',
              null,
              h(
                'p',
                { class: 'muted' },
                result.xp > result.spoilsXp
                  ? 'The escape pods got everyone out. The haul is gone, but what the crew learned in the fights came home.'
                  : 'The Magpie pulled the crew out. The haul is gone, but the spoils you secured after each fight came home.',
              ),
              ...(result.patterns.length
                ? [
                    h('h3', null, 'Secured patterns'),
                    h(
                      'div',
                      { class: 'archive-skills center' },
                      ...result.patterns.map((p) => h('span', { class: `chip ${p.isNew ? 'huntable' : ''}` }, icon(p.skill, 2), getSkill(p.skill).name, p.isNew ? h('span', { class: 'badge new' }, 'NEW') : null)),
                    ),
                  ]
                : []),
              h('h3', null, 'Experience'),
              h('p', null, `+${result.xp} XP for every crew member on the contract.`),
              crewRows(app.meta, result, result.crew, result.xp),
            )
          : h('p', { class: 'muted' }, 'The Magpie pulled the crew out of the wreck, but the haul is gone and nobody learned much. Change the bar, level up on an easier contract, and try again.'),
      h('button', { class: 'primary', onclick: () => app.closeDebrief() }, 'Back to the Magpie'),
    ),
  );
}

/** One row per crew member: face, level, and the XP bar filling up. */
function crewRows(meta: MetaState, result: ExpeditionResult, ids: CrewId[], gain: number): HTMLElement {
  const rows = ids.flatMap((id) => {
    const m = meta.roster.find((r) => r.id === id);
    if (!m) return [];
    const now = levelProgress(m.xp);
    const before = levelProgress(Math.max(0, m.xp - gain));
    const up = result.levelUps.find((l) => l.crewId === id);
    const pct = (p: { into: number; needed: number }) => (p.needed > 0 ? Math.min(100, (100 * p.into) / p.needed) : 100);
    const fill = h('div', { style: { width: `${up ? 0 : pct(before)}%` } });
    // Let the bar grow once it is on screen.
    window.setTimeout(() => (fill.style.width = `${pct(now)}%`), 400);
    return [
      h(
        'div',
        { class: `crew-xp${up ? ' up' : ''}` },
        portraitImg(crewPortrait(id), 2, true),
        h('div', { class: 'crew-xp-main' }, h('div', null, h('b', null, m.name), h('small', null, `Level ${now.level}`), up ? h('span', { class: 'badge new' }, 'LEVEL UP') : null), h('div', { class: 'xpbar' }, fill)),
        h('small', { class: 'crew-xp-gain' }, up ? 'Skill point ready' : now.needed > 0 ? `${now.needed - now.into} XP to go` : 'Max level'),
      ),
    ];
  });
  return h('div', { class: 'crew-xp-list' }, ...rows);
}
