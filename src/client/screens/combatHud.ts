import {
  activeUnit,
  affectedUnits,
  applyCommand,
  areaTiles,
  attackContext,
  damageBonuses,
  bonusLabel,
  interruptsCast,
  capturableSkills,
  castTiles,
  connectedSurface,
  decide,
  getArtifact,
  getEnemy,
  getProp,
  getSkill,
  getStatus,
  getSurface,
  getUnit,
  grazeChance,
  grazeDamage,
  hitChance,
  isHarmful,
  moveDestinations,
  movementRange,
  newSkillsOn,
  huntSkill,
  wantedSkills,
  pathCost,
  pathTo,
  predictForcedMove,
  provokers,
  saveDC,
  saveFailChance,
  siphonBlocker,
  siphonConditions,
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
  type SkillDef,
  type SkillId,
  type Vec,
  type FightRule,
  markedTiles,
  comboOn,
  roundsUntil,
} from '../../core';
import { skillIcon } from '../art/icons';
import { audio } from '../audio/engine';
import { music } from '../audio/music';
import { spriteImg } from '../art/pixels';
import { portraitImg, unitPortrait } from '../art/portraits';
import { unitSprite } from '../art/sprites';
import { append, clear, h } from '../dom';
import { describeEvent, skillMeta } from '../format';
import type { Director } from '../render/director';
import type { ViewModel } from '../render/view';
import type { Markers, Overlay, WorldRenderer } from '../render/world';

type Mode = { kind: 'move' } | { kind: 'skill'; skillId: SkillId };
export type Line = [cls: string, text: string];
export type ToastKind = 'warn' | 'capture' | 'env' | 'info';

/** Pause between AI commands once the previous one has finished animating. */
const AI_PAUSE_MS = 280;
const MAX_AI_COMMANDS_PER_TURN = 40;
const HOTKEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
const SPEEDS = [1, 2, 4];
const SIPHON = 'siphon';

export const icon = (skillId: string, factor = 3) => spriteImg(skillIcon(skillId), factor, 'px icon');

/** A crew member's belt: one chip per item kind with its charges. */
export function beltChips(belt: Record<SkillId, number> | undefined): HTMLElement {
  const packed = Object.entries(belt ?? {}).filter(([, n]) => n > 0);
  if (packed.length === 0) return h('div', { class: 'belt empty' }, 'belt empty');
  return h(
    'div',
    { class: 'belt' },
    ...packed.map(([id, n]) => h('span', { class: 'belt-chip', title: `${getSkill(id).name}: ${getSkill(id).description}` }, icon(id, 2), `×${n}`)),
  );
}
const portrait = (u: CombatUnit, factor = 2) => spriteImg(unitSprite(u), factor, 'px portrait');
/** A face: crew by who they are, hostiles by template (named foes by their name). */
const face = (u: CombatUnit, factor = 2, head = true) => portraitImg(unitPortrait(u), factor, head, 'px face');

/** What the combat HUD needs from the screen that hosts it. */
export interface CombatHost {
  readonly world: WorldRenderer;
  readonly director: Director;
  readonly vm: ViewModel;
  readonly tooltip: HTMLElement;
  readonly popover: HTMLElement;
  readonly bannerLayer: HTMLElement;
  /** Hostiles the contract wants siphoned (unit ids). */
  hunted(): Set<string>;
  persist(): void;
  toast(text: string, kind: ToastKind, skillId?: SkillId, ms?: number): void;
  log(lines: string[]): void;
  /** Pan the camera to a tile. */
  focus(p: Vec): void;
  /** A contract hint may fire on this. */
  hint(on: 'windup' | 'hunt' | 'prop'): void;
  /** The fight is over and the player dismissed the banner. */
  finish(): void;
}

/**
 * Tactical combat on the site map. The rules state jumps ahead the moment a command is
 * applied; the Director plays the events back on the ViewModel, and the view snaps to
 * the rules once the show is over. Input waits for the show. Hostile turns (and the crew
 * on auto) come from core/combat/ai, one command at a time.
 */
