import {
  ambush,
  ambushBlocker,
  arrivalBeats,
  chooseParley,
  DISCIPLINE_DEFS,
  getCrewSeed,
  getParley,
  getOrigin,
  parleyBlocker,
  parleySpeaker,
  pendingParley,
  pendingSpoils,
  spoilsBlocker,
  takeSpoils,
  tracesHeld,
  TRACES_PER_PATTERN,
  endFight,
  extract,
  extractBlocker,
  getContract,
  getEnemy,
  getSetPiece,
  getSkill,
  hostileSight,
  doorAt,
  moveParty,
  planMove,
  setSneaking,
  wait,
  SIGHT_RANGE,
  SNEAK_SIGHT,
  rewardLabel,
  sightArea,
  THEME_NAMES,
  useMedgel,
  vecEq,
  vecKey,
  VISION_RANGE,
  visibleTiles,
  watchingHostiles,
  type CombatEvent,
  type ContractDef,
  type CrewId,
  type ExpeditionCrew,
  type ExpeditionState,
  type ExploreEvent,
  type HintTrigger,
  type ParleyOption,
  type MovePlan,
  type SiteRoom,
  type SkillId,
  type SpoilsChoice,
  type Vec,
} from '../../core';
import type { App, Screen } from '../app';
import { audio } from '../audio/engine';
import { music } from '../audio/music';
import { settingsButton } from './settings';
import type { Mood } from '../audio/compose';
import type { SfxId } from '../audio/sfx';
import { NAMED_HOSTILES } from '../art/looks';
import { crewPortrait, portraitImg, speakerPortrait, templatePortrait } from '../art/portraits';
import { roomFloor, themeFor, TILE } from '../art/terrain';
import { append, clear, h } from '../dom';
import { prefs } from '../prefs';
import { skillMeta } from '../format';
import { Director } from '../render/director';
import { Effects } from '../render/fx';
import { ViewModel } from '../render/view';
import { FogLayer, WorldRenderer, type Markers, type Overlay, type Scene } from '../render/world';
import { beltChips, CombatHud, hpBar, icon, type Line, type ToastKind } from './combatHud';

/** Milliseconds per exploration step on screen. */
const STEP_MS = 95;
const HOTKEYS = ['1', '2', '3', '4', '5', '6', '7', '8'];

/** A room's label: a set piece's own name, or its theme. */
/** The requirement tag shown before a parley option: a class, a skill, a crew member or the captain's origin. */
function parleyTag(o: ParleyOption): string | null {
  const r = o.requires;
  if (!r) return null;
  if (r.origin) return getOrigin(r.origin).name;
  if (r.crew) return getCrewSeed(r.crew).name;
  if (r.discipline) return DISCIPLINE_DEFS[r.discipline].name;
  if (r.skill) return getSkill(r.skill).name;
  return null;
}

/** What picking a parley option does, in a few words. */
function parleyOutcome(o: ParleyOption): string {
  const parts: string[] = [];
  if (o.cost?.medgel) parts.push(`costs ${o.cost.medgel} med-gel`);
  if (o.cost?.item) parts.push(`costs ${o.cost.count ?? 1} ${getSkill(o.cost.item).name}`);
  if (o.desert) parts.push('most of them walk off');
  if (o.reveal) parts.push('map revealed');
  if (o.gift) parts.push(`+${o.gift.count} ${getSkill(o.gift.item).name}`);
  parts.push(o.result === 'standDown' ? 'no fight' : o.result === 'ambush' ? 'ambush: they lose a turn' : 'fight');
  return parts.join(' · ');
}

function roomName(room: SiteRoom): string {
  return room.piece ? getSetPiece(room.piece).name : THEME_NAMES[room.theme];
}

type ExploreMode = { kind: 'move' } | { kind: 'ambush'; skillId: SkillId };

/**
 * A contract site: explore under fog of war, then fight in place when spotted. One
 * renderer draws the whole site; a camera pans over it. Between fights the screen runs
 * the exploration controls; during a fight it hosts the combat HUD.
 */
export class ExpeditionScreen implements Screen {
  el: HTMLElement;
  readonly vm = new ViewModel();
  readonly fx = new Effects();
  readonly director: Director;
  readonly world: WorldRenderer;
  readonly tooltip = h('div', { class: 'tooltip hidden' });
  readonly popover = h('div', { class: 'popover hidden' });
  readonly bannerLayer = h('div', { class: 'banner-layer hidden' });
  private readonly fog: FogLayer;
  private readonly viewport = h('div', { class: 'viewport' });
  private readonly top = h('div', { class: 'exp-top' });
  private readonly side = h('aside', { class: 'exp-side' });
  private readonly foot = h('div', { class: 'exp-foot' });
  private readonly toasts = h('div', { class: 'toasts' });
  private readonly hintBox = h('div', { class: 'hint hidden' });
  private readonly hintQueue: string[] = [];
  private readonly parleyBox = h('div', { class: 'parley hidden' });
  /** After a won fight: take a pattern, the loot or the XP. */
  private readonly spoilsBox = h('div', { class: 'parley spoils hidden' });
  /** Story lines over comms, one at a time. */
  private readonly comms = h('div', { class: 'comms hidden', title: 'Click to skip' });
  private commsQueue: Extract<ExploreEvent, { type: 'story' }>[] = [];
  private commsTimer = 0;
  private readonly logEl = h('div', { class: 'combat-log' });
  private readonly contract: ContractDef;
  private hud: CombatHud | null = null;
  private mode: ExploreMode = { kind: 'move' };
  private selected: CrewId;
  private hoverTile: Vec | null = null;
  private plan: { key: string; plan: MovePlan } | null = null;
  private visible = new Set<number>();
  private explored: number[];
  private sight = new Set<string>();
  private playback: ExploreEvent[] = [];
  private stepUntil = 0;
  private stepFrom = new Map<string, Vec>();
  /** Where each hostile stands in the playback (the rules state is already at the end). */
  private hostileAt = new Map<string, Vec>();
  /** Hostiles already announced with a toast. */
  private announced = new Set<string>();
  private pendingFight: { opening: ExploreEvent | null; extra: CombatEvent[] } | null = null;
  private showSight = true;
  // Camera (map pixels) and zoom.
  private cam = { x: 0, y: 0 };
  private camTarget = { x: 0, y: 0 };
  private zoom = 3;
  private drag: { x: number; y: number; cx: number; cy: number; moved: boolean } | null = null;
  private keysDown = new Set<string>();
  private frame = 0;
  private last = 0;
  private disposed = false;
  private readonly resize: ResizeObserver;
  private readonly onKey = (ev: KeyboardEvent) => this.handleKey(ev);
  private readonly onKeyUp = (ev: KeyboardEvent) => this.keysDown.delete(ev.key.toLowerCase());

