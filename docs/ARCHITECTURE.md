# Architecture

```
src/
  core/                    Pure, deterministic rules. No DOM, timers or Math.random.
    types.ts               Data-definition types (SkillDef, StatusDef, EnemyTemplate, ...)
    rng.ts dice.ts         Seeded RNG (state lives inside game state) and dice expressions
    geometry.ts            Vec, octile distance, Bresenham lines
    grid/                  Tile map, line of sight + cover, Dijkstra pathing (binary heap)
    content/               ALL game data
      skills.ts            Every skill: class skills, xeno skills, void skills, the siphon
      arsenal.ts           The M2 skill expansion (~85 skills), written with small helpers
      campaign.ts          The M5 skills: Ironmark, Lattice and the tier-5 bosses
      summons.ts           Summoned units (turrets, drones, brood...) and the skills that call them
      artifacts.ts         Artifacts: conditional triggers for the one artifact socket
      statuses.ts          Statuses and surfaces
      props.ts             Fuel cells, power nodes, valves...
      enemies.ts           Hostile stat blocks and skill bars
      crew.ts              Classes (base stats) and every crew member who can join
      trees.ts             Class skill trees: branches, nodes, costs and keys
      items.ts             Implants, plants, ship modules, core tiers
      contracts.ts         The bounty board: sites, enemy groups, objectives, rewards
      stories.ts           Story beats per contract; FINALE and the ENDING lines
      index.ts             Lookups by id + validateContent()
    combat/
      state.ts             CombatState, CombatUnit, Command and CombatEvent types
      queries.ts           Read-only rules: targeting, areas, hit chance, save odds,
                           movement, siphon conditions, telegraphs
      resolve.ts           Mutations: damage, statuses, forced movement, interrupts,
                           wind-ups and the siphon channel, executeSkill
      environment.ts       Props, bursts and chains, surface reactions, falls
      engine.ts            createCombat / validateCommand / applyCommand + turn flow
      ai.ts                Utility AI (decide): hostiles and auto-battle crew
      autoplay.ts          playAiTurn / autoResolve helpers
    progression/
      meta.ts              MetaState (the save): roster, known patterns, inventory,
                           ship, contract records; createNewMeta
      crew.ts              Levels and XP, skill points, derived stats, skill bars
      tree.ts              Node status (unlocked / available / locked and why), unlockNode,
                           respec, secondary class (setSecondary; nodeCost in crew.ts)
      board.ts             Which contracts are offered, requirements, reward summaries
      ship.ts              Plants, modules, refits and the core as numbers: med-gel, crew
                           bonuses, XP %, bench XP, psi per contract, belt charges,
                           restock, escape pods, expedition perks (vision, downed HP,
                           summon turns, known layout)
    expedition/
      mapgen.ts            Site generation from a contract's fixed seed: room shapes,
                           corridors, hull and space, themes, set pieces, doors at
                           room mouths, placement of groups, patrol routes and objectives
      state.ts             ExpeditionState and ExploreEvent types
      vision.ts            Fog of war (what the crew has seen), who spots whom
      explore.ts           Start (with threat scaling), party movement in ticks (patrols
                           walk, doors stop the walk), wait, sneak, detection, pickups,
                           med-gel, extraction
      fight.ts             Start a fight in place (detected or ambush), noise that sends
                           groups in earshot to look, end it (carry-over)
      spoils.ts            After each won fight: take a pattern, loot or XP (secured spoils)
      results.ts           Apply an extraction or a wipe to the MetaState
      autopilot.ts         Plays a whole expedition with the AI (tests and the sim)
    setting/               Settings: the same game in sci-fi (default) or fantasy words
      index.ts             applySetting / currentSetting / fantasyWords: rewrites the
                           content's display text in place and can restore it exactly
      fantasy/names.ts     Fantasy names by content id (skills, foes, items, classes...)
      fantasy/text.ts      Hand-written fantasy text (bios, creator, prologue scenes)
      fantasy/glossary.ts  Word swaps for everything else (kinetic -> physical, ...)
    index.ts               Public API barrel
  client/                  Browser UI (DOM + Canvas 2D), no game rules
    app.ts                 Screen router and the actions screens call (launch, go, ...)
    save.ts                Versioned localStorage save (meta and a running expedition)
    prefs.ts               Display preferences (screen shake), kept in localStorage
    settingText.ts         Fantasy wording for the interface's own words (same glossary)
    screens/
      title.ts             Title: the ship, the logo, Continue / New game / help / settings
      ship.ts              The Magpie hub: clickable cross-section, resources, tabs
      board.ts             Bounty board, contract brief, party selection
      crew.ts              Crew screen: stats, skill tree, implants, 8-slot bar
      stations.ts          Pattern archive and ship status (reactor, hydroponics, stores)
      expedition.ts        The site: camera, fog, exploring, fights in place
      combatHud.ts         Combat controls: skill bar, initiative, inspector, tooltips
      debrief.ts           What came home: rewards, crew XP bars, level-ups
      ending.ts            The ending after the finale: closing lines, crew, the campaign's numbers
      settings.ts          Settings panel (volumes, mute, shake, new game), M to mute
      help.ts              How to play overlay with every key (? anywhere)
    art/                   Pixel art built in code: sprites, icons, font, terrain
      sprites.ts           Unit templates and palettes; poses (walk, breathe, lean, recoil)
      faces.ts             Draws a 32 px face from a `Look` (pure, testable)
      looks.ts             Looks for crew, clients, story speakers and named foes
      portraits.ts         Portrait canvases and <img> crops for the screens
      ship.ts              The hub cross-section, drawn from the save
      shiplife.ts          The crew's day aboard (stations, ladder, barks), cat, drone
      space.ts             Nebula, gas giant, passing traffic, thruster puffs
    audio/                 Sound and music made in code (Web Audio, no files)
      engine.ts            AudioContext, buses, reverb, settings, play(id) with panning
      synth.ts             Tone and noise voices with envelopes, glides and filters
      sfx.ts               The sound effect recipes
      cues.ts              Which sound a skill, status, surface or hit makes (pure)
      compose.ts           Seeded bar-by-bar composer: moods, scales, stings (pure)
      music.ts             Lookahead sequencer, crossfades between moods, stings
    render/
      view.ts              ViewModel: what the screen shows (lags the rules while animating)
      director.ts          Turns events into a timed show on the ViewModel
      fx.ts                Particles, beams, projectiles, floating text, lights, shake
      world.ts             Draws a frame: camera, terrain, starfield, fog, surfaces,
                           y-sorted actors, lighting, overlays (sight, telegraphs)
tests/                     Vitest suites
scripts/simulate.ts        Headless balance simulation: the AI plays contracts
```