export class CombatHud {
  readonly top = h('header', { class: 'hud-top' });
  readonly bar = h('footer', { class: 'action-bar' });
  readonly inspector = h('section', { class: 'inspector' });
  private mode: Mode = { kind: 'move' };
  private hoverTile: Vec | null = null;
  private pinnedId: string | null = null;
  private peekId: string | null = null;
  private shownInspector = '';
  private auto = false;
  private speedIndex = 0;
  private aiDue: number | null = null;
  private aiCommands = 0;
  private aiTurnKey = '';
  private needsSync = false;
  private ended = false;
  private lastActive: string | null = null;
  private cache: { range?: Map<string, PathNode>; dests?: Set<string>; targets?: Vec[]; markers?: Markers; telegraphs?: Vec[] } = {};

  constructor(
    private readonly host: CombatHost,
    private readonly getState: () => CombatState,
    opening: CombatEvent[],
  ) {
    const now = performance.now();
    if (opening.length > 0) {
      this.host.director.play(opening, this.state);
      this.needsSync = true;
    } else {
      this.host.vm.sync(this.state, now);
    }
    this.announceHunt();
    this.renderUi();
    this.scheduleAi(now);
  }

  private get state(): CombatState {
    return this.getState();
  }

  // -------------------------------------------------------------------------
  // Frame hooks
  // -------------------------------------------------------------------------

  /** Call every frame while the director is idle. */
  tick(now: number): void {
    if (this.needsSync) {
      this.needsSync = false;
      this.host.vm.sync(this.state, now);
      this.afterSync(now);
    } else if (this.aiDue !== null && now >= this.aiDue) {
      this.aiDue = null;
      this.stepAi();
    }
  }

  private get animating(): boolean {
    return this.host.director.busy || this.needsSync;
  }

  private afterSync(now: number): void {
    this.invalidate();
    this.renderUi();
    const actor = this.actor();
    if (actor && actor.id !== this.lastActive) {
      this.lastActive = actor.id;
      this.host.focus(actor.pos);
    }
    if (this.state.outcome !== 'ongoing') this.showBanner();
    else this.scheduleAi(now);
  }

  private invalidate(): void {
    this.cache = {};
  }

  markers(): Markers {
    if (this.cache.markers) return this.cache.markers;
    const cores = new Map<string, 'ready' | 'carrier'>();
    for (const u of this.state.units) {
      if (u.faction !== 'hostile' || u.state !== 'active') continue;
      if (wantedSkills(this.state, u).length > 0) cores.set(u.id, siphonBlocker(u) === null ? 'ready' : 'carrier');
    }
    const hunts = new Set([...this.host.hunted()].filter((id) => this.state.units.some((u) => u.id === id && u.state === 'active')));
    return (this.cache.markers = { cores, hunts });
  }

  /** Tiles hit by every wind-up in progress (including allies' siphon channels: no). */
  telegraphs(): Vec[] {
    if (this.cache.telegraphs) return this.cache.telegraphs;
    const out: Vec[] = [];
    for (const u of this.state.units) {
      if (!u.casting || u.casting.skillId === SIPHON || u.state !== 'active') continue;
      out.push(...castTiles(this.state, u));
    }
    // Set-piece rules: debris and floods mark their tiles a round or more ahead.
    for (const m of markedTiles(this.state)) out.push(...m.tiles);
    return (this.cache.telegraphs = out);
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
    // Summons run their own protocols: the AI plays them even on the crew's side.
    return unit && unit.faction === 'crew' && !unit.summon && !this.auto ? unit : undefined;
  }

  /** The crew member whose controls are live right now (not while the show plays). */
  private liveUnit(): CombatUnit | undefined {
    return this.animating ? undefined : this.playerControls();
  }

  private dispatch(cmd: Command): boolean {
    const error = validateCommand(this.state, cmd);
    if (error) {
      this.host.toast(error, 'warn');
      audio.play('error');
      return false;
    }
    const events = applyCommand(this.state, cmd);
    this.host.director.play(events, this.state);
    this.needsSync = true;
    this.mode = { kind: 'move' };
    this.closePopover();
    this.hideTooltip();
    this.invalidate();
    this.host.persist();
    this.renderUi();
    if (cmd.type === 'useSkill' && getSkill(cmd.skillId).effects.some((e) => e.type === 'interact')) this.host.hint('prop');
    return true;
  }

