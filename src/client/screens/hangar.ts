import {
  DISCIPLINE_DEFS,
  DISCIPLINES,
  equippableSkills,
  getSkill,
  LOADOUT_SLOTS,
  MAX_PARTY_SIZE,
  setSlot,
  SKILLS,
  validateLoadout,
  type CrewMember,
  type LoadoutSlot,
} from '../../core';
import type { App } from '../app';
import { skillIcon } from '../art/icons';
import { spriteImg } from '../art/pixels';
import { crewSprite } from '../art/sprites';
import { h } from '../dom';
import { skillMeta, skillSources, skillTooltip } from '../format';

const SLOT_NAMES: Record<LoadoutSlot, string> = { weapon: 'Weapon', heal: 'Heal', utility: 'Utility', elite: 'Elite' };

function crewCard(app: App, member: CrewMember): HTMLElement {
  const selected = app.party.includes(member.id);
  const focused = app.focusedCrew === member.id;
  const problems = validateLoadout(app.meta, member);
  const toggle = (ev: Event) => {
    ev.stopPropagation();
    if (selected) app.party = app.party.filter((id) => id !== member.id);
    else if (app.party.length < MAX_PARTY_SIZE) app.party = [...app.party, member.id];
    app.refresh();
  };
  return h(
    'div',
    {
      class: `crew-card${selected ? ' selected' : ''}${focused ? ' focused' : ''}`,
      onclick: () => {
        app.focusedCrew = member.id;
        app.refresh();
      },
    },
    h('div', { class: 'frame' }, spriteImg(crewSprite(member.discipline), 2)),
    h(
      'div',
      { class: 'crew-info' },
      h('div', { class: 'crew-name' }, member.name),
      h('div', { class: 'crew-role' }, DISCIPLINE_DEFS[member.discipline].name),
      problems.length > 0 ? h('div', { class: 'warn' }, '⚠ loadout invalid') : null,
    ),
    h(
      'button',
      { class: selected ? 'small on' : 'small', onclick: toggle, disabled: !selected && app.party.length >= MAX_PARTY_SIZE },
      selected ? 'In party' : 'Add',
    ),
  );
}

function loadoutEditor(app: App, member: CrewMember): HTMLElement {
  const def = DISCIPLINE_DEFS[member.discipline];
  const s = def.stats;
  const problems = validateLoadout(app.meta, member);
  const slotRow = (slot: LoadoutSlot, index: number) => {
    const current = member.loadout[slot][index] ?? null;
    const options = equippableSkills(app.meta, member, slot);
    const select = h(
      'select',
      {
        onchange: (ev: Event) => {
          const value = (ev.target as HTMLSelectElement).value;
          setSlot(app.meta, member.id, slot, index, value || null);
          app.refresh();
        },
      },
      h('option', { value: '' }, '— empty —'),
      ...options.map((skill) => h('option', { value: skill.id, selected: skill.id === current }, skill.name)),
    );
    const skill = current ? getSkill(current) : null;
    return h(
      'div',
      { class: `slot slot-${slot}` },
      h('div', { class: 'slot-label' }, `${SLOT_NAMES[slot]} ${member.loadout[slot].length > 1 ? index + 1 : ''}`),
      skill ? spriteImg(skillIcon(skill.id), 2, 'px icon') : h('div', { class: 'empty-icon' }),
      select,
      h('div', { class: 'slot-desc', title: skill ? skillTooltip(skill) : '' }, skill ? `${skillMeta(skill)} — ${skill.description}` : options.length === 0 ? 'Nothing captured for this slot yet.' : ''),
    );
  };
  return h(
    'section',
    { class: 'panel loadout' },
    h(
      'div',
      { class: 'loadout-head' },
      h('div', { class: 'frame' }, spriteImg(crewSprite(member.discipline), 4)),
      h('div', null, h('h2', null, `${member.name} — ${def.name}`), h('p', { class: 'muted' }, member.bio), h('p', { class: 'muted' }, def.role)),
    ),
    h(
      'div',
      { class: 'statline' },
      `HP ${s.maxHp} · Shield ${s.maxShield} · DEF ${s.defense} · Speed ${s.speed} · ACC +${s.accuracy} · Power +${s.power} · Saves B${s.saves.body} R${s.saves.reflex} M${s.saves.mind}`,
    ),
    h('h3', null, 'Skill bar (locked once the delve begins)'),
    ...LOADOUT_SLOTS.flatMap((slot) => member.loadout[slot].map((_, i) => slotRow(slot, i))),
    problems.length > 0 ? h('ul', { class: 'warn' }, ...problems.map((p) => h('li', null, p))) : null,
  );
}