## Principles

**1. The core is a pure library.** `src/core` never touches the DOM, time or global
randomness. That keeps it testable, lets the sim play hundreds of contracts headless,
and makes a future port (another front end or a server) a matter of rewriting `client/`.

**2. Determinism.** All randomness flows through an `RngState` stored in the state being
mutated (`CombatState.rng`, `ExpeditionState.rng`). A contract's site comes from its fixed
seed, so the same contract is always the same map. Each fight forks its seed from the
expedition, so one fight's dice don't reshuffle the next.

**3. Plain-data state.** `MetaState`, `ExpeditionState` and `CombatState` are
JSON-serialisable. The client saves the whole expedition, mid-fight included, and resumes
on reload. Clone with `structuredClone` for what-if analysis.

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
source of truth for the rules. Events come out in causal order, so a chain reaction is a
run of `burst` and `surfaceReaction` events the client can play one by one.

Exploration follows the same idea with functions instead of a command union:
`moveParty`, `ambush`, `pickUp`, `useMedgel`, `extract` mutate the `ExpeditionState` and
return `ExploreEvent[]` (`stepped`, `revealed`, `collected`, `spotted`, `fightStarted`...).

**5. Shared queries.** Hit chance, save odds, valid targets, areas, opportunity attack
warnings, forced-move predictions, siphon conditions and telegraphed tiles come from
`combat/queries.ts`; visibility, sight ranges and tree node status come from
`expedition/explore.ts` and `progression/tree.ts`. The engine, the AI *and* the UI use
them. What the tooltip says is what the rules use.

**6. Data-driven content.** Skills are compositions of a targeting rule, a resolution
rule and a list of effects. Tree nodes, contracts, items and room themes are data too.
`validateContent()` cross-checks all of it.

## Data flow