  private scheduleAi(now: number): void {
    this.aiDue = this.actor() && !this.playerControls() ? now + AI_PAUSE_MS / this.host.director.speed : null;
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

  /** Director hook: an event's moment has come. */
  onEvent(e: CombatEvent): void {
    const line = describeEvent(this.state, e);
    if (line) this.host.log([line]);
    if (e.type === 'siphoned' && e.isNew) this.host.toast(`New pattern captured: ${getSkill(e.skillId).name}. Extract to keep it.`, 'capture', e.skillId, 5000);
    if (e.type === 'windup') {
      const u = this.state.units.find((x) => x.id === e.unitId);
      if (u?.faction === 'hostile' && e.skillId !== SIPHON) {
        this.host.toast(`${u.name} winds up ${getSkill(e.skillId).name}: get out of the red, or interrupt it.`, 'warn', e.skillId, 5000);
        this.host.hint('windup');
      }
    }
    if (e.type === 'interrupted') this.host.toast(`Interrupted: ${getSkill(e.skillId).name}`, 'info', e.skillId);
    if (e.type === 'surfaceReaction' && e.tiles.length >= 5) {
      const what = { ignite: 'Oil slick ignites', electrify: 'Coolant pool electrified', quench: 'Fire quenched', boil: 'Coolant boils off' }[e.reaction];
      this.host.toast(`${what}: ${e.tiles.length} tiles`, 'env');
    }
  }

  // -------------------------------------------------------------------------
  // Input (forwarded by the host)
  // -------------------------------------------------------------------------

  key(ev: KeyboardEvent): boolean {
    if (ev.key === ' ') {
      ev.preventDefault();
      this.host.director.skip();
      return true;
    }
    if (ev.key === 'Escape') {
      if (!this.host.popover.classList.contains('hidden')) this.closePopover();
      else this.setMode({ kind: 'move' });
      return true;
    }
    const unit = this.liveUnit();
    if (!unit) return false;
    const key = ev.key.toLowerCase();
    if (key === 'e') this.dispatch({ type: 'endTurn', unitId: unit.id });
    else if (key === 'c' && unit.skills.includes(SIPHON)) this.selectSkill(unit, SIPHON);
    else {
      const i = HOTKEYS.indexOf(key);
      const skillId = i >= 0 ? this.barSkills(unit)[i] : undefined;
      if (!skillId) return false;
      this.selectSkill(unit, skillId);
    }
    return true;
  }

  cancel(): void {
    this.setMode({ kind: 'move' });
  }

  /** Skill bar order: slotted, echo, belt items, universal (the siphon gets its own button). */
  private barSkills(unit: CombatUnit): SkillId[] {
    const slot = (id: SkillId) => getSkill(id).slot;
    const slotted = unit.skills.filter((id) => slot(id) !== 'universal' && slot(id) !== 'item' && id !== unit.echo && id !== SIPHON);
    const items = unit.skills.filter((id) => slot(id) === 'item');
    const universal = unit.skills.filter((id) => slot(id) === 'universal');
    return [...slotted, ...(unit.echo ? [unit.echo] : []), ...items, ...universal];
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
      this.host.toast(blocked, 'warn');
      audio.play('error');
      return;
    }
    if (getSkill(skillId).targeting.kind === 'self') {
      this.dispatch({ type: 'useSkill', unitId: unit.id, skillId, target: unit.pos });
      return;
    }
    const same = this.mode.kind === 'skill' && this.mode.skillId === skillId;
    this.setMode(same ? { kind: 'move' } : { kind: 'skill', skillId });
    if (!same) audio.play('select');
    if (!same && skillId === SIPHON && validTargets(this.state, unit, getSkill(SIPHON)).length === 0) {
      this.host.toast('No foe within 2 tiles meets the siphon conditions. Wound one below half HP (stun or root elites), then close in.', 'capture');
    }
  }

