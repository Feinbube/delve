import {
  contractMedgel,
  CORE_TIERS,
  CORE_V_SHIELD,
  SOCKET_LEVELS,
  DISCIPLINES,
  DISCIPLINE_DEFS,
  getArtifact,
  getImplant,
  keySources,
  partySize,
  MODULES,
  PLANTS,
  rewardSources,
  REPAIRS,
  sealedRoom,
  SKILLS,
  type Discipline,
  type Reward,
  collectablePatterns,
  collectedPatterns,
  contractStatus,
  getSkill,
  huntLead,
  isTracked,
  MAX_TRACKED,
  nextMilestone,
  toggleTracked,
  TRACES_PER_PATTERN,
} from '../../core';
import type { App } from '../app';
import { h } from '../dom';
import { skillMeta } from '../format';
import { icon } from './combatHud';

/** The skill open in the archive's hunting card (module state: it survives refreshes). */
let codexSkill: string | null = null;

/** The archive: every capturable skill, known or not, and how to hunt the rest. */
export function renderArchive(app: App): HTMLElement {
  const meta = app.meta;
  const known = new Set(meta.known);
  const capturable = SKILLS.filter((s) => s.capturable);
  const groups: (Discipline | 'any')[] = [...DISCIPLINES, 'any'];
  const next = nextMilestone(meta);
  const have = collectedPatterns(meta);
  const tracked = meta.tracked ?? [];
  const elites = capturable.filter((s) => s.slot === 'elite');
  return h(
    'section',
    { class: 'panel archive' },
    h('h2', null, `Pattern archive ${capturable.filter((s) => known.has(s.id)).length}/${capturable.length}`),
    h(
      'p',
      { class: 'muted' },
      `Collected ${have}/${collectablePatterns()} · elite patterns ${elites.filter((s) => known.has(s.id)).length}/${elites.length}`,
      next ? ` · next milestone at ${next.count}: ${next.name} (${rewardText(next.reward)})` : ' · every milestone reached',
    ),
    h(
      'p',
      { class: 'capture-howto' },
      h('b', null, 'Patterns unlock tree nodes. '),
      `Siphon a carrier (below half HP, within 2 tiles; elites must be Stunned or Rooted) and extract alive, or take a trace as spoils after a fight (${TRACES_PER_PATTERN} traces make the pattern). Click a pattern to see who carries it and where; follow up to ${MAX_TRACKED} and the board and fights point them out.`,
    ),
    tracked.length ? h('p', null, h('b', null, 'Following: '), tracked.map((id) => getSkill(id).name).join(', ')) : null,
    codexSkill ? huntCard(app, codexSkill) : null,
    ...groups.map((g) => {
      const skills = capturable.filter((s) => s.discipline === g);
      if (skills.length === 0) return null;
      const got = skills.filter((s) => known.has(s.id)).length;
      return h(
        'div',
        { class: 'archive-group' },
        h('h4', null, `${g === 'any' ? 'Any class' : DISCIPLINE_DEFS[g].name} ${got}/${skills.length}`),
        h(
          'div',
          { class: 'archive-skills' },
          ...skills.map((s) => {
            const traces = meta.traces?.[s.id] ?? 0;
            return h(
              'button',
              {
                class: `chip slot-${s.slot}${known.has(s.id) ? '' : ' unknown'}${codexSkill === s.id ? ' selected' : ''}${tracked.includes(s.id) ? ' tracked' : ''}`,
                title: `${s.name}: ${skillMeta(s)}\n${s.description}`,
                onclick: () => {
                  codexSkill = codexSkill === s.id ? null : s.id;
                  app.refresh();
                },
              },
              known.has(s.id) ? icon(s.id, 2) : null,
              known.has(s.id) ? s.name : `? ${s.name}`,
              !known.has(s.id) && traces > 0 ? h('span', { class: 'badge' }, `${traces}/${TRACES_PER_PATTERN}`) : null,
              tracked.includes(s.id) ? h('span', { class: 'badge new' }, '◎') : null,
            );
          }),
        ),
      );
    }),
  );
}

function rewardText(r: Reward): string {
  if (r.kind === 'psi') return `${r.count} psi point${r.count > 1 ? 's' : ''}`;
  if (r.kind === 'rune') return 'a void rune';
  return r.kind;
}

