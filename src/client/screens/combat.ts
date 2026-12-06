import {
  activeUnit,
  affectedUnits,
  applyCommand,
  areaTiles,
  attackContext,
  bestCaptureOption,
  capturableSkills,
  capturePercent,
  connectedSurface,
  decide,
  finishCombat,
  getEnemy,
  getProp,
  getRoom,
  ROOM_INFO,
  getSkill,
  getStatus,
  getSurface,
  getUnit,
  hitChance,
  isHarmful,
  moveDestinations,
  movementRange,
  newSkillsOn,
  pathCost,
  pathTo,
  predictForcedMove,
  provokers,
  saveDC,
  saveFailChance,
  skillBlocker,
  survivesFall,
  targetBlocker,
  validateCommand,
  validTargets,
  vecEq,
  vecKey,
  type CombatEvent,
  type CombatState,
  type CombatUnit,
  type Command,
  type PathNode,
  type RunState,
  type SkillDef,
  type SkillId,
  type Vec,
} from '../../core';
import type { App, Screen } from '../app';
import { skillIcon } from '../art/icons';
import { spriteImg } from '../art/pixels';
import { unitSprite } from '../art/sprites';
import { THEMES } from '../art/terrain';
import { append, clear, h } from '../dom';
import { describeEvent, FACTION_NAME, skillMeta } from '../format';
import { Director } from '../render/director';
import { Effects } from '../render/fx';
import { ViewModel } from '../render/view';
import { WorldRenderer, type Markers, type Overlay } from '../render/world';

type Mode = { kind: 'move' } | { kind: 'skill'; skillId: SkillId };
type Line = [cls: string, text: string];

/** Pause between AI commands once the previous one has finished animating. */
const AI_PAUSE_MS = 280;
const MAX_AI_COMMANDS_PER_TURN = 40;
const HOTKEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
const SPEEDS = [1, 2, 4];
const SIPHON = 'siphon';

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const icon = (skillId: string, factor = 3) => spriteImg(skillIcon(skillId), factor, 'px icon');
const portrait = (u: CombatUnit, factor = 2) => spriteImg(unitSprite(u), factor, 'px portrait');

/**
 * Tactical combat. The rules state jumps ahead the moment a command is applied; the
 * Director then plays the resulting events back on the ViewModel, and the view snaps to
 * the rules once the show is over. Input waits for the show. Hostile turns (and the crew
 * in auto mode) come from core/combat/ai, one command at a time.
 */
export class CombatScreen implements Screen {
  el: HTMLElement;
  private readonly vm = new ViewModel();
  private readonly fx = new Effects();
  private readonly director: Director;
  private readonly world: WorldRenderer;
  private readonly stage = h('div', { class: 'stage' });
  private readonly top = h('header', { class: 'combat-top' });
  private readonly bar = h('footer', { class: 'action-bar' });
  private readonly inspector = h('section', { class: 'inspector' });
  private readonly logEl = h('div', { class: 'combat-log' });
  private readonly tooltip = h('div', { class: 'tooltip hidden' });
  private readonly toasts = h('div', { class: 'toasts' });
  private readonly popover = h('div', { class: 'popover hidden' });
  private readonly bannerLayer = h('div', { class: 'banner-layer hidden' });
  private mode: Mode = { kind: 'move' };
  private hover: Vec | null = null;
  private pinnedId: string | null = null;
  private peekId: string | null = null;
  private shownInspector = '';
  private auto = false;
  private speedIndex = 0;
  private aiDue: number | null = null;
  private aiCommands = 0;
  private aiTurnKey = '';
  private needsSync = false;
  private markers: Markers = { dataCores: new Map() };
  private cache: { range?: Map<string, PathNode>; dests?: Set<string>; targets?: Vec[] } = {};
  private frame = 0;
  private last = 0;
  private disposed = false;
  private readonly resize: ResizeObserver;
  private readonly onKey = (ev: KeyboardEvent) => this.handleKey(ev);

