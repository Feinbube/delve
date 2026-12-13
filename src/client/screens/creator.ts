/**
 * The creator: a new captain's name and face (live preview, Randomise), where they were
 * born and what they did for a living. Then either the prologue (recommended) or the
 * quick start, which also asks for the break, the first crewmate, the livery and the
 * first repair, and goes straight to the hub with the same save the prologue gives.
 *
 * The face editor is shared with the mirror in the crew quarters.
 */
import {
  BREAKS,
  CAREERS,
  COMPANIONS,
  DISCIPLINE_DEFS,
  getArtifact,
  getCrewSeed,
  getTree,
  LIVERIES,
  MAX_NAME,
  ORIGINS,
  REPAIRS,
  SETTINGS,
  type Appearance,
  type BreakId,
  type CareerId,
  type CrewId,
  type LiveryId,
  type OriginId,
  type RepairId,
  updateCaptain,
} from '../../core';
import type { App, Screen } from '../app';
import {
  appearanceKey,
  appearanceLook,
  EYE_COLORS,
  EYEWEAR,
  FACIAL_HAIR,
  GEAR,
  HAIR_COLORS,
  HAIR_STYLES,
  MARKS,
  OUTFIT_COLORS,
  randomAppearance,
  SKIN_TONES,
  TRIM_COLORS,
  type Choice,
} from '../art/captain';
import { crewPortrait, lookPortrait, portraitImg } from '../art/portraits';
import { spriteImg } from '../art/pixels';
import { setCaptainColors } from '../art/sprites';
import { crewSprite } from '../art/sprites';
import { audio } from '../audio/engine';
import { music } from '../audio/music';
import { clear, h } from '../dom';
import { FACTION_NAME } from '../format';
import { icon } from './combatHud';

const RANDOM_NAMES = ['Ash Varga', 'Mara Quill', 'Theo Brand', 'Juno Hale', 'Ines Okafor', 'Cass Moreau', 'Dev Ranade', 'Pell Ostrander', 'Rhea Sato', 'Wil Tamsin', 'Noor Halvard', 'Kit Ambrose'];

export interface FaceDraft {
  name: string;
  appearance: Appearance;
}

/** The career's five starting skills, as icons. */
function startingSkills(career: CareerId): HTMLElement {
  const nodes = getTree(CAREERS.find((c) => c.id === career)!.discipline).nodes.filter((n) => n.start && n.grants.kind === 'skill');
  return h('div', { class: 'card-skills' }, ...nodes.map((n) => (n.grants.kind === 'skill' ? icon(n.grants.skill, 2) : null)));
}

function swatches(values: readonly string[], current: string | null, pick: (v: string) => void): HTMLElement {
  return h(
    'div',
    { class: 'swatches' },
    ...values.map((v) => h('button', { class: `swatch${v === current ? ' on' : ''}`, style: { background: v }, title: v, 'aria-label': v, onclick: () => pick(v) })),
  );
}

function chips<T extends string>(options: Choice<T>[], current: string, pick: (v: T) => void): HTMLElement {
  return h('div', { class: 'part-chips' }, ...options.map((o) => h('button', { class: `small part-chip${o.value === current ? ' on' : ''}`, onclick: () => pick(o.value) }, o.label)));
}

/**
 * The face editor: preview (portrait and class sprite), name, Randomise and the part
 * pickers. Calls `changed` after every edit; the caller re-renders.
 */
