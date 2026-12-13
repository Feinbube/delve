import {
  bondOf,
  choosePath,
  pathChoices,
  pathOf,
  pathPending,
  PATH_LEVEL,
  chooseBond,
  pendingTalks,
  talkFor,
  BAR_SIZE,
  BELT_CHARGES,
  BELT_SLOTS,
  crewStats,
  DISCIPLINES,
  DISCIPLINE_DEFS,
  nodeCost,
  equipArtifact,
  getArtifact,
  getImplant,
  getNode,
  getSkill,
  getTree,
  implantSockets,
  installImplant,
  keyContracts,
  keyLabel,
  levelOf,
  levelProgress,
  nodeStatus,
  respec,
  SECONDARY_LEVEL,
  secondaryBlocker,
  setBarSlot,
  setBeltSlot,
  setSecondary,
  pairOf,
  PAIRS,
  skillPoints,
  SOCKET_LEVELS,
  SUPPLY_IDS,
  unlockedSkills,
  unlockNode,
  validateBar,
  type CrewMember,
  type Discipline,
  type SkillId,
  type TreeNode,
  CAPTAIN_ID,
  getOrigin,
} from '../../core';
import type { App } from '../app';
import { spriteImg } from '../art/pixels';
import { crewPortrait, portraitImg } from '../art/portraits';
import { crewSprite } from '../art/sprites';
import { h } from '../dom';
import { skillMeta } from '../format';
import { icon } from './combatHud';
import { openMirror } from './creator';
import { spokenLines } from './saga';

/** Which bar slot the player is filling (kept across refreshes). */
let activeSlot: number | null = null;
let barMessage: string | null = null;

/** Crew quarters: pick a crew member, grow their tree, set their bar, fit implants. */
export function renderCrew(app: App): HTMLElement {
  const meta = app.meta;
  const member = meta.roster.find((m) => m.id === app.crewId) ?? meta.roster[0]!;
  const talking = new Set(pendingTalks(meta).map((t) => t.crew));
  const roster = h(
    'div',
    { class: 'roster' },
    ...meta.roster.map((m) => {
      const points = skillPoints(m);
      return h(
        'button',
        {
          class: `roster-card${m.id === member.id ? ' selected' : ''}`,
          onclick: () => {
            app.crewId = m.id;
            activeSlot = null;
            app.refresh();
          },
        },
        portraitImg(crewPortrait(m.id), 2, true),
        h('span', null, m.name, h('small', null, `Lv ${levelOf(m.xp)} ${className(m)}`)),
        points > 0 ? h('span', { class: 'badge new' }, `${points} pt`) : null,
        talking.has(m.id) ? h('span', { class: 'badge talk' }, 'talk') : null,
        pathPending(m) ? h('span', { class: 'badge talk' }, 'path') : null,
      );
    }),
  );
  return h('section', { class: 'panel crew-panel' }, h('div', { class: 'crew-grid' }, roster, detail(app, member)));
}