/** One pattern up close: what it does, who carries it, where they stand, and a Follow button. */
function huntCard(app: App, skillId: string): HTMLElement {
  const meta = app.meta;
  const s = getSkill(skillId);
  const lead = huntLead(meta, skillId, (c) => contractStatus(meta, c).available);
  const tracked = isTracked(meta, skillId);
  const full = (meta.tracked?.length ?? 0) >= MAX_TRACKED;
  return h(
    'div',
    { class: 'hunt-card' },
    h('div', { class: 'hunt-head' }, icon(s.id, 3), h('div', null, h('h3', null, s.name), h('small', { class: 'muted' }, skillMeta(s)))),
    h('p', null, s.description),
    lead.known
      ? h('p', { class: 'good' }, 'The ship knows this pattern.')
      : h('p', null, lead.traces > 0 ? `Traces held: ${lead.traces}/${TRACES_PER_PATTERN}.` : 'No traces yet.'),
    lead.carriers.length
      ? h('p', null, h('b', null, 'Carried by: '), lead.carriers.map((c) => `${c.name}${c.tier === 'elite' || c.tier === 'boss' ? ` (${c.tier})` : ''}`).join(', '))
      : h('p', { class: 'muted' }, 'No foe carries it: only a contract pays it.'),
    lead.contracts.length
      ? h(
          'p',
          null,
          h('b', null, 'Where: '),
          ...lead.contracts.map((c, i) =>
            h('span', { class: c.open ? '' : 'muted' }, `${i ? ', ' : ''}${c.contract.name}${c.reward ? ' (reward)' : ''}${c.open ? '' : ' (locked)'}`),
          ),
        )
      : null,
    lead.known
      ? null
      : h(
          'button',
          {
            class: tracked ? 'small' : 'small primary',
            disabled: !tracked && full,
            title: !tracked && full ? `You already follow ${MAX_TRACKED} patterns` : undefined,
            onclick: () => {
              toggleTracked(meta, skillId);
              app.refresh();
            },
          },
          tracked ? 'Stop following' : 'Follow this pattern',
        ),
  );
}

/** A room of the hub that is not open yet (captain games): what opens it. */
export function sealedPanel(title: string, why: string): HTMLElement {
  return h('section', { class: 'panel' }, h('div', { class: 'sealed-room' }, h('b', null, `${title}: sealed. `), why));
}