function archivePanel(app: App): HTMLElement {
  const known = new Set(app.meta.archive);
  const capturable = SKILLS.filter((s) => s.capturable);
  const groups = [...DISCIPLINES, 'any' as const];
  return h(
    'section',
    { class: 'panel archive' },
    h('h2', null, `Skill Archive ${capturable.filter((s) => known.has(s.id)).length}/${capturable.length}`),
    h(
      'p',
      { class: 'capture-howto' },
      h('b', null, 'Capture skills from hostiles. '),
      'Every capturable skill is carried by some enemy. Wound it below 75% HP, then use Siphon (range 2): the lower its HP, the better the odds (stunned or rooted foes are easier). Success rips one skill out: your crew can use it as an echo for the rest of the fight, and a new one is imprinted. Extract alive to archive it for every future run.',
    ),
    ...groups.map((group) =>
      h(
        'div',
        { class: 'archive-group' },
        h('h4', null, group === 'any' ? 'Xeno (any discipline)' : DISCIPLINE_DEFS[group].name),
        h(
          'div',
          { class: 'archive-skills' },
          ...capturable
            .filter((s) => s.discipline === group)
            .map((s) =>
              known.has(s.id)
                ? h('span', { class: `chip slot-${s.slot}`, title: skillTooltip(s) }, spriteImg(skillIcon(s.id), 1, 'px icon'), s.name)
                : h('span', { class: 'chip unknown', title: `Not captured yet. Hunt: ${skillSources(s.id).join(', ') || 'nobody'}` }, `??? ${s.slot}`),
            ),
        ),
      ),
    ),
  );
}

/** Two-click confirmation (browser confirm() dialogs are blocked in some embeds). */
function resetButton(app: App): HTMLElement {
  let armed = false;
  const button = h('button', { class: 'small danger' }, 'Reset save');
  button.addEventListener('click', () => {
    if (armed) return app.resetSave();
    armed = true;
    button.textContent = 'Click again to erase all progress';
    setTimeout(() => {
      armed = false;
      button.textContent = 'Reset save';
    }, 4000);
  });
  return button;
}

export function renderHangar(app: App): HTMLElement {
  const focused = app.meta.roster.find((c) => c.id === app.focusedCrew) ?? app.meta.roster[0]!;
  const partyMembers = app.party.map((id) => app.meta.roster.find((c) => c.id === id)!).filter(Boolean);
  const invalid = partyMembers.filter((m) => validateLoadout(app.meta, m).length > 0);
  const canLaunch = partyMembers.length >= 1 && partyMembers.length <= MAX_PARTY_SIZE && invalid.length === 0;
  const seedInput = h('input', { type: 'number', value: String(Math.floor(Math.random() * 1e6)), class: 'seed' });
  const st = app.meta.stats;

  return h(
    'div',
    { class: 'screen hangar' },
    h(
      'header',
      { class: 'topbar' },
      h('h1', null, 'DELVE'),
      h('span', { class: 'muted' }, `Hangar · runs ${st.runs} · extractions ${st.extractions} · wipes ${st.wipes} · deepest deck ${st.deepestDeck}`),
      resetButton(app),
    ),
    h(
      'div',
      { class: 'hangar-grid' },
      h(
        'section',
        { class: 'panel roster' },
        h('h2', null, `Crew roster — party ${app.party.length}/${MAX_PARTY_SIZE}`),
        ...app.meta.roster.map((m) => crewCard(app, m)),
        h(
          'div',
          { class: 'launch' },
          h('label', null, 'Seed ', seedInput),
          h(
            'button',
            { class: 'primary', disabled: !canLaunch, onclick: () => app.launch(Number(seedInput.value) || 1) },
            'Launch delve ▸',
          ),
          invalid.length > 0 ? h('div', { class: 'warn' }, `Fix loadouts: ${invalid.map((m) => m.name).join(', ')}`) : null,
        ),
      ),
      loadoutEditor(app, focused),
      archivePanel(app),
    ),
  );
}