function detail(app: App, m: CrewMember): HTMLElement {
  const stats = crewStats(m);
  const prog = levelProgress(m.xp);
  const head = h(
    'div',
    { class: 'crew-head' },
    h('div', { class: 'crew-faces' }, portraitImg(crewPortrait(m.id), 4, false, 'px face big'), h('div', { class: 'frame' }, spriteImg(crewSprite(m.discipline, m.id), 3, 'px'))),
    h(
      'div',
      { class: 'crew-head-info' },
      h('h2', null, `${m.name} · ${className(m)}`),
      h('p', { class: 'muted' }, m.bio),
      pathOf(m.discipline, m.path) ? h('div', { class: 'card-trait' }, h('span', { class: 'badge' }, `Path: ${pathOf(m.discipline, m.path)!.name}`), ` ${pathOf(m.discipline, m.path)!.description}`) : null,
      m.bond && bondOf(m.id, m.bond) ? h('div', { class: 'card-trait' }, h('span', { class: 'badge' }, bondOf(m.id, m.bond)!.name), ` ${bondOf(m.id, m.bond)!.description}`) : null,
      m.origin
        ? h(
            'div',
            { class: 'captain-row' },
            h('span', { class: 'card-trait' }, h('span', { class: 'badge' }, getOrigin(m.origin).trait.name), ` ${getOrigin(m.origin).trait.description}`),
            app.meta.captain && m.id === CAPTAIN_ID ? h('button', { class: 'small', title: 'Change your name and face', onclick: () => openMirror(app) }, 'Mirror') : null,
          )
        : null,
      h(
        'div',
        { class: 'xp' },
        h('b', null, `Level ${prog.level}`),
        h('div', { class: 'xpbar' }, h('div', { style: { width: prog.needed ? `${(100 * prog.into) / prog.needed}%` : '100%' } })),
        h('small', null, prog.needed ? `${prog.into} / ${prog.needed} XP` : 'Max level'),
      ),
      h(
        'div',
        { class: 'insp-stats wide' },
        stat('HP', stats.maxHp),
        stat('SHIELD', stats.maxShield),
        stat('DEF', stats.defense),
        stat('SPD', stats.speed),
        stat('ACC', `+${stats.accuracy}`),
        stat('PWR', `+${stats.power}`),
        stat('INIT', `+${stats.initiative}`),
        stat('SAVES', `${stats.saves.body}/${stats.saves.reflex}/${stats.saves.mind}`),
      ),
    ),
  );
  const tab = (id: CrewTab, label: string, note?: string) =>
    h(
      'button',
      {
        class: `tab${crewTab === id ? ' on' : ''}`,
        onclick: () => {
          crewTab = id;
          app.refresh();
        },
      },
      label,
      note ? h('span', { class: 'badge new' }, note) : null,
    );
  const points = skillPoints(m);
  return h(
    'div',
    { class: 'crew-detail' },
    head,
    talkPanel(app, m),
    pathPanel(app, m),
    h('nav', { class: 'tabs crew-tabs' }, tab('skills', 'Skills', points > 0 ? `${points} pt` : undefined), tab('gear', 'Belt and gear')),
    ...(crewTab === 'skills'
      ? [barEditor(app, m), tree(app, m, m.discipline), secondaryPicker(app, m), m.secondary ? tree(app, m, m.secondary) : null]
      : [belt(app, m), implants(app, m), artifactSocket(app, m)]),
  );
}

/** The level-4 fork: pick one of two paths, for good (a respec frees the choice again). */
function pathPanel(app: App, m: CrewMember): HTMLElement | null {
  if (!pathPending(m)) return null;
  return h(
    'div',
    { class: 'talk' },
    h('h3', null, `Level ${PATH_LEVEL}: choose ${m.name.split(' ')[0]}'s path`),
    h('p', { class: 'muted' }, 'One or the other. The stats are for good, and the skill is learned on the spot.'),
    h(
      'div',
      { class: 'pick-grid two' },
      ...pathChoices(m).map((p) =>
        h(
          'button',
          {
            class: 'pick-card',
            onclick: () => {
              choosePath(app.meta, m.id, p.id);
              app.refresh();
            },
          },
          h('b', null, p.name),
          h('small', { class: 'muted' }, p.description),
        ),
      ),
    ),
  );
}

/** A crew member's talk aboard, while it waits for an answer (or right after one). */
function talkPanel(app: App, m: CrewMember): HTMLElement | null {
  const talk = talkFor(m.id);
  if (!talk) return null;
  const just = lastBond?.crew === m.id ? bondOf(m.id, lastBond.bond) : undefined;
  if (just) {
    return h('div', { class: 'talk' }, h('h3', null, talk.title), h('div', { class: 'epilogue' }, ...spokenLines(app.meta, [{ speaker: m.id, line: just.reply }])), h('p', { class: 'good' }, `Bond: ${just.name}. ${just.description}`));
  }
  if (!pendingTalks(app.meta).some((t) => t.crew === m.id)) return null;
  return h(
    'div',
    { class: 'talk' },
    h('h3', null, `${m.name.split(' ')[0]} wants a word · ${talk.title}`),
    h('div', { class: 'epilogue' }, ...spokenLines(app.meta, talk.lines)),
    h(
      'div',
      { class: 'pick-grid two' },
      ...talk.bonds.map((b) =>
        h(
          'button',
          {
            class: 'pick-card',
            onclick: () => {
              chooseBond(app.meta, m.id, b.id);
              lastBond = { crew: m.id, bond: b.id };
              app.refresh();
            },
          },
          h('b', null, `“${b.say}”`),
          h('small', { class: 'muted' }, `Bond: ${b.name}. ${b.description}`),
        ),
      ),
    ),
  );
}