  private unitOn(tile: Vec): CombatUnit | undefined {
    return this.state.units.find((u) => u.state !== 'dead' && vecEq(u.pos, tile));
  }

  click(tile: Vec): void {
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

  /** Hover moved to a tile (or off the map). Returns tooltip lines. */
  hover(tile: Vec | null): Line[] {
    const changed = !this.hoverTile || !tile || !vecEq(this.hoverTile, tile);
    this.hoverTile = tile;
    if (changed) this.renderInspector();
    return tile ? this.tileLines(tile) : [];
  }

  private hideTooltip(): void {
    this.host.tooltip.classList.add('hidden');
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

  overlay(): Overlay {
    const o: Overlay = { hover: this.hoverTile, selectedId: this.pinnedId };
    const unit = this.liveUnit();
    if (!unit) return o;
    if (this.mode.kind === 'move') {
      o.reachable = this.dests(unit);
      if (this.hoverTile && o.reachable.has(vecKey(this.hoverTile))) {
        const path = pathTo(this.range(unit), this.hoverTile) ?? [];
        o.path = path;
        const red = new Set(this.telegraphs().map(vecKey));
        o.pathWarn = provokers(this.state, unit, path).length > 0 || path.some((p) => this.hazardAt(p) !== null) || red.has(vecKey(this.hoverTile));
      }
      return o;
    }
    const skill = getSkill(this.mode.skillId);
    o.targets = this.cache.targets ??= validTargets(this.state, unit, skill);
    o.targetKind = skill.id === SIPHON ? 'capture' : isHarmful(skill) ? 'harm' : 'help';
    if (this.hoverTile && targetBlocker(this.state, unit, skill, this.hoverTile) === null) o.area = areaTiles(this.state, skill, this.hoverTile, unit.pos);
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
        if (this.telegraphs().some((p) => vecEq(p, tile))) lines.push(['bad', 'Inside a telegraphed attack!']);
      }
    }
    if (occupant && !(unit && this.mode.kind === 'skill')) {
      lines.push(['head', `${occupant.name}  ${occupant.hp}/${occupant.stats.maxHp} HP${occupant.shield ? ` · ${occupant.shield} SH` : ''}`]);
      if (occupant.casting) {
        lines.push(['bad', `Winding up ${getSkill(occupant.casting.skillId).name}: Shove, stun or down it to interrupt.`]);
      }
      const fresh = occupant.faction === 'hostile' ? newSkillsOn(state, occupant) : [];
      if (fresh.length) {
        lines.push(['capture', `◆ New patterns: ${fresh.map((id) => getSkill(id).name).join(', ')}`]);
        for (const c of siphonConditions(occupant)) lines.push([c.met ? 'capture' : 'sub', `${c.met ? '✓' : '✗'} ${c.label}`]);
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
    if (skill.id === SIPHON) {
      const target = this.unitOn(tile);
      if (target && target.faction === 'hostile') {
        for (const c of siphonConditions(target)) lines.push([c.met ? 'capture' : 'bad', `${c.met ? '✓' : '✗'} ${c.label}`]);
        const fresh = newSkillsOn(state, target);
        if (fresh.length) lines.push(['capture', `New: ${fresh.map((id) => getSkill(id).name).join(', ')}`]);
        else lines.push(['sub', 'Nothing new: you would only gain an echo.']);
      }
      const blocked = targetBlocker(state, unit, skill, tile);
      if (blocked) return [...lines, ['bad', blocked]];
      if (target && capturableSkills(target).length > 1) lines.push(['sub', 'Click to choose which pattern to take.']);
      lines.push(['sub', 'Channel: ends your turn, completes at the start of your next one. Breaks if you are stunned, moved or downed, or the target dies.']);
      return lines;
    }
    const blocked = targetBlocker(state, unit, skill, tile);
    if (blocked) return [...lines, ['bad', blocked]];
    if (skill.windup) lines.push(['warn', 'Wind-up: lands at the start of your next turn and can be interrupted.']);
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
        const graze = grazeDamage(unit, skill) > 0 ? Math.round(grazeChance(ctx) * 100) : 0;
        const grazeNote = graze > 0 ? `, ${graze}% graze for ${grazeDamage(unit, skill)}` : '';
        lines.push(['', `${target.name}: ${Math.round(hitChance(ctx) * 100)}% to hit${grazeNote}${ctx.notes.length ? ` (${ctx.notes.join(', ')})` : ''}`]);
      } else if (skill.resolution.kind === 'save') {
        lines.push(['', `${target.name}: ${Math.round(saveFailChance(unit, target, skill) * 100)}% fails ${skill.resolution.save} (DC ${saveDC(unit, skill)})`]);
      } else lines.push(['', `${target.name}: affected`]);
      for (const e of skill.effects) {
        if (e.type === 'damage') for (const b of damageBonuses(unit, target, e)) lines.push(['capture', `  +${b.dice} damage: ${bonusLabel(b)}`]);
        if (e.type === 'damage' && comboOn(target, e)) {
          const c = comboOn(target, e)!;
          lines.push(['capture', `  ✦ ${c.name}! ${c.description}`]);
        }
      }
      if (target.casting && skill.effects.some(interruptsCast)) {
        lines.push(['capture', `  → interrupts ${getSkill(target.casting.skillId).name}`]);
      }
      if (target.faction === 'hostile' && wantedSkills(state, target).length > 0 && skill.effects.some((e) => e.type === 'damage')) {
        lines.push(['capture', huntSkill(state, target) ? '  ◆ careful: killing it fails the Hunt' : '  ◆ careful: killing it loses its pattern']);
      }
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
    const hunt = huntSkill(this.state, target);
    const pop = this.host.popover;
    clear(pop);
    pop.append(h('div', { class: 'pop-title' }, h('span', null, `Siphon ${target.name}`)), h('div', { class: 'pop-sub' }, 'Choose the pattern to rip out'));
    const rank = (id: SkillId) => (id === hunt ? -1 : fresh.has(id) ? 0 : 1);
    for (const id of [...capturableSkills(target)].sort((a, b) => rank(a) - rank(b))) {
      const skill = getSkill(id);
      pop.append(
        h(
          'button',
          {
            class: `pick${fresh.has(id) ? ' new' : ''}`,
            onclick: () => this.dispatch({ type: 'useSkill', unitId: caster.id, skillId: SIPHON, target: target.pos, option: id }),
          },
          icon(id, 2),
          h('span', { class: 'pick-name' }, skill.name, h('small', null, skillMeta(skill))),
          id === hunt ? h('span', { class: 'badge new' }, 'HUNT') : fresh.has(id) ? h('span', { class: 'badge new' }, 'NEW') : h('span', { class: 'badge known' }, 'known'),
        ),
      );
    }
    pop.append(h('button', { class: 'small ghost', onclick: () => this.closePopover() }, 'Cancel (Esc)'));
    pop.classList.remove('hidden');
    const at = this.host.world.tileToClient(target.pos);
    const w = pop.offsetWidth;
    const hgt = pop.offsetHeight;
    pop.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, at.x - w / 2))}px`;
    pop.style.top = `${Math.max(8, at.y - hgt - 12)}px`;
    this.hideTooltip();
  }

  private closePopover(): void {
    this.host.popover.classList.add('hidden');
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
    const markers = this.markers();
    clear(this.top);
    const strip = h('div', { class: 'initiative' });
    for (const id of state.order) {
      const u = getUnit(state, id);
      const frac = Math.max(0, u.hp / u.stats.maxHp);
      const el = h(
        'div',
        {
          class: `init ${u.faction} ${u.state}${actor?.id === u.id ? ' active' : ''}${markers.cores.has(u.id) ? ' core' : ''}${u.casting && u.casting.skillId !== SIPHON ? ' casting' : ''}`,
          title: u.name,
        },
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
      el.addEventListener('click', () => {
        this.pin(u.id === this.pinnedId ? null : u.id);
        this.host.focus(u.pos);
      });
      strip.append(el);
    }
    const speed = SPEEDS[this.speedIndex]!;
    this.top.append(
      h(
        'div',
        { class: 'where' },
        h('span', { class: 'room-kind' }, 'Contact'),
        h('span', { class: 'muted' }, `Round ${state.round}`),
        ...(state.rules ?? []).map((rs) => {
          const n = roundsUntil(state, rs);
          return h(
            'span',
            { class: `fight-rule${n <= 1 ? ' imminent' : ''}`, title: ruleHelp(rs.rule) },
            `⚠ ${rs.rule.name}: ${n <= 1 ? 'next round' : `in ${n} rounds`}`,
          );
        }),
      ),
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
    this.host.director.speed = SPEEDS[this.speedIndex]!;
    this.renderTop();
  }

  private renderBar(): void {
    clear(this.bar);
    const actor = this.actor();
    const player = this.playerControls();
    if (!actor) {
      this.bar.append(h('div', { class: 'bar-msg' }, this.state.outcome === 'victory' ? 'Area secured.' : 'The crew has fallen.'));
      return;
    }
    if (!player) {
      this.bar.append(
        h(
          'div',
          { class: `bar-unit ${actor.faction}` },
          face(actor, 2),
          h('div', null, h('div', { class: 'bar-name' }, actor.name), h('div', { class: 'muted' }, actor.summon ? 'Summon: acting on its own' : this.auto && actor.faction === 'crew' ? 'Auto-battle' : 'Acting…')),
        ),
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
        face(player, 2),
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
      const charges = skill.slot === 'item' ? (player.charges?.[id] ?? 0) : null;
      const selected = this.mode.kind === 'skill' && this.mode.skillId === id;
      const btn = h(
        'button',
        {
          class: `skill slot-${skill.slot}${selected ? ' selected' : ''}${id === player.echo ? ' echo' : ''}${skill.slot === 'universal' ? ' minor' : ''}${skill.windup ? ' windup' : ''}`,
          disabled: !!blocked || locked,
          onclick: () => this.selectSkill(player, id),
        },
        icon(id, skill.slot === 'universal' ? 2 : 3),
        h('span', { class: 'key' }, HOTKEYS[i] ?? ''),
        cd > 0 ? h('span', { class: 'cd' }, String(cd)) : null,
        charges !== null ? h('span', { class: 'charges' }, `×${charges}`) : null,
        h('span', { class: `cost ${skill.cost}` }),
        id === player.echo ? h('span', { class: 'echo-tag' }, 'ECHO') : null,
      );
      this.skillTip(btn, skill, blocked, charges);
      skills.append(btn);
    });
    this.bar.append(skills);

    if (player.skills.includes(SIPHON)) {
      const siphon = getSkill(SIPHON);
      const siphonBlocked = skillBlocker(this.state, player, SIPHON);
      const reach = validTargets(this.state, player, siphon)
        .map((p) => this.unitOn(p))
        .filter((u): u is CombatUnit => u !== undefined);
      const anyNew = reach.some((u) => wantedSkills(this.state, u).length > 0);
      const cores = [...this.markers().cores.values()];
      const status =
        reach.length > 0 ? (anyNew ? 'ready: wanted pattern in reach' : 'echo only') : cores.length === 0 ? 'nothing new here' : cores.includes('ready') ? 'close in (2 tiles)' : 'wound a ◆ foe below half';
      const siphonBtn = h(
        'button',
        {
          class: `siphon-btn${anyNew ? ' ready' : ''}${this.mode.kind === 'skill' && this.mode.skillId === SIPHON ? ' selected' : ''}`,
          disabled: !!siphonBlocked || locked,
          onclick: () => this.selectSkill(player, SIPHON),
        },
        icon(SIPHON, 3),
        h('span', { class: 'siphon-label' }, h('b', null, 'SIPHON'), h('small', null, status)),
        h('span', { class: 'key' }, 'C'),
      );
      this.skillTip(siphonBtn, siphon, siphonBlocked);
      this.bar.append(siphonBtn);
    }
    this.bar.append(
      h('button', { class: 'end-turn', disabled: locked, onclick: () => this.dispatch({ type: 'endTurn', unitId: player.id }) }, 'End turn', h('span', { class: 'key' }, 'E')),
    );
  }

  private skillTip(el: HTMLElement, skill: SkillDef, blocked: string | null, charges: number | null = null): void {
    const tip = this.host.tooltip;
    el.addEventListener('mouseenter', () => {
      clear(tip);
      append(tip, [
        h('div', { class: 'head' }, skill.name),
        h('div', { class: 'sub' }, charges !== null ? `Item · ${charges} left · ${skillMeta(skill)}` : `${skill.slot} · ${skill.discipline} · ${skillMeta(skill)}`),
        h('div', null, skill.description),
        blocked ? h('div', { class: 'bad' }, blocked) : null,
      ]);
      tip.classList.remove('hidden');
      const r = el.getBoundingClientRect();
      const w = tip.offsetWidth;
      tip.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
      tip.style.top = `${r.top - tip.offsetHeight - 8}px`;
    });
    el.addEventListener('mouseleave', () => this.hideTooltip());
  }

  /** Inspector: hovered unit, else portrait-peeked, else pinned, else the active unit. */
  private renderInspector(force = false): void {
    const state = this.state;
    const hovered = this.hoverTile ? this.unitOn(this.hoverTile) : undefined;
    const id = hovered?.id ?? this.peekId ?? this.pinnedId ?? this.actor()?.id ?? null;
    const key = `${id}`;
    if (!force && key === this.shownInspector) return;
    this.shownInspector = key;
    clear(this.inspector);
    if (!id) return;
    const u = getUnit(state, id);
    const tier = u.summon
      ? getSkill(u.summon.skillId).companion
        ? `Companion of ${getUnit(state, u.summon.ownerId).name} · stays the whole fight`
        : `Summoned by ${getUnit(state, u.summon.ownerId).name} · ${u.summon.turnsLeft} turn${u.summon.turnsLeft === 1 ? '' : 's'} left`
      : u.tier === 'crew'
        ? 'Crew'
        : u.tier === 'standard' || u.tier === 'minion'
          ? 'Hostile'
          : u.tier === 'elite'
            ? 'Elite hostile'
            : 'Boss';
    const fresh = new Set(u.faction === 'hostile' ? newSkillsOn(state, u) : []);
    const known = new Set([...state.archive, ...state.siphoned.map((s) => s.skillId)]);
    append(this.inspector, [
      h(
        'div',
        { class: `insp-head ${u.faction}` },
        face(u, 2, false),
        spriteImg(unitSprite(u), 2, 'px portrait insp-sprite'),
        h(
          'div',
          null,
          h('div', { class: 'insp-name' }, u.name, this.host.hunted().has(u.id) ? h('span', { class: 'badge new' }, 'HUNT') : null),
          h('div', { class: 'muted' }, u.faction === 'hostile' && !u.summon ? `${tier} · ${getEnemy(u.sourceId).name}` : tier),
          hpBar(u),
        ),
      ),
      h('div', { class: 'insp-stats' }, stat('DEF', u.stats.defense), stat('SPD', u.stats.speed), stat('ACC', `+${u.stats.accuracy}`), stat('PWR', `+${u.stats.power}`)),
      u.artifact ? h('div', { class: 'insp-artifact', title: getArtifact(u.artifact).description }, `◈ ${getArtifact(u.artifact).name}: ${getArtifact(u.artifact).description}`) : null,
      u.casting
        ? h('div', { class: `insp-casting${u.casting.skillId === SIPHON ? ' siphon' : ''}` }, `${u.casting.skillId === SIPHON ? 'Channelling' : 'Winding up'} ${getSkill(u.casting.skillId).name}`)
        : null,
      u.statuses.length
        ? h('div', { class: 'insp-statuses' }, ...u.statuses.map((s) => h('span', { class: `chip ${getStatus(s.id).kind}`, title: getStatus(s.id).description }, `${getStatus(s.id).name} ${s.turnsLeft}`)))
        : null,
    ]);
    if (u.faction === 'hostile' && capturableSkills(u).length) {
      this.inspector.append(
        h(
          'div',
          { class: `insp-capture${fresh.size ? ' hot' : ''}` },
          h('b', null, fresh.size ? `◆ ${fresh.size} new pattern${fresh.size > 1 ? 's' : ''}` : 'Patterns already known'),
          ...siphonConditions(u).map((c) => h('span', { class: c.met ? 'met' : 'unmet' }, `${c.met ? '✓' : '✗'} ${c.label}`)),
        ),
      );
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
          h('span', { class: 'insp-skill-name' }, skill.name, h('small', null, skill.slot === 'item' ? `item ×${u.charges?.[sid] ?? 0} · ${skillMeta(skill)}` : skillMeta(skill))),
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
      for (const id of newSkillsOn(this.state, u)) if (!seen.has(id)) seen.set(id, u.name);
    }
    if (seen.size === 0) return;
    const list = [...seen].map(([id, from]) => `${getSkill(id).name} (${from})`).join(', ');
    this.host.toast(`New patterns here: ${list}. Wound a ◆ carrier below half HP, then siphon it to take the pattern whole.`, 'capture', undefined, 8000);
    if ([...this.host.hunted()].some((id) => this.state.units.some((u) => u.id === id))) this.host.hint('hunt');
  }

  private showBanner(): void {
    if (this.ended) return;
    this.ended = true;
    const state = this.state;
    const won = state.outcome === 'victory';
    music.sting(won ? 'victory' : 'defeat');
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
    const layer = this.host.bannerLayer;
    clear(layer);
    layer.append(
      h(
        'div',
        { class: `banner ${state.outcome}` },
        h('div', { class: 'banner-kicker' }, won ? 'Contact over' : 'Signal lost'),
        h('h2', null, won ? 'Victory' : 'The crew has fallen'),
        captures.length ? h('div', { class: 'captures' }, ...captures) : null,
        won && captures.some((c) => c.classList.contains('new')) ? h('p', { class: 'muted' }, 'New patterns are in the haul. Extract alive to bring them home.') : null,
        !won ? h('p', { class: 'muted' }, 'Everything in the haul is lost. The Magpie recovers the crew.') : null,
        h(
          'button',
          {
            class: 'primary',
            onclick: () => {
              layer.classList.add('hidden');
              this.host.finish();
            },
          },
          won ? 'Continue' : 'Back to the Magpie',
        ),
      ),
    );
    layer.classList.remove('hidden');
  }
}

export function hpBar(u: { hp: number; shield: number; faction: string; stats: { maxHp: number; maxShield: number }; summon?: unknown }): HTMLElement {
  const hp = Math.max(0, Math.min(100, (100 * u.hp) / u.stats.maxHp));
  const sh = u.stats.maxShield > 0 ? Math.max(0, Math.min(100, (100 * u.shield) / u.stats.maxShield)) : 0;
  return h(
    'div',
    { class: `hpbar ${u.faction}` },
    h('div', { class: 'hp', style: { width: `${hp}%` } }),
    u.faction === 'hostile' && !u.summon ? h('div', { class: 'tick', title: 'Below this line a siphon can start' }) : null,
    u.stats.maxShield > 0 ? h('div', { class: 'sh', style: { width: `${sh}%` } }) : null,
    h('span', null, `${u.hp}/${u.stats.maxHp}${u.stats.maxShield > 0 ? ` · ${u.shield} sh` : ''}`),
  );
}

function stat(label: string, value: string | number): HTMLElement {
  return h('div', { class: 'stat' }, h('small', null, label), h('b', null, String(value)));
}

/** One line on what a set-piece rule does, for its tooltip. */
function ruleHelp(rule: FightRule): string {
  if (rule.kind === 'overload') return `Every ${rule.every} rounds it hits everyone in the room for ${rule.dice} ${rule.damageType}.`;
  if (rule.kind === 'debris') return `Every ${rule.every} rounds debris falls on ${rule.tiles} marked tiles for ${rule.dice}. Marked tiles glow red: step off them.`;
  return `Every ${rule.every} rounds it spreads onto ${rule.tiles} marked tiles.`;
}