export function faceEditor(draft: FaceDraft, career: CareerId | null, changed: (nameOnly?: boolean) => void): HTMLElement {
  const a = draft.appearance;
  const set = (patch: Partial<Appearance>) => {
    Object.assign(a, patch);
    audio.play('tick');
    changed();
  };
  const look = appearanceLook(a, career ?? undefined);
  const discipline = career ? CAREERS.find((c) => c.id === career)!.discipline : 'vanguard';
  // The preview sprite wears the draft's colours (the captain's own are restored on save or leave).
  setCaptainColors({ outfit: look.outfit, trim: look.trim });
  const nameLabel = h('div', { class: 'preview-name' }, draft.name.trim() || 'Captain');
  const name = h('input', {
    class: 'name-input',
    type: 'text',
    maxLength: MAX_NAME,
    value: draft.name,
    placeholder: 'Your name',
    'aria-label': 'Captain name',
    oninput: (ev: Event) => {
      draft.name = (ev.target as HTMLInputElement).value;
      nameLabel.textContent = draft.name.trim() || 'Captain';
      changed(true);
    },
  });
  const row = (label: string, ...content: HTMLElement[]) => h('div', { class: 'part-row' }, h('span', { class: 'part-label' }, label), ...content);
  return h(
    'div',
    { class: 'face-editor' },
    h(
      'div',
      { class: 'face-preview' },
      portraitImg(lookPortrait(look, `preview:${appearanceKey(a, career ?? undefined)}`), 6, false, 'px face big'),
      h('div', { class: 'frame' }, spriteImg(crewSprite(discipline, 'captain'), 4, 'px')),
      nameLabel,
    ),
    h(
      'div',
      { class: 'face-parts' },
      h(
        'div',
        { class: 'name-row' },
        name,
        h('button', { class: 'small', title: 'A random name', onclick: () => ((draft.name = RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)]!), changed()) }, 'Random name'),
        h('button', { class: 'small', onclick: () => set(randomAppearance()) }, 'Randomise face'),
      ),
      row('Skin', swatches(SKIN_TONES, a.skin, (v) => set({ skin: v }))),
      row('Hair', chips(HAIR_STYLES, a.hair, (v) => set({ hair: v }))),
      row('Hair colour', swatches(HAIR_COLORS, a.hairColor, (v) => set({ hairColor: v }))),
      row('Eyes', swatches(EYE_COLORS, a.eyes, (v) => set({ eyes: v }))),
      row('Facial hair', chips(FACIAL_HAIR, a.facial ?? 'none', (v) => set({ facial: v === 'none' ? null : v }))),
      row('Eyewear', chips(EYEWEAR, a.eyewear ?? 'none', (v) => set({ eyewear: v === 'none' ? null : v }))),
      row('Marks', chips(MARKS, a.mark ?? 'none', (v) => set({ mark: v === 'none' ? null : v }))),
      row('Gear', chips(GEAR, a.gear ?? 'none', (v) => set({ gear: v === 'none' ? null : v }))),
      row('Outfit', swatches(OUTFIT_COLORS, a.outfit, (v) => set({ outfit: v }))),
      row('Trim', swatches(TRIM_COLORS, a.trim, (v) => set({ trim: v }))),
    ),
  );
}

/** A choice card: a title, lines of text, selected or not. */
export function card(on: boolean, pick: () => void, ...children: (HTMLElement | string | null)[]): HTMLElement {
  return h('button', { class: `pick-card${on ? ' on' : ''}`, onclick: pick }, ...children);
}

export function originCard(id: OriginId, on: boolean, pick: () => void): HTMLElement {
  const o = ORIGINS.find((x) => x.id === id)!;
  return card(
    on,
    pick,
    h('b', null, o.name),
    h('p', null, o.blurb),
    h('div', { class: 'card-trait' }, h('span', { class: 'badge' }, o.trait.name), ` ${o.trait.description}`),
    h('small', { class: 'muted' }, `Parley: ${o.tag} hear you out.`),
  );
}

export function careerCard(id: CareerId, on: boolean, pick: () => void): HTMLElement {
  const c = CAREERS.find((x) => x.id === id)!;
  return card(on, pick, h('b', null, c.name), h('div', { class: 'card-class' }, DISCIPLINE_DEFS[c.discipline].name), h('p', null, c.blurb), startingSkills(id));
}

export function breakCard(id: BreakId, on: boolean, pick: () => void): HTMLElement {
  const b = BREAKS.find((x) => x.id === id)!;
  const keepsake = getArtifact(b.keepsake);
  return card(
    on,
    pick,
    h('b', null, b.name),
    h('p', null, b.blurb),
    h('div', { class: 'card-trait' }, h('span', { class: 'badge' }, keepsake.name), ` ${keepsake.description}`),
    h('small', { class: 'muted' }, `Personal with: ${FACTION_NAME[b.faction]}. Chapter 2 starts in ${b.place}.`),
  );
}

export function companionCard(id: CrewId, on: boolean, pick: () => void): HTMLElement {
  const seed = getCrewSeed(id);
  return card(
    on,
    pick,
    h('div', { class: 'card-face' }, portraitImg(crewPortrait(id), 3, false), h('div', null, h('b', null, seed.name), h('div', { class: 'card-class' }, DISCIPLINE_DEFS[seed.discipline].name))),
    h('p', null, seed.bio),
  );
}