/** The bond just chosen, so its answer shows until the player looks elsewhere. */
let lastBond: { crew: string; bond: string } | null = null;

type CrewTab = 'skills' | 'gear';
/** Which half of the crew quarters is open: the bar and trees, or belt, implants and artifact. */
let crewTab: CrewTab = 'skills';
/** Show every node of the trees, not just those in reach. */
let wholeTree = false;

/** Belt: which supply kinds this crew member packs from the ship's stores at launch. */
function belt(app: App, m: CrewMember): HTMLElement {
  const meta = app.meta;
  const stores = meta.inventory.supplies;
  const cells = [];
  for (let slot = 0; slot < BELT_SLOTS; slot++) {
    const id = m.belt[slot] ?? null;
    const skill = id ? getSkill(id) : null;
    const pick = (item: SkillId | null) => {
      setBeltSlot(meta, m.id, slot, item);
      app.refresh();
    };
    cells.push(
      h(
        'div',
        { class: `socket belt-slot${skill ? ' filled' : ' open'}` },
        skill
          ? h('div', { class: 'belt-pick' }, icon(skill.id, 2), h('div', null, h('b', null, skill.name), h('small', null, `${skillMeta(skill)} · ${skill.description}`)))
          : h('div', null, h('b', null, 'Empty'), h('small', null, 'Pick a supply below')),
        h(
          'div',
          { class: 'belt-options' },
          ...SUPPLY_IDS.map((sid) =>
            h(
              'button',
              {
                class: `small belt-option${sid === id ? ' selected' : ''}${(stores[sid] ?? 0) === 0 ? ' dry' : ''}`,
                title: `${getSkill(sid).name}: ${getSkill(sid).description} (${stores[sid] ?? 0} in stores)`,
                onclick: () => pick(sid),
              },
              icon(sid, 2),
              h('small', null, String(stores[sid] ?? 0)),
            ),
          ),
          id ? h('button', { class: 'small belt-option', title: 'Leave this slot empty', onclick: () => pick(null) }, '✕') : null,
        ),
      ),
    );
  }
  const stock = SUPPLY_IDS.filter((sid) => (stores[sid] ?? 0) > 0).map((sid) => `${getSkill(sid).name} ×${stores[sid]}`);
  return h(
    'div',
    { class: 'implants belt-panel' },
    h('h3', null, 'Belt'),
    h('p', { class: 'muted' }, `Each slot packs up to ${BELT_CHARGES} of its kind from the ship's stores at launch. Leftovers come back on extraction; a wipe loses them. Stores: ${stock.length ? stock.join(', ') : 'empty'}.`),
    h('div', { class: 'sockets' }, ...cells),
  );
}

function className(m: CrewMember): string {
  const primary = DISCIPLINE_DEFS[m.discipline].name;
  const pair = pairOf(m.discipline, m.secondary);
  return m.secondary ? `${primary}/${DISCIPLINE_DEFS[m.secondary].name}${pair ? ` (${pair.title})` : ''}` : primary;
}