/** Ship systems: core, garden, stores. */
export function renderShipStatus(app: App): HTMLElement {
  const meta = app.meta;
  const core = CORE_TIERS[meta.ship.core - 1]!;
  const next = CORE_TIERS.find((c) => c.tier === meta.ship.core + 1);
  const medgel = contractMedgel(meta);
  const runeSources = keySources({ kind: 'rune' }).map((c) => c.name);
  const psiSources = keySources({ kind: 'psi' }).map((c) => c.name);
  return h(
    'section',
    { class: 'panel ship-status' },
    h(
      'div',
      { class: 'ship-cards' },
      h(
        'div',
        { class: 'ship-card' },
        h('h3', null, 'Reactor'),
        h('b', null, core.name),
        h('p', { class: 'muted' }, `Powers a party of ${partySize(meta)} and the jump drive to tier ${meta.ship.core} contracts.`),
        meta.ship.core >= 5 ? h('p', null, `Every crew member starts each fight with ${CORE_V_SHIELD} shield.`) : null,
        next
          ? h('p', { class: 'muted' }, `Next: ${next.name} (party of ${next.party}${next.tier >= 5 ? `, +${CORE_V_SHIELD} shield for everyone` : ''}). Power cores are contract rewards.`)
          : h('p', { class: 'muted' }, 'The best core money cannot buy.'),
      ),
      sealedRoom(meta, 'hydroponics')
        ? h('div', { class: 'ship-card' }, h('h3', null, 'Hydroponics'), h('b', null, `${medgel} med-gel per contract`), h('p', { class: 'sealed-room' }, h('b', null, 'Sealed. '), sealedRoom(meta, 'hydroponics')))
        : h(
            'div',
            { class: 'ship-card' },
            h('h3', null, 'Hydroponics'),
            h('b', null, `${medgel} med-gel per contract`),
            ...PLANTS.map((p) => h('p', { class: meta.ship.plants.includes(p.id) ? '' : 'muted', title: plantSource(p.id) }, `${meta.ship.plants.includes(p.id) ? '✓' : '✗'} ${p.name}: ${p.description}`)),
          ),
      sealedRoom(meta, 'modules')
        ? h('div', { class: 'ship-card' }, h('h3', null, 'Modules'), h('p', { class: 'sealed-room' }, h('b', null, 'Sealed. '), sealedRoom(meta, 'modules')))
        : h(
        'div',
        { class: 'ship-card' },
        h('h3', null, 'Modules'),
        h('b', null, `${meta.ship.modules.length} of ${MODULES.length} restored`),
        // Base rooms first, each followed by its Mk II refit.
        ...MODULES.filter((m) => !m.upgrades).flatMap((base) =>
          [base, ...MODULES.filter((m) => m.upgrades === base.id)].map((m) =>
            h(
              'p',
              { class: `${meta.ship.modules.includes(m.id) ? '' : 'muted'}${m.upgrades ? ' module-upgrade' : ''}`, title: foundOn((r) => r.kind === 'module' && r.module === m.id) },
              `${m.upgrades ? '↳ ' : ''}${meta.ship.modules.includes(m.id) ? '✓' : '✗'} ${m.name}: ${m.description}`,
            ),
          ),
        ),
      ),
      h(
        'div',
        { class: 'ship-card' },
        h('h3', null, 'Stores'),
        h('p', null, `Psi points: ${meta.inventory.psi}`, h('small', { title: psiSources.join(', ') }, `Unlock psi nodes in the trees. Paid by ${psiSources.length} contracts; the board shows which.`)),
        h('p', null, `Void runes: ${meta.inventory.runes}`, h('small', { title: runeSources.join(', ') }, `Unlock void skills. Paid by ${runeSources.length} contracts; the board shows which.`)),
        h(
          'p',
          null,
          `Implants: ${meta.inventory.implants.length}`,
          h('small', null, meta.inventory.implants.length ? meta.inventory.implants.map((id) => getImplant(id).name).join(', ') + '. Fit them in the crew screen.' : `Fit implants at levels ${SOCKET_LEVELS.join(', ')}.`),
        ),
        h(
          'p',
          null,
          `Spare artifacts: ${meta.inventory.artifacts.length}`,
          h('small', null, meta.inventory.artifacts.length ? meta.inventory.artifacts.map((id) => getArtifact(id).name).join(', ') + '. Socket them in the crew screen.' : 'Every crew member has one artifact socket; contracts pay artifacts.'),
        ),
      ),
      h(
        'div',
        { class: 'ship-card' },
        h('h3', null, 'Log'),
        h('p', { class: 'muted' }, 'Difficulty'),
        h(
          'div',
          { class: 'secondary-pick', title: 'Story: every contract one threat lower. Veteran: one higher. Change it any time on the ship.' },
          ...(['story', 'standard', 'veteran'] as const).map((d) =>
            h(
              'button',
              {
                class: `small${meta.difficulty === d ? ' on' : ''}`,
                onclick: () => {
                  meta.difficulty = d;
                  app.refresh();
                },
              },
              d[0]!.toUpperCase() + d.slice(1),
            ),
          ),
        ),
        h('p', { class: 'muted' }, `Contracts launched: ${meta.stats.launched}`),
        h('p', { class: 'muted' }, `Extractions: ${meta.stats.extractions}`),
        h('p', { class: 'muted' }, `Crews lost: ${meta.stats.wipes}`),
      ),
    ),
  );
}

/** Where a plant comes from: a contract, or the first repair of the prologue. */
function plantSource(id: string): string {
  const repair = REPAIRS.find((r) => r.plant === id);
  const contracts = foundOn((r) => r.kind === 'plant' && r.plant === id);
  return repair && contracts.startsWith('Not') ? `From the first repair: ${repair.name}` : contracts;
}

function foundOn(match: Parameters<typeof rewardSources>[0]): string {
  const where = rewardSources(match).map((c) => c.name);
  return where.length ? `Found on: ${where.join(', ')}` : 'Not on any contract yet';
}