  constructor(
    private readonly app: App,
    private readonly run: RunState,
  ) {
    const now = performance.now();
    this.world = new WorldRenderer(this.state, THEMES[run.deck.faction], (hashString(run.roomId) ^ run.seed) >>> 0);
    this.director = new Director(this.vm, this.fx, { onEvent: (e) => this.onEvent(e) });
    this.vm.sync(this.state, now);
    this.refreshMarkers();

    this.stage.append(this.world.canvas);
    this.el = h(
      'div',
      { class: 'screen combat' },
      this.top,
      h('main', { class: 'stage-wrap' }, this.stage, this.toasts),
      h('aside', { class: 'combat-side' }, this.inspector, h('h4', { class: 'log-title' }, 'Combat log'), this.logEl),
      this.bar,
      this.tooltip,
      this.popover,
      this.bannerLayer,
    );

    const canvas = this.world.canvas;
    canvas.className = 'world';
    canvas.addEventListener('mousemove', (ev) => this.handleHover(ev));
    canvas.addEventListener('mouseleave', () => {
      this.hover = null;
      this.hideTooltip();
      this.renderInspector();
    });
    canvas.addEventListener('click', (ev) => this.handleClick(ev));
    canvas.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
      this.setMode({ kind: 'move' });
    });
    window.addEventListener('keydown', this.onKey);
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(this.stage);

    this.log(['Contact! Initiative rolled.']);
    this.announceHunt();
    this.renderUi();
    this.scheduleAi(now);
    this.frame = requestAnimationFrame(this.loop);
  }

  private get state(): CombatState {
    return this.run.combat!;
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.resize.disconnect();
    window.removeEventListener('keydown', this.onKey);
  }

  // -------------------------------------------------------------------------
  // Frame loop
  // -------------------------------------------------------------------------

  private loop = (now: number): void => {
    if (this.disposed) return;
    const dt = Math.min(64, this.last ? now - this.last : 16);
    this.last = now;
    this.director.update(now);
    this.fx.update(dt);
    if (!this.director.busy) {
      if (this.needsSync) {
        this.needsSync = false;
        this.vm.sync(this.state, now);
        this.afterSync(now);
      } else if (this.aiDue !== null && now >= this.aiDue) {
        this.aiDue = null;
        this.stepAi();
      }
    }
    this.world.draw(now, this.vm, this.fx, this.overlay(), this.markers);
    this.frame = requestAnimationFrame(this.loop);
  };

  /** Integer-scale the pixel canvas to the biggest size that fits the stage. */
  private fit(): void {
    const rect = this.stage.getBoundingClientRect();
    const c = this.world.canvas;
    const k = Math.max(1, Math.floor(Math.min(rect.width / c.width, rect.height / c.height)));
    c.style.width = `${c.width * k}px`;
    c.style.height = `${c.height * k}px`;
  }

  private get animating(): boolean {
    return this.director.busy || this.needsSync;
  }

  private afterSync(now: number): void {
    this.invalidate();
    this.refreshMarkers();
    this.renderUi();
    if (this.state.outcome !== 'ongoing') this.showBanner();
    else this.scheduleAi(now);
  }

  private invalidate(): void {
    this.cache = {};
  }

  private refreshMarkers(): void {
    const cores = new Map<string, number>();
    for (const u of this.state.units) {
      if (u.faction !== 'hostile' || u.state !== 'active') continue;
      if (newSkillsOn(this.state, u).length > 0) cores.set(u.id, capturePercent(u));
    }
    this.markers = { dataCores: cores };
  }

  // -------------------------------------------------------------------------
  // Turn control
  // -------------------------------------------------------------------------

  private actor(): CombatUnit | undefined {
    const unit = activeUnit(this.state);
    return unit && this.state.outcome === 'ongoing' ? unit : undefined;
  }

  private playerControls(): CombatUnit | undefined {
    const unit = this.actor();
    return unit && unit.faction === 'crew' && !this.auto ? unit : undefined;
  }

  /** The crew member whose controls are live right now (not while the show plays). */
  private liveUnit(): CombatUnit | undefined {
    return this.animating ? undefined : this.playerControls();
  }

  private dispatch(cmd: Command): boolean {
    const error = validateCommand(this.state, cmd);
    if (error) {
      this.toast(error, 'warn');
      return false;
    }
    const events = applyCommand(this.state, cmd);
    this.director.play(events, this.state);
    this.needsSync = true;
    this.mode = { kind: 'move' };
    this.closePopover();
    this.hideTooltip();
    this.invalidate();
    this.app.persist();
    this.renderUi();
    return true;
  }

  private scheduleAi(now: number): void {
    this.aiDue = this.actor() && !this.playerControls() ? now + AI_PAUSE_MS / this.director.speed : null;
  }

  private stepAi(): void {
    const unit = this.actor();
    if (!unit || this.playerControls()) return;
    const key = `${this.state.round}:${unit.id}`;
    if (this.aiTurnKey !== key) {
      this.aiTurnKey = key;
      this.aiCommands = 0;
    }
    const [next] = decide(this.state);
    const cmd: Command =
      !next || this.aiCommands++ > MAX_AI_COMMANDS_PER_TURN || validateCommand(this.state, next) !== null ? { type: 'endTurn', unitId: unit.id } : next;
    this.dispatch(cmd);
  }

  private onEvent(e: CombatEvent): void {
    const line = describeEvent(this.state, e);
    if (line) this.log([line]);
    if (e.type === 'siphoned' && e.isNew) this.toast(`New pattern captured: ${getSkill(e.skillId).name}`, 'capture', getSkill(e.skillId).id);
    if (e.type === 'surfaceReaction' && e.tiles.length >= 5) {
      const what = { ignite: 'Oil slick ignites', electrify: 'Coolant pool electrified', quench: 'Fire quenched', boil: 'Coolant boils off' }[e.reaction];
      this.toast(`${what}: ${e.tiles.length} tiles`, 'env');
    }
  }

  // -------------------------------------------------------------------------
  // Input
  // -------------------------------------------------------------------------

  private handleKey(ev: KeyboardEvent): void {
    if (ev.target instanceof HTMLInputElement) return;
    if (ev.key === ' ') {
      ev.preventDefault();
      this.director.skip();
      return;
    }
    if (ev.key === 'Escape') {
      if (!this.popover.classList.contains('hidden')) this.closePopover();
      else this.setMode({ kind: 'move' });
      return;
    }
    const unit = this.liveUnit();
    if (!unit) return;
    const key = ev.key.toLowerCase();
    if (key === 'e') this.dispatch({ type: 'endTurn', unitId: unit.id });
    else if (key === 'c') this.selectSkill(unit, SIPHON);
    else {
      const i = HOTKEYS.indexOf(key);
      const skillId = i >= 0 ? this.barSkills(unit)[i] : undefined;
      if (skillId) this.selectSkill(unit, skillId);
    }
  }

  /** Skill bar order: slotted, echo, universal (the siphon gets its own button). */
  private barSkills(unit: CombatUnit): SkillId[] {
    const slotted = unit.skills.filter((id) => getSkill(id).slot !== 'universal' && id !== unit.echo);
    const universal = unit.skills.filter((id) => getSkill(id).slot === 'universal' && id !== SIPHON);
    return [...slotted, ...(unit.echo ? [unit.echo] : []), ...universal];
  }

  private setMode(mode: Mode): void {
    this.mode = mode;
    this.invalidate();
    this.closePopover();
    this.renderBar();
  }

  private selectSkill(unit: CombatUnit, skillId: SkillId): void {
    const blocked = skillBlocker(this.state, unit, skillId);
    if (blocked) {
      this.toast(blocked, 'warn');
      return;
    }
    if (getSkill(skillId).targeting.kind === 'self') {
      this.dispatch({ type: 'useSkill', unitId: unit.id, skillId, target: unit.pos });
      return;
    }
    const same = this.mode.kind === 'skill' && this.mode.skillId === skillId;
    this.setMode(same ? { kind: 'move' } : { kind: 'skill', skillId });
    if (!same && skillId === SIPHON && this.cache.targets === undefined) {
      const targets = validTargets(this.state, unit, getSkill(SIPHON));
      if (targets.length === 0) this.toast('No wounded foe within 2 tiles. Wound one below 75% HP, then close in.', 'capture');
    }
  }

  private unitOn(tile: Vec): CombatUnit | undefined {
    return this.state.units.find((u) => u.state !== 'dead' && vecEq(u.pos, tile));
  }

  private handleClick(ev: MouseEvent): void {
    const tile = this.world.tileAt(ev.clientX, ev.clientY);
    if (!tile) return;
    const occupant = this.unitOn(tile);
    const unit = this.liveUnit();
    if (!unit) {
      this.pin(occupant?.id ?? null);
      return;
    }
    if (this.mode.kind === 'skill') {
      const skillId = this.mode.skillId;
      if (skillId === SIPHON && occupant && targetBlocker(this.state, unit, getSkill(SIPHON), tile) === null && capturableSkills(occupant).length > 1) {
        this.openSiphonPicker(unit, occupant);
        return;
      }
      this.dispatch({ type: 'useSkill', unitId: unit.id, skillId, target: tile });
    } else if (occupant) {
      this.pin(occupant.id === this.pinnedId ? null : occupant.id);
    } else if (!vecEq(tile, unit.pos)) {
      this.dispatch({ type: 'move', unitId: unit.id, to: tile });
    }
  }

  private pin(id: string | null): void {
    this.pinnedId = id;
    this.renderInspector();
  }

  private handleHover(ev: MouseEvent): void {
    const tile = this.world.tileAt(ev.clientX, ev.clientY);
    const changed = !this.hover || !tile || !vecEq(this.hover, tile);
    this.hover = tile;
    if (changed) this.renderInspector();
    const lines = tile ? this.tileLines(tile) : [];
    if (lines.length === 0) {
      this.hideTooltip();
      return;
    }
    clear(this.tooltip);
    for (const [cls, text] of lines) this.tooltip.append(h('div', { class: cls }, text));
    this.tooltip.classList.remove('hidden');
    const pad = 18;
    const w = this.tooltip.offsetWidth;
    const x = ev.clientX + pad + w > window.innerWidth ? ev.clientX - pad - w : ev.clientX + pad;
    this.tooltip.style.left = `${x}px`;
    this.tooltip.style.top = `${ev.clientY + 14}px`;
  }

  private hideTooltip(): void {
    this.tooltip.classList.add('hidden');
  }

  // -------------------------------------------------------------------------
  // Overlay and tile tooltips
  // -------------------------------------------------------------------------

  private range(unit: CombatUnit): Map<string, PathNode> {
    return (this.cache.range ??= movementRange(this.state, unit));
  }

  private dests(unit: CombatUnit): Set<string> {
    return (this.cache.dests ??= new Set(moveDestinations(this.state, unit).map(vecKey)));
  }

  private overlay(): Overlay {
    const o: Overlay = { hover: this.hover, selectedId: this.pinnedId };
    const unit = this.liveUnit();
    if (!unit) return o;
    if (this.mode.kind === 'move') {
      o.reachable = this.dests(unit);
      if (this.hover && o.reachable.has(vecKey(this.hover))) {
        const path = pathTo(this.range(unit), this.hover) ?? [];
        o.path = path;
        o.pathWarn = provokers(this.state, unit, path).length > 0 || path.some((p) => this.hazardAt(p) !== null);
      }
      return o;
    }
    const skill = getSkill(this.mode.skillId);
    o.targets = this.cache.targets ??= validTargets(this.state, unit, skill);
    o.targetKind = skill.id === SIPHON ? 'capture' : isHarmful(skill) ? 'harm' : 'help';
    if (this.hover && targetBlocker(this.state, unit, skill, this.hover) === null) o.area = areaTiles(this.state, skill, this.hover, unit.pos);
    return o;
  }

  private hazardAt(p: Vec): string | null {
    const s = this.state.map.surfaces[vecKey(p)];
    if (!s) return null;
    const def = getSurface(s.surface);
    return def.applies || def.flammable ? def.name : null;
  }

  private tileLines(tile: Vec): Line[] {
    const state = this.state;
    const lines: Line[] = [];
    const occupant = this.unitOn(tile);
    const prop = state.map.props[vecKey(tile)];
    const surface = state.map.surfaces[vecKey(tile)];
    const unit = this.liveUnit();

    if (unit && this.mode.kind === 'skill') {
      lines.push(...this.skillLines(unit, getSkill(this.mode.skillId), tile));
    } else if (unit && !occupant) {
      const path = this.dests(unit).has(vecKey(tile)) ? pathTo(this.range(unit), tile) : null;
      if (path) {
        lines.push(['head', `Move ${pathCost(unit.pos, path)} / ${unit.economy.movement}`]);
        const threats = provokers(state, unit, path);
        if (threats.length) lines.push(['bad', `Provokes: ${threats.map((t) => t.name).join(', ')}`]);
        const hazards = [...new Set(path.map((p) => this.hazardAt(p)).filter((x): x is string => x !== null))];
        if (hazards.length) lines.push(['warn', `Crosses ${hazards.join(', ')}`]);
      }
    }
    if (occupant && !(unit && this.mode.kind === 'skill')) {
      lines.push(['head', `${occupant.name}  ${occupant.hp}/${occupant.stats.maxHp} HP${occupant.shield ? ` · ${occupant.shield} SH` : ''}`]);
      const fresh = occupant.faction === 'hostile' ? newSkillsOn(state, occupant) : [];
      if (fresh.length) {
        const pct = capturePercent(occupant);
        lines.push(['capture', `◆ Uncaptured: ${fresh.map((id) => getSkill(id).name).join(', ')}`]);
        lines.push(['capture', pct > 0 ? `Siphon now: ${pct}%` : 'Wound below 75% HP to siphon']);
      }
    }
    if (prop) {
      const def = getProp(prop.prop);
      const hp = prop.hp === null ? (def.interaction ? (prop.used ? 'spent' : def.interaction.verb) : 'indestructible') : `${prop.hp} HP`;
      lines.push(['prop', `${def.name} (${hp})`], ['sub', def.description]);
    }
    if (surface) {
      const def = getSurface(surface.surface);
      lines.push(['surface', `${def.name}${surface.turnsLeft !== null ? ` (${surface.turnsLeft})` : ''}: ${def.description}`]);
    }
    return lines;
  }

  /** What a skill would do at a tile, using only the shared rule queries. */
  private skillLines(unit: CombatUnit, skill: SkillDef, tile: Vec): Line[] {
    const state = this.state;
    const lines: Line[] = [['head', skill.name]];
    const blocked = targetBlocker(state, unit, skill, tile);
    if (blocked) return [...lines, ['bad', blocked]];

    if (skill.id === SIPHON) {
      const target = this.unitOn(tile)!;
      const pct = capturePercent(target);
      const mods: string[] = [];
      if (target.statuses.some((s) => s.id === 'stunned' || s.id === 'rooted')) mods.push('held +25%');
      if (target.tier === 'elite') mods.push('elite −15%');
      if (target.tier === 'boss') mods.push('boss −25%');
      lines.push(['capture', `Capture ${pct}%${mods.length ? ` (${mods.join(', ')})` : ''}`]);
      const fresh = newSkillsOn(state, target);
      const best = bestCaptureOption(state, target);
      if (fresh.length) lines.push(['capture', `New: ${fresh.map((id) => getSkill(id).name).join(', ')}`]);
      else lines.push(['sub', 'Nothing new: you would only gain an echo.']);
      if (best && capturableSkills(target).length > 1) lines.push(['sub', 'Click to choose which pattern to take.']);
      lines.push(['sub', 'Success kills the target. Failure: 1d6 psionic backlash.']);
      return lines;
    }
    if (skill.effects.some((e) => e.type === 'interact')) {
      const prop = state.map.props[vecKey(tile)];
      if (prop) lines.push(['prop', `${getProp(prop.prop).interaction?.verb}: ${getProp(prop.prop).description}`]);
      return lines;
    }

    const area = areaTiles(state, skill, tile, unit.pos);
    const forced = skill.effects.find((e) => e.type === 'push' || e.type === 'pull');
    const origin = skill.targeting.area?.shape === 'circle' && skill.targeting.kind !== 'self' ? tile : unit.pos;
    for (const target of affectedUnits(state, unit, skill, tile, unit.pos)) {
      if (skill.resolution.kind === 'attack') {
        const ctx = attackContext(state, unit, target, skill);
        lines.push(['', `${target.name}: ${Math.round(hitChance(ctx) * 100)}% to hit${ctx.notes.length ? ` (${ctx.notes.join(', ')})` : ''}`]);
      } else if (skill.resolution.kind === 'save') {
        lines.push(['', `${target.name}: ${Math.round(saveFailChance(unit, target, skill) * 100)}% fails ${skill.resolution.save} (DC ${saveDC(unit, skill)})`]);
      } else lines.push(['', `${target.name}: affected`]);
      if (forced && (forced.type === 'push' || forced.type === 'pull')) {
        const p = predictForcedMove(state, target, origin, forced.distance, forced.type);
        if (p.falls) lines.push(['env', survivesFall(target) ? '  → over the edge (catches the ledge)' : '  → INTO THE VOID']);
        else if (p.blocked) lines.push(['env', '  → slams into an obstacle']);
        else {
          const hazard = this.hazardAt(p.pos);
          if (hazard) lines.push(['env', `  → lands in ${hazard}`]);
        }
      }
    }

    const damage = skill.effects.find((e) => e.type === 'damage');
    const damageType = damage?.type === 'damage' ? damage.damageType : null;
    if (damageType) {
      for (const p of area) {
        const prop = state.map.props[vecKey(p)];
        if (!prop || prop.hp === null) continue;
        const def = getProp(prop.prop);
        if (def.volatile?.includes(damageType)) lines.push(['env', `${def.name}: DETONATES (${damageType})`]);
        else if (skill.targeting.area || vecEq(p, tile)) lines.push(['env', `${def.name}: ${prop.hp} HP`]);
      }
      const touches = (pred: (id: string) => boolean) => connectedSurface(state.map, area, pred).length;
      if (damageType === 'thermal') {
        const oil = touches((id) => getSurface(id).flammable === true);
        if (oil) lines.push(['env', `Ignites ${oil} tiles of oil`]);
        const cool = touches((id) => id === 'coolant');
        if (cool) lines.push(['env', `Boils ${cool} tiles of coolant into steam`]);
      }
      if (damageType === 'energy') {
        const pool = touches((id) => getSurface(id).conductive === true);
        if (pool) lines.push(['env', `Electrifies ${pool} tiles of coolant`]);
      }
    }
    return lines;
  }

  // -------------------------------------------------------------------------
  // Siphon picker
  // -------------------------------------------------------------------------

  private openSiphonPicker(caster: CombatUnit, target: CombatUnit): void {
    const fresh = new Set(newSkillsOn(this.state, target));
    const best = bestCaptureOption(this.state, target);
    clear(this.popover);
    this.popover.append(
      h('div', { class: 'pop-title' }, h('span', null, `Siphon ${target.name}`), h('span', { class: 'chance' }, `${capturePercent(target)}%`)),
      h('div', { class: 'pop-sub' }, 'Choose the pattern to rip out'),
    );
    const rank = (id: SkillId) => (id === best ? 0 : fresh.has(id) ? 1 : 2);
    for (const id of [...capturableSkills(target)].sort((a, b) => rank(a) - rank(b))) {
      const skill = getSkill(id);
      this.popover.append(
        h(
          'button',
          {
            class: `pick${fresh.has(id) ? ' new' : ''}${id === best ? ' best' : ''}`,
            onclick: () => this.dispatch({ type: 'useSkill', unitId: caster.id, skillId: SIPHON, target: target.pos, option: id }),
          },
          icon(id, 2),
          h('span', { class: 'pick-name' }, skill.name, h('small', null, skillMeta(skill))),
          fresh.has(id) ? h('span', { class: 'badge new' }, 'NEW') : h('span', { class: 'badge known' }, 'known'),
        ),
      );
    }
    this.popover.append(h('button', { class: 'small ghost', onclick: () => this.closePopover() }, 'Cancel (Esc)'));
    this.popover.classList.remove('hidden');
    const at = this.world.tileToClient(target.pos);
    const w = this.popover.offsetWidth;
    const hgt = this.popover.offsetHeight;
    this.popover.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, at.x - w / 2))}px`;
    this.popover.style.top = `${Math.max(8, at.y - hgt - 12)}px`;
    this.hideTooltip();
  }

  private closePopover(): void {
    this.popover.classList.add('hidden');
  }

  // -------------------------------------------------------------------------
  // DOM panels
  // -------------------------------------------------------------------------

  private renderUi(): void {
    this.renderTop();
    this.renderBar();
    this.renderInspector(true);
  }

  private renderTop(): void {
    const state = this.state;
    const actor = this.actor();
    const room = getRoom(this.run.deck, this.run.roomId);
    clear(this.top);
    const strip = h('div', { class: 'initiative' });
    for (const id of state.order) {
      const u = getUnit(state, id);
      const frac = Math.max(0, u.hp / u.stats.maxHp);
      const el = h(
        'div',
        { class: `init ${u.faction} ${u.state}${actor?.id === u.id ? ' active' : ''}${this.markers.dataCores.has(u.id) ? ' core' : ''}` },
        portrait(u, 2),
        h('div', { class: 'init-hp' }, h('div', { style: { width: `${frac * 100}%` } })),
      );
      el.addEventListener('mouseenter', () => {
        this.peekId = u.id;
        this.renderInspector();
      });
      el.addEventListener('mouseleave', () => {
        this.peekId = null;
        this.renderInspector();
      });
      el.addEventListener('click', () => this.pin(u.id === this.pinnedId ? null : u.id));
      strip.append(el);
    }
    const speed = SPEEDS[this.speedIndex]!;
    this.top.append(
      h('div', { class: 'where' }, h('span', { class: 'room-kind' }, ROOM_INFO[room.kind].name), h('span', { class: 'muted' }, `${FACTION_NAME[this.run.deck.faction]} · Round ${state.round}`)),
      strip,
      h(
        'div',
        { class: 'top-controls' },
        h('button', { class: 'small', title: 'Animation speed', onclick: () => this.cycleSpeed() }, `▶ ${speed}×`),
        h(
          'button',
          {
            class: `small${this.auto ? ' on' : ''}`,
            title: 'Let the AI fight for the crew',
            onclick: () => {
              this.auto = !this.auto;
              this.setMode({ kind: 'move' });
              this.renderUi();
              this.scheduleAi(performance.now());
            },
          },
          this.auto ? 'Auto: on' : 'Auto: off',
        ),
      ),
    );
  }

  private cycleSpeed(): void {
    this.speedIndex = (this.speedIndex + 1) % SPEEDS.length;
    this.director.speed = SPEEDS[this.speedIndex]!;
    this.renderTop();
  }

  private renderBar(): void {
    clear(this.bar);
    const actor = this.actor();
    const player = this.playerControls();
    if (!actor) {
      this.bar.append(h('div', { class: 'bar-msg' }, this.state.outcome === 'victory' ? 'Room clear.' : 'The crew has fallen.'));
      return;
    }
    if (!player) {
      this.bar.append(
        h('div', { class: `bar-unit ${actor.faction}` }, portrait(actor, 3), h('div', null, h('div', { class: 'bar-name' }, actor.name), h('div', { class: 'muted' }, this.auto && actor.faction === 'crew' ? 'Auto-battle' : 'Acting…'))),
        h('div', { class: 'bar-msg muted' }, 'Space skips animations.'),
      );
      return;
    }
    const locked = this.animating;
    this.bar.classList.toggle('locked', locked);
    const e = player.economy;
    this.bar.append(
      h(
        'div',
        { class: 'bar-unit crew' },
        portrait(player, 3),
        h(
          'div',
          null,
          h('div', { class: 'bar-name' }, player.name),
          hpBar(player),
          h(
            'div',
            { class: 'economy' },
            h('span', { class: `pip action${e.action ? ' on' : ''}`, title: 'Action' }, 'A'),
            h('span', { class: `pip bonus${e.bonus ? ' on' : ''}`, title: 'Bonus action' }, 'B'),
            h('span', { class: `pip reaction${e.reaction ? ' on' : ''}`, title: 'Reaction' }, 'R'),
            h('span', { class: 'move' }, `${e.movement} mv`),
          ),
        ),
      ),
    );

    const skills = h('div', { class: 'skills' });
    this.barSkills(player).forEach((id, i) => {
      const skill = getSkill(id);
      const blocked = skillBlocker(this.state, player, id);
      const cd = player.cooldowns[id] ?? 0;
      const selected = this.mode.kind === 'skill' && this.mode.skillId === id;
      const btn = h(
        'button',
        {
          class: `skill slot-${skill.slot}${selected ? ' selected' : ''}${id === player.echo ? ' echo' : ''}${skill.slot === 'universal' ? ' minor' : ''}`,
          disabled: !!blocked || locked,
          onclick: () => this.selectSkill(player, id),
        },
        icon(id, skill.slot === 'universal' ? 2 : 3),
        h('span', { class: 'key' }, HOTKEYS[i] ?? ''),
        cd > 0 ? h('span', { class: 'cd' }, String(cd)) : null,
        h('span', { class: `cost ${skill.cost}` }),
        id === player.echo ? h('span', { class: 'echo-tag' }, 'ECHO') : null,
      );
      this.skillTip(btn, skill, blocked);
      skills.append(btn);
    });
    this.bar.append(skills);

    // The siphon: the heart of progression, so it gets the big button.
    const siphon = getSkill(SIPHON);
    const siphonBlocked = skillBlocker(this.state, player, SIPHON);
    const reach = validTargets(this.state, player, siphon).map((p) => this.unitOn(p)).filter((u): u is CombatUnit => u !== undefined);
    const bestReach = reach.reduce((m, u) => Math.max(m, newSkillsOn(this.state, u).length > 0 ? capturePercent(u) : 0), 0);
    const anyNew = reach.some((u) => newSkillsOn(this.state, u).length > 0);
    const cores = [...this.markers.dataCores.values()];
    const status = reach.length > 0 ? (anyNew ? `${bestReach}% in reach` : 'echo only') : cores.length === 0 ? 'nothing new here' : cores.some((p) => p > 0) ? 'close in (2 tiles)' : 'wound a ◆ foe';
    const siphonBtn = h(
      'button',
      {
        class: `siphon-btn${anyNew && bestReach >= 50 ? ' ready' : ''}${this.mode.kind === 'skill' && this.mode.skillId === SIPHON ? ' selected' : ''}`,
        disabled: !!siphonBlocked || locked,
        onclick: () => this.selectSkill(player, SIPHON),
      },
      icon(SIPHON, 3),
      h('span', { class: 'siphon-label' }, h('b', null, 'SIPHON'), h('small', null, status)),
      h('span', { class: 'key' }, 'C'),
    );
    this.skillTip(siphonBtn, siphon, siphonBlocked);
    this.bar.append(
      siphonBtn,
      h('button', { class: 'end-turn', disabled: locked, onclick: () => this.dispatch({ type: 'endTurn', unitId: player.id }) }, 'End turn', h('span', { class: 'key' }, 'E')),
    );
  }

  private skillTip(el: HTMLElement, skill: SkillDef, blocked: string | null): void {
    el.addEventListener('mouseenter', () => {
      clear(this.tooltip);
      append(this.tooltip, [
        h('div', { class: 'head' }, skill.name),
        h('div', { class: 'sub' }, `${skill.slot} · ${skill.discipline} · ${skillMeta(skill)}`),
        h('div', null, skill.description),
        blocked ? h('div', { class: 'bad' }, blocked) : null,
      ]);
      this.tooltip.classList.remove('hidden');
      const r = el.getBoundingClientRect();
      const w = this.tooltip.offsetWidth;
      this.tooltip.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
      this.tooltip.style.top = `${r.top - this.tooltip.offsetHeight - 8}px`;
    });
    el.addEventListener('mouseleave', () => this.hideTooltip());
  }

  /** Inspector: hovered unit, else portrait-peeked, else pinned, else the active unit. */
  private renderInspector(force = false): void {
    const state = this.state;
    const hovered = this.hover ? this.unitOn(this.hover) : undefined;
    const id = hovered?.id ?? this.peekId ?? this.pinnedId ?? this.actor()?.id ?? null;
    const key = `${id}`;
    if (!force && key === this.shownInspector) return;
    this.shownInspector = key;
    clear(this.inspector);
    if (!id) return;
    const u = getUnit(state, id);
    const tier = u.tier === 'crew' ? 'Crew' : u.tier === 'standard' ? 'Hostile' : u.tier === 'elite' ? 'Elite hostile' : 'Boss';
    const fresh = new Set(u.faction === 'hostile' ? newSkillsOn(state, u) : []);
    const known = new Set([...state.archive, ...state.siphoned.map((s) => s.skillId)]);
    append(this.inspector, [
      h(
        'div',
        { class: `insp-head ${u.faction}` },
        portrait(u, 3),
        h('div', null, h('div', { class: 'insp-name' }, u.name), h('div', { class: 'muted' }, u.faction === 'hostile' ? `${tier} · ${getEnemy(u.sourceId).name}` : tier), hpBar(u)),
      ),
      h(
        'div',
        { class: 'insp-stats' },
        stat('DEF', u.stats.defense),
        stat('SPD', u.stats.speed),
        stat('ACC', `+${u.stats.accuracy}`),
        stat('PWR', `+${u.stats.power}`),
      ),
      u.statuses.length
        ? h('div', { class: 'insp-statuses' }, ...u.statuses.map((s) => h('span', { class: `chip ${getStatus(s.id).kind}`, title: getStatus(s.id).description }, `${getStatus(s.id).name} ${s.turnsLeft}`)))
        : null,
    ]);
    if (u.faction === 'hostile') {
      const capturable = capturableSkills(u);
      if (capturable.length) {
        const pct = capturePercent(u);
        this.inspector.append(
          h(
            'div',
            { class: `insp-capture${fresh.size ? ' hot' : ''}` },
            h('b', null, fresh.size ? `◆ ${fresh.size} uncaptured pattern${fresh.size > 1 ? 's' : ''}` : 'Patterns already archived'),
            h('span', null, pct > 0 ? `Siphon chance ${pct}%` : `Wound below 75% HP to siphon (now ${Math.round((100 * u.hp) / u.stats.maxHp)}%)`),
          ),
        );
      }
    }
    const list = h('div', { class: 'insp-skills' });
    for (const sid of u.skills) {
      const skill = getSkill(sid);
      if (skill.slot === 'universal') continue;
      list.append(
        h(
          'div',
          { class: 'insp-skill' },
          icon(sid, 2),
          h('span', { class: 'insp-skill-name' }, skill.name, h('small', null, skillMeta(skill))),
          sid === u.echo
            ? h('span', { class: 'badge echo' }, 'ECHO')
            : fresh.has(sid)
              ? h('span', { class: 'badge new' }, 'NEW')
              : u.faction === 'hostile' && skill.capturable && known.has(sid)
                ? h('span', { class: 'badge known' }, 'known')
                : null,
        ),
      );
    }
    this.inspector.append(list);
  }

  private announceHunt(): void {
    const seen = new Map<SkillId, string>();
    for (const u of this.state.units) {
      if (u.faction !== 'hostile') continue;
      for (const id of newSkillsOn(this.state, u)) if (!seen.has(id)) seen.set(id, getEnemy(u.sourceId).name);
    }
    if (seen.size === 0) return;
    const list = [...seen].map(([id, from]) => `${getSkill(id).name} (${from})`).join(', ');
    this.toast(`Uncaptured patterns detected: ${list}. Wound the ◆ carriers, then siphon (C).`, 'capture', undefined, 9000);
  }

  private toast(text: string, kind: 'warn' | 'capture' | 'env', skillId?: SkillId, ms = 3500): void {
    const el = h('div', { class: `toast ${kind}` }, skillId ? icon(skillId, 2) : null, h('span', null, text));
    this.toasts.append(el);
    while (this.toasts.childElementCount > 4) this.toasts.firstElementChild?.remove();
    window.setTimeout(() => {
      el.classList.add('out');
      window.setTimeout(() => el.remove(), 400);
    }, ms);
  }

  private showBanner(): void {
    const state = this.state;
    const won = state.outcome === 'victory';
    const captures = state.siphoned.map((s) => {
      const by = state.units.find((u) => u.id === s.by);
      return h(
        'div',
        { class: `capture-row${s.isNew ? ' new' : ''}` },
        icon(s.skillId, 3),
        h('div', null, h('b', null, getSkill(s.skillId).name), h('small', null, `${by?.name ?? 'Crew'} ripped it from a ${getEnemy(s.templateId).name}`)),
        s.isNew ? h('span', { class: 'badge new' }, 'NEW') : h('span', { class: 'badge known' }, 'echo'),
      );
    });
    const fresh = state.siphoned.filter((s) => s.isNew).length;
    clear(this.bannerLayer);
    this.bannerLayer.append(
      h(
        'div',
        { class: `banner ${state.outcome}` },
        h('div', { class: 'banner-kicker' }, won ? 'Room secured' : 'Signal lost'),
        h('h2', null, won ? 'Victory' : 'The crew has fallen'),
        captures.length ? h('div', { class: 'captures' }, ...captures) : h('p', { class: 'muted' }, won ? 'No patterns siphoned this fight.' : ''),
        won && fresh > 0 ? h('p', { class: 'muted' }, `${fresh} new pattern${fresh > 1 ? 's' : ''} imprinted. Extract alive to archive them for every future run.`) : null,
        !won ? h('p', { class: 'muted' }, 'Everything captured this run is lost.') : null,
        h(
          'button',
          {
            class: 'primary',
            onclick: () => {
              finishCombat(this.run);
              this.app.refresh();
            },
          },
          'Continue',
        ),
      ),
    );
    this.bannerLayer.classList.remove('hidden');
  }

  private log(lines: string[]): void {
    for (const line of lines) {
      const cls = line.startsWith('  ') ? 'sub' : line.startsWith('—') ? 'round' : /siphon|imprint|pattern/i.test(line) ? 'capture' : /ignite|electrif|detonat|steam|void|ledge|valve|vent/i.test(line) ? 'env' : '';
      this.logEl.append(h('div', { class: cls }, line));
    }
    while (this.logEl.childElementCount > 250) this.logEl.firstElementChild?.remove();
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }
}

function hpBar(u: CombatUnit): HTMLElement {
  const hp = Math.max(0, Math.min(100, (100 * u.hp) / u.stats.maxHp));
  const sh = u.stats.maxShield > 0 ? Math.max(0, Math.min(100, (100 * u.shield) / u.stats.maxShield)) : 0;
  return h(
    'div',
    { class: `hpbar ${u.faction}` },
    h('div', { class: 'hp', style: { width: `${hp}%` } }),
    u.faction === 'hostile' ? h('div', { class: 'tick', title: 'Below this line the siphon can be attempted' }) : null,
    u.stats.maxShield > 0 ? h('div', { class: 'sh', style: { width: `${sh}%` } }) : null,
    h('span', null, `${u.hp}/${u.stats.maxHp}${u.stats.maxShield > 0 ? ` · ${u.shield} sh` : ''}`),
  );
}

function stat(label: string, value: string | number): HTMLElement {
  return h('div', { class: 'stat' }, h('small', null, label), h('b', null, String(value)));
}