/** PRG-16: pick a second class whose skill nodes this crew member can also unlock. */
function secondaryPicker(app: App, m: CrewMember): HTMLElement {
  const locked = levelOf(m.xp) < SECONDARY_LEVEL;
  const choose = (d: Discipline | null) => {
    if (d === m.secondary) return;
    const lose = m.nodes.some((id) => getNode(id).discipline !== m.discipline);
    if (lose && !window.confirm(`Change ${m.name}'s secondary class? Points spent in the old one come back; runes and psi points used there are lost.`)) return;
    setSecondary(app.meta, m.id, d);
    app.refresh();
  };
  return h(
    'div',
    { class: 'secondary' },
    h('h3', null, 'Secondary class'),
    h(
      'p',
      { class: 'muted' },
      locked
        ? `Opens at level ${SECONDARY_LEVEL}: unlock the skills of a second class (not its passives). Its starting skills cost 1 point each.`
        : 'Unlock skills from a second class tree (not its passives); its starting skills cost 1 point each. Switching refunds those points. Every pairing also teaches its own pair technique.',
    ),
    pairLine(app, m),
    h(
      'div',
      { class: 'secondary-pick' },
      h('button', { class: `small${m.secondary === null ? ' on' : ''}`, disabled: locked, onclick: () => choose(null) }, 'None'),
      ...DISCIPLINES.filter((d) => d !== m.discipline).map((d) =>
        h(
          'button',
          { class: `small${m.secondary === d ? ' on' : ''}`, disabled: !!secondaryBlocker(m, d), title: pairHint(app, m, d), onclick: () => choose(d) },
          DISCIPLINE_DEFS[d].name,
        ),
      ),
    ),
  );
}

/** What a pairing teaches, for a button's tooltip: named once found, a riddle before. */
function pairHint(app: App, m: CrewMember, d: Discipline): string {
  const pair = pairOf(m.discipline, d);
  if (!pair) return DISCIPLINE_DEFS[d].role;
  const found = (app.meta.pairs ?? []).includes(pair.skill);
  return `${DISCIPLINE_DEFS[d].role}\nPair: ${pair.title}${found ? ` (teaches ${getSkill(pair.skill).name})` : ' (technique not found yet)'}`;
}

/** The current pairing's technique, and how many of the 21 the ship has found. */
function pairLine(app: App, m: CrewMember): HTMLElement {
  const pair = pairOf(m.discipline, m.secondary);
  const found = (app.meta.pairs ?? []).length;
  const tally = `Pair techniques found: ${found}/${PAIRS.length}.`;
  if (!pair) return h('p', { class: 'muted' }, tally);
  const skill = getSkill(pair.skill);
  return h('p', null, h('b', null, `${pair.title}: ${skill.name}. `), skill.description.replace(/^Pair technique\. /, ''), h('span', { class: 'muted' }, ` ${tally}`));
}

function barEditor(app: App, m: CrewMember): HTMLElement {
  const problems = validateBar(m);
  const slots = h('div', { class: 'bar-slots' });
  for (let i = 0; i < BAR_SIZE; i++) {
    const id = m.bar[i] ?? null;
    const skill = id ? getSkill(id) : null;
    slots.append(
      h(
        'button',
        {
          class: `bar-slot${activeSlot === i ? ' active' : ''}${skill ? ` slot-${skill.slot}` : ' empty'}`,
          title: skill ? `${skill.name}: ${skillMeta(skill)}\n${skill.description}\nRight-click to clear.` : 'Empty: click, then pick a skill below',
          onclick: () => {
            activeSlot = activeSlot === i ? null : i;
            app.refresh();
          },
          oncontextmenu: (ev: Event) => {
            ev.preventDefault();
            setBarSlot(m, i, null);
            app.refresh();
          },
        },
        skill ? icon(skill.id, 3) : h('span', { class: 'plus' }, '+'),
        h('span', { class: 'key' }, String(i + 1)),
      ),
    );
  }
  const pool = h('div', { class: 'skill-pool' });
  for (const id of unlockedSkills(m)) {
    const skill = getSkill(id);
    const on = m.bar.includes(id);
    pool.append(
      h(
        'button',
        {
          class: `pool-skill slot-${skill.slot}${on ? ' on' : ''}${id === 'siphon' ? ' siphon' : ''}`,
          title: `${skill.name} (${skill.slot})\n${skillMeta(skill)}\n${skill.description}`,
          onclick: () => place(app, m, id),
        },
        icon(id, 2),
        h('span', null, skill.name, h('small', null, `${skill.slot}${skill.windup ? ' · wind-up' : ''}`)),
      ),
    );
  }
  return h(
    'div',
    { class: 'bar-editor' },
    h('h3', null, 'Skill bar: 8 slots, one elite. Locked once you launch.'),
    slots,
    problems.length ? h('ul', { class: 'warn' }, ...problems.map((p) => h('li', null, p))) : null,
    barMessage ? h('p', { class: 'warn' }, barMessage) : null,
    h('h4', null, activeSlot !== null ? `Pick a skill for slot ${activeSlot + 1}` : 'Unlocked skills (click to slot)'),
    pool,
  );
}

