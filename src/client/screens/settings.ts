/**
 * The settings panel: sound volumes and mute, screen shake, tutorial hints, help, and (in
 * the hub) a new game. Opened from a small button in the title, hub and expedition headers; closes on
 * Escape or a click outside.
 */
import { audio, type AudioSettings } from '../audio/engine';
import { h } from '../dom';
import { prefs, setPrefs } from '../prefs';
import { showHelp } from './help';

export interface SettingsOptions {
  /** Offer "New game" (the creator; the save is replaced once it is finished). */
  onNewGame?: () => void;
  /** Offer "Show hints again" (forget which tutorial hints were seen on this save). */
  onResetHints?: () => void;
}

let open: HTMLElement | null = null;

function closePanel(): void {
  open?.remove();
  open = null;
  document.removeEventListener('pointerdown', onOutside, true);
  document.removeEventListener('keydown', onEscape, true);
}

function onOutside(ev: Event): void {
  const t = ev.target as Node | null;
  if (open && t && !open.contains(t) && !(t as HTMLElement).closest?.('.settings-btn')) closePanel();
}

function onEscape(ev: KeyboardEvent): void {
  if (ev.key === 'Escape') {
    ev.stopPropagation();
    closePanel();
  }
}

function slider(label: string, key: 'master' | 'sfx' | 'music'): HTMLElement {
  const value = h('span', { class: 'set-value' }, `${Math.round(audio.settings[key] * 100)}`);
  const input = h('input', {
    type: 'range',
    min: '0',
    max: '100',
    step: '5',
    value: String(Math.round(audio.settings[key] * 100)),
    oninput: (ev: Event) => {
      const v = Number((ev.target as HTMLInputElement).value) / 100;
      value.textContent = String(Math.round(v * 100));
      audio.set({ [key]: v } as Partial<AudioSettings>);
    },
    onchange: () => audio.play(key === 'music' ? 'chime' : 'hit'),
  });
  return h('label', { class: 'set-row' }, h('span', null, label), input, value);
}

function panel(anchor: HTMLElement, opts: SettingsOptions): HTMLElement {
  const mute = h('input', {
    type: 'checkbox',
    checked: audio.settings.muted,
    onchange: (ev: Event) => audio.set({ muted: (ev.target as HTMLInputElement).checked }),
  });
  const el = h(
    'div',
    { class: 'settings-panel' },
    h('h4', null, 'Sound'),
    slider('Master', 'master'),
    slider('Effects', 'sfx'),
    slider('Music', 'music'),
    h('label', { class: 'set-row check' }, mute, h('span', null, 'Mute everything'), h('span', { class: 'key' }, 'M')),
    audio.ctx ? null : h('p', { class: 'muted' }, 'Sound starts with your first click or key press.'),
    h('h4', null, 'Display'),
    h(
      'label',
      { class: 'set-row check' },
      h('input', { type: 'checkbox', checked: prefs.shake, onchange: (ev: Event) => setPrefs({ shake: (ev.target as HTMLInputElement).checked }) }),
      h('span', null, 'Screen shake'),
      h('span', null),
    ),
    h('h4', null, 'Tutorial'),
    h(
      'label',
      { class: 'set-row check' },
      h('input', { type: 'checkbox', checked: prefs.hints, onchange: (ev: Event) => setPrefs({ hints: (ev.target as HTMLInputElement).checked }) }),
      h('span', null, 'Show hints in contracts'),
      h('span', null),
    ),
    opts.onResetHints
      ? h(
          'button',
          {
            class: 'small',
            onclick: (ev: Event) => {
              opts.onResetHints?.();
              (ev.target as HTMLButtonElement).textContent = 'Hints will show again';
            },
          },
          'Show hints again',
        )
      : null,
    h(
      'div',
      { class: 'set-actions' },
      h(
        'button',
        {
          class: 'small',
          onclick: () => {
            closePanel();
            showHelp();
          },
        },
        'How to play ',
        h('span', { class: 'key' }, '?'),
      ),
      opts.onNewGame
        ? h(
            'button',
            {
              class: 'small danger',
              onclick: () => {
                if (!window.confirm('Start a new game? You make a new captain. The current save is replaced once you finish the creator.')) return;
                closePanel();
                opts.onNewGame?.();
              },
            },
            'New game',
          )
        : null,
    ),
  );
  const r = anchor.getBoundingClientRect();
  el.style.top = `${Math.round(r.bottom + 6)}px`;
  el.style.right = `${Math.round(Math.max(8, window.innerWidth - r.right))}px`;
  return el;
}

const buttons = new Set<HTMLElement>();
const label = (btn: HTMLElement) => (btn.textContent = audio.settings.muted ? '⚙ Settings ♪ off' : '⚙ Settings');
audio.onChange(() => {
  for (const b of buttons) {
    if (b.isConnected) label(b);
    else buttons.delete(b);
  }
});

/** A button that opens the settings panel; its label shows whether sound is muted. */
export function settingsButton(opts: SettingsOptions = {}): HTMLElement {
  const btn = h('button', { class: 'small settings-btn', title: 'Settings (M mutes)' });
  label(btn);
  buttons.add(btn);
  btn.addEventListener('click', () => {
    if (open) {
      closePanel();
      return;
    }
    open = panel(btn, opts);
    document.body.append(open);
    document.addEventListener('pointerdown', onOutside, true);
    document.addEventListener('keydown', onEscape, true);
  });
  return btn;
}

/** M mutes and unmutes anywhere (except while typing). */
export function installMuteKey(): void {
  window.addEventListener('keydown', (ev) => {
    if (ev.key.toLowerCase() !== 'm' || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.target instanceof HTMLInputElement && ev.target.type !== 'range' && ev.target.type !== 'checkbox') return;
    audio.toggleMute();
  });
}