export function liveryCard(id: LiveryId, on: boolean, pick: () => void): HTMLElement {
  const l = LIVERIES.find((x) => x.id === id)!;
  return card(on, pick, h('div', { class: 'livery-swatch' }, h('span', { style: { background: l.hull } }), h('span', { style: { background: l.trim } })), h('b', null, l.name));
}

export function repairCard(id: RepairId, on: boolean, pick: () => void): HTMLElement {
  const r = REPAIRS.find((x) => x.id === id)!;
  return card(on, pick, h('b', null, r.name), h('p', null, r.description));
}

interface Draft extends FaceDraft {
  origin: OriginId | null;
  career: CareerId | null;
  break: BreakId | null;
  companion: CrewId | null;
  livery: LiveryId;
  repair: RepairId | null;
}

export class CreatorScreen implements Screen {
  el = h('div', { class: 'screen creator' });
  private readonly draft: Draft = {
    name: '',
    appearance: randomAppearance(),
    origin: null,
    career: null,
    break: null,
    companion: null,
    livery: 'magpie',
    repair: null,
  };
  private quick = false;

  constructor(private readonly app: App) {
    music.setMood('title');
    this.render();
  }

  dispose(): void {
    // The real captain's colours (if any) come back with the next render.
    setCaptainColors(null);
  }

  private render(): void {
    const d = this.draft;
    const scroll = window.scrollY;
    clear(this.el);
    const missing = [!d.origin && 'where you were born', !d.career && 'what you did for a living'].filter(Boolean) as string[];
    const quickMissing = [...missing, !d.break && 'what ended it', !d.companion && 'who comes with you', !d.repair && 'the first repair'].filter(Boolean) as string[];
    const pick = (patch: Partial<Draft>) => () => {
      Object.assign(this.draft, patch);
      audio.play('tick');
      this.render();
    };
    this.el.append(
      h(
        'header',
        { class: 'creator-top' },
        h('h1', null, 'NEW CAPTAIN'),
        h('p', { class: 'muted' }, 'Who were you before the Magpie? Everything here is shown before you choose it. The face and name can be changed later at the mirror in the crew quarters.'),
        h('button', { class: 'small', onclick: () => this.app.closeCreator() }, 'Back'),
      ),
      h(
        'section',
        { class: 'panel creator-setting', 'data-keep-words': '' },
        h('h2', null, 'Setting'),
        h('p', { class: 'muted' }, 'The same game told two ways: only names, words and looks change.'),
        h(
          'div',
          { class: 'part-chips' },
          ...SETTINGS.map((s) =>
            h(
              'button',
              {
                class: `small part-chip${this.app.newSetting === s.id ? ' on' : ''}`,
                title: s.blurb,
                onclick: () => {
                  this.app.pickSetting(s.id);
                  audio.play('tick');
                  this.render();
                },
              },
              s.name,
            ),
          ),
        ),
        h('small', { class: 'muted' }, SETTINGS.find((s) => s.id === this.app.newSetting)!.blurb),
      ),
      h(
        'div',
        { class: 'creator-grid' },
        h('section', { class: 'panel' }, h('h2', null, 'You'), faceEditor(d, d.career, (nameOnly) => !nameOnly && this.render())),
        h(
          'section',
          { class: 'panel creator-path' },
          h('h2', null, '1. Born'),
          h('p', { class: 'muted' }, 'A small trait, and people who will listen to you in a parley.'),
          h('div', { class: 'pick-grid' }, ...ORIGINS.map((o) => originCard(o.id, d.origin === o.id, pick({ origin: o.id })))),
          h('h2', null, '2. Trained'),
          h('p', { class: 'muted' }, 'Your class and its five starting skills. Chapter 1 is your last job in this line of work.'),
          h('div', { class: 'pick-grid' }, ...CAREERS.map((c) => careerCard(c.id, d.career === c.id, pick({ career: c.id })))),
          h(
            'div',
            { class: 'creator-start' },
            h(
              'button',
              { class: 'primary', disabled: missing.length > 0, onclick: () => this.begin() },
              'Play the prologue',
              h('small', null, missing.length ? `Choose ${missing.join(' and ')}` : 'Recommended: three short chapters that teach the game'),
            ),
            h('button', { class: this.quick ? 'on' : '', onclick: () => this.toggleQuick() }, 'Quick start', h('small', null, 'Every choice on this screen, then the hub')),
          ),
          this.quick
            ? h(
                'div',
                { class: 'quick' },
                h('p', { class: 'muted' }, 'Anything you had not picked was chosen at random. Change whatever you like.'),
                h('h2', null, '3. The break'),
                h('p', { class: 'muted' }, 'What ended that life. A keepsake for your artifact socket.'),
                h('div', { class: 'pick-grid' }, ...BREAKS.map((b) => breakCard(b.id, d.break === b.id, pick({ break: b.id })))),
                h('h2', null, '4. Room for two'),
                h('p', { class: 'muted' }, 'Your first crewmate. The other one is taken; your first contract goes back for them.'),
                h('div', { class: 'pick-grid two' }, ...COMPANIONS.map((c) => companionCard(c, d.companion === c, pick({ companion: c })))),
                h('h2', null, '5. The Magpie'),
                h('p', { class: 'muted' }, 'Paint for the hull, and the one system you fix first.'),
                h('div', { class: 'pick-grid liveries' }, ...LIVERIES.map((l) => liveryCard(l.id, d.livery === l.id, pick({ livery: l.id })))),
                h('div', { class: 'pick-grid' }, ...REPAIRS.map((r) => repairCard(r.id, d.repair === r.id, pick({ repair: r.id })))),
                h(
                  'div',
                  { class: 'creator-start' },
                  h('button', { class: 'primary', disabled: quickMissing.length > 0, onclick: () => this.quickStart() }, 'Take the Magpie', h('small', null, quickMissing.length ? `Choose ${quickMissing.join(', ')}` : 'Straight to the hub, crew at level 2')),
                ),
              )
            : null,
        ),
      ),
    );
    window.scrollTo(0, scroll);
  }