function place(app: App, m: CrewMember, id: SkillId): void {
  const slot = activeSlot ?? m.bar.indexOf(null);
  barMessage = slot < 0 ? 'The bar is full: click a slot first to replace its skill.' : null;
  if (slot >= 0) setBarSlot(m, slot, id);
  activeSlot = null;
  app.refresh();
}

function tree(app: App, m: CrewMember, discipline: Discipline): HTMLElement {
  const t = getTree(discipline);
  const secondary = discipline !== m.discipline;
  const points = skillPoints(m);
  // In reach: unlocked nodes and the ones right under them. The rest fold into a count.
  const inReach = (n: TreeNode) => wholeTree || m.nodes.includes(n.id) || n.parent === null || m.nodes.includes(n.parent);
  let hidden = 0;
  const columns = t.branches.map((branch, b) => {
    const nodes = t.nodes.filter((n) => n.branch === b);
    const col = h('div', { class: 'branch' }, h('h4', null, branch));
    let folded = 0;
    // Depth-first: every node sits under its parent, indented one step per level.
    const visit = (parent: string | null, depth: number) => {
      for (const n of nodes.filter((x) => x.parent === parent).sort((x, y) => x.row - y.row)) {
        if (!inReach(n)) {
          folded += 1;
          visit(n.id, depth + 1);
          continue;
        }
        const row = h('div', { class: `tree-node depth-${Math.min(depth, 5)}` }, nodeButton(app, m, n));
        row.style.setProperty('--depth', String(depth));
        col.append(row);
        visit(n.id, depth + 1);
      }
    };
    visit(null, 0);
    if (folded > 0) col.append(h('p', { class: 'tree-more muted' }, `${folded} more further down`));
    hidden += folded;
    return col;
  });
  return h(
    'div',
    { class: 'tree' },
    h(
      'div',
      { class: 'tree-head' },
      h('h3', null, `${DISCIPLINE_DEFS[discipline].name} tree${secondary ? ' (secondary)' : ''} · ${points} skill point${points === 1 ? '' : 's'} free`),
      !secondary && m.nodes.some((id) => !t.nodes.find((n) => n.id === id)?.start)
        ? h(
            'button',
            {
              class: 'small',
              title: 'Refund every skill point. Runes and psi points used by nodes are not refunded.',
              onclick: () => {
                if (!confirm(`Respec ${m.name}? Every skill point comes back; runes and psi points used by nodes are lost.`)) return;
                respec(app.meta, m.id);
                app.refresh();
              },
            },
            'Respec',
          )
        : null,
    ),
    secondary
      ? h('p', { class: 'muted' }, 'Skills only: passives of a secondary class stay locked.')
      : h('p', { class: 'muted' }, 'Two points a level. Skills cost 1 (elites 2), passives 2. A node with a key also needs a find from a contract.'),
    h('div', { class: 'branches' }, ...columns),
    hidden > 0 || wholeTree
      ? h(
          'button',
          {
            class: 'small tree-toggle',
            onclick: () => {
              wholeTree = !wholeTree;
              app.refresh();
            },
          },
          wholeTree ? 'Show only what is in reach' : `Show the whole tree (${hidden} more)`,
        )
      : null,
  );
}

