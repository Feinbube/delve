/**
 * How to play and the keys, as an overlay. Opened with ? anywhere, from the settings
 * panel, or from the title screen; closes on Escape, ? or a click outside.
 */
import { COMBOS, getStatus } from '../../core';
import { h } from '../dom';

let overlay: HTMLElement | null = null;

const KEYS: [string, [string, string][]][] = [
  [
    'Exploring',
    [
      ['Click', 'Walk there; the rest of the crew follows'],
      ['Shift + click', 'Move the selected crew member alone'],
      ['Tab', 'Select the next crew member'],
      ['C', 'Sneak or walk: hostiles notice sneakers only up close'],
      ['Z', 'Wait a moment and let patrols move'],
      ['V', 'Show or hide what hostiles can see'],
      ['1 – 8', 'Pick a skill to open a fight with an ambush'],
      ['Drag / WASD', 'Pan the camera (the wheel zooms)'],
    ],
  ],
  [
    'Fighting',
    [
      ['Click', 'Move, or use the chosen skill on a target'],
      ['1 – 0', 'Choose a skill from the bar'],
      ['C', 'Neural Siphon (when slotted)'],
      ['E', 'End the turn'],
      ['Space', 'Skip the current animation'],
      ['Esc', 'Cancel the chosen skill'],
    ],
  ],
  [
    'Anywhere',
    [
      ['M', 'Mute or unmute'],
      ['?', 'This help'],
    ],
  ],
];

const BASICS = [
  'Take a contract at the bounty board on the bridge and choose who goes. The board lists the rewards, the threat and the named targets.',
  'Explore the site. Hostiles that spot you start a fight right where you stand. Sneak past patrols, or hit a group before it sees you: an ambush costs it its first turn.',
  'Some skills wind up a turn before they fire: the caster glows and the floor shows the area. Step out of it, or stun, down or shove the caster to interrupt it.',
  'Foes that carry a pattern show a violet tick at half health. Bring one below it and channel Neural Siphon to rip the skill out. Elites and bosses must be stunned or rooted first.',
  'Reach the extraction point to bring the haul home. Back on the Magpie, spend skill points, fit implants and artifacts, and restore the ship.',
];

export function closeHelp(): void {
  overlay?.remove();
  overlay = null;
  document.removeEventListener('keydown', onKey, true);
}

function onKey(ev: KeyboardEvent): void {
  if (ev.key === 'Escape' || ev.key === '?') {
    ev.preventDefault();
    ev.stopPropagation();
    closeHelp();
  }
}

export function showHelp(): void {
  if (overlay) return;
  const card = h(
    'div',
    { class: 'help-card panel' },
    h('button', { class: 'small help-close', title: 'Close (Esc)', onclick: () => closeHelp() }, '✕'),
    h('h2', null, 'How to play'),
    h('ol', { class: 'help-basics' }, ...BASICS.map((b) => h('li', null, b))),
    h(
      'div',
      { class: 'help-keys' },
      ...KEYS.map(([title, rows]) => h('div', null, h('h3', null, title), h('dl', null, ...rows.flatMap(([k, what]) => [h('dt', null, h('span', { class: 'key' }, k)), h('dd', null, what)])))),
    ),
    h('h3', null, `Status combos (${COMBOS.length})`),
    h('p', { class: 'muted' }, 'Set a foe up with a status, then hit it with the right damage. The hit preview shows when a combo will go off. Foes use them on you too.'),
    h('dl', { class: 'help-combos' }, ...COMBOS.flatMap((c) => [h('dt', null, h('b', null, c.name), ` · ${getStatus(c.status).name}`), h('dd', null, c.description)])),
  );
  overlay = h('div', { class: 'help-overlay', onpointerdown: (ev: Event) => ev.target === overlay && closeHelp() }, card);
  document.body.append(overlay);
  document.addEventListener('keydown', onKey, true);
}

/** ? opens the help anywhere (except while typing). */
export function installHelpKey(): void {
  window.addEventListener('keydown', (ev) => {
    if (ev.key !== '?' || ev.ctrlKey || ev.metaKey || ev.altKey || overlay) return;
    if (ev.target instanceof HTMLInputElement && ev.target.type === 'text') return;
    showHelp();
  });
}