  /** Open the quick start with every blank filled at random, so one click starts the game. */
  private toggleQuick(): void {
    this.quick = !this.quick;
    if (this.quick) {
      const any = <T,>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]!;
      const d = this.draft;
      d.origin ??= any(ORIGINS).id;
      d.career ??= any(CAREERS).id;
      d.break ??= any(BREAKS).id;
      d.companion ??= any(COMPANIONS);
      d.repair ??= any(REPAIRS).id;
      if (!d.name.trim()) d.name = any(RANDOM_NAMES);
    }
    this.render();
  }

  private begin(): void {
    const d = this.draft;
    if (!d.origin || !d.career) return;
    this.app.beginLifePath({ name: d.name, appearance: d.appearance, origin: d.origin, career: d.career });
  }

  private quickStart(): void {
    const d = this.draft;
    if (!d.origin || !d.career || !d.break || !d.companion || !d.repair) return;
    this.app.quickStart({ name: d.name, appearance: d.appearance, origin: d.origin, career: d.career, break: d.break, companion: d.companion, livery: d.livery, repair: d.repair });
  }
}

/** The mirror in the crew quarters: change the captain's name and face. */
export function openMirror(app: App): void {
  const c = app.meta.captain;
  if (!c) return;
  const draft: FaceDraft = { name: c.name, appearance: { ...c.appearance } };
  const overlay = h('div', { class: 'help-overlay mirror-overlay' });
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape') return;
    ev.stopPropagation();
    close();
  };
  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey, true);
    app.refresh();
  };
  const render = () => {
    clear(overlay);
    overlay.append(
      h(
        'div',
        { class: 'help-card panel' },
        h('button', { class: 'small help-close', title: 'Close (Esc)', onclick: close }, '✕'),
        h('h2', null, 'The mirror'),
        faceEditor(draft, c.career, (nameOnly) => !nameOnly && render()),
        h(
          'div',
          { class: 'actions' },
          h(
            'button',
            {
              class: 'primary',
              onclick: () => {
                updateCaptain(app.meta, draft);
                close();
              },
            },
            'Keep this look',
          ),
          h('button', { onclick: close }, 'Cancel'),
        ),
      ),
    );
  };
  render();
  document.body.append(overlay);
  document.addEventListener('keydown', onKey, true);
}