function nodeButton(app: App, m: CrewMember, node: TreeNode): HTMLElement {
  const meta = app.meta;
  const status = nodeStatus(meta, m, node);
  const grant = node.grants;
  const key = keyLabel(node);
  const where = keyContracts(node).map((c) => c.name);
  const title = [
    node.name,
    grant.kind === 'skill' ? `${getSkill(grant.skill).slot} skill · ${skillMeta(getSkill(grant.skill))}\n${getSkill(grant.skill).description}` : grant.label,
    `Cost: ${nodeCost(m, node)} point${nodeCost(m, node) === 1 ? '' : 's'}`,
    key ? `Key: ${key}${where.length ? ` (${where.join(', ')})` : ''}` : null,
    ...status.missing.map((x) => `✗ ${x}`),
  ]
    .filter(Boolean)
    .join('\n');
  return h(
    'button',
    {
      class: `node ${status.state}${grant.kind === 'skill' ? ` slot-${getSkill(grant.skill).slot}` : ' passive'}`,
      title,
      disabled: status.state === 'locked',
      onclick: () => {
        if (status.state !== 'available') return;
        if (node.key && node.key.kind !== 'pattern' && !window.confirm(`Unlock ${node.name}? It uses up ${keyLabel(node)?.replace(' (used up)', '')}.`)) return;
        unlockNode(meta, m.id, node.id);
        if (grant.kind === 'skill' && m.bar.includes(null)) setBarSlot(m, m.bar.indexOf(null), grant.skill);
        app.refresh();
      },
    },
    grant.kind === 'skill' ? icon(grant.skill, 2) : h('span', { class: 'passive-glyph' }, '+'),
    h('span', { class: 'node-name' }, node.name, h('small', null, status.state === 'unlocked' ? 'unlocked' : `${nodeCost(m, node)} pt${key ? ` · ${key.replace(' (used up)', '')}` : ''}`)),
  );
}

function implants(app: App, m: CrewMember): HTMLElement {
  const meta = app.meta;
  const sockets = implantSockets(m);
  const cells = [];
  for (let i = 0; i < SOCKET_LEVELS.length; i++) {
    const id = m.implants[i];
    if (id) cells.push(h('div', { class: 'socket filled', title: getImplant(id).description }, h('b', null, getImplant(id).name), h('small', null, getImplant(id).description)));
    else if (i < sockets) cells.push(h('div', { class: 'socket open' }, h('b', null, 'Empty socket'), h('small', null, meta.inventory.implants.length ? 'Fit one below' : 'Implants come from contracts')));
    else cells.push(h('div', { class: 'socket locked' }, h('b', null, 'Locked'), h('small', null, `Opens at level ${SOCKET_LEVELS[i]}`)));
  }
  const stock = [...new Set(meta.inventory.implants)];
  return h(
    'div',
    { class: 'implants' },
    h('h3', null, 'Implants'),
    h('div', { class: 'sockets' }, ...cells),
    stock.length
      ? h(
          'div',
          { class: 'implant-stock' },
          ...stock.map((id) =>
            h(
              'button',
              {
                class: 'small',
                disabled: m.implants.length >= sockets,
                title: getImplant(id).description,
                onclick: () => {
                  installImplant(meta, m.id, id);
                  app.refresh();
                },
              },
              `Fit ${getImplant(id).name}`,
            ),
          ),
        )
      : null,
  );
}

function artifactSocket(app: App, m: CrewMember): HTMLElement {
  const meta = app.meta;
  const current = m.artifact ? getArtifact(m.artifact) : null;
  const stock = [...new Set(meta.inventory.artifacts)];
  return h(
    'div',
    { class: 'implants artifacts' },
    h('h3', null, 'Artifact'),
    h(
      'div',
      { class: 'sockets' },
      current
        ? h(
            'div',
            { class: 'socket filled artifact' },
            h('b', null, current.name),
            h('small', null, current.description),
            h(
              'button',
              {
                class: 'small',
                onclick: () => {
                  equipArtifact(meta, m.id, null);
                  app.refresh();
                },
              },
              'Take out',
            ),
          )
        : h('div', { class: 'socket open' }, h('b', null, 'Empty socket'), h('small', null, stock.length ? 'Socket one below. Swap any time on the ship.' : 'Artifacts come from contracts')),
    ),
    stock.length
      ? h(
          'div',
          { class: 'implant-stock' },
          ...stock.map((id) =>
            h(
              'button',
              {
                class: 'small',
                title: getArtifact(id).description,
                onclick: () => {
                  equipArtifact(meta, m.id, id);
                  app.refresh();
                },
              },
              `${current ? 'Swap to' : 'Socket'} ${getArtifact(id).name}`,
            ),
          ),
        )
      : null,
  );
}

function stat(label: string, value: string | number): HTMLElement {
  return h('div', { class: 'stat' }, h('small', null, label), h('b', null, String(value)));
}