```
MetaState ──(board.ts: available contracts)──► client picks contract + party
    │
    └─ startExpedition(meta, contractId, party) ─► ExpeditionState
            │   mapgen(contract.site) → map, rooms, airlock, groups, objectives
            │
            ├─ moveParty / ambush ──► spotted? ──► startFight ─► CombatState (on the site map)
            │                                         │ applyCommand ... combatEnded
            │                     ◄── endFight ◄──────┘ carry-over: HP, map, haul, XP
            │
            └─ extract / wipe ─► ExpeditionResult ─► applyResult(meta) ─► MetaState
                                 (patterns, rewards, XP, level-ups, completion)
```

### Settings (sci-fi or fantasy)

A setting changes words only: ids, numbers and rules are identical, so saves, tests and the
sim cover both (`tests/setting.test.ts` checks that fantasy changes no id or number, that
switching back restores every original, and that a contract plays out the same).
`MetaState.setting` holds the choice (missing means sci-fi); the creator picks it for a new
game and the app calls `applySetting` on load. `applySetting` is the core's one piece of
module state: it rewrites the display text of the content tables in place and keeps the
originals for the way back. It holds words only, so the rules stay deterministic.
Fantasy text comes from hand-written text by id, then fantasy names by id (also swapped
inside other text), then the glossary. The client runs the same glossary over the page's
own words (`settingText.ts`); `data-keep-words` opts an element out.
Fantasy art lives in `art/fantasy.ts` (class sprites, foe palettes, faction banner colours),
`art/biomes.ts` (six site biomes: castle dungeon, dwarven fortress, mushroom cave, dark forest
roots, sunken temple, crystal caverns; `biomeFor(faction, seed)` picks one per site, art only),
`art/caravan.ts` (the hub as two road-wagons on a dusk road) and `fantasy.css` (`body.fantasy`).
Sci-fi sites use the same six biome slots (`art/scifiBiomes.ts`): derelict hulk (the classic
deck, drawn by `terrain.ts` itself), foundry station, xeno hive, void-torn wreck, Signal chapel
and crystal tomb. `themeFor(faction, seed)` picks the slot in both settings.
Canvases are cached per setting (`pixels.ts`). Sound is not themed yet.

### Save data

`MetaState` holds:
- `roster`: crew members with `xp`, unlocked tree `nodes`, installed `implants` and an
  8-slot `bar`. Level, skill points, sockets and stats are **derived**, never stored.
- `known`: skill patterns and schematics the ship owns (shared knowledge).
- `inventory`: psi points, void runes and uninstalled implants.
- `ship`: power core tier and installed plants.
- `contracts`: per contract, whether it was completed and which objectives' rewards were
  already collected (so a replay pays XP only).

Saves carry a version number. On a version mismatch the client starts a new save and says
so; the prototype does not migrate saves.

### Time, doors and patrols

Exploration runs in ticks: one per crew step (`moveParty`) or per `wait`, and two per
step while `exp.sneaking`. After the crew steps, every hostile with a `route` (a patrol's
beat, or an `investigate` walk after a fight was heard) takes one step; patrols turn at
the ends, investigators stop and drop the route. `planMove` runs the same walk on copies
to report `spottedAt` and `doorAt`, so the warning matches what happens. Doors live in
`GridMap.doors` (`'x,y' → {open}`); `los.ts` treats a closed door as opaque, and
`openDoor` (crew, hostiles, or any combat unit entering the tile) opens it and its
double and clears the sight cache. The client replays `stepped` events (crew and hostile
moves) from a snapshot of hostile positions, because the rules state is already at the
end of the walk.

### Combat on the site map

A fight uses the expedition's map as is (up to about 70×50). Only the crew and the groups
involved take part; other groups stay where they are. The fight's `CombatState` gets the
archive (patterns the ship knows, plus this haul) and `hunts`: each open Hunt's named
carrier in the fight and the pattern it is wanted for. `wantedSkills` (new patterns plus
the Hunt pattern) is what the AI, held reactions and the HUD treat as worth a siphon.
When the fight is won:
- the map comes back with destroyed props gone and temporary surfaces burned out,
- crew keep their HP; downed crew get up with 1 HP; shields and cooldowns reset,
- siphoned patterns go into the haul and complete matching Hunt objectives,
- defeated hostiles are removed and give XP,
- a spoils offer is made (`expedition/spoils.ts`): one of a pattern from the beaten
  rank-and-file foes, their loot, or the fight's XP again. Taken patterns and XP live in
  `exp.spoils` and come home on a wipe too; `extractBlocker` waits for the choice.

