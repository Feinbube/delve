import { decide } from './ai';
import { applyCommand, validateCommand } from './engine';
import { activeUnit } from './queries';
import type { CombatEvent, CombatState } from './state';

/** Safety valve: no unit should ever need this many commands in one turn. */
const MAX_COMMANDS_PER_TURN = 40;

/**
 * Let the AI play the active unit's whole turn. If the AI ever proposes an illegal
 * command (a bug), the turn is ended instead so games can never soft-lock.
 */
export function playAiTurn(state: CombatState): CombatEvent[] {
  const unit = activeUnit(state);
  if (!unit || state.outcome !== 'ongoing') return [];
  const events: CombatEvent[] = [];
  for (let i = 0; i < MAX_COMMANDS_PER_TURN; i++) {
    if (state.outcome !== 'ongoing' || activeUnit(state)?.id !== unit.id) return events;
    const commands = decide(state);
    if (commands.length === 0) return events;
    for (const cmd of commands) {
      if (state.outcome !== 'ongoing' || activeUnit(state)?.id !== unit.id) return events;
      if (validateCommand(state, cmd) !== null) break; // stale plan: re-decide
      events.push(...applyCommand(state, cmd));
    }
  }
  if (state.outcome === 'ongoing' && activeUnit(state)?.id === unit.id) {
    events.push(...applyCommand(state, { type: 'endTurn', unitId: unit.id }));
  }
  return events;
}

/** Fight to the end with the AI controlling both sides (simulations, tests). */
export function autoResolve(state: CombatState, maxTurns = 400): CombatEvent[] {
  const events: CombatEvent[] = [];
  for (let turn = 0; turn < maxTurns && state.outcome === 'ongoing'; turn++) events.push(...playAiTurn(state));
  return events;
}
