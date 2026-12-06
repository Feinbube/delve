import {
  activeUnit,
  affectedUnits,
  applyCommand,
  areaTiles,
  attackContext,
  decide,
  finishCombat,
  getSkill,
  getStatus,
  getUnit,
  hitChance,
  isHarmful,
  movementRange,
  pathTo,
  pathCost,
  provokers,
  saveDC,
  saveFailChance,
  skillBlocker,
  targetBlocker,
  validateCommand,
  validTargets,
  vecEq,
  vecKey,
  type CombatEvent,
  type CombatState,
  type CombatUnit,
  type Command,
  type RunState,
  type Vec,
} from '../../core';
import type { App, Screen } from '../app';
import { bar, clear, h } from '../dom';
import { describeEvent, skillMeta, skillTooltip } from '../format';
import { CombatView, type Overlay } from '../render/combatView';

type Mode = { kind: 'move' } | { kind: 'skill'; skillId: string };

const AI_STEP_MS = 420;
const MAX_AI_COMMANDS_PER_TURN = 40;

/**
 * Tactical combat screen. The player issues the same Commands the AI does; hostile
 * turns (and crew turns in auto mode) are played by core/combat/ai step by step.
 */
export class CombatScreen implements Screen {
  el: HTMLElement;
  private readonly view: CombatView;
  private readonly canvas: HTMLCanvasElement;
  private readonly side = h('aside', { class: 'combat-side' });
  private readonly logEl = h('div', { class: 'combat-log' });
  private readonly tooltip = h('div', { class: 'tooltip hidden' });
  private mode: Mode = { kind: 'move' };
  private hover: Vec | null = null;
  private auto = false;
  private aiTimer: number | null = null;
  private aiCommands = 0;
  private aiTurnOf: string | null = null;
  private frame = 0;
  private disposed = false;
  private message = '';
  private readonly onKey = (ev: KeyboardEvent) => this.handleKey(ev);