Out of combat, each tick heals every crew member by `regenPerTick` (5% of max HP); `moveParty`
and `wait` report it as one `recovered` event. At fight start `createCombat` calls the
summon of every companion skill (`SkillDef.companion`) on a unit's bar beside it, with a
duration of `WHOLE_FIGHT`.

### Wind-ups and the siphon channel

A skill with `windup: true` (all elite skills, and Neural Siphon) does not resolve when
used. The caster gets a `casting` record (skill, target tile or unit, the fixed area) and
its turn ends. At the start of its next turn the skill resolves, unless the cast was
interrupted: stunned, Surprised, downed, killed or moved by force. A unit-targeted cast
fizzles if the target left line of sight. The siphon is the same mechanism: its
resolution captures the pattern instead of rolling.

## Extending

### Add a skill

Add an entry to `src/core/content/skills.ts`:

```ts
{
  id: 'cryo_round',
  name: 'Cryo Round',
  description: '1d8+power kinetic and Rooted for 1 turn.',
  slot: 'utility',                    // weapon | heal | utility | elite (a category; bars have 8 open slots)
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

Then:
1. Put it in a class tree (`content/trees.ts`) so crew can learn it.
2. If it is capturable, give it to at least one enemy (`content/enemies.ts`), and make sure
   some contract fields that enemy, so the pattern can be obtained. `validateContent()`
   fails otherwise.
3. Elite skills get `windup: true` (tested).

New skills can also go in `content/arsenal.ts`, which has helpers (`skill`, `attack`,
`save`, `dmg`, `scaled`, `status`) that fill in defaults. A skill nobody should be able
to siphon (a schematic weapon or kit) has `capturable: false` and needs a `schematic`
reward on some contract instead of an enemy carrier. Every skill also needs an icon
glyph in `client/art/icons.ts#SKILL_GLYPH`.

Damage effects take an optional `bonus` (`{ when: status | 'wounded' | 'casting' |
'shielded', dice }`) and `drain` (fraction of HP damage healed by the caster). Other
effect types: `consume` (remove a status after a bonus used it), `strip` (remove buffs),
`swap` (trade places). `queries.ts#bonusApplies` decides bonuses for rules, AI and HUD.

`summon` effects (`{ summon, duration, count? }`) call units from `content/summons.ts`.
`resolve.ts#summonUnits` adds them to `state.units` (ids `owner~summon~n`, never reused:
dismissed summons stay as dead units) and to `state.order` right after the caster.
`CombatUnit.summon` links a summon to its caster; `engine.ts` counts it down at the end
of its turns and `checkOutcome` ignores summons. The client adds the view mid-show
(`ViewModel.addUnit` on the `summoned` event) and draws summons by template id; the HUD
leaves crew summons to the AI. A summon skill needs a `tile` target with `requireEmpty`.

The AI values skills from their effects automatically. A new **effect type** needs a case
in `resolve.ts#applyEffectToUnit` and in `ai.ts#valueAgainst`.

### Add an item (throwable or consumable)

Items live in `content/supplies.ts` and are `SkillDef`s with `slot: 'item'`, `cooldown: 0`,
`capturable: false` and no wind-up (`validateContent()` checks all three). Nothing else in
the combat rules is item-specific: `CombatUnit.charges` holds what a unit carries,
`queries.ts#skillBlocker` says "None left" at 0, and `resolve.ts#executeSkill` spends one
charge. Crew charges come from their belt (`ExpeditionCrew.belt`, packed from
`meta.inventory.supplies` in `startExpedition`), hostile charges from
`EnemyTemplate.items` (never from `skills`). `fight.ts#finishFight` copies the remaining
charges back. `results.ts#returnedSupplies` adds `RESTOCK` to whatever is left and
`applyResult` puts it into the stores. Caches (`Site.caches`, from `mapgen.ts#CACHE_ITEMS`)
are picked up in `explore.ts#collect`. A new item also needs a glyph in
`client/art/icons.ts#SKILL_GLYPH`.

### Add a parley

Write a `ParleyDef` in `content/parleys.ts` (speaker, opening line, options) and put its id
on a contract group (`GroupDef.parley`). `validateContent()` wants: the group holds no Hunt
carrier, every parley is used, each has an option with no requirement and no cost, and
`desert` only on options that end in a fight or ambush.

