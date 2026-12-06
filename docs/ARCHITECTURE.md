# Architecture

```
src/
  core/                 Pure, deterministic rules. No DOM, timers or Math.random.
    types.ts            Data-definition types (SkillDef, StatusDef, EnemyTemplate, ...)
    rng.ts dice.ts      Seeded RNG (state lives inside game state) and dice expressions
    geometry.ts         Vec, octile distance, Bresenham lines
    grid/               Tile map, line of sight + cover, Dijkstra pathing
    content/            ALL game data: skills, statuses, surfaces, props, enemies, crew
    combat/
      state.ts          CombatState, CombatUnit, Command and CombatEvent types
      queries.ts        Read-only rules: targeting, areas, hit chance, save odds, movement
      resolve.ts        Mutations: damage, statuses, forced movement, siphon, executeSkill
      environment.ts    Props, bursts and chains, surface reactions (ignite/electrify/steam), falls
      engine.ts         createCombat / validateCommand / applyCommand + turn flow
      ai.ts             Utility AI (decide) — used by hostiles and auto-battle
      autoplay.ts       playAiTurn / autoResolve helpers
    crew/meta.ts        Save data: roster, loadouts, skill archive, validation
    delve/
      deck.ts           Deck room graph generation
      encounter.ts      Procedural room layouts, enemy selection, depth scaling
      run.ts            Run state machine: rooms, fights, imprints, extraction
    index.ts            Public API barrel
  client/               Browser UI (DOM + Canvas 2D), no game rules
    app.ts              Screen router + save/load
    screens/            hangar, deck map, combat, debrief
    art/                Pixel art built in code: sprites, skill icons, pixel font, terrain, surfaces
    render/
      view.ts           ViewModel: what the screen shows (lags the rules while animating)
      director.ts       Turns CombatEvents into a timed show on the ViewModel
      fx.ts             Particles, beams, projectiles, floating text, lights, screen shake
      world.ts          Draws a frame: room, surfaces, y-sorted actors, lighting, HUD markers
  gallery.ts            Sprite sheet page (gallery.html, dev only)
tests/                  Vitest suites (rules, AI fuzzing, delve flow, content integrity)
scripts/simulate.ts     Headless balance simulation
```

## Principles

**1. The core is a pure library.** `src/core` never touches the DOM, time or global
randomness. That keeps it testable, lets the sim script run thousands of fights headless,
and makes a future port (e.g. a Godot/Unity/Pixi front end, or a server) a matter of
rewriting `client/` only.

**2. Determinism.** All randomness flows through an `RngState` stored in the state being
mutated (`CombatState.rng`, `RunState.rng`). The same seed and the same commands always
produce the same fight. Rooms fork their own seeds from the run, so changing one room doesn't
reshuffle the rest of the run.

**3. Plain-data state.** `CombatState`, `RunState` and `MetaState` are JSON-serialisable.
The client saves the whole run, mid-fight included, to localStorage and resumes on reload.
Clone with `structuredClone` for what-if analysis.

**4. Commands in, events out.** Combat has exactly three commands:

```ts
type Command =
  | { type: 'move'; unitId; to }
  | { type: 'useSkill'; unitId; skillId; target; option? }   // target is always a tile;
                                                            // option: which skill a siphon takes
  | { type: 'endTurn'; unitId };

validateCommand(state, cmd)  // -> reason string | null  (UI uses it to explain "why not")
applyCommand(state, cmd)     // -> CombatEvent[]        (UI animates/logs these)
```

The player, the AI, tests and the sim all go through this interface, so there is a single
source of truth for the rules. Events (`attackRoll`, `damaged`, `statusApplied`,
`forcedMove`, `burst`, `surfaceReaction`, `siphonAttempt`, `fell`, ...) are the only thing a
client needs for animation, sound and logs. Events come out in causal order, so a chain
reaction is a run of `burst` and `surfaceReaction` events the client can play one by one.

**5. Shared queries.** Hit chance, save odds, valid targets, area shapes and opportunity
attack warnings, forced-move predictions (including falls) and capture chances come from
`combat/queries.ts`, used by the engine, the AI *and* the UI.
What the tooltip says is what the dice use.

