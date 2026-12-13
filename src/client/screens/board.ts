import {
  trackedOn,
  wantedOn,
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
  threatShifts,
  type ContractDef,
  type CrewMember,
} from '../../core';
import type { App } from '../app';
import { crewPortrait, portraitImg } from '../art/portraits';
import { h } from '../dom';
import { FACTION_NAME } from '../format';
import { icon } from './combatHud';

/** Folds of the board list the player opened (kept while the game runs). */
const boardFolds = new Set<string>();

/** The bounty board: contracts on offer, the brief, the party, launch. */
export function renderBoard(app: App): HTMLElement {
  const meta = app.meta;
  const entries = boardContracts(meta);
  const firstOpen = entries.find((e) => e.status.available && !e.status.completed) ?? entries[0];
  const selectedId = app.contractId && entries.some((e) => e.contract.id === app.contractId) ? app.contractId : firstOpen?.contract.id ?? null;
  const row = ({ contract, status }: (typeof entries)[number]) => {
    const record = meta.contracts[contract.id];
    return h(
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
      wantedOn(app.meta, contract) ? h('span', { class: 'badge new', title: `Wanted: ${wantedOn(app.meta, contract)!.name}` }, 'WANTED') : null,
      trackedOn(app.meta, contract).length ? h('span', { class: 'badge new', title: `Followed patterns here: ${trackedOn(app.meta, contract).map((id) => getSkill(id).name).join(', ')}` }, '◎') : null,
      status.completed ? h('span', { class: 'badge known' }, `done${record && record.attempts > 1 ? ` ×${record.attempts}` : ''}`) : status.available ? h('span', { class: 'badge new' }, 'NEW') : h('span', { class: 'badge' }, 'locked'),
    );
  };
  // Open work first. Finished contracts and locked tiers fold away: one line each until opened.
  const open = entries.filter((e) => e.status.available && !e.status.completed);
  const done = entries.filter((e) => e.status.completed);
  const locked = entries.filter((e) => !e.status.available && !e.status.completed);
  const fold = (key: string, label: string, items: typeof entries) => {
    const holdsSelected = items.some((e) => e.contract.id === selectedId);
    const details = h('details', { class: 'board-fold', ...(holdsSelected || boardFolds.has(key) ? { open: true } : {}) }, h('summary', null, label), ...items.map(row));
    details.addEventListener('toggle', () => (details.open ? boardFolds.add(key) : boardFolds.delete(key)));
    return details;
  };
  const tiers = [...new Set(locked.map((e) => e.contract.tier))].sort((a, b) => a - b);
  const list = h(
    'div',
    { class: 'board-list' },
    ...(open.length ? open.map(row) : [h('p', { class: 'muted' }, 'Nothing open right now: the locked tiers below say what opens them.')]),
    done.length ? fold('done', `Done · ${done.length} (replay for XP)`, done) : null,
    ...tiers.map((tier) => {
      const items = locked.filter((e) => e.contract.tier === tier);
      const needs = [...new Set(items.flatMap((e) => e.status.missing.filter((m) => /core/i.test(m))))];
      const need = needs[0]?.replace(/^Needs an? /, 'needs ').replace(/ power core$/, '');
      return fold(`tier${tier}`, `Tier ${tier} · ${items.length} locked${need ? ` · ${need}` : ''}`, items);
    }),
  );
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
  // One line: the next goal. The rest open on a click.
  const next = log.find((i) => !i.done)!;
  return h(
    'details',
    { class: 'captain-log' },
    h('summary', null, h('h3', null, `Captain's log · ${log.filter((i) => i.done).length}/${log.length}`), h('span', null, `Next: ${next.label}`)),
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
    ...threatShifts(app.meta, contract).map((t) => h('p', { class: t.shift > 0 ? 'warn' : 'good' }, `Threat ${t.shift > 0 ? '+' : ''}${t.shift}: ${t.reason}.`)),
    h('p', { class: 'briefing' }, contract.briefing),
    contract.tutorial ? h('p', { class: 'lesson' }, h('b', null, 'Lesson: '), contract.tutorial.lesson) : null,
    h('h3', null, 'Objectives'),
    ...objectives,
    h('h3', null, 'On site'),
    namedTargets(contract).length ? h('p', { class: 'muted' }, `Named: ${namedTargets(contract).join(', ')}`) : null,
    wantedOn(app.meta, contract)
      ? h('p', { class: 'tracked-here' }, h('b', null, 'Wanted: '), `${wantedOn(app.meta, contract)!.name} is aboard, carrying the elite pattern ${getSkill(wantedOn(app.meta, contract)!.skill).name}.`)
      : null,
    h(
      'div',
      { class: 'archive-skills' },
      ...patterns.map((p) =>
        h(
          'span',
          { class: `chip ${known.has(p.skill) ? '' : 'huntable'}${app.meta.tracked?.includes(p.skill) ? ' tracked' : ''}`, title: `Carried by ${p.carriers.join(', ')}` },
          icon(p.skill, 2),
          getSkill(p.skill).name,
          known.has(p.skill) ? null : h('span', { class: 'badge new' }, app.meta.tracked?.includes(p.skill) ? '◎ FOLLOWED' : 'NEW'),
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