Flow: `fight.ts#engage` runs whenever a hostile spots the crew (also right after a fight).
If its group has a parley it hasn't had and no other group is watching, it sets
`exp.phase = 'parley'` and `exp.parley`, and emits a `parley` event; otherwise it starts the
fight. `expedition/parley.ts#chooseParley` pays costs, applies extras and then calls
`startFight`, `startParleyAmbush` or marks the group `calm`. `vision.ts#watchingHostiles`
skips calm groups (so they neither spot, hear nor join); `liveHostiles` still includes
them for ambushes, and `commitFight` clears `calm` on every group in a fight. The
autopilot answers with `autopilot.ts#preferredParley`.

### Add story beats

Add `StoryBeat`s to the contract's entry in `content/stories.ts` (helpers `arrive`, `see`,
`got`, `beaten`, `home`). A beat's id is its index, kept in `exp.beatsSeen`, so append new
beats rather than reorder old ones (saves remember indexes). `expedition/story.ts` fires
them: `arrivalBeats` (the client calls it when the expedition screen opens),
`sightBeats` (after each step's `reveal` and after fights), `collectBeats` (in
`collect` and `completeHunts`), `defeatBeats` (in `finishFight`), and `epilogue` (read by
`previewResult`). They come out as `story` explore events, which the client shows in its
comms box. `validateContent()` checks the groups, objectives and speakers they name.

### Add a tree node

`content/trees.ts`: a node has an id, branch, parent, cost (skill points), what it grants
(a skill or a stat bonus) and an optional key (pattern known, void rune, psi points).
Starting nodes cost 0 and are unlocked at level 1. Keys must be obtainable from some
contract (validated).

### Add a collectible

Implants, plants and modules live in `content/items.ts`. A contract reward is a `Reward`
union in `content/contracts.ts` (`pattern`, `schematic`, `implant`, `artifact`, `psi`,
`rune`, `recruit`, `plant`, `module`, `core`). A new reward kind needs a case in
`expedition/results.ts#grantReward` and a line in `progression/board.ts#rewardLabel`;
`content/index.ts#rewardSources` finds the contracts that pay one.

What plants and modules do is read only in `progression/ship.ts`: med-gel and crew stat
bonuses are applied in `startExpedition`, XP (and bench XP, escape pods) in
`previewResult`, belt charges in `startExpedition`, the restock in `returnedSupplies`,
and the rest becomes `ExpeditionState.perks` (vision in `vision.ts`, downed HP in
`finishFight`, summon turns via `UnitSpawn.summonTurns` into `summonUnits`, a known
layout in `startExpedition`). A Mk II refit is a module with `upgrades: <base id>`;
`grantReward` installs the base room with it. `tests/ship.test.ts` checks that every
implant, plant, module and artifact is paid by some contract.

### Add a contract

`content/contracts.ts`: name, briefing, faction, tier, threat, a site recipe (seed,
room count, themes), enemy groups (templates, which room, optional name), objectives
(kind, room, XP, rewards) and requirements. Give it an arrival story beat
(`content/stories.ts`) and a face for its client (`client/art/looks.ts`); both are
tested. Check the map in the browser and run `npm run sim`. The contract named by
`FINALE` shows the ending (`client/screens/ending.ts`) when it comes home.

### Add a set piece

`content/setpieces.ts`: an ASCII room (legend at the top of the file) with a floor ring
on its edge, guard marks `1-9`/`A-I` and objective marks `o`/`O`. A contract uses it with
`site.piece`; its target group gets `piece: true` (members stand on the marks in order)
and so may target-room objectives. `mapgen.ts` places the piece on the far side from the
airlock, stamps it over the corridors (`stampPiece`), retries until it ranks as the
target room, and skips theme dressing there. `tests/setpieces.test.ts` checks the ring,
that every walkable cell is reachable, enough marks, and the placement.

### Add a room theme

`expedition/mapgen.ts` (`THEMES`): a function that dresses a room's tiles with props,
cover, platforms, pillars and surfaces. Give it a floor style in `client/art/terrain.ts`
if it needs one.

### Add an artifact

`content/artifacts.ts`: an `ArtifactDef` is a list of triggers. The rules read them from
`CombatUnit.artifact` (copied from the crew member through the expedition and fight):
- `damage` bonuses: `queries.ts#damageBonuses` (rules, AI and HUD preview share it).
- `while` stat bonuses: `queries.ts#stat`.
- `fightStart`, `turnStart`, `kill`, `crit`: `resolve.ts#fireArtifact`, called from
  `createCombat`, `startTurn`, `incapacitate` and `resolveAgainst`.