**6. Data-driven content.** Skills are compositions of a targeting rule, a resolution rule
and a list of effects. Most new skills need no code at all.

## Extending

### Add a skill

Add an entry to `src/core/content/skills.ts`:

```ts
{
  id: 'cryo_round',
  name: 'Cryo Round',
  description: '1d8+power kinetic and Rooted for 1 turn.',
  slot: 'utility',                    // weapon | heal | utility | elite
  discipline: 'marksman',             // or 'any'
  cost: 'action',                     // or 'bonus'
  cooldown: 3,
  range: 8,
  targeting: { kind: 'unit', who: 'enemy' },
  resolution: { kind: 'attack' },     // or { kind: 'save', save: 'reflex', onSave: 'half' } / { kind: 'auto' }
  effects: [
    { type: 'damage', dice: '1d8', damageType: 'kinetic', scaling: true },
    { type: 'applyStatus', status: 'rooted', duration: 1 },
  ],
  capturable: true,
  tags: ['ranged', 'control'],
}
```

Then give it to at least one enemy (`content/enemies.ts`) so it can be captured; the content
tests fail if a capturable skill is unobtainable or references unknown ids. The AI values
skills from their effects automatically. A new **effect type** needs a case in
`resolve.ts#applyEffectToUnit` and in `ai.ts#valueAgainst`.

### Add a status or surface
`content/statuses.ts`. Statuses combine stat `modifiers`, rule `flags` (stunned, rooted,
exposed, suppressed) and an optional start-of-turn `tick`. A new flag needs handling where
flags are read (`queries.ts`, `engine.ts`).

### Add a prop
`content/props.ts`: HP (or `null` for indestructible), cover, the damage types that set it
off instantly (`volatile`), its `burst` (radius, damage, save, status, surface, element), or
an `interaction` (verb + burst) used with the Interact skill. `delve/encounter.ts` places
props (`PROP_WEIGHTS`). Give it art in `client/art/sprites.ts` (`PROP_ART`).

### Add an enemy
`content/enemies.ts`: faction, tier (minion/standard/elite/boss), threat cost, stats, skills.
Elites and bosses must carry at least one elite-slot skill (tested). Map it to a sprite
template and palette in `client/art/sprites.ts` (`HOSTILE_ART`); new skills get an icon
glyph in `client/art/icons.ts` (`SKILL_GLYPH`).

### Add a room type
`delve/deck.ts` (`RoomKind`, `ROOM_INFO`, generation weights) and `delve/run.ts#enterRoom`.

## Testing

- `npm test`: unit tests for dice/RNG/grid, combat rules (action economy, cooldowns, cover,
  high ground, shields, reactions, statuses, surfaces, downs), skill capture (odds, options,
  echoes, imprints), the environment (bursts, chains, ignition, electrified pools, steam,
  falls, and the AI using all of them), loadout rules, deck and room generation invariants,
  full delve runs, and AI-vs-AI fuzzing across factions.
- `npm run sim`: balance numbers (see DESIGN.md).
- Tests may build tiny arenas with `mapFromAscii` and hand turns out with `giveTurn`
  (`tests/helpers.ts`).

## Client notes

The client is framework-free: a small `h()` DOM helper, an `App` router, and a pixel-art
canvas for the tactical map.

- **Art is code.** Sprites are ASCII templates plus palettes (`art/sprites.ts`); the builder
  adds the outline and rim light. Terrain is generated per room from the map and a faction
  theme. There are no image files to load.
- **Native resolution.** The world canvas is 16 px per tile and the stage scales it by a
  whole number with `image-rendering: pixelated`.
- **Rules first, show second.** On a command the rules state jumps ahead at once.
  `Director.play(events)` schedules each event on a timeline (a cursor that advances by
  each event's lead time) and moves the `ViewModel`. When the queue drains the view
  `sync`s to the rules state, so the picture always ends up exactly where the rules are.
  Input waits for the show; Space skips it.
- **AI pacing.** Hostile turns (and auto-battle) run one `decide()` command at a time,
  each after the previous one has finished animating.
- Rule numbers in tooltips (hit %, save %, capture %, move cost) all come from core queries.
  `Math.random` is fine in the client, for cosmetic jitter only.
