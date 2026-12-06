import {
  canDescend,
  canExtract,
  chooseImprint,
  currentRoom,
  descend,
  enterRoom,
  extract,
  getSkill,
  nextRooms,
  ROOM_INFO,
  useMedgel,
  type Room,
  type RoomKind,
  type RunState,
} from '../../core';
import type { App } from '../app';
import { bar, h } from '../dom';
import { skillMeta } from '../format';

const ROOM_ICON: Record<RoomKind, string> = {
  entry: '◎',
  combat: '⚔',
  elite: '☠',
  cache: '▣',
  medbay: '✚',
  extraction: '⇪',
  boss: '♛',
};

const SVG = 'http://www.w3.org/2000/svg';
function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

function deckMap(app: App, run: RunState): SVGSVGElement {
  const W = 760;
  const H = 360;
  const layers = run.deck.layers;
  const reachable = new Set(nextRooms(run).map((r) => r.id));
  const laneCount = (layer: number) => run.deck.rooms.filter((r) => r.layer === layer).length;
  const pos = (room: Room) => ({
    x: 50 + (room.layer * (W - 100)) / (layers - 1),
    y: (H * (room.lane + 1)) / (laneCount(room.layer) + 1),
  });

  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'deck-map' });
  for (const room of run.deck.rooms) {
    for (const nextId of room.next) {
      const next = run.deck.rooms.find((r) => r.id === nextId)!;
      const a = pos(room);
      const b = pos(next);
      const live = room.id === run.roomId && reachable.has(nextId);
      root.append(svg('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: live ? 'edge live' : 'edge' }));
    }
  }
  for (const room of run.deck.rooms) {
    const p = pos(room);
    const isCurrent = room.id === run.roomId;
    const canGo = reachable.has(room.id);
    const g = svg('g', { class: `room room-${room.kind}${isCurrent ? ' current' : ''}${canGo ? ' reachable' : ''}${room.visited ? ' visited' : ''}`, transform: `translate(${p.x},${p.y})` });
    g.append(svg('circle', { r: 22 }));
    const label = svg('text', { 'text-anchor': 'middle', dy: 7 });
    label.textContent = ROOM_ICON[room.kind];
    g.append(label);
    const title = svg('title', {});
    title.textContent = `${ROOM_INFO[room.kind].name}: ${ROOM_INFO[room.kind].description}`;
    g.append(title);
    if (canGo) {
      g.addEventListener('click', () => {
        enterRoom(run, room.id);
        app.refresh();
      });
    }
    root.append(g);
  }
  return root;
}

function lootModal(app: App, run: RunState): HTMLElement | null {
  const choice = run.imprintChoices[0];
  if (run.phase !== 'loot' || !choice) return null;
  return h(
    'div',
    { class: 'modal-backdrop' },
    h(
      'div',
      { class: 'modal' },
      h('h2', null, `Neural imprint: ${choice.templateName}`),
      h('p', { class: 'muted' }, 'Choose one skill to imprint. It joins the archive if the crew extracts alive.'),
      h(
        'div',
        { class: 'imprint-options' },
        ...choice.options.map((id) => {
          const skill = getSkill(id);
          return h(
            'button',
            {
              class: `imprint slot-${skill.slot}`,
              onclick: () => {
                chooseImprint(run, id);
                app.refresh();
              },
            },
            h('strong', null, skill.name),
            h('div', { class: 'muted' }, `${skill.slot} · ${skill.discipline} · ${skillMeta(skill)}`),
            h('div', null, skill.description),
          );
        }),
      ),
      h(
        'button',
        {
          class: 'small',
          onclick: () => {
            chooseImprint(run, null);
            app.refresh();
          },
        },
        'Discard imprint',
      ),
    ),
  );
}

export function renderDeck(app: App, run: RunState): HTMLElement {
  const room = currentRoom(run);
  const options = nextRooms(run);
  return h(
    'div',
    { class: 'screen deck' },
    h(
      'header',
      { class: 'topbar' },
      h('h1', null, `DECK ${run.depth}`),
      h('span', { class: 'muted' }, `${run.deck.faction} territory · alert ${run.alert} · med-gel ${run.medgel} · rooms cleared ${run.roomsCleared}`),
    ),
    h(
      'div',
      { class: 'deck-grid' },
      h(
        'section',
        { class: 'panel' },
        h('h2', null, `${ROOM_INFO[room.kind].name}`),
        deckMap(app, run),
        h(
          'div',
          { class: 'actions' },
          options.length > 0 ? h('span', { class: 'muted' }, 'Choose the next room on the map.') : null,
          canExtract(run)
            ? h(
                'button',
                {
                  class: 'primary',
                  onclick: () => {
                    extract(run);
                    app.refresh();
                  },
                },
                `Extract with ${run.pendingImprints.length} imprint(s)`,
              )
            : null,
          canDescend(run)
            ? h(
                'button',
                {
                  class: 'danger',
                  onclick: () => {
                    descend(run);
                    app.refresh();
                  },
                },
                `Descend to deck ${run.depth + 1} ▾`,
              )
            : null,
        ),
      ),
      h(
        'section',
        { class: 'panel' },
        h('h2', null, 'Party'),
        ...run.party.map((m) =>
          h(
            'div',
            { class: 'party-row' },
            h('div', { class: 'crew-name' }, m.name),
            bar(m.hp, m.stats.maxHp, 'hp'),
            h(
              'button',
              {
                class: 'small',
                disabled: run.medgel <= 0 || m.hp >= m.stats.maxHp || run.phase !== 'map',
                onclick: () => {
                  useMedgel(run, m.crewId);
                  app.refresh();
                },
              },
              'Med-gel',
            ),
          ),
        ),
        h('h3', null, `Imprints at stake (${run.pendingImprints.length})`),
        run.pendingImprints.length === 0
          ? h('p', { class: 'muted' }, 'None yet. Siphon foes at ≤25% HP.')
          : h('div', { class: 'archive-skills' }, ...run.pendingImprints.map((id) => h('span', { class: `chip slot-${getSkill(id).slot}` }, getSkill(id).name))),
        h('h3', null, 'Log'),
        h('div', { class: 'runlog' }, ...run.log.slice(-12).map((line) => h('div', null, line))),
      ),
    ),
    lootModal(app, run),
  );
}
