import {
  canDescend,
  canExtract,
  currentRoom,
  descend,
  enterRoom,
  extract,
  getEnemy,
  getSkill,
  huntableSkills,
  nextRooms,
  ROOM_INFO,
  useMedgel,
  type Room,
  type RoomKind,
  type RunState,
} from '../../core';
import type { App } from '../app';
import { skillIcon } from '../art/icons';
import { spriteImg } from '../art/pixels';
import { crewSprite } from '../art/sprites';
import { bar, h } from '../dom';
import { FACTION_NAME } from '../format';

const icon = (skillId: string, factor = 2) => spriteImg(skillIcon(skillId), factor, 'px icon');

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
    const hex = [0, 1, 2, 3, 4, 5].map((i) => `${Math.cos((Math.PI / 3) * i) * 24},${Math.sin((Math.PI / 3) * i) * 24}`).join(' ');
    g.append(svg('polygon', { points: hex }));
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

export function renderDeck(app: App, run: RunState): HTMLElement {
  const room = currentRoom(run);
  const options = nextRooms(run);
  const hunt = huntableSkills(run);
  return h(
    'div',
    { class: 'screen deck' },
    h(
      'header',
      { class: 'topbar' },
      h('h1', null, `DECK ${run.depth}`),
      h('span', { class: 'muted' }, `${FACTION_NAME[run.deck.faction]} territory · alert ${run.alert} · med-gel ${run.medgel} · rooms cleared ${run.roomsCleared}`),
    ),
    h(
      'div',
      { class: 'deck-grid' },
      h(
        'div',
        null,
        h(
          'section',
          { class: 'panel' },
          h('h2', null, `${ROOM_INFO[room.kind].name}`),
          h('p', { class: 'muted' }, ROOM_INFO[room.kind].description),
          deckMap(app, run),
          h(
            'div',
            { class: 'actions' },
            options.length > 0 ? h('span', { class: 'muted' }, 'Choose the next room on the map. Every room raises the alert.') : null,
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
          { class: 'panel', style: { marginTop: '1rem' } },
          h('h2', null, `Hunting grounds (${hunt.length})`),
          hunt.length === 0
            ? h('p', { class: 'muted' }, 'Nothing on this deck the crew has not captured already.')
            : h('p', { class: 'muted' }, 'Hostiles on this deck carry skills the crew has never captured. Wound a carrier, then siphon it.'),
          ...hunt.map(({ skillId, carriers }) => {
            const skill = getSkill(skillId);
            return h(
              'div',
              { class: 'hunt-row' },
              icon(skillId, 2),
              h('div', null, h('b', null, skill.name), h('small', null, `${skill.slot} · ${skill.discipline} — ${skill.description}`)),
              h('div', { class: 'who' }, ...carriers.map((t) => h('div', null, getEnemy(t).name))),
            );
          }),
        ),
      ),
      h(
        'section',
        { class: 'panel' },
        h('h2', null, 'Party'),
        ...run.party.map((m) =>
          h(
            'div',
            { class: `party-row${m.hp <= 0 ? ' down' : ''}` },
            h('div', { class: 'frame' }, spriteImg(crewSprite(m.discipline), 2)),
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
        h('h3', null, `Imprints at stake (${run.imprints.length})`),
        run.imprints.length === 0
          ? h('p', { class: 'muted' }, 'None yet. Wound a ◆ hostile below 75% HP and siphon it.')
          : h(
              'div',
              null,
              ...run.imprints.map((imp) => {
                const by = run.party.find((m) => m.crewId === imp.by)?.name;
                const from = imp.from ? `a ${getEnemy(imp.from).name}` : 'a data shard';
                return h('div', { class: 'imprint-row' }, icon(imp.skillId, 2), h('div', null, h('b', null, getSkill(imp.skillId).name), h('small', null, by ? `${by}, from ${from}` : `From ${from}`)));
              }),
            ),
        run.imprints.length > 0 ? h('p', { class: 'warn' }, 'Lost if the crew wipes. Extract to archive them.') : null,
        h('h3', null, 'Log'),
        h('div', { class: 'runlog' }, ...run.log.slice(-12).map((line) => h('div', null, line))),
      ),
    ),
  );
}
