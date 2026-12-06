# Delve: notes for AI assistants

TypeScript + Vite. 2D sci-fi tactical CRPG. Read `docs/ARCHITECTURE.md` before structural changes
and `docs/DESIGN.md` before changing rules.

## Commands
- `npm test`: Vitest (must pass). `npm run typecheck`: tsc strict, no unused locals.
- `npm run sim`: balance check after content/rule changes.
- `npm run build`: typecheck + Vite build.

## Rules of the codebase
- `src/core` is pure and deterministic: no DOM, no `Date`/timers, no `Math.random`. All randomness
  goes through the `RngState` inside the state being mutated (`state.rng`, `run.rng`).
- State objects (`CombatState`, `RunState`, `MetaState`) must stay JSON-serialisable plain data.
- Combat changes only through `applyCommand` (move / useSkill / endTurn). The UI and AI never
  mutate combat state directly. Rule numbers shown to players come from `combat/queries.ts`.
- Crew and hostiles share one skill list. Never add enemy-only mechanics outside `SkillDef`.
- New capturable skills must be carried by at least one enemy (`tests/content.test.ts` enforces it).
- `src/client` holds no game rules.
- Import from `src/core/index.ts` in client/tests/scripts.
