import {
  alreadyCollected,
  boardContracts,
  contractStatus,
  enemyCount,
  getContract,
  getMember,
  levelOf,
  namedTargets,
  effectiveThreat,
  partySize,
  patternsOnSite,
  rewardLabel,
  getSkill,
  captainsLog,
  type ContractDef,
  type CrewMember,
} from '../../core';
import type { App } from '../app';
import { crewPortrait, portraitImg } from '../art/portraits';
import { h } from '../dom';
import { FACTION_NAME } from '../format';
import { icon } from './combatHud';

/** The bounty board: contracts on offer, the brief, the party, launch. */
export function renderBoard(app: App): HTMLElement {
  const meta = app.meta;
  const entries = boardContracts(meta);
  const firstOpen = entries.find((e) => e.status.available && !e.status.completed) ?? entries[0];
  const selectedId = app.contractId && entries.some((e) => e.contract.id === app.contractId) ? app.contractId : firstOpen?.contract.id ?? null;
  const list = h('div', { class: 'board-list' });
  for (const { contract, status } of entries) {
    const record = meta.contracts[contract.id];
    list.append(
      h(
        'button',
        {
          class: `contract${contract.id === selectedId ? ' selected' : ''}${status.available ? '' : ' locked'}${status.completed ? ' done' : ''}`,
          onclick: () => {
            app.contractId = contract.id;
            app.refresh();
            // On the one-column layout the brief sits below the list: bring it into view.
            if (window.matchMedia('(max-width: 1250px)').matches) {
              requestAnimationFrame(() => document.querySelector('.brief')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
            }
          },
        },
        h('span', { class: `tier t${contract.tier}` }, `T${contract.tier}`),
        h(
          'span',
          { class: 'contract-name' },
          contract.name,
          h('small', null, status.available ? `${contract.client}${contract.tutorial ? ' · lesson' : ''}` : status.missing.join(' · ')),
        ),
        status.completed ? h('span', { class: 'badge known' }, `done${record && record.attempts > 1 ? ` ×${record.attempts}` : ''}`) : status.available ? h('span', { class: 'badge new' }, 'NEW') : h('span', { class: 'badge' }, 'locked'),
      ),
    );
  }
  return h(
    'section',
    { class: 'panel board' },
    captainLog(app),
    h('div', { class: 'board-grid' }, h('div', null, h('h2', null, 'Bounty board'), list), selectedId ? brief(app, getContract(selectedId)) : h('div', null)),
  );
}

/** The captain's log: first goals after the prologue, ticked off from the save; gone once all are done. */
function captainLog(app: App): HTMLElement | null {
  const log = captainsLog(app.meta);
  if (!log || log.every((i) => i.done)) return null;
  return h(
    'div',
    { class: 'captain-log' },
    h('h3', null, `Captain's log · ${log.filter((i) => i.done).length}/${log.length}`),
    h('ul', null, ...log.map((i) => h('li', { class: i.done ? 'done' : '' }, i.label))),
  );
}

function brief(app: App, contract: ContractDef): HTMLElement {
  const meta = app.meta;
  const status = contractStatus(meta, contract);
  const size = partySize(meta);
  const party = app.party.filter((id) => meta.roster.some((m) => m.id === id)).slice(0, size);
  const hunts = contract.objectives.filter((o) => o.kind === 'hunt');
  const siphoners = party.filter((id) => getMember(meta, id).bar.includes('siphon'));
  const known = new Set(meta.known);

  const objectives = contract.objectives.map((o) => {
    const paid = alreadyCollected(meta, contract.id, o);
    return h(
      'div',
      { class: `objective${o.primary ? ' primary' : ''}${paid ? ' done' : ''}` },
      h('span', { class: 'obj-mark' }, o.kind === 'hunt' ? '◆' : o.kind === 'rescue' ? '✚' : '▣'),
      h(
        'div',
        null,
        h('b', null, o.label),
        h('small', null, `${o.primary ? 'Primary · ' : ''}${paid ? 'Reward already collected: XP only' : o.rewards.map((r) => rewardLabel(r, meta)).join(', ')} · ${o.xp} XP`),
      ),
    );
  });

  const crewRow = (m: CrewMember) => {
    const on = party.includes(m.id);
    return h(
      'button',
      {
        class: `party-pick${on ? ' on' : ''}`,
        disabled: !on && party.length >= size,
        onclick: () => {
          app.party = on ? party.filter((id) => id !== m.id) : [...party, m.id];
          app.refresh();
        },
      },
      portraitImg(crewPortrait(m.id), 2, true),
      h('span', null, m.name, h('small', null, `Lv ${levelOf(m.xp)} ${m.discipline}${m.secondary ? `/${m.secondary}` : ''}${m.bar.includes('siphon') ? ' · siphon' : ''}`)),
    );
  };

  const patterns = patternsOnSite(contract);
  return h(
    'div',
    { class: 'brief' },
    h('div', { class: 'brief-head' }, h('h2', null, contract.name), h('span', { class: `tier t${contract.tier}` }, `Tier ${contract.tier}`)),
    h('p', { class: 'muted' }, `${contract.client} · ${FACTION_NAME[contract.faction]}${contract.mixed ? ` and ${FACTION_NAME[contract.mixed]}` : ''} · threat ${effectiveThreat(app.meta, contract)}${app.meta.difficulty !== 'standard' ? ` (${app.meta.difficulty})` : ''} · ${enemyCount(contract)} hostiles · ${contract.site.rooms} rooms`),
    h('p', { class: 'briefing' }, contract.briefing),
    contract.tutorial ? h('p', { class: 'lesson' }, h('b', null, 'Lesson: '), contract.tutorial.lesson) : null,
    h('h3', null, 'Objectives'),
    ...objectives,
    h('h3', null, 'On site'),
    namedTargets(contract).length ? h('p', { class: 'muted' }, `Named: ${namedTargets(contract).join(', ')}`) : null,
    h(
      'div',
      { class: 'archive-skills' },
      ...patterns.map((p) =>
        h(
          'span',
          { class: `chip ${known.has(p.skill) ? '' : 'huntable'}`, title: `Carried by ${p.carriers.join(', ')}` },
          icon(p.skill, 2),
          getSkill(p.skill).name,
          known.has(p.skill) ? null : h('span', { class: 'badge new' }, 'NEW'),
        ),
      ),
    ),
    h('h3', null, `Party (${party.length}/${size})`),
    h('div', { class: 'party-picks' }, ...meta.roster.map(crewRow)),
    hunts.length && siphoners.length === 0
      ? h(
          'p',
          { class: 'warn' },
          'This contract has a Hunt: nobody in the party has Neural Siphon on their bar. ',
          h(
            'button',
            {
              class: 'small',
              onclick: () => {
                app.crewId = party[0] ?? meta.roster[0]!.id;
                app.go('crew');
              },
            },
            'Open the crew screen',
          ),
        )
      : null,
    h(
      'div',
      { class: 'actions' },
      h(
        'button',
        { class: 'primary', disabled: !status.available || party.length === 0, onclick: () => app.launch(contract.id, party) },
        status.completed ? 'Replay contract' : 'Launch',
      ),
      !status.available ? h('span', { class: 'warn' }, status.missing.join(' · ')) : h('span', { class: 'muted' }, 'Fights start where you are spotted. Extract at the airlock to bring the haul home; a wipe loses everything from this contract.'),
    ),
  );
}