  constructor(
    private readonly app: App,
    private readonly exp: ExpeditionState,
  ) {
    this.contract = getContract(exp.contractId);
    this.selected = exp.crew[0]!.id;
    this.explored = [...exp.explored];
    const theme = themeFor(this.contract.faction, this.contract.site.seed);
    const floorAt = (x: number, y: number) => {
      const room = exp.zone[y * exp.map.width + x] ?? -1;
      return room >= 0 ? roomFloor(exp.rooms[room]!.theme, theme) : undefined;
    };
    this.world = new WorldRenderer(() => this.exp.map, theme, this.contract.site.seed, floorAt);
    this.fog = new FogLayer(exp.map.width, exp.map.height);
    this.director = new Director(this.vm, this.fx, { onEvent: (e) => this.hud?.onEvent(e), sound: (id, at, gain) => this.sound(id, at, gain) });

    const canvas = this.world.canvas;
    canvas.className = 'world';
    this.viewport.append(canvas, this.toasts, this.hintBox, this.parleyBox, this.spoilsBox, this.comms);
    this.comms.addEventListener('click', () => this.nextLine());
    canvas.addEventListener('pointermove', (ev) => this.handleHover(ev));
    canvas.addEventListener('pointerleave', () => {
      this.hoverTile = null;
      this.hideTooltip();
    });
    canvas.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0) return;
      this.drag = { x: ev.clientX, y: ev.clientY, cx: this.cam.x, cy: this.cam.y, moved: false };
    });
    window.addEventListener('pointermove', this.onDrag);
    window.addEventListener('pointerup', this.onDragEnd);
    window.addEventListener('pointercancel', this.onDragCancel);
    canvas.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
      if (this.hud) this.hud.cancel();
      else this.setMode({ kind: 'move' });
    });
    this.viewport.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      this.setZoom(this.zoom + (ev.deltaY < 0 ? 1 : -1));
    });
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKeyUp);

    this.el = h(
      'div',
      { class: 'screen expedition' },
      this.top,
      h('main', { class: 'exp-stage' }, this.viewport),
      this.side,
      this.foot,
      this.tooltip,
      this.popover,
      this.bannerLayer,
    );
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(this.viewport);

    const leader = exp.crew[0]!.pos;
    this.cam = { x: leader.x * TILE + TILE / 2, y: leader.y * TILE + TILE / 2 };
    this.camTarget = { ...this.cam };

    if (exp.phase === 'combat' && exp.combat) {
      this.syncExplore(performance.now(), true);
      this.startHud([]);
    } else {
      this.syncExplore(performance.now());
      this.renderExplore();
      this.hint('start');
      const intro = arrivalBeats(exp);
      if (intro.length > 0) {
        this.app.persist();
        this.say(intro);
      }
    }
    this.frame = requestAnimationFrame(this.loop);
  }

  /** Play a sound, panned by where it happens on screen. */
  sound(id: SfxId, at?: { x: number; y: number }, gain = 1): void {
    if (!at) {
      audio.play(id, { gain });
      return;
    }
    const { w, h: hh } = this.viewSize();
    const dx = (at.x - this.cam.x) / Math.max(1, w / 2);
    const dy = (at.y - this.cam.y) / Math.max(1, hh / 2);
    // Off-screen sounds are quieter, but never silent.
    const off = Math.max(0, Math.hypot(dx, dy) - 1);
    audio.play(id, { pan: Math.max(-1, Math.min(1, dx)) * 0.7, gain: gain / (1 + off) });
  }

  /** Explore music between fights; combat music in one, heavier when a boss stands in it. */
  private mood(): Mood {
    const combat = this.exp.combat;
    if (!this.hud || !combat || combat.outcome !== 'ongoing') return 'explore';
    return combat.units.some((u) => u.faction === 'hostile' && u.tier === 'boss' && u.state !== 'dead') ? 'boss' : 'combat';
  }

  private tilePt(p: Vec): { x: number; y: number } {
    return { x: p.x * TILE + TILE / 2, y: p.y * TILE + TILE / 2 };
  }

  dispose(): void {
    this.disposed = true;
    window.clearTimeout(this.commsTimer);
    cancelAnimationFrame(this.frame);
    this.resize.disconnect();
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('pointermove', this.onDrag);
    window.removeEventListener('pointerup', this.onDragEnd);
    window.removeEventListener('pointercancel', this.onDragCancel);
  }

  // -------------------------------------------------------------------------
  // Frame loop, camera
  // -------------------------------------------------------------------------

  private loop = (now: number): void => {
    if (this.disposed) return;
    const dt = Math.min(64, this.last ? now - this.last : 16);
    this.last = now;
    this.director.update(now);
    this.fx.update(dt);
    music.setMood(this.mood());
    this.panWithKeys(dt);
    if (this.playback.length > 0 || this.stepUntil > 0) this.stepPlayback(now);
    else if (this.pendingFight && !this.director.busy) this.beginPendingFight();
    else if (this.hud && !this.director.busy) this.hud.tick(now);
    this.cam.x += (this.camTarget.x - this.cam.x) * Math.min(1, dt / 120);
    this.cam.y += (this.camTarget.y - this.cam.y) * Math.min(1, dt / 120);
    this.placeCanvas();
    this.world.draw(now, this.vm, this.fx, this.overlay(), this.markers(), this.scene());
    this.frame = requestAnimationFrame(this.loop);
  };

  private fit(): void {
    const rect = this.viewport.getBoundingClientRect();
    if (rect.width === 0) return;
    // Show roughly 20 x 12 tiles by default: close enough to read faces and floor marks.
    const k = Math.max(2, Math.min(5, Math.floor(Math.min(rect.width / (TILE * 20), rect.height / (TILE * 12)))));
    this.setZoom(k);
  }

  private setZoom(k: number): void {
    this.zoom = Math.max(1, Math.min(5, k));
    const c = this.world.canvas;
    c.style.width = `${c.width * this.zoom}px`;
    c.style.height = `${c.height * this.zoom}px`;
  }

  private viewSize(): { w: number; h: number } {
    return { w: this.viewport.clientWidth / this.zoom, h: this.viewport.clientHeight / this.zoom };
  }

  /** Clamp a camera centre so the map stays on screen. */
  private clampCam(p: { x: number; y: number }): { x: number; y: number } {
    const { w, h: hh } = this.viewSize();
    const mw = this.world.canvas.width;
    const mh = this.world.canvas.height;
    // The camera may run a little past the map edge so the party is never pinned in a corner.
    const cx = mw <= w * 0.6 ? mw / 2 : Math.max(w * 0.3, Math.min(mw - w * 0.3, p.x));
    const cy = mh <= hh * 0.6 ? mh / 2 : Math.max(hh * 0.3, Math.min(mh - hh * 0.3, p.y));
    return { x: cx, y: cy };
  }

  focus(p: Vec): void {
    this.camTarget = this.clampCam({ x: p.x * TILE + TILE / 2, y: p.y * TILE + TILE / 2 });
  }

  private placeCanvas(): void {
    const c = this.world.canvas;
    const { w, h: hh } = this.viewSize();
    this.cam = this.clampCam(this.cam);
    c.style.left = `${Math.round((w / 2 - this.cam.x) * this.zoom)}px`;
    c.style.top = `${Math.round((hh / 2 - this.cam.y) * this.zoom)}px`;
  }

  private viewRect(): { x: number; y: number; w: number; h: number } {
    const { w, h: hh } = this.viewSize();
    return { x: Math.max(0, this.cam.x - w / 2), y: Math.max(0, this.cam.y - hh / 2), w: Math.min(this.world.canvas.width, w), h: Math.min(this.world.canvas.height, hh) };
  }

  private onDrag = (ev: PointerEvent): void => {
    const d = this.drag;
    if (!d) return;
    const dx = ev.clientX - d.x;
    const dy = ev.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    d.moved = true;
    this.cam = this.clampCam({ x: d.cx - dx / this.zoom, y: d.cy - dy / this.zoom });
    this.camTarget = { ...this.cam };
  };

  private onDragEnd = (ev: PointerEvent): void => {
    const d = this.drag;
    this.drag = null;
    if (!d || d.moved || ev.button !== 0) return;
    const tile = this.world.tileAt(ev.clientX, ev.clientY);
    if (tile) this.handleClick(tile, ev.shiftKey);
  };

  /** The browser took the gesture (a scroll, a second finger): a pan, never a tap. */
  private onDragCancel = (): void => {
    this.drag = null;
  };

  private panWithKeys(dt: number): void {
    let dx = 0;
    let dy = 0;
    if (this.keysDown.has('arrowleft') || this.keysDown.has('a')) dx -= 1;
    if (this.keysDown.has('arrowright') || this.keysDown.has('d')) dx += 1;
    if (this.keysDown.has('arrowup') || this.keysDown.has('w')) dy -= 1;
    if (this.keysDown.has('arrowdown') || this.keysDown.has('s')) dy += 1;
    if (dx === 0 && dy === 0) return;
    const speed = (0.5 * dt) / Math.max(1, this.zoom / 2);
    this.cam = this.clampCam({ x: this.cam.x + dx * speed, y: this.cam.y + dy * speed });
    this.camTarget = { ...this.cam };
  }

  // -------------------------------------------------------------------------
  // Shared drawing inputs
  // -------------------------------------------------------------------------

  private hunted(): Set<string> {
    const carriers = new Set(
      this.contract.objectives.filter((o) => o.kind === 'hunt' && !this.exp.objectives.find((x) => x.id === o.id)?.done).map((o) => (o.kind === 'hunt' ? o.carrier : '')),
    );
    return new Set(this.exp.hostiles.filter((h) => h.key && carriers.has(h.key)).map((h) => h.id));
  }

  private markers(): Markers {
    if (this.hud) return this.hud.markers();
    const known = new Set([...this.exp.known, ...this.exp.haul.patterns]);
    const cores = new Map<string, 'ready' | 'carrier'>();
    for (const h of this.exp.hostiles) {
      if (!h.alive || !this.vm.unit(h.id)) continue;
      if (h.skills.some((id) => getSkill(id).capturable && !known.has(id))) cores.set(h.id, 'carrier');
    }
    return { cores, hunts: this.hunted() };
  }

  private scene(): Scene {
    const exp = this.exp;
    const labels: Scene['labels'] = [];
    for (const room of exp.rooms) {
      if (exp.explored[room.center.y * exp.map.width + room.center.x] !== 1 && this.explored[room.center.y * exp.map.width + room.center.x] !== 1) continue;
      labels.push({ x: room.center.x * TILE + TILE / 2, y: room.center.y * TILE - 2, text: roomName(room), color: '#8a96a8' });
    }
    const objectives: NonNullable<Scene['objectives']> = [{ pos: exp.airlock, kind: 'airlock' }];
    for (const o of exp.objectives) {
      if (o.done || !o.pos) continue;
      if (this.explored[o.pos.y * exp.map.width + o.pos.x] !== 1) continue;
      const def = this.contract.objectives.find((d) => d.id === o.id)!;
      objectives.push({ pos: o.pos, kind: def.kind === 'rescue' ? 'rescue' : 'retrieve' });
    }
    const caches = (exp.caches ?? []).filter((c) => !c.taken && this.explored[c.pos.y * exp.map.width + c.pos.x] === 1).map((c) => c.pos);
    // Walk-here marks (prologue sites): the next one not yet reached, once it has been seen.
    const next = (exp.marks ?? []).find((m) => !m.reached);
    const marks = !this.hud && next && this.explored[next.pos.y * exp.map.width + next.pos.x] === 1 ? [next.pos] : [];
    return {
      fog: this.fog,
      view: this.viewRect(),
      labels,
      objectives,
      caches,
      marks,
      ...(this.hud ? { telegraphs: this.hud.telegraphs() } : this.showSight ? { sight: this.sight } : {}),
    };
  }

  private overlay(): Overlay {
    if (this.hud) return this.hud.overlay();
    const o: Overlay = { hover: this.hoverTile, selectedId: this.selected };
    if (this.busy || !this.hoverTile) return o;
    if (this.mode.kind === 'move') {
      const plan = this.planFor(this.hoverTile, false);
      if (plan?.reachable) {
        o.path = plan.paths[this.selected] ?? [];
        o.pathSpottedAt = plan.spottedAt;
        o.pathWarn = plan.spottedAt !== null;
      }
    } else {
      const blocked = ambushBlocker(this.exp, this.selected, this.mode.skillId, this.hoverTile);
      o.targetKind = 'harm';
      if (!blocked) o.area = [this.hoverTile];
    }
    return o;
  }

  private planFor(tile: Vec, solo: boolean): MovePlan | null {
    const key = `${vecKey(tile)}:${solo}:${this.selected}`;
    if (this.plan?.key === key) return this.plan.plan;
    const plan = planMove(this.exp, this.selected, tile, solo);
    this.plan = { key, plan };
    return plan;
  }

  // -------------------------------------------------------------------------
  // Exploration state on screen
  // -------------------------------------------------------------------------

  private get busy(): boolean {
    return this.playback.length > 0 || this.stepUntil > 0 || this.pendingFight !== null || this.director.busy || this.exp.phase === 'parley' || this.spoilsChoices().length > 0;
  }

  /** Snap the view to the expedition: fog, visible hostiles, sight cones. */
  private syncExplore(now: number, includeFight = false): void {
    this.visible = visibleTiles(this.exp);
    this.explored = [...this.exp.explored];
    const fighting = new Set(this.exp.fightGroups);
    const shown = (id: string) => {
      const h = this.exp.hostiles.find((x) => x.id === id)!;
      return this.visible.has(h.pos.y * this.exp.map.width + h.pos.x) || (includeFight && fighting.has(h.group));
    };
    this.vm.syncExplore(this.exp, shown, now);
    this.fog.update(this.explored, this.visible);
    this.sight = new Set();
    for (const h of watchingHostiles(this.exp)) {
      if (!shown(h.id)) continue;
      for (const p of hostileSight(this.exp, h)) this.sight.add(vecKey(p));
    }
    this.plan = null;
  }

  /** Play exploration steps one tick at a time, revealing the fog as the crew walks. */
  private stepPlayback(now: number): void {
    if (this.stepUntil > 0) {
      const p = Math.min(1, 1 - (this.stepUntil - now) / STEP_MS);
      for (const [id, from] of this.stepFrom) {
        const u = this.vm.unit(id);
        const to = this.stepTargets.get(id);
        if (!u || !to) continue;
        u.x = from.x + (to.x - from.x) * p;
        u.y = from.y + (to.y - from.y) * p;
        u.oy = -Math.sin(p * Math.PI) * 1.2;
      }
      if (now < this.stepUntil) return;
      this.stepUntil = 0;
      for (const [id, to] of this.stepTargets) {
        const u = this.vm.unit(id);
        if (u) {
          u.x = to.x;
          u.y = to.y;
          u.oy = 0;
        }
      }
    }
    while (this.playback.length > 0) {
      const e = this.playback.shift()!;
      if (e.type === 'stepped') {
        this.stepFrom = new Map();
        this.stepTargets = new Map();
        for (const m of [...e.moves, ...(e.hostiles ?? [])]) {
          if (this.hostileAt.has(m.id)) this.hostileAt.set(m.id, m.to);
          const u = this.vm.unit(m.id);
          if (!u) continue;
          this.stepFrom.set(m.id, { x: u.x, y: u.y });
          this.stepTargets.set(m.id, m.to);
          if (m.to.x !== Math.round(u.x)) u.facing = m.to.x > u.x ? 1 : -1;
        }
        this.revealAround(e.moves.map((m) => m.to));
        const lead = e.moves.find((m) => m.id === this.selected) ?? e.moves[0];
        if (lead) {
          this.focus(lead.to);
          this.sound('step', this.tilePt(lead.to), this.exp.sneaking ? 0.35 : 0.7);
        }
        // Hostiles walking out of sight need no time on screen.
        if (this.stepFrom.size > 0) {
          this.stepUntil = now + STEP_MS;
          return;
        }
        continue;
      }
      this.exploreEvent(e);
    }
    // Done: snap to the rules state.
    this.hostileAt.clear();
    if (!this.pendingFight) {
      this.syncExplore(now);
      this.renderExplore();
    }
  }

  private stepTargets = new Map<string, Vec>();

  /** Remember where every hostile stands before a move, so playback can walk them. */
  private snapshotHostiles(): void {
    this.hostileAt = new Map(this.exp.hostiles.filter((x) => x.alive).map((x) => [x.id, { ...x.pos }]));
  }

  /** Reveal fog around positions mid-walk, and show or hide hostiles as they come and go. */
  private revealAround(positions: Vec[]): void {
    const exp = this.exp;
    const seen = new Set<number>();
    const others = exp.crew.filter((c) => !this.stepTargets.has(c.id)).map((c) => ({ x: Math.round(this.vm.unit(c.id)?.x ?? c.pos.x), y: Math.round(this.vm.unit(c.id)?.y ?? c.pos.y) }));
    for (const p of [...positions, ...others]) for (const t of sightArea(exp, p, VISION_RANGE)) seen.add(t.y * exp.map.width + t.x);
    for (const i of seen) this.explored[i] = 1;
    this.visible = seen;
    this.fog.update(this.explored, seen);
    for (const hst of exp.hostiles) {
      if (!hst.alive) continue;
      const at = this.hostileAt.get(hst.id) ?? hst.pos;
      const inSight = seen.has(at.y * exp.map.width + at.x);
      const view = this.vm.unit(hst.id);
      if (!inSight) {
        // Out of sight: drop it once its step (if any) is over.
        if (view && !this.stepTargets.has(hst.id)) this.vm.units.delete(hst.id);
        continue;
      }
      if (view) continue;
      this.vm.showHostile(hst, at);
      if (hst.route?.kind === 'patrol') this.hint('patrol');
      if (!this.announced.has(hst.id)) {
        this.announced.add(hst.id);
        const followed = (this.app.meta.tracked ?? []).filter((id) => hst.skills.includes(id) && !this.app.meta.known.includes(id));
        if (hst.key === 'wanted' && exp.wanted) this.toast(`Wanted: ${hst.name} ahead. It carries the elite pattern ${getSkill(exp.wanted.skill).name}: wear it down, stun or root it, and siphon.`, 'capture', exp.wanted.skill, 7000);
        else if (followed.length) this.toast(`${hst.name} ahead. It carries ${followed.map((id) => getSkill(id).name).join(' and ')}: a pattern you follow.`, 'capture', followed[0], 6000);
        else this.toast(`${hst.name} ahead.`, 'info');
      }
    }
    const objectiveSeen = exp.objectives.some((o) => o.pos && !o.done && seen.has(o.pos.y * exp.map.width + o.pos.x));
    if (objectiveSeen) this.hint('objective');
    const doorSeen = Object.entries(exp.map.doors ?? {}).some(([key, d]) => {
      if (d.open) return false;
      const [x, y] = key.split(',').map(Number) as [number, number];
      return seen.has(y * exp.map.width + x);
    });
    if (doorSeen) this.hint('door');
  }

  private exploreEvent(e: ExploreEvent): void {
    switch (e.type) {
      case 'collected': {
        const def = this.contract.objectives.find((d) => d.id === e.objectiveId)!;
        const who = e.by ? this.exp.crew.find((c) => c.id === e.by)?.name : null;
        this.toast(`${def.label}: done${who ? ` (${who})` : ''}. ${def.rewards.map((r) => rewardLabel(r, this.app.meta)).join(', ')} once you extract.`, 'capture', def.kind === 'hunt' ? def.skill : undefined, 6000);
        if (e.by) {
          const c = this.exp.crew.find((x) => x.id === e.by)!;
          this.fx.ring({ x: c.pos.x * TILE + 8, y: c.pos.y * TILE + 8 }, 2, 16, '#ffd24a', 600);
          this.fx.float(def.kind === 'rescue' ? 'RESCUED' : 'GOT IT', '#ffd24a', { x: c.pos.x * TILE + 8, y: c.pos.y * TILE }, 1200, 12);
        }
        this.sound('objective');
        this.hint('collected');
        return;
      }
      case 'spotted': {
        const hst = this.exp.hostiles.find((x) => x.id === e.hostileId)!;
        const crew = this.exp.crew.find((c) => c.id === e.crewId)!;
        this.toast(`${hst.name} spotted ${crew.name}!`, 'warn');
        this.fx.float('!', '#ff6b5a', { x: hst.pos.x * TILE + 8, y: hst.pos.y * TILE - 6 }, 900, 8);
        this.sound('alarm', this.tilePt(hst.pos));
        this.hint('spotted');
        return;
      }
      case 'fightStarted':
        this.pendingFight = { opening: e, extra: [] };
        if (e.heard && e.heard.length > 0) this.toast(`The noise carries: ${e.heard.length === 1 ? 'another group is' : `${e.heard.length} more groups are`} coming to look.`, 'warn', undefined, 5000);
        return;
      case 'doorOpened': {
        this.vm.openDoor(vecKey(e.pos), performance.now());
        const i = e.pos.y * this.exp.map.width + e.pos.x;
        if (this.exp.hostiles.some((x) => x.id === e.by) && this.visible.has(i)) this.toast('A door slides open.', 'warn');
        if (this.visible.has(i) || this.exp.crew.some((c) => c.id === e.by)) this.sound('door', this.tilePt(e.pos));
        return;
      }
      case 'fightEnded':
        if (e.xp > 0) this.toast(`+${e.xp} XP for the crew`, 'info');
        return;
      case 'healed': {
        const c = this.exp.crew.find((x) => x.id === e.crewId)!;
        this.fx.float(`+${e.amount}`, '#7dff9a', { x: c.pos.x * TILE + 8, y: c.pos.y * TILE }, 900);
        this.sound('heal', this.tilePt(c.pos));
        return;
      }
      case 'recovered':
        // Quiet: wounds close while the crew walks, no sound for every step.
        for (const a of e.amounts) {
          const c = this.exp.crew.find((x) => x.id === a.crewId);
          if (c) this.fx.float(`+${a.amount}`, '#7dff9a', { x: c.pos.x * TILE + 8, y: c.pos.y * TILE }, 700);
        }
        return;
      case 'parley': {
        const hst = this.exp.hostiles.find((x) => x.id === e.hostileId);
        if (hst) this.fx.float('?', '#ffd24a', { x: hst.pos.x * TILE + 8, y: hst.pos.y * TILE - 6 }, 1100, 10);
        this.sound('parley', hst ? this.tilePt(hst.pos) : undefined);
        this.hint('parley');
        return;
      }
      case 'reached': {
        const mark = this.exp.marks?.[e.mark];
        if (mark) this.fx.ring({ x: mark.pos.x * TILE + 8, y: mark.pos.y * TILE + 8 }, 2, 14, '#7fe4ff', 500);
        this.sound('tick');
        this.hint('reach', e.mark);
        return;
      }
      case 'parleyed': {
        const id = this.contract.groups[e.group]?.parley;
        const option = id ? getParley(id).options[e.option] : undefined;
        if (id && option) this.toast(`${getParley(id).speaker}: “${option.reply}”`, e.result === 'standDown' ? 'info' : 'warn', undefined, 6000);
        for (const hid of e.fled) {
          const hst = this.exp.hostiles.find((x) => x.id === hid)!;
          this.fx.float('LEAVES', '#8a96a8', { x: hst.pos.x * TILE + 8, y: hst.pos.y * TILE }, 1100, 9);
          this.vm.units.delete(hid);
        }
        if (e.revealed) {
          this.syncExplore(performance.now());
          this.toast('They share the layout: the whole site is on your map.', 'info');
        }
        if (e.gift) {
          const c = this.exp.crew.find((x) => x.id === e.gift!.crewId)!;
          this.fx.float(`+${e.gift.count} ${getSkill(e.gift.item).name.toUpperCase()}`, '#f0a04a', { x: c.pos.x * TILE + 8, y: c.pos.y * TILE }, 1100, 10);
        }
        if (e.result === 'standDown') {
          for (const hst of this.exp.hostiles.filter((x) => x.alive && x.group === e.group)) {
            this.fx.float('STANDS DOWN', '#7dff9a', { x: hst.pos.x * TILE + 8, y: hst.pos.y * TILE - 4 }, 1200, 8);
            break;
          }
        }
        return;
      }
      case 'story':
        this.say([e]);
        return;
      case 'supplied': {
        const c = this.exp.crew.find((x) => x.id === e.crewId)!;
        const item = getSkill(e.item);
        this.toast(`${c.name} picks up ${e.count} ${item.name}${e.count > 1 ? 's' : ''}.`, 'info', e.item);
        this.fx.ring({ x: c.pos.x * TILE + 8, y: c.pos.y * TILE + 8 }, 2, 12, '#f0a04a', 500);
        this.fx.float(`+${e.count} ${item.name.toUpperCase()}`, '#f0a04a', { x: c.pos.x * TILE + 8, y: c.pos.y * TILE }, 1100, 10);
        this.sound('pickup', this.tilePt(c.pos));
        this.hint('supplied');
        return;
      }
      default:
        return;
    }
  }

  private beginPendingFight(): void {
    const pending = this.pendingFight!;
    this.pendingFight = null;
    const events = pending.opening && pending.opening.type === 'fightStarted' ? [...pending.opening.events, ...pending.extra] : pending.extra;
    this.syncExplore(performance.now(), true);
    this.startHud(events);
  }

  private startHud(opening: CombatEvent[]): void {
    clear(this.logEl);
    this.log([this.exp.stats.ambushes > 0 && this.exp.combat?.round === 1 ? 'Ambush! The enemy is caught off guard.' : 'Contact! Initiative rolled.']);
    this.hint('fight');
    this.hud = new CombatHud(
      {
        world: this.world,
        director: this.director,
        vm: this.vm,
        tooltip: this.tooltip,
        popover: this.popover,
        bannerLayer: this.bannerLayer,
        hunted: () => this.hunted(),
        persist: () => this.app.persist(),
        toast: (text, kind, skillId, ms) => this.toast(text, kind, skillId, ms),
        log: (lines) => this.log(lines),
        focus: (p) => this.focus(p),
        hint: (on) => this.hint(on),
        finish: () => this.fightOver(),
      },
      () => this.exp.combat!,
      opening,
    );
    this.renderCombatLayout();
  }

  private fightOver(): void {
    const events = endFight(this.exp);
    this.hud = null;
    this.app.persist();
    if (this.exp.phase === 'wiped') {
      this.app.finishExpedition();
      return;
    }
    this.syncExplore(performance.now());
    this.playback = events;
    this.renderExplore();
  }

  // -------------------------------------------------------------------------
  // Input
  // -------------------------------------------------------------------------

  private handleKey(ev: KeyboardEvent): void {
    if (ev.target instanceof HTMLInputElement) return;
    const key = ev.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key) || (!this.hud && ['w', 'a', 's', 'd'].includes(key))) {
      this.keysDown.add(key);
      ev.preventDefault();
      return;
    }
    if (this.hud) {
      this.hud.key(ev);
      return;
    }
    const spoils = this.spoilsChoices();
    if (spoils.length > 0) {
      const i = Number(key) - 1;
      if (i >= 0 && i < spoils.length && !this.animating()) this.chooseSpoils(spoils[i]!);
      return;
    }
    if (this.exp.phase === 'parley') {
      const i = Number(key) - 1;
      const def = pendingParley(this.exp);
      if (def && i >= 0 && i < def.options.length && !this.animating()) this.answerParley(i);
      return;
    }
    if (key === 'escape') this.setMode({ kind: 'move' });
    else if (key === 'v') this.showSight = !this.showSight;
    else if (key === 'c') this.toggleSneak();
    else if (key === 'z') this.waitTicks();
    else if (key === 'tab') {
      ev.preventDefault();
      const i = this.exp.crew.findIndex((c) => c.id === this.selected);
      this.select(this.exp.crew[(i + 1) % this.exp.crew.length]!.id);
    } else {
      const i = HOTKEYS.indexOf(key);
      const crew = this.crew();
      const skillId = i >= 0 ? crew.skills[i] : undefined;
      if (skillId) this.pickAmbushSkill(skillId);
    }
  }

  private toggleSneak(): void {
    if (this.busy) return;
    setSneaking(this.exp, !this.exp.sneaking);
    this.sound(this.exp.sneaking ? 'sneak' : 'click');
    this.app.persist();
    this.syncExplore(performance.now());
    this.toast(this.exp.sneaking ? `Sneaking: hostiles notice you only within ${SNEAK_SIGHT} tiles, but patrols move twice per step.` : 'Walking again.', 'info');
    this.renderExplore();
  }

  /** Hold still for a moment: patrols walk on. */
  private waitTicks(): void {
    if (this.busy) return;
    this.snapshotHostiles();
    this.playback = wait(this.exp, 2);
    this.app.persist();
    this.plan = null;
    this.renderSide();
  }

  private crew(): ExpeditionCrew {
    return this.exp.crew.find((c) => c.id === this.selected)!;
  }

  private select(id: CrewId): void {
    this.selected = id;
    this.mode = { kind: 'move' };
    this.plan = null;
    this.focus(this.crew().pos);
    this.renderExplore();
  }

  private setMode(mode: ExploreMode): void {
    this.mode = mode;
    this.renderFoot();
  }

  private pickAmbushSkill(skillId: SkillId): void {
    if (this.busy) return;
    const same = this.mode.kind === 'ambush' && this.mode.skillId === skillId;
    this.setMode(same ? { kind: 'move' } : { kind: 'ambush', skillId });
    if (!same) this.sound('select');
  }

  private handleClick(tile: Vec, shift: boolean): void {
    if (this.hud) {
      this.hud.click(tile);
      return;
    }
    if (this.busy) return;
    const crewHere = this.exp.crew.find((c) => vecEq(c.pos, tile));
    if (crewHere && this.mode.kind === 'move') {
      this.select(crewHere.id);
      return;
    }
    if (this.mode.kind === 'ambush') {
      const skillId = this.mode.skillId;
      const blocked = ambushBlocker(this.exp, this.selected, skillId, tile);
      if (blocked) {
        this.toast(blocked, 'warn');
        this.sound('error');
        return;
      }
      const { start, opening } = ambush(this.exp, this.selected, skillId, tile);
      this.mode = { kind: 'move' };
      this.app.persist();
      this.toast('Ambush! They lose their first turn.', 'capture');
      this.sound('alarm', this.tilePt(tile), 0.6);
      this.pendingFight = { opening: start, extra: opening };
      return;
    }
    const plan = this.planFor(tile, shift);
    if (!plan?.reachable) {
      this.toast("Can't get there.", 'warn');
      this.sound('error');
      return;
    }
    this.snapshotHostiles();
    const events = moveParty(this.exp, this.selected, tile, shift);
    this.app.persist();
    this.playback = events;
    this.plan = null;
    this.renderSide();
  }

  private handleHover(ev: PointerEvent): void {
    if (this.drag?.moved) return;
    const tile = this.world.tileAt(ev.clientX, ev.clientY);
    this.hoverTile = tile;
    const lines = this.hud ? this.hud.hover(tile) : tile ? this.exploreLines(tile) : [];
    if (lines.length === 0) {
      this.hideTooltip();
      return;
    }
    clear(this.tooltip);
    for (const [cls, text] of lines) this.tooltip.append(h('div', { class: cls }, text));
    this.tooltip.classList.remove('hidden');
    const pad = 18;
    const w = this.tooltip.offsetWidth;
    const flipped = ev.clientX + pad + w > window.innerWidth ? ev.clientX - pad - w : ev.clientX + pad;
    const x = Math.max(8, Math.min(window.innerWidth - w - 8, flipped));
    this.tooltip.style.left = `${x}px`;
    this.tooltip.style.top = `${ev.clientY + 14}px`;
  }

  private hideTooltip(): void {
    this.tooltip.classList.add('hidden');
  }

  private exploreLines(tile: Vec): Line[] {
    const exp = this.exp;
    const lines: Line[] = [];
    const i = tile.y * exp.map.width + tile.x;
    if (this.explored[i] !== 1) return [['sub', 'Unexplored']];
    const room = exp.zone[i] ?? -1;
    const hostile = exp.hostiles.find((x) => x.alive && vecEq(x.pos, tile) && this.vm.unit(x.id));
    const crew = exp.crew.find((c) => vecEq(c.pos, tile));
    if (hostile) {
      const t = getEnemy(hostile.template);
      lines.push(['head', `${hostile.name}  ${hostile.hp}/${hostile.stats.maxHp} HP`], ['sub', `${t.tier} · ${t.description}`]);
      if (this.hunted().has(hostile.id)) lines.push(['capture', 'HUNT TARGET: siphon it, don\'t kill it.']);
      const known = new Set([...exp.known, ...exp.haul.patterns]);
      const fresh = hostile.skills.filter((id) => getSkill(id).capturable && !known.has(id));
      if (fresh.length) lines.push(['capture', `◆ Carries new patterns: ${fresh.map((id) => getSkill(id).name).join(', ')}`]);
      if (exp.groups[hostile.group]!.calm) {
        lines.push(['capture', 'Stood down: leaves you alone unless you attack it. An ambush ends the truce.']);
      } else {
        if (hostile.route?.kind === 'patrol') lines.push(['sub', 'On patrol: walks its beat while you move or wait.']);
        if (hostile.route?.kind === 'investigate') lines.push(['bad', 'Heard the fighting: coming to look.']);
        const talks = this.contract.groups[hostile.group]?.parley && !exp.groups[hostile.group]!.talked;
        lines.push(['sub', talks ? 'The red floor is what it watches. Step in and they will talk first.' : 'The red floor is what it watches. Step in and the fight starts.']);
      }
    } else if (crew) {
      lines.push(['head', `${crew.name}  ${crew.hp}/${crew.stats.maxHp} HP`], ['sub', 'Click to lead with them. Shift-click a tile to move them alone.']);
    }
    const door = doorAt(exp.map, tile);
    if (door) lines.push(['head', door.open ? 'Blast door (open)' : 'Blast door'], ['sub', door.open ? 'Sight passes through now.' : 'Blocks sight. Walking in opens it, and the walk stops there.']);
    if (vecEq(tile, exp.airlock)) lines.push(['head', 'Airlock'], ['sub', 'Extract from here (anyone within 1 tile).']);
    const cache = exp.caches?.find((c) => !c.taken && vecEq(c.pos, tile));
    if (cache) lines.push(['head', `Supply cache: ${cache.count} ${getSkill(cache.item).name}`], ['sub', 'Walk onto it. It goes on that crew member\'s belt.']);
    for (const o of exp.objectives) {
      if (o.pos && vecEq(o.pos, tile) && !o.done) {
        const def = this.contract.objectives.find((d) => d.id === o.id)!;
        lines.push(['head', def.label], ['capture', def.rewards.map((r) => rewardLabel(r, this.app.meta)).join(', ')]);
      }
    }
    if (room >= 0) lines.push(['sub', roomName(exp.rooms[room]!)]);
    if (this.mode.kind === 'ambush') {
      const skill = getSkill(this.mode.skillId);
      const blocked = ambushBlocker(exp, this.selected, skill.id, tile);
      lines.unshift(['head', `Ambush with ${skill.name}`], blocked ? ['bad', blocked] : ['capture', 'They lose their first turn, and you act first.']);
      return lines;
    }
    if (!hostile && !crew && !this.busy) {
      const plan = this.planFor(tile, false);
      if (plan?.reachable) {
        const steps = plan.paths[this.selected]?.length ?? 0;
        lines.unshift(['head', `Move ${steps} step${steps === 1 ? '' : 's'}`]);
        if (plan.spottedAt !== null) lines.push(['bad', `Spotted after ${plan.spottedAt + 1} step${plan.spottedAt === 0 ? '' : 's'}: the fight starts there.`]);
        else if (plan.doorAt !== null) lines.push(['sub', `Opens a door after ${plan.doorAt + 1} step${plan.doorAt === 0 ? '' : 's'}: the walk stops there.`]);
        if (exp.sneaking) lines.push(['sub', 'Sneaking: patrols move two steps per step.']);
      } else if (this.explored[i] === 1) lines.unshift(['sub', "Can't get there"]);
    }
    return lines;
  }

  // -------------------------------------------------------------------------
  // Panels
  // -------------------------------------------------------------------------

  private renderCombatLayout(): void {
    clear(this.top);
    clear(this.side);
    clear(this.foot);
    this.top.append(this.hud!.top);
    this.side.append(this.hud!.inspector, h('h4', { class: 'log-title' }, 'Combat log'), this.logEl);
    this.foot.append(this.hud!.bar);
  }

  private renderExplore(): void {
    this.renderTop();
    this.renderSide();
    this.renderFoot();
    this.renderParley();
    this.renderSpoils();
  }

  /** The choices on a pending spoils offer, in panel order (patterns, loot, XP). */
  private spoilsChoices(): SpoilsChoice[] {
    const offer = this.exp.phase === 'explore' ? pendingSpoils(this.exp) : null;
    if (!offer) return [];
    return [...offer.patterns.map((skill): SpoilsChoice => ({ kind: 'pattern', skill })), { kind: 'loot', crewId: this.selected }, { kind: 'xp' }];
  }

  /** The spoils panel: one reward from the fight just won. */
  private renderSpoils(): void {
    const box = this.spoilsBox;
    clear(box);
    const offer = pendingSpoils(this.exp);
    const choices = this.spoilsChoices();
    if (!offer || choices.length === 0 || this.animating()) {
      box.classList.add('hidden');
      return;
    }
    box.classList.remove('hidden');
    const who = this.crew().name;
    const loot = Object.entries(offer.loot).map(([item, n]) => `${n}× ${getSkill(item).name}`).join(', ');
    const describe = (c: SpoilsChoice): [string, HTMLElement | string, string] => {
      switch (c.kind) {
        case 'pattern': {
          const skill = getSkill(c.skill);
          const have = tracesHeld(this.exp, c.skill) + 1;
          const done = have >= TRACES_PER_PATTERN;
          return ['Trace', h('span', null, icon(c.skill, 2), ` ${skill.name} (${Math.min(have, TRACES_PER_PATTERN)}/${TRACES_PER_PATTERN})`), `${done ? 'Completes the pattern when you extract.' : `${TRACES_PER_PATTERN} traces make the pattern; a siphon takes it whole.`} ${skill.description}`];
        }
        case 'loot':
          return ['Loot', loot, `Onto ${who}'s belt now (click a crew card to choose who).`];
        case 'xp':
          return ['XP', `+${offer.xp} XP for everyone`, 'Paid when you extract, with the rest of the haul.'];
      }
    };
    append(box, [
      h('div', { class: 'parley-speaker' }, 'Spoils', h('small', null, ' · take one, the rest stays behind')),
      h(
        'div',
        { class: 'parley-options' },
        ...choices.map((c, i) => {
          const [tag, what, outcome] = describe(c);
          return h(
            'button',
            { class: `parley-option ${c.kind === 'pattern' ? 'ambush' : c.kind === 'loot' ? 'standDown' : 'xp'}`, onclick: () => this.chooseSpoils(c) },
            h('span', { class: 'key' }, String(i + 1)),
            h('span', { class: 'parley-say' }, h('b', { class: 'tag' }, `[${tag}] `), what),
            h('span', { class: 'parley-outcome' }, outcome),
          );
        }),
      ),
    ]);
  }

  private chooseSpoils(choice: SpoilsChoice): void {
    if (spoilsBlocker(this.exp, choice)) return;
    takeSpoils(this.exp, choice);
    this.sound(choice.kind === 'pattern' ? 'objective' : 'click');
    if (choice.kind === 'xp') this.toast('XP added to the haul.', 'info');
    else if (choice.kind === 'loot') this.toast(`Loot packed onto ${this.exp.crew.find((c) => c.id === choice.crewId)?.name ?? 'a belt'}.`, 'info');
    else this.toast(`${getSkill(choice.skill).name}: trace ${Math.min(tracesHeld(this.exp, choice.skill), TRACES_PER_PATTERN)} of ${TRACES_PER_PATTERN} in the haul.`, 'capture', choice.skill);
    this.app.persist();
    this.renderExplore();
  }

  /** Playback or a fight opening still on screen. */
  private animating(): boolean {
    return this.playback.length > 0 || this.stepUntil > 0 || this.pendingFight !== null || this.director.busy;
  }

  /** The parley panel: who talks, what they say, and the crew's options with their costs and outcomes. */
  private renderParley(): void {
    const box = this.parleyBox;
    clear(box);
    const def = pendingParley(this.exp);
    const pending = this.exp.parley;
    if (!def || !pending || this.animating()) {
      box.classList.add('hidden');
      return;
    }
    box.classList.remove('hidden');
    const hostile = this.exp.hostiles.find((x) => x.id === pending.hostileId);
    if (hostile) this.focus(hostile.pos);
    append(box, [
      h(
        'div',
        { class: 'parley-head' },
        hostile ? portraitImg(templatePortrait(hostile.template, NAMED_HOSTILES[def.speaker] ? def.speaker : undefined), 2, false, 'px face') : null,
        h('div', null, h('div', { class: 'parley-speaker' }, def.speaker, h('small', null, hostile ? ` · ${hostile.name}` : '')), h('p', { class: 'parley-line' }, `“${def.opening}”`)),
      ),
      h(
        'div',
        { class: 'parley-options' },
        ...def.options.map((o, i) => {
          const blocked = parleyBlocker(this.exp, o);
          const speaker = blocked ? null : parleySpeaker(this.exp, o);
          return h(
            'button',
            { class: `parley-option ${o.result}`, disabled: !!blocked, onclick: () => this.answerParley(i) },
            h('span', { class: 'key' }, String(i + 1)),
            h(
              'span',
              { class: 'parley-say' },
              parleyTag(o) ? h('b', { class: 'tag' }, `[${parleyTag(o)}] `) : null,
              o.say,
              speaker && o.requires ? h('small', null, ` (${speaker.name})`) : null,
            ),
            h('span', { class: 'parley-outcome' }, blocked ?? parleyOutcome(o)),
          );
        }),
      ),
    ]);
  }

  private answerParley(index: number): void {
    const def = pendingParley(this.exp);
    if (!def || parleyBlocker(this.exp, def.options[index]!)) return;
    this.snapshotHostiles();
    const events = chooseParley(this.exp, index);
    this.app.persist();
    this.playback = events;
    this.renderParley();
    this.renderSide();
  }

  private renderTop(): void {
    clear(this.top);
    const c = this.contract;
    this.top.append(
      h('div', { class: 'where' }, h('span', { class: 'room-kind' }, c.name), h('span', { class: 'muted' }, `${c.client} · Tier ${c.tier}`)),
      h('div', { class: 'exp-help muted' }, 'Click to move · C sneak · Z wait · 1-8 ambush · ? every key'),
      h(
        'div',
        { class: 'top-controls' },
        h(
          'button',
          { class: `small${this.exp.sneaking ? ' on' : ''}`, title: `Sneak (C): hostiles notice you within ${SNEAK_SIGHT} tiles instead of ${SIGHT_RANGE}, but patrols move twice per step.`, onclick: () => this.toggleSneak() },
          this.exp.sneaking ? 'Sneaking' : 'Sneak',
        ),
        h('button', { class: 'small', title: 'Wait (Z): stand still while patrols walk on.', onclick: () => this.waitTicks() }, 'Wait'),
        h('button', { class: `small${this.showSight ? ' on' : ''}`, onclick: () => ((this.showSight = !this.showSight), this.renderTop()) }, 'Sight cones'),
        settingsButton(),
      ),
    );
  }

  private renderSide(): void {
    clear(this.side);
    const exp = this.exp;
    const party = h('section', { class: 'exp-party' }, h('h4', null, `Crew · med-gel ${exp.medgel}`));
    for (const c of exp.crew) {
      const card = h(
        'div',
        { class: `exp-crew${c.id === this.selected ? ' selected' : ''}`, onclick: () => this.select(c.id) },
        portraitImg(crewPortrait(c.id), 2, true),
        h(
          'div',
          { class: 'exp-crew-info' },
          h('b', null, c.name),
          hpBar({ hp: c.hp, shield: 0, faction: 'crew', stats: { maxHp: c.stats.maxHp, maxShield: 0 } }),
          beltChips(c.belt),
        ),
        h(
          'button',
          {
            class: 'small',
            title: 'Heal half of max HP',
            disabled: exp.medgel <= 0 || c.hp >= c.stats.maxHp || this.busy,
            onclick: (ev: Event) => {
              ev.stopPropagation();
              this.playback = useMedgel(exp, c.id);
              this.app.persist();
              this.renderSide();
            },
          },
          '+ gel',
        ),
      );
      party.append(card);
    }

    const objectives = h('section', { class: 'exp-objectives' }, h('h4', null, 'Objectives'));
    for (const def of this.contract.objectives) {
      const o = exp.objectives.find((x) => x.id === def.id)!;
      objectives.append(
        h(
          'div',
          { class: `objective${o.done ? ' done' : ''}${def.primary ? ' primary' : ''}` },
          h('span', { class: 'obj-mark' }, o.done ? '✓' : def.kind === 'hunt' ? '◆' : def.kind === 'rescue' ? '✚' : '▣'),
          h('div', null, h('b', null, def.label), h('small', null, `${def.primary ? 'Primary · ' : ''}${def.rewards.map((r) => rewardLabel(r, this.app.meta)).join(', ')}`)),
        ),
      );
    }
    const haul = h('section', { class: 'exp-haul' }, h('h4', null, 'Haul (lost if the crew falls)'));
    const patterns = exp.haul.patterns;
    const secured = exp.spoils?.patterns ?? [];
    haul.append(
      patterns.length
        ? h('div', { class: 'archive-skills' }, ...patterns.map((id) => h('span', { class: 'chip huntable' }, icon(id, 2), getSkill(id).name)))
        : h('p', { class: 'muted' }, 'No patterns siphoned yet.'),
      h('p', { class: 'muted' }, `XP so far: ${exp.killXp} from fights, plus objectives.`),
    );
    if (secured.length || exp.spoils?.xp) {
      haul.append(
        h(
          'div',
          null,
          h('h4', null, 'Spoils'),
          secured.length
            ? h('div', { class: 'archive-skills' }, ...[...new Set(secured)].map((id) => h('span', { class: 'chip' }, icon(id, 2), `${getSkill(id).name} trace ${Math.min(tracesHeld(exp, id), TRACES_PER_PATTERN)}/${TRACES_PER_PATTERN}`)))
            : null,
          exp.spoils?.xp ? h('p', { class: 'muted' }, `+${exp.spoils.xp} XP`) : null,
        ),
      );
    }
    const blocker = extractBlocker(exp);
    const primaryDone = this.contract.objectives.filter((d) => d.primary).every((d) => exp.objectives.find((o) => o.id === d.id)?.done);
    const extractBtn = h(
      'button',
      {
        class: 'primary',
        disabled: !!blocker || this.busy,
        title: blocker ?? 'Leave with the haul',
        onclick: () => {
          if (!primaryDone && !window.confirm('The primary objective is not done. Extract anyway? You keep side rewards and XP.')) return;
          extract(exp);
          this.app.finishExpedition();
        },
      },
      'Extract',
    );
    this.side.append(party, objectives, haul, h('div', { class: 'exp-extract' }, extractBtn, blocker ? h('small', null, blocker) : h('small', null, primaryDone ? 'Contract done. Explore on or leave.' : 'Primary objective still open.')));
  }

  private renderFoot(): void {
    clear(this.foot);
    const c = this.crew();
    const bar = h('div', { class: 'skills' });
    c.skills.forEach((id, i) => {
      const skill = getSkill(id);
      const selected = this.mode.kind === 'ambush' && this.mode.skillId === id;
      const btn = h(
        'button',
        { class: `skill slot-${skill.slot}${selected ? ' selected' : ''}`, onclick: () => this.pickAmbushSkill(id), title: `${skill.name}: ${skillMeta(skill)}` },
        icon(id, 3),
        h('span', { class: 'key' }, HOTKEYS[i] ?? ''),
      );
      bar.append(btn);
    });
    this.foot.append(
      h(
        'div',
        { class: 'action-bar explore' },
        h('div', { class: 'bar-unit crew' }, portraitImg(crewPortrait(c.id), 2, true), h('div', null, h('div', { class: 'bar-name' }, c.name), h('div', { class: 'muted' }, 'Leading'))),
        bar,
        h(
          'div',
          { class: 'bar-msg muted' },
          this.mode.kind === 'ambush' ? `Ambush with ${getSkill(this.mode.skillId).name}: click a target. Esc to cancel.` : 'Pick a skill to open a fight with an ambush.',
        ),
      ),
    );
  }

  // -------------------------------------------------------------------------
  // Messages
  // -------------------------------------------------------------------------

  /**
   * Show the contract's hints for a trigger (each once per save, unless hints are off in
   * Settings). Several at once queue up behind the box's button.
   */
  private hint(on: HintTrigger, mark?: number): void {
    const tutorial = this.contract.tutorial;
    if (!tutorial || !prefs.hints) return;
    tutorial.hints.forEach((hint, i) => {
      if (hint.on !== on || (hint.mark !== undefined && hint.mark !== mark)) return;
      const key = `${this.contract.id}:${i}`;
      if (this.app.hintSeen(key)) return;
      this.app.markHint(key);
      this.hintQueue.push(hint.text);
    });
    if (this.hintQueue.length > 0 && this.hintBox.classList.contains('hidden')) this.nextHint();
  }

  private nextHint(): void {
    const text = this.hintQueue.shift();
    clear(this.hintBox);
    if (text === undefined) {
      this.hintBox.classList.add('hidden');
      return;
    }
    const more = this.hintQueue.length;
    append(this.hintBox, [
      h('div', { class: 'hint-kicker' }, `Lesson · ${this.contract.tutorial?.lesson ?? ''}`),
      h('p', null, text),
      h('button', { class: 'small', onclick: () => this.nextHint() }, more > 0 ? `Next (${more} more)` : 'Got it'),
    ]);
    this.hintBox.classList.remove('hidden');
  }

  /** Queue story lines for the comms box. */
  private say(events: ExploreEvent[]): void {
    for (const e of events) if (e.type === 'story') this.commsQueue.push(e);
    if (!this.commsTimer && this.commsQueue.length > 0) this.nextLine();
  }

  private nextLine(): void {
    window.clearTimeout(this.commsTimer);
    this.commsTimer = 0;
    clear(this.comms);
    const e = this.commsQueue.shift();
    if (!e || this.disposed) {
      this.comms.classList.add('hidden');
      return;
    }
    const crew = e.crewId ? this.exp.crew.find((c) => c.id === e.crewId) : undefined;
    this.comms.className = `comms${crew ? ' crew' : ''}`;
    this.sound('comms');
    this.comms.append(
      portraitImg(speakerPortrait(e.speaker, crew?.id), 2),
      h('div', { class: 'comms-text' }, h('b', null, e.speaker), h('span', null, e.line)),
    );
    this.commsTimer = window.setTimeout(() => this.nextLine(), Math.max(4000, e.line.length * 60));
  }

  toast(text: string, kind: ToastKind, skillId?: SkillId, ms = 3500): void {
    const el = h('div', { class: `toast ${kind}` }, skillId ? icon(skillId, 2) : null, h('span', null, text));
    this.toasts.append(el);
    while (this.toasts.childElementCount > 4) this.toasts.firstElementChild?.remove();
    window.setTimeout(() => {
      el.classList.add('out');
      window.setTimeout(() => el.remove(), 400);
    }, ms);
  }

  private log(lines: string[]): void {
    for (const line of lines) {
      const cls = line.startsWith('  ') ? 'sub' : line.startsWith('—') ? 'round' : /siphon|pattern|rips/i.test(line) ? 'capture' : /ignite|electrif|detonat|steam|void|ledge|valve|vent/i.test(line) ? 'env' : '';
      this.logEl.append(h('div', { class: cls }, line));
    }
    while (this.logEl.childElementCount > 250) this.logEl.firstElementChild?.remove();
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }
}