- `lastStand`: `resolve.ts#dealDamage` (spent once per fight, `lastStandUsed`).
Give the artifact a contract reward (`{ kind: 'artifact' }`); a test checks every
artifact is paid somewhere. A new trigger kind needs a hook in the rules and a line here.

### Add a status, surface, prop or enemy

- Statuses: `content/statuses.ts` (`modifiers`, `flags`, `tick`). A new flag needs handling
  where flags are read (`queries.ts`, `engine.ts`).
- Props: `content/props.ts`, plus art in `client/art/sprites.ts` (`PROP_ART`). Room themes
  decide where props go.
- Enemies: `content/enemies.ts`. Elites and bosses carry at least one elite skill (tested).
  Art: `HOSTILE_ART` in `client/art/sprites.ts`; new skills need a glyph in
  `client/art/icons.ts`. A new faction also needs a terrain theme
  (`client/art/terrain.ts`), a display name (`client/format.ts`), a face style in
  `looks.ts#lookForTemplate` (the Lattice use the `crystal` head) and a row in
  `client/gallery.ts`.
- Summons: `content/summons.ts` (`SUMMONS`, plus the skill in `SUMMON_SKILLS`). Art goes in
  `HOSTILE_ART` under the summon's id (both sides use it); drones go in `HOVERING`.

## Testing

- `npm test`: dice/RNG/grid, combat rules (action economy, cooldowns, cover, high ground,
  shields, reactions, statuses, surfaces, downs), wind-ups and interrupts, the siphon
  channel, the environment (bursts, chains, falls), the AI (telegraphs, interrupts,
  environment), progression (levels, trees, keys, bars, implants), contracts and content
  validation, site generation invariants (connected, reachable objectives, fixed seeds),
  exploration (fog, detection, ambush, pickups, extraction, wipes) and simulated contracts.
- `npm run sim`: plays every contract with the AI and reports success rate, fight length
  and captures (see DESIGN.md, Balance).
- Tests build tiny arenas with `mapFromAscii` and hand out turns with `giveTurn`
  (`tests/helpers.ts`).

## Client notes

The client is framework-free: a small `h()` DOM helper, an `App` router, and pixel-art
canvases for the ship and the site.

- **Art is code.** Sprites are ASCII templates plus palettes (`art/sprites.ts`); the
  builder adds the outline and rim light. Terrain is generated from the map and a faction
  theme. There are no image files to load.
- **Native resolution.** The world is 16 px per tile, drawn through a camera onto a canvas
  scaled by a whole number with `image-rendering: pixelated`.
- **Rules first, show second.** On a command the rules state jumps ahead at once.
  `Director.play(events)` schedules each event on a timeline and moves the `ViewModel`.
  When the queue drains the view `sync`s to the rules state. Input waits for the show;
  Space skips it. Exploration steps play the same way at walking speed.
- **One thing at a time.** Each skill use shows an announcement banner, and the camera
  pans to the actor.
- **AI pacing.** Hostile turns (and auto-battle) run one `decide()` command at a time,
  each after the previous one has finished animating.
- Rule numbers in tooltips all come from core queries. `Math.random` is fine in the client,
  for cosmetic jitter only.
- **Sound is code too.** `audio/sfx.ts` holds a recipe per sound (oscillators and noise
  through envelopes and filters). The director and screens call `audio.play(id, { pan })`;
  the expedition screen pans and attenuates by the camera. The AudioContext starts on the
  first click or key press (browsers require it). `audio/compose.ts` writes each bar of
  music from a seed (mood, bar number), so loops vary but replay the same; `music.ts`
  schedules notes 120 ms ahead and crossfades between moods. The screen picks the mood:
  title, hub, exploring, combat, or boss when a live boss is in the fight.
- **Poses.** `poseRows()` derives frames from a sprite template (the top body shifts or
  sinks a pixel, one foot lifts), so every unit animates without hand-drawn frames. The
  director holds a pose on the `UnitView` (`pose`, `poseUntil`) for attacks and hits and
  sets `casting` during wind-ups; `world.ts` picks walk or breathe frames otherwise.
- **Portraits** are drawn from a `Look` (`art/faces.ts`). Crew have hand-picked looks;
  enemies get one from their faction and palette, varied by name; clients and story
  speakers are listed in `looks.ts` (the portrait test checks that every one has a look).