  constructor(
    private readonly app: App,
    private readonly run: RunState,
  ) {
    this.canvas = h('canvas', { class: 'combat-canvas' });
    this.view = new CombatView(this.canvas);
    this.el = h(
      'div',
      { class: 'screen combat' },
      h('div', { class: 'combat-main' }, h('div', { class: 'canvas-wrap' }, this.canvas), this.logEl),
      this.side,
      this.tooltip,
    );
    this.canvas.addEventListener('mousemove', (ev) => this.handleHover(ev));
    this.canvas.addEventListener('mouseleave', () => {
      this.hover = null;
      this.tooltip.classList.add('hidden');
    });
    this.canvas.addEventListener('click', (ev) => this.handleClick(ev));
    this.canvas.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
      this.mode = { kind: 'move' };
      this.renderSide();
    });
    window.addEventListener('keydown', this.onKey);
    requestAnimationFrame(() => {
      this.view.resize(this.state, Math.max(400, window.innerWidth - 420), Math.max(300, window.innerHeight - 220));
      this.loop();
    });
    this.log(['Contact! Initiative rolled.']);
    this.renderSide();
    this.scheduleAi();
  }

  private get state(): CombatState {
    return this.run.combat!;
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    if (this.aiTimer !== null) clearTimeout(this.aiTimer);
    window.removeEventListener('keydown', this.onKey);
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

  private dispatch(cmd: Command): boolean {
    const error = validateCommand(this.state, cmd);
    if (error) {
      this.message = error;
      this.renderSide();
      return false;
    }
    const events = applyCommand(this.state, cmd);
    this.present(events);
    this.message = '';
    if (cmd.type !== 'move') this.mode = { kind: 'move' };
    this.app.persist();
    this.renderSide();
    this.scheduleAi();
    return true;
  }

  private scheduleAi(): void {
    if (this.disposed || this.aiTimer !== null) return;
    const unit = this.actor();
    if (!unit || this.playerControls()) return;
    this.aiTimer = window.setTimeout(() => {
      this.aiTimer = null;
      this.stepAi();
    }, AI_STEP_MS);
  }

  /** One AI command per tick so the player can follow what happens. */
  private stepAi(): void {
    const unit = this.actor();
    if (!unit || this.playerControls()) return;
    if (this.aiTurnOf !== unit.id) {
      this.aiTurnOf = unit.id;
      this.aiCommands = 0;
    }
    const [next] = decide(this.state);
    const cmd: Command =
      !next || this.aiCommands++ > MAX_AI_COMMANDS_PER_TURN || validateCommand(this.state, next) !== null
        ? { type: 'endTurn', unitId: unit.id }
        : next;
    this.dispatch(cmd);
  }

  // -------------------------------------------------------------------------
  // Input
  // -------------------------------------------------------------------------

  private handleKey(ev: KeyboardEvent): void {
    const unit = this.playerControls();
    if (ev.key === 'Escape') {
      this.mode = { kind: 'move' };
      this.renderSide();
    } else if (unit && (ev.key === 'e' || ev.key === 'E')) {
      this.dispatch({ type: 'endTurn', unitId: unit.id });
    } else if (unit && /^[1-9]$/.test(ev.key)) {
      const skillId = unit.skills[Number(ev.key) - 1];
      if (skillId) this.selectSkill(unit, skillId);
    }
  }

  private selectSkill(unit: CombatUnit, skillId: string): void {
    const blocked = skillBlocker(this.state, unit, skillId);
    if (blocked) {
      this.message = blocked;
    } else if (getSkill(skillId).targeting.kind === 'self') {
      // Self skills fire immediately.
      this.dispatch({ type: 'useSkill', unitId: unit.id, skillId, target: unit.pos });
      return;
    } else {
      this.mode = this.mode.kind === 'skill' && this.mode.skillId === skillId ? { kind: 'move' } : { kind: 'skill', skillId };
      this.message = '';
    }
    this.renderSide();
  }

  private handleClick(ev: MouseEvent): void {
    const unit = this.playerControls();
    const tile = this.view.tileAt(ev.clientX, ev.clientY);
    if (!unit || !tile) return;
    if (this.mode.kind === 'skill') {
      this.dispatch({ type: 'useSkill', unitId: unit.id, skillId: this.mode.skillId, target: tile });
    } else if (!vecEq(tile, unit.pos)) {
      this.dispatch({ type: 'move', unitId: unit.id, to: tile });
    }
  }

  private handleHover(ev: MouseEvent): void {
    this.hover = this.view.tileAt(ev.clientX, ev.clientY);
    const text = this.hover ? this.tooltipText(this.hover) : '';
    this.tooltip.textContent = text;
    this.tooltip.classList.toggle('hidden', !text);
    this.tooltip.style.left = `${ev.clientX + 16}px`;
    this.tooltip.style.top = `${ev.clientY + 12}px`;
  }

  // -------------------------------------------------------------------------
  // Presentation
  // -------------------------------------------------------------------------

  private loop = (): void => {
    if (this.disposed) return;
    this.view.draw(this.state, this.overlay(), performance.now());
    this.frame = requestAnimationFrame(this.loop);
  };

  private overlay(): Overlay {
    const overlay: Overlay = {
      reachable: new Set(),
      targets: new Set(),
      area: [],
      areaHarmful: true,
      path: [],
      pathWarning: false,
      hover: this.hover,
      activeId: this.actor()?.id ?? null,
    };
    const unit = this.playerControls();
    if (!unit) return overlay;
    if (this.mode.kind === 'move') {
      const range = movementRange(this.state, unit);
      for (const [key, node] of range) if (node.cost > 0) overlay.reachable.add(key);
      if (this.hover && overlay.reachable.has(vecKey(this.hover))) {
        const path = pathTo(range, this.hover) ?? [];
        overlay.path = [unit.pos, ...path];
        overlay.pathWarning = provokers(this.state, unit, path).length > 0;
      }
    } else {
      const skill = getSkill(this.mode.skillId);
      for (const t of validTargets(this.state, unit, skill)) overlay.targets.add(vecKey(t));
      if (this.hover && targetBlocker(this.state, unit, skill, this.hover) === null) {
        overlay.area = areaTiles(this.state, skill, this.hover, unit.pos);
        overlay.areaHarmful = isHarmful(skill);
      }
    }
    return overlay;
  }


  private tooltipText(tile: Vec): string {
    const unit = this.playerControls();
    const occupant = this.state.units.find((u) => u.state !== 'dead' && vecEq(u.pos, tile));
    const lines: string[] = [];
    if (occupant) {
      const statuses = occupant.statuses.map((s) => `${getStatus(s.id).name}(${s.turnsLeft})`).join(', ');
      lines.push(
        `${occupant.name}  HP ${occupant.hp}/${occupant.stats.maxHp}  SH ${occupant.shield}  DEF ${occupant.stats.defense}`,
        statuses ? `Statuses: ${statuses}` : '',
      );
    }
    if (unit && this.mode.kind === 'skill') {
      const skill = getSkill(this.mode.skillId);
      const blocked = targetBlocker(this.state, unit, skill, tile);
      if (blocked) lines.push(`✕ ${blocked}`);
      else {
        for (const target of affectedUnits(this.state, unit, skill, tile, unit.pos)) {
          if (skill.resolution.kind === 'attack') {
            const ctx = attackContext(this.state, unit, target, skill);
            const pct = Math.round(hitChance(ctx) * 100);
            lines.push(`${target.name}: ${pct}% to hit${ctx.notes.length ? ` (${ctx.notes.join(', ')})` : ''}`);
          } else if (skill.resolution.kind === 'save') {
            const pct = Math.round(saveFailChance(unit, target, skill) * 100);
            lines.push(`${target.name}: ${pct}% fails ${skill.resolution.save} save (DC ${saveDC(unit, skill)})`);
          } else {
            lines.push(`${target.name}: affected`);
          }
        }
      }
    } else if (unit && this.mode.kind === 'move' && !occupant) {
      const range = movementRange(this.state, unit);
      const path = pathTo(range, tile);
      if (path) {
        lines.push(`Move ${pathCost(unit.pos, path)} / ${unit.economy.movement}`);
        const threats = provokers(this.state, unit, path);
        if (threats.length) lines.push(`⚠ Provokes: ${threats.map((t) => t.name).join(', ')}`);
      }
    }
    return lines.filter(Boolean).join('\n');
  }

  /** Turn events into log lines and floating numbers. */
  private present(events: CombatEvent[]): void {
    const lines: string[] = [];
    let delay = 0;
    for (const e of events) {
      const line = describeEvent(this.state, e);
      if (line) lines.push(line);
      const at = (id: string) => getUnit(this.state, id).pos;
      switch (e.type) {
        case 'damaged':
          if (e.shieldLost) this.view.addFloater(at(e.unitId), `-${e.shieldLost}`, '#7cc8ff', delay);
          if (e.hpLost || !e.shieldLost) this.view.addFloater(at(e.unitId), `-${e.hpLost}`, '#ff6b6b', delay + 80);
          delay += 120;
          break;
        case 'healed':
          if (e.amount) this.view.addFloater(at(e.unitId), `+${e.amount}`, '#4ade80', delay);
          break;
        case 'shielded':
          if (e.amount) this.view.addFloater(at(e.unitId), `+${e.amount}`, '#7cc8ff', delay);
          break;
        case 'attackRoll':
          if (!e.hit) this.view.addFloater(at(e.targetId), 'miss', '#cbd5e1', delay);
          else if (e.crit) this.view.addFloater(at(e.targetId), 'CRIT', '#facc15', delay);
          break;
        case 'saveRoll':
          if (e.success) this.view.addFloater(at(e.targetId), 'saved', '#cbd5e1', delay);
          break;
        case 'statusApplied':
          this.view.addFloater(at(e.unitId), getStatus(e.status).name, '#fdba74', delay + 150);
          break;
        case 'siphoned':
          this.view.addFloater(at(e.targetId), 'SIPHONED', '#c084fc', delay);
          break;
        default:
          break;
      }
    }
    this.log(lines);
  }

  private log(lines: string[]): void {
    for (const line of lines) this.logEl.append(h('div', { class: line.startsWith('  ') ? 'sub' : '' }, line));
    while (this.logEl.childElementCount > 200) this.logEl.firstElementChild?.remove();
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }

  private renderSide(): void {
    clear(this.side);
    const state = this.state;
    const actor = this.actor();
    const player = this.playerControls();

    if (state.outcome !== 'ongoing') {
      this.side.append(
        h(
          'div',
          { class: `banner ${state.outcome}` },
          h('h2', null, state.outcome === 'victory' ? 'Victory' : 'Defeat'),
          state.siphoned.length > 0 ? h('p', null, `${state.siphoned.length} neural pattern(s) siphoned.`) : null,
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
    }

    this.side.append(h('h2', null, `Round ${state.round}${actor ? ` — ${actor.name}` : ''}`));
    const initiative = h('div', { class: 'initiative' });
    for (const id of state.order) {
      const u = getUnit(state, id);
      initiative.append(
        h(
          'div',
          { class: `init-row ${u.faction} ${u.state}${actor?.id === u.id ? ' active' : ''}` },
          h('span', { class: 'glyph' }, u.glyph),
          h('span', { class: 'name' }, u.name),
          bar(u.hp, u.stats.maxHp, 'hp'),
          u.stats.maxShield > 0 ? bar(u.shield, u.stats.maxShield, 'shield') : null,
          h('span', { class: 'statuses' }, u.statuses.map((s) => getStatus(s.id).name).join(' ')),
        ),
      );
    }
    this.side.append(initiative);

    if (player) {
      const e = player.economy;
      this.side.append(
        h(
          'div',
          { class: 'economy' },
          h('span', { class: e.action ? 'pip on' : 'pip' }, 'Action'),
          h('span', { class: e.bonus ? 'pip on bonus' : 'pip' }, 'Bonus'),
          h('span', { class: e.reaction ? 'pip on reaction' : 'pip' }, 'Reaction'),
          h('span', { class: 'move' }, `Move ${e.movement}`),
        ),
      );
      const skills = h('div', { class: 'skillbar' });
      player.skills.forEach((id, i) => {
        const skill = getSkill(id);
        const blocked = skillBlocker(state, player, id);
        const selected = this.mode.kind === 'skill' && this.mode.skillId === id;
        skills.append(
          h(
            'button',
            {
              class: `skill slot-${skill.slot}${selected ? ' selected' : ''}`,
              disabled: !!blocked,
              title: `${skillTooltip(skill)}${blocked ? `\n✕ ${blocked}` : ''}`,
              onclick: () => this.selectSkill(player, id),
            },
            h('span', { class: 'key' }, i < 9 ? String(i + 1) : ''),
            h('span', { class: 'skill-name' }, skill.name),
            h('span', { class: 'skill-meta' }, blocked?.startsWith('On cooldown') ? blocked : skillMeta(skill)),
          ),
        );
      });
      this.side.append(skills);
      this.side.append(
        h(
          'div',
          { class: 'hint' },
          this.mode.kind === 'skill' ? `Targeting ${getSkill(this.mode.skillId).name} — click a target, right-click/Esc to cancel.` : 'Click a blue tile to move. 1-9 select skills.',
        ),
      );
      this.side.append(h('button', { class: 'primary', onclick: () => this.dispatch({ type: 'endTurn', unitId: player.id }) }, 'End turn (E)'));
    } else if (actor) {
      this.side.append(h('div', { class: 'hint' }, `${actor.name} is acting…`));
    }
    if (this.message) this.side.append(h('div', { class: 'warn' }, this.message));
    this.side.append(
      h(
        'label',
        { class: 'auto' },
        h('input', {
          type: 'checkbox',
          checked: this.auto,
          onchange: (ev: Event) => {
            this.auto = (ev.target as HTMLInputElement).checked;
            this.renderSide();
            this.scheduleAi();
          },
        }),
        ' Auto-battle (AI controls the crew)',
      ),
    );
  }
}
