# Delve — Game Design

A 2D sci-fi tactical RPG. You run the *Magpie*, a salvage ship, and its crew. You take
contracts from a bounty board and explore derelicts, stations and alien hulks to bring
back specific things: abilities ripped from named foes, implants, psi points, void runes,
weapon schematics, drone recipes, stranded crew, a strange plant, power cores for the ship.
Everything you bring home makes a particular crew member, the crew or the ship stronger.

Two references set the bar:

- **Guild Wars (Reforged)** for builds: a small skill bar you fill from a growing
  collection, elite skills hunted from specific bosses, skills locked in once you leave
  the outpost, and counterplay through interrupts.
- **Baldur's Gate 3** for play: explore a hand-shaped place, spot the opportunities,
  choose where and how to start the fight, and fight turn by turn with the environment.

Status markers: ✅ built (milestone M1, see [ROADMAP.md](ROADMAP.md)) · 🛠 being built · 🔭 later.
Requirements are numbered in [REQUIREMENTS.md](REQUIREMENTS.md); player-facing user stories
are in [USER_STORIES.md](USER_STORIES.md).

---

## Pillars

1. **Every reward is a target.** No random drops. The bounty board says what a site holds,
   who guards it and how dangerous it is. The risk is whether you get it out.
2. **Your build is yours.** Each crew member levels up, spends points in a class skill tree,
   and fills an 8-slot skill bar. The strongest nodes need something you brought back from a
   delve, so every contract moves a specific character forward.
3. **Explore, then fight on your terms.** Sites are maps you walk through, not menus. You
   see enemies before they see you, read the room, and decide how the fight starts.
4. **Readable tactics.** One thing happens at a time and is announced. Big attacks are
   telegraphed a turn ahead. Every number the rules use is shown before you commit.
5. **Grow into complexity.** Start with two crew, four skills each and a small wreck. Crew,
   skills, ship systems and site size all grow with you.
6. **Enemies play by the crew's rules.** Every hostile is a stat block plus ordinary skills
   from the same list the crew uses. If a scav warlord can Seismic Slam, so can your
   Vanguard once you take it from him. ✅

---

## The loop ✅

```
        ┌──────────────────────────── The Magpie (hub) ───────────────────────────┐
        │  Bounty board · Crew quarters (levels, skill trees, bars) · Ship systems  │
        └──────┬───────────────────────────────────────────────────▲─────────────┘
               │ accept a contract, pick crew, lock skill bars       │ XP, rewards,
               ▼                                                     │ unlocks
   Explore the site ──► spot enemies ──► fight in place ──► collect targets ──► extract
        ▲                    │ (ambush: surprise round)          │
        └────────────────────┴───────────────────────────────────┘
   Wipe: back to the ship with nothing from this contract.
```

## The start: a playable life path ✅

**Before M6** a new game dropped you on the Magpie with Rook and Sabine, a stocked store, the
starting patterns in the archive and every station open. You never decided who you were, and
the systems around the fights (skill tree, bar, belt, archive, hydroponics, modules) were
never introduced: the first lesson waited inside the first contract.

**Goal:** the first 20–30 minutes make you someone, teach the game by playing it, and end
with you taking the Magpie. Whatever the prologue teaches, the tier-1 tutorials stop
repeating.

**Options weighed.** A character creator alone gives a face but no reason to care. A ship
creator fights the story: the Magpie is named in over a hundred lines and drawn as the hub.
A free crew creator would dilute the recruits, who are written characters with portraits,
story lines and contracts of their own. A **life path** gives all three a place: a short
creator for your face at the start, the life path's choices in the middle (each followed by
playing what it led to), and the ship's choices at the end, once it is yours.

### You: the captain

- A crew member like any other: a class, levels, a skill tree, a bar, a belt, implant
  sockets and an artifact socket. The captain fights, levels up and can stay aboard like
  anyone else. Lines spoken by the party's leader are the captain's when they lead.
- **The creator** (one screen, before the life path): a name and a face built from the
  portrait parts the game already draws (skin, hair style and colour, eyes, eyewear, facial
  hair, scars and tattoos, earring, headset), plus outfit and trim colours, which also
  tint the captain's class sprite. A live preview, a Randomise button, and a mirror in the
  crew quarters to change it later.
- From the life path: a class (career), a small trait (origin) and a keepsake artifact
  (the break).

### The life path

Three choices about your past, each followed by playing what it led to, then the ship:

| Step | You choose | It decides | Then you play |
|---|---|---|---|
| 1. Born | Where you grew up (5 origins) | A trait, a parley tag, an old contact | — |
| 2. Trained | What you did for a living (7 careers) | Your class and its five starting skills | Chapter 1: The last job (alone) |
| 3. The break | What ended that life (4 breaks) | A keepsake artifact, which faction it is personal with | Chapter 2: Getting out (with Rook and Sabine) |
| 4. The Magpie | Who comes with you: Rook or Sabine | Your first crewmate; the other one is your first contract | Chapter 3: Claiming the Magpie |
| 5. The ship | A livery and the first repair | Hub and title colours; a small starting perk | — (the hub opens) |

**Origins** (a trait worth about one stat point, and a tag that opens parley options):

| Origin | Trait | Parley tag opens options with | Old contact |
|---|---|---|---|
| Dockside, the Drift | Streetwise: +1 initiative | Scavengers, dock crews | Moll |
| Consortium habitat | Schooled: +1 accuracy | Ironmark, corporate security, synthetics on a contract | The Salvage Court |
| Choir commune | Steady: +1 to Mind saves | The Choir | Ves'tari (her rescue becomes personal) |
| Frontier colony | Hardy: +3 max HP | Xeno packs that haven't decided yet, colonists | The Hydroponics Guild |
| Freighter-born | Void legs: +1 to Reflex saves | Free Traders, pilots, the Lane Authority | The Free Traders |

**Careers** set the class: Belt Militia marine (Vanguard), bounty tracker (Marksman), yard
engineer (Engineer), clinic medic (Medic), psi-sensitive (Psion).

**Breaks** set a keepsake (a weak artifact, about half as strong as a contract's) and which
faction's contracts mention you (a few extra story lines there):

- *Claim-jumped:* the Ironmark Company took the ship you served on.
- *The clan debt:* you took the fall for a scavenger clan.
- *The void job:* a salvage run came back from the gate wrong.
- *The tomb:* a survey crew went into crystal halls and you came out alone.

### The chapters

Three short contracts on hand-made sites (3–6 rooms), never on the board. Their hostiles
come at their template's stats, not scaled by threat or difficulty: they are lessons. A wipe
restarts the chapter; nothing is lost. Chapters pay no XP and no rewards: the prologue's end
puts everyone at level 2 (150 XP) and restocks the stores, so the played prologue and the
quick start give the same save. A pattern siphoned in a chapter is kept, as a bonus. Each chapter teaches a few things, through hints
that fire when the thing first matters and "walk here" steps marked on the floor:

1. **The last job** (alone): moving, the camera, fog of war, sight cones and being
   spotted; the first fight (action, bonus action, movement, hit chance, cover, ending
   the turn) with your four class skills. One map, seven career versions of the job (the xeno-handler locks the gene farm's pens beside
   her wolf, the morgue technician raises the cultists she kills): the
   marine holds a door, the tracker takes the high ground, the engineer sets off a fuel
   cell, the medic stabilises a downed client, the psion stuns. Each version has its own
   named foe at the back (Silas Varr for the tracker, Elder Thessaly for the psion). It
   ends with the break.
2. **Getting out** (with Rook and Sabine, met where the break left you: a Company brig, a
   clan pen, a hulk gone Hollow, a crystal hall): selecting one crew member, doors that
   block sight, a patrol's beat and sneaking past it, a parley (two origins open an
   option in each break's parley), a supply cache and a thrown grenade, a chain reaction. At the end the
   shuttle has room for two: you choose **Rook or Sabine**. The other holds the door and
   is taken.
3. **Claiming the Magpie** (the captain and the one you chose): a salvage ship adrift
   with a dead reactor and scavengers aboard. Objectives and the haul, a named foe
   (Gutter), props, restarting the reactor (the Core Mk I) and sealing the airlock. The
   Magpie is yours. No standard scavenger has a wind-up, so wind-ups and interrupts stay
   with Distress Beacon.

Then **the ship**: pick a livery (hull and trim colours for the hub and title art) and the
first repair: patch hydroponics (a Patch Fern: +1 med-gel), stock the lockers (+2 grenades,
+2 stims) or jury-rig the scanners (+1 tile of vision until a Sensor Suite replaces it).
The name stays *Magpie*: it was painted on the hull when you found her, and the story uses
it everywhere.

### The first hour aboard

- **A guided first visit:** the hub lights up one room at a time. Crew quarters first (the
  prologue's XP put everyone at level 2: spend the first skill points, put the new skill
  on the bar, pack the belt), then the bridge and the first contract.
- **Shakedown Run becomes "Back for them":** the first contract rescues whoever stayed
  behind, so the party is full (three) after one contract instead of four. Its movement
  hints go; the prologue taught them.
- **Firebug Nest, The Bruiser and Distress Beacon keep their lessons** (props and ambushes;
  slotting the siphon and capturing; wind-ups, interrupts and rescues). The prologue leaves
  them out on purpose, so the first contracts still have something new.
- **Stations open as they matter:** the archive with the first capture or schematic,
  hydroponics with the first plant, the modules panel with the first module. A sealed room
  says what opens it.
- **The captain's log:** a short checklist on the bridge for the first hours (spend
  points, slot a new skill, take a contract, capture a skill, unlock it, install an
  implant, restore a module). Items tick themselves; the log folds away when done.
- **Hints are saved with the game:** seen once per save instead of once per visit, and
  Settings can switch them off or reset them.

### Quick start and old saves

- **New game** asks: play the prologue (recommended for a first game) or **Quick start**:
  the creator and the four choices on one screen, then straight to the hub with exactly
  what the prologue would have given (crew, XP, keepsake, stores, repair).
- Saves from before the prologue keep their crew and have no captain; everything that
  reads the captain treats it as optional.

### How it fits the code

- Content: origins, careers, breaks, liveries, repairs and scenes in `content/lifepath.ts`;
  keepsakes in `artifacts.ts`; the chapters, their parleys and story beats in
  `content/prologue.ts`, marked `prologue` (never on the board: `BOARD_CONTRACTS` leaves
  them out); whole-site layouts in `content/sites.ts`. All validated like the rest
  (`validateLifePath`).
- Rules: `progression/captain.ts` builds the captain from the choices, moves the prologue
  from step to step (`last_job`, `break`, `getting_out`, `companion`, `claiming`, `ship`,
  `done`), and answers the first-hour questions (`captainsLog`, `sealedRoom`,
  `firstVisit`). `MetaState` gains `captain` (name, appearance as plain strings, the
  choices), `prologue` (the step reached) and `seenHints`. The origin trait is a stat bonus
  in `crewStats`. Parley options gain `requires: { origin }`, met only by a captain in the
  party.
- Maps: a hand-made layout the size of a whole site (the set-piece legend plus `@` start,
  `=` exit, `,` corridor and `*` walk-here marks). New hint triggers (patrols, doors,
  parleys, supplies) and a `reach` beat for walk-here steps, drawn on the floor as pulsing
  brackets.
- Client: the creator (live preview from `art/faces.ts`, Randomise, a quick-start panel),
  the prologue screen (chapter cards and the three choice scenes), the guided-hub banner,
  sealed stations, the captain's log on the bridge and the mirror in the crew quarters. The
  captain's sprite takes their outfit and trim colours; the hub's hull takes the livery.
  No rules.
- Tests (`tests/lifepath.test.ts`): every combination of choices (3,000) gives a valid
  captain; the autopilot finishes every chapter for every career, break and companion;
  quick start and the played prologue give the same save; every scene speaker has a face.
  The sim starts each campaign from a quick start whose choices rotate with the run.

**Risks, and how they went:** length (each chapter 5–8 minutes, or the start drags);
tier-1 balance, since the party is full after one contract instead of four and the
captain can be any class (retuned with the sim, see Balance targets); five career
versions of chapter 1, kept cheap by sharing one map and changing lines, hints, the
objective and the named foe.

## The ship (hub) ✅

The *Magpie* is the hub, drawn as a cross-section of the ship. Each station is a room:

| Station | Does | Grows with |
|---|---|---|
| Bridge: bounty board | Lists contracts you can take | Power core tier (more and bigger contracts) |
| Crew quarters | Levels, skill trees, skill bars, implant sockets | Recruited crew |
| Reactor | Shows the power core tier: party size and contract tier | Power cores |
| Hydroponics | Med-gel, crew stats or XP on every contract | 10 plants |
| Modules | Rooms restored with salvage: one fixed perk each | 9 modules, 6 Mk II refits |
| Archive | Every skill pattern and schematic the ship knows | Captures and finds |

Power core tiers: **Mk I** (party 3, small sites), **Mk II** (party 4, medium sites),
**Mk III** (party 5, large sites), **Mk IV** (party 6, tier 4; only Gate Station Kestrel
has one), **Mk V** (party 6, tier 5, and every crew member starts each fight with +4
shield; a folded star from the Curator's Archive).

**Hydroponics** grows every plant you bring home; each gives something on every contract:
Lumen Vine and Ghost Orchid +1 med-gel each, Ironroot +4 max HP, Shield Lichen +2 shield,
Focus Lotus +1 initiative and Mind saves, Quickthorn +1 Reflex saves, Bitter Kelp +1 Body
saves, Redbean Shrub +2 initiative, Prism Lily +1 Defense (all for every crew member),
Memory Fern +10% XP.

**Modules** are rooms of the Magpie restored with salvage, paid by contract objectives:

| Module | Perk |
|---|---|
| Med Bay | +1 med-gel; crew downed in a fight get up with a quarter of their HP instead of 1 |
| Sensor Suite | The crew see 2 tiles further on expeditions |
| Fabricator | Crew summons (turrets, drones, hounds...) last 1 turn longer |
| Armory | Every crew member +1 accuracy on contracts |
| Psi Lab | +1 psi point whenever a contract is completed |
| Training Deck | +15% XP from contracts |
| Machine Shop | The restock after every extraction adds a stun grenade, an EMP grenade and a shield cell |
| Shuttle Bay | Each kind on a belt packs 3 charges instead of 2 |
| Escape Pods | A wipe still brings home the XP for foes defeated (never the haul) |

Six modules have a **Mk II refit**, paid by a tier 3–5 contract. A refit adds to the
room it improves, and finding the refit first restores the room too:

| Refit | Adds |
|---|---|
| Med Bay Mk II | +1 more med-gel; downed crew get up with half their HP |
| Sensor Suite Mk II | +1 tile of vision; the site's whole layout is known (dimly) on arrival |
| Fabricator Mk II | Crew summons last another turn longer (2 in all) |
| Armory Mk II | Every crew member +1 power as well |
| Psi Lab Mk II | Another +1 psi point per completed contract |
| Training Deck Mk II | Another +15% XP; crew who stay aboard get half the contract's XP |

All of it is read in one place (`progression/ship.ts`) and frozen onto the expedition at
launch, so a contract never changes under you.

## Factions ✅

| Faction | Fights like | Hunting ground for |
|---|---|---|
| Scavenger clans | Bruisers, gunners, medics, bombers; hounds | Vanguard, Marksman and Medic skills |
| Synthetics | Drones, androids, walkers, bastions | Engineer skills |
| Xenos | Swarms, ambushers, spitters, broods | Xeno skills for any class |
| The Choir (cult) | Thralls, mind-breakers, priests | Psion skills |
| **The Hollow** | Crews that came back through the void gate: husks, drifters, wardens, menders, engines, seers, the Hollow King | Void runes and relics (their void skills can't be siphoned) |
| **Ironmark Company** | Mercenaries in good armour: troopers, shieldbearers, marksmen, breachers, corpsmen, operators with drones, exo-frames, officers calling fire missions, the Iron Marshal | Disciplined squad skills: Pin Down, Kill Order, Shield Bash, Hold the Line, Breaching Charge, Trauma Injector; elites Hailstorm and Fire Mission |
| **The Lattice** | Precursor crystal constructs guarding the gate's builders' tombs: shardlings, sentinels, resonators, weavers, encasers, colossi, the Curator, the Architect. Crystal resists energy; the glass shardlings shatter under kinetic hits | Crystal skills: Crystal Shard, Prism Beam, Refraction Ward, Resonance Pulse, Encase and Shatter Strike (freeze, then break), Lattice Mend; elites Stellar Lance, Crystal Eruption and Starfall |

The Hollow arrive at tier 2 (The Pale Regent's Wake) and lead to the endgame: Gate
Station Kestrel pays the Core Mk IV, then three tier-4 contracts run through the gate to
the Hollow King. Every other faction gets one tier-4 contract too (Scrap Armada, Heart of
the Foundry, Brood World, Source of the Signal), paying spare implants and artifacts for
a party of six. A contract can mix factions (the Null Cathedral: a Choir ship the Hollow
took over).

**The campaign (M5).** The Ironmark Company jumps salvage claims from tier 2 and runs to
the Iron Marshal at tier 4; the Lattice wake at tier 3 (the Glass Tomb, where Dr. Isolde
Rhee joins) and lead through the Walking Door to the Curator's Archive, which needs the
Hollow King dead and pays the Core Mk V. Tier 5 (threat 7–8) closes every story: the
Company Blockade, Free Port Halcyon, the Last Hymn, the Leviathan, the War Foundry and
the Vault of Stars. The Company Blockade, the Vault of Stars and the Last Hymn open the
finale, **The Heart of the Gate** (threat 8): the Lattice and the Hollow together, the
Architect at the end. Completing it shows the ending (who said what, the crew, the
campaign's numbers); every contract stays on the board afterwards.

## Contracts (bounty board) ✅

A contract is authored data, not a random roll:

- **Site:** name, faction, size, and a fixed map seed. The same contract always has the
  same map, so you can learn it, fail, and come back with a better plan.
- **Primary objective** and **optional objectives**, each with a fixed reward:
  - *Hunt:* capture a skill pattern from a named foe.
  - *Retrieve:* pick up an item at a place on the map.
  - *Rescue:* reach a stranded crew member, who joins the roster.
- **Reward list:** every collectible and the XP for each objective, shown in full on the
  board.
- **Threat:** a 1–8 rating, the enemy groups you'll meet and any named elites or bosses.
  Threat scales the hostiles on site: rank-and-file hostiles get ×(1 + 0.25 × threat) HP,
  elites and bosses ×(1 + 0.1 × threat); every hostile gets +threat−1 power and
  +threat−1 accuracy, and from threat 3 up +1 defense and +1 to every save per two threat
  (⌊(threat−1)/2⌋).
- **Difficulty** (set on the ship's Log card, changeable any time): *Story* plays every
  contract one threat lower (never below 1), *Veteran* one higher. The brief shows the
  threat a contract will be played at.
- **Requirements:** a power core tier and earlier contracts.

Rules:

- You can **extract** from the airlock at any time when not in combat and keep what you
  hold. The contract counts as completed when its primary objective came home.
- A **wipe** sends the crew home with nothing from this contract: no items, no XP (with
  Escape Pods, the XP for foes defeated still comes home).
- Completed contracts can be **replayed** for XP. Rewards already collected stay collected.

### Story beats and named characters ✅

Every contract tells a small story over comms. Each beat is one line and fires once:
- **on arrival** (the client's briefing, often with a reply from the crew),
- **when the crew first sees a group** (a named foe taunts them, a crew member sizes it up),
- **when an objective is done** (a rescued recruit's first words, the client's relief),
- **when a group is beaten**, and
- **after extraction**, in the debrief, if the primary objective came home.

Speakers are the client, the party's leader, a crew member of a given class ("the
medic"), a specific crew member, or a named character: Knuckles, Gorran the Wall, Silver
Jo, the Foundry Mind, the Hollow King. A line for a class or crew member who isn't along is
skipped. Recruits speak on the contracts they are rescued from, and later on the ones
they hire you for (Taro, Mireille, Kaia, Ves'tari), with their own portrait when they're
in the party. Parleys (above, under Expeditions) add more lines from the other side.

## Crew, levels and skill trees ✅

### Crew
- Seven classes (disciplines): **Vanguard**, **Marksman**, **Engineer**, **Medic**, **Psion**,
  and the two callers who fight through others: **Biomancer** (fantasy: Druid; a bonded
  beast, pack commands, tangling growth, a feral graft) and **Necrotech** (fantasy:
  Necromancer; raises slain foes, bursts corpses, spends minions, drains life).
- You start with two crew (Rook, Vanguard; Sabine, Marksman). Fourteen more join through rescue
  objectives (16 in all: Vanguard Rook, Dutch, Brann; Marksman Sabine, Kaia, Wren; Engineer
  Taro, Juno, Hal; Medic Mireille, Oren, Isolde; Psion Ves'tari, Sable; Biomancer Tamsin, from
  the Spore Garden; Necrotech Corvin, from the Pale Wake). A recruit joins at the level of
  the least experienced crew member, so late rescues can keep up.
- **Secondary class** (Guild Wars dual profession): from level 4 a crew member may take a
  second class. They can then unlock that class's **skill** nodes (with the same keys),
  never its passives; its starting skills cost 1 point instead of 0. Changing or dropping
  the secondary class refunds its points (runes and psi points are not refunded). A
  Vanguard/Medic heals; a Marksman/Engineer lays turrets behind the rifle line.
- **Pair techniques** (content/pairs.ts): every pairing of two classes (21 in all, either
  order) has a title and a technique neither class knows alone: Vanguard/Necrotech is a
  Death Knight with Blood Oath, Marksman/Biomancer a Huntmaster with Hunting Party,
  Engineer/Necrotech a Galvanist with Galvanic Raise. Taking the secondary class teaches it
  on the spot (slotted if there is room); dropping the class forgets it. No foe carries
  them, so the only way to collect all 21 is to try the pairings; the crew screen counts the
  ones the ship has found (`meta.pairs`) and names a pairing's technique once found.
- Each crew member levels up individually from contract XP. Every crew member on the
  contract gets the XP for each objective brought home, plus 5 XP per threat point of the
  hostiles defeated.

| Level | XP | Gains |
|---|---|---|
| 1 | 0 | 5 starting skills |
| 2–12 | 150, 375, 675, 1050, 1500, 2400, 4000, 7000, 12000, 18000, 26000 | +2 skill points and +2 max HP per level; +1 power at 4, 8 and 12; an implant socket at 3, 6 and 11 |

The curve is steep at the top on purpose: crews reach level 6 around the start of tier 2,
level 9 around tier 3, level 10 by tier 4 and 11–12 during tier 5, so the late tiers are
not played at the cap.

### Skill trees
Each class has a tree of 26–48 nodes in three branches (the two callers have smaller trees
that lean on the xeno skills any class can learn) (e.g. Marksman: *Rifles*,
*Tactics*, *Field*): about 25 skills (four to six elites), three void skills and six
to eight passives. A node can grant a skill or a passive bonus (stats now; conditional
bonuses 🔭). The crew screen draws each branch as a tree, children under their parent.
To unlock a node you need:

1. its parent node,
2. skill points (skills 1, elite skills 2, passives 2), and
3. for many nodes, a **key** brought back from a contract:
   - **Skill patterns** (captured from foes) unlock that skill's node. Shared knowledge:
     any crew member of the right class can then unlock it.
   - **Schematics** unlock weapon and kit nodes (Flamer, Power Fist, Thunder Hammer,
     Coilgun, Scattergun, Longshot Rifle, Trauma Kit, Plasma Torch, Gauss Driver, Arc
     Lance, Flak Launcher, Defibrillator, Sedative Rifle, Bone Saw, Psi Blade, Mind Lance).
     No enemy carries these (but the Firebug's Flamer): they only come from Retrieve
     objectives. Shared knowledge.
   - **Void runes** unlock each class's three void skills (15 in all; the Psion's
     Oblivion is a void elite). Consumed by the crew member who uses it. Void skills
     can't be siphoned: the Hollow fight with them, so you see what a rune buys before
     you spend it.
   - **Psi points** unlock psionic nodes: 14 passives and six **psi techniques**, skills no
     foe knows (Mind over Matter, Precognitive Shot, Psi Capacitor, Empathic Surge,
     Thought Spear, Mind Fortress). Consumed.

Locked nodes say exactly which contract provides their key. Skill points are limited
(22 by level 12, against 50+ points of nodes), so two crew of the same class end up with
very different builds. **Respec** at the crew quarters is free and refunds every point;
runes and psi points that nodes used up are not refunded.

### Implants
Implants go into implant sockets (levels 3, 6 and 11). Installing one consumes it, so you
choose who gets it. 24 implants in three kinds:
- **Flat stats:** Targeting Eye, Subdermal Plating, Reflex Booster, Neural Lace, Adrenal
  Pump, Cortex Link, Bone Lacing, Shield Capacitor, Reflex Coil, Iron Will Chip, Leg
  Servos, Nanite Blood, Servo Frame, Combat Reflexes, Prism Eye.
- **Resistances:** Thermal Lining, Toxin Filter, Faraday Mesh, Psi Damper and Ablative
  Plates halve one damage type (the stronger affinity wins when several apply). Ablative
  Plates cost 1 speed.
- **Trade-offs:** Synthetic Muscle (+1 power and speed, -4 max HP), Kill Switch (+2 power,
  -1 Defense), Gyro Stabilizer (+2 accuracy, -1 speed), Lattice Graft (+12 max HP, but
  kinetic hits it harder).

### Artifacts ✅
Every crew member has **one artifact socket**. Artifacts are never used up: swap them on
the ship whenever you like. Where implants add flat stats, artifacts are **conditional**,
so they reward building around them. 36 artifacts, each paid by a contract's primary
objective:
- **Against a condition:** extra damage dice against Burning (Ember Charm), Poisoned,
  Bleeding, Marked, Chilled, Exposed, Rooted, Frozen, Blinded, below-half-HP, shielded or
  winding-up targets (Breaker Spike).
  These stack with a skill's own bonus, so a Burning-focused Engineer with an Ember Charm
  and Detonator hits very hard.
- **While you...:** +2 Defense or +2 power while below half HP (Grit Totem, Berserker
  Tooth), +2 accuracy while unhurt, +1 power and speed while your shield holds.
- **When something happens:** fight start (Focused, Hasted or Barrier), turn start while
  wounded (Regen Moss heals 1d4), on a kill (heal 1d8; Empowered; War Drum focuses nearby
  allies), on a critical hit (Hasted; Squad Tags focus nearby allies). The Marshal's Baton
  fortifies everyone near you at fight start.
- **Last stand:** once per fight, a blow that would down you leaves you at 1 HP (Phoenix
  Cell).
Summons are not trophies: on-kill artifacts ignore them. Combat shows a gold flash and
the artifact's name when one fires, and the inspector lists every unit's artifact.

### Skill bar (Guild Wars style)
- **8 slots**, any unlocked skills, **at most one elite**.
- Universal skills (Dash, Shove, Interact, Stabilise) are always available and take no slot.
- **Neural Siphon takes a slot**, like Guild Wars' Signet of Capture. Bringing the capture
  tool costs you a skill.
- Bars are set on the ship and locked for the contract.

### Supplies: throwables and consumables ✅
- Six **items**: Hand Grenade (3×3 blast), Stun Grenade (daze), EMP Grenade (strips shields),
  Stim Shot (heal and haste an adjacent ally), Smoke Bomb (a smoke cloud) and Shield Cell.
  Items are ordinary skills with the *item* slot: they take no bar slot, have no cooldown
  and are spent one charge per use.
- Each crew member has a **belt of 2 kinds**, set on the crew screen. At launch each kind
  packs up to **2 charges** (3 with a Shuttle Bay) from the ship's **stores**. Whatever is left on the belts goes
  back to the stores on extraction, plus a small restock (a grenade and a stim). A wipe
  loses everything on the belts.
- **Supply caches** sit in side rooms. Whoever walks onto one takes it onto their belt,
  even a third kind.
- Hostiles carry items too (scavengers throw grenades and patch up with stims, zealots
  and riot androids throw stun grenades), with the same rules.

## Collectibles ✅

| Kind | Example | Where | Used for |
|---|---|---|---|
| Skill pattern | Mag Tether, Deadeye | Siphoned from a carrier | Tree node of that skill |
| Schematic | Flamer | Retrieved | Weapon node |
| Implant | Targeting Eye | Retrieved | Implant socket |
| Artifact | Ember Charm | Primary objectives | Artifact socket (swap freely) |
| Psi point | — (stackable) | Retrieved | Psion nodes |
| Void rune | Rune of Hollowing | Retrieved | Void skill node of any class |
| Recruit | Taro (Engineer) | Rescued | Joins the roster |
| Plant | Lumen Vine | Retrieved | Hydroponics: med-gel, crew stats or XP per contract |
| Ship module | Med Bay | Retrieved | A fixed perk on every contract |
| Power core | Core Mk II | Retrieved | Reactor tier: party size, contract tier |

## Expeditions (exploring a site) ✅

- The site is one large map with fog of war. Crew reveal what they can see.
- **Out of combat** you move in real time: click to move the party (it follows the
  leader), or select one crew member to position them alone.
- Enemies stand in **groups**. Each enemy has a **sight range** (shown when you can see it)
  and needs line of sight. Step into it and combat starts.
- **Ambush:** use a skill on an enemy (or a fuel cell next to it) before you're spotted
  and combat starts with a **surprise round**: that group loses its first turn.
- Combat happens **in place** on the same map, with the groups that are involved. Groups
  nearby join in. When it's over, you keep exploring: HP carries over; shields and
  cooldowns recover.
- **Objectives** are marked once seen. Walk onto an item to take it. Captures happen in
  combat.
- **Wounds close out of combat, up to half HP:** every tick of exploring (a step, or a
  Wait) each crew member below half their max HP gets back 5% of it (at least 1). Past
  half, only med-gel, a medic or the Med Bay Mk II (three quarters) heal, so damage taken
  in one fight still matters in the next. Waiting heals, but patrols keep walking.
- **Med-gel** heals one crew member by half their max HP at once, out of combat.
- **Spoils after every won fight:** the crew takes one reward on the spot, the rest stays
  behind:
  - *Trace* of a skill a beaten rank-and-file foe carried (up to three on offer). Two
    traces of the same skill make its pattern; the ship keeps a single trace between
    contracts. Neural Siphon takes a pattern whole, and elite, boss and Hunt patterns are
    never on offer: the hunt is the fast road, traces the slow one.
  - *Loot*: the beaten foes' leftover items plus a supply find, onto one crew member's belt
    right away.
  - *XP*: half the fight's kill XP, for everyone on the contract.
  Traces and XP go into the haul: a wipe loses them. Loot follows the belt rules.
  Extraction waits until the spoils are taken. Prologue chapters offer none.
- **Extraction:** return to the airlock and extract.

### Stealth: doors, patrols, sneaking, noise ✅

- **Time moves with the crew.** Each crew step is one tick; **Wait** (Z) lets ticks pass
  while standing still. Nothing moves while you think.
- **Blast doors** sit at room mouths (pairs across a corridor). A closed door blocks
  sight both ways. Walking into one opens it (a double door opens as one) and the walk
  stops right there, so you see the room before you commit. Hostiles open doors too.
  In combat a unit stepping into a closed door opens it.
- **Patrols:** about one group per site walks a beat from its room toward the nearest room
  no other group holds, one tile per tick, turning at the ends. A beat turns back before it
  comes within 8 tiles of another group, so meeting a patrol is one fight, not three. The
  move preview simulates the patrol and warns where you would be spotted. A patrol in a
  corridor walks on; the crew stops short of it.
- **Sneaking** (C): hostiles notice the crew only within 3 tiles instead of 6, but
  patrols move two tiles per crew step. Good for slipping past a guard, bad for outrunning
  a beat.
- **Noise:** a fight is heard up to 14 tiles of walking from anyone in it. Unengaged
  groups within earshot leave their posts and come to look (they walk to spots near
  where the fight was). Clear a room fast, or expect company.

### Parley: choices that skip or reshape fights ✅

- Some groups **talk before they shoot**: scavenger gate crews, cult flocks, machines asking
  for clearance, even a feeding xeno pack that hasn't made up its mind. When such a group is
  the one that spots the crew (and nobody else is watching), the game pauses on its line and
  a short list of options. It happens once per group.
- Options can need a **class** ("[Engineer] Spoof a clinic staff ID"), a **skill on the bar**
  (Intimidate) or a **named crew member** (Dutch knows the yard boss, Taro built the foundry
  enforcers, Ves'tari and Sable know the cult's words). Some **cost** med-gel or belt items.
  Every parley has at least one option anyone can pick.
- Outcomes, shown on each option before you pick:
  - **Fight:** the fight starts as usual.
  - **Ambush:** the group is Surprised and the crew member who spoke acts first.
  - **Stand down:** the group goes back to its post (a patrol walks home the way it came)
    and ignores the crew (no sight cone, no noise, never joins a fight) until the crew
    attacks it. No fight means no XP from it.
  - Extras: the **rank and file desert** before the fight (the leader stays), the **map is
    revealed**, or they **hand over supplies**.
- Groups with Hunt carriers never parley: a Hunt needs a fight.

## Maps ✅

Sites are generated from a fixed seed per contract, from building blocks that read clearly:

- **Room shapes:** chamfered rectangles, circles, octagons, crosses, L-shapes and rings
  around a central core. No more rectangular boxes everywhere.
- **Corridors**, including diagonal ones, connect rooms in a network with loops, so
  there is more than one way in.
- **Room themes** decide the setup: a fuel depot (fuel cells, oil), a reactor (power
  nodes, coolant), hydroponics (toxic vats), a cargo bay (crates), a breached hall (open
  space), a chapel or a hive by faction, and since M5 an armoury (ammo crates that cook off
  in a fire), a crystal hall (resonance crystals that burst into a psionic shock when
  struck) and a cryo vault (cryo pods that freeze whoever stands next to them, coolant on
  the floor). Themes make situations you can recognise and exploit: a patrol standing next
  to fuel cells, a bridge over a hull breach, a shieldbearer beside an ammo crate.
- **Hull breaches** open rooms onto space. Anything shoved through is gone (crew and
  bosses catch the ledge). ✅
- **Raised platforms** give high ground. ✅ Pillars block line of sight.
- **Size grows with the power core tier:** about 3–4 rooms on small sites, 6–8 on medium,
  10–12 on large ones with side routes and optional objectives.
- **Doors** at room mouths block sight until opened (see Stealth). ✅
- **Set pieces** ✅: 24 contracts end in one of 13 hand-made rooms instead of a generated one: the
  Scrap Baron's throne hall behind barricades and fuel cells, a sealed reactor core, a
  high altar with pews and braziers, a brood chamber, the Null Well (a shaft into
  space in the middle of the nave), a breached bridge crossed by one gangway, a gun
  line over a killing floor, and a core vault behind a double blast door. M5 adds the
  Ironmark kill house (every line of fire meets in the middle, the brig at the back), a
  command deck, a prism hall ringed with resonance crystals, the star vault behind its
  double door, and the Heart of the Gate: a causeway over the void to the Architect. The
  guards stand where the designer put them.

## Tactical combat ✅

Turn-based on a square grid. **Octile distance everywhere**: orthogonal steps cost 1,
diagonals 1.5, so melee reach (1.5) covers all 8 neighbours.

- **Initiative:** d20 + initiative at the start of the fight; fixed order afterwards.
- **Action economy (BG3):** each turn a unit gets 1 Action, 1 Bonus Action, movement equal
  to its speed, and 1 Reaction (refreshes at the start of its own turn). Movement can be
  split around actions. Dash (action) doubles movement.
- **Attacks:** d20 + accuracy vs Defense. Natural 20 = critical (damage dice doubled),
  natural 1 = miss. Advantage when the target is Exposed or Stunned; disadvantage when
  the attacker is Suppressed or Dazed, the target is Evasive or in smoke or steam, or a
  ranged attacker has a foe adjacent. High ground +2 / −2. Half cover +2 Defense.
- **Saving throws:** Body, Reflex or Mind against DC 10 + power. Success halves damage and
  negates riders.
- **Damage types and shields:** shields absorb damage first and recharge after fights.
  Energy does double damage to shields; toxic and psionic bypass them.
- **Statuses (28):**
  - Damage over time: Burning (thermal), Corroded (toxic, −2 Defense), Bleeding
    (kinetic), Poisoned (toxic, −1 accuracy), Hexed (psionic, −1 power), Irradiated
    (energy, −1 Defense).
  - Control: Stunned, Rooted, Frozen (rooted, −2 Defense), Exposed, Suppressed, Dazed
    (suppressed, −1 speed), Chilled, Shocked, Slowed, Blinded, Weakened, Marked.
  - Buffs: Overclocked, Fortified, Regenerating, Hasted, Empowered, Focused, Barrier,
    Evasive, Enraged (+2 power, +1 accuracy, −2 Defense).
- **Skill mechanics** (all of them data on `SkillDef`, usable by crew and hostiles alike):
  - *Conditional damage*: extra dice against a target that is Burning, Poisoned, Bleeding,
    Exposed (any status), below half HP, winding up, or shielded.
  - *Consume*: spend a status for the bonus (Detonator spends Burning, Catalyst spends
    Poisoned): combos across crew members.
  - *Drain*: heal for part of the HP damage dealt (Vital Scalpel, Psychic Leech, Devour).
  - *Swap*: trade places with any unit; breaks a foe's wind-up (Displacement).
  - *Strip*: remove a foe's buffs (System Shock).
  - *Blood cost*: self-damage for a stronger effect (Transfusion, Empathic Link).
  - *Summon*: call units onto an empty tile (Deploy Turret, Combat Drone, Drone Swarm,
    Medi-Drone, Spore Pod, Unleash Hound, Spawn Brood, Call the Faithful, Phantom
    Double). See Summons below.
- **Summons** (13 kinds: auto-turret, combat drone, medi-drone, spore pod, attack hound,
  skitterling, risen faithful, psi phantom, splice wolf, razorback, hollow stalker, rigged
  corpse, void husk). Crew and hostiles call them with the same
  skills, so capturing the Broodmother's Spawn Brood gives the crew skitterlings.
  - A summon joins its caster's side, acts right after the caster and is run by the AI
    (crew summons too: they are drones and beasts, not crew).
  - It lasts a few of its own turns (2–3). Casting the skill again replaces the pack.
  - It **collapses when its caster goes down**: killing the summoner is the counterplay.
  - It never decides a fight (the last real foe falling ends it), carries nothing to
    siphon and gives no XP. Rooted summons (turret, spore pod) do not move.
- **Companions** (pets, drones, minions): a summon that stays the whole fight. Whoever has
  a companion skill on the bar starts every fight with it beside them, for free; using the
  skill calls it back if it fell. It still collapses when its owner goes down. Wingman Drone
  (Engineer, a combat drone), Loyal Hound (Marksman, an attack hound), Nurse Drone (Medic, a
  medi-drone) and Bound Thrall (Psion, a risen faithful). Each is a pattern carried by a
  hostile that walks in with its own companion: the Houndmaster, the Ironmark Operator and
  Corpsman, and the Blood Priest. The Biomancer starts with Bonded Beast (a splice wolf) and
  the Necrotech with Bone Thrall (a rigged corpse); the Hive Alpha and the Bone Cantor walk
  in with theirs.
- **Pack commands** (`command` effect): Pack Command and Hunting Party mark a foe, then each
  of the caster's summons that can reach it with an attack from where it stands strikes it
  at once, free. Where the pack stands matters.
- **Corpses**: a slain hostile (never a summon, never crew) leaves a body on the floor until
  a skill uses it. Reanimate (`raise`) stands it up on the caster's side for 3 turns at half
  HP with its own skills (no elites, items or summons), at most two at a time; Army of the
  Dead raises every body in an area. Corpse Burst and Harvest use a body up (`consumeCorpse`).
  Sacrifice spends one of your own summons in a blast (`consumeSummon`). Corpses are shared:
  a hostile Gravewright raises its fallen allies, so kill it first or burst the bodies.
- **Overgrowth** (surface): tangles (-2 Defense, -2 speed) and hides whoever stands in it,
  and burns like a fuel slick. Snare Vines, Wild Growth and Bio-Bomb grow it.
- **Reactions:** leaving a foe's melee reach provokes an opportunity attack. While the
  party has Neural Siphon slotted, crew **hold their reaction** against a foe that is below
  half HP and still carries a pattern you lack, so an automatic hit never kills a capture.
- **Downed:** crew at 0 HP are downed, not dead; an ally can Stabilise them.

### Environment and chain reactions ✅
- Props (fuel cells, power nodes, coolant tanks, toxic vats) burst when destroyed or hit
  by their trigger damage type; bursts chain.
- Thermal ignites whole oil slicks; energy electrifies whole coolant pools; heat on
  coolant makes steam.
- Valves and pumps flood an area (Interact).
- Hull breaches: forced movement into open space is a fall.

### Telegraphs and interrupts ✅
- Elite skills have a **wind-up**: the caster commits to a target area (or target unit)
  and the skill fires at the start of its next turn. The area is shown on the floor.
- A wind-up is **interrupted** if the caster is stunned, downed or moved by force before it
  fires (Guild Wars interrupts). Stasis Lock, Seismic Slam, Shove and Kinetic Wave all
  become answers.
- Units in a telegraphed area can walk out. The AI does the same, and it tries to
  interrupt your wind-ups.

### Skill capture: a hunt, not a dice roll ✅
**Neural Siphon** is a slotted skill and a channel:

1. Target a hostile **below half HP** within 2 tiles. Elites and bosses must also be
   **Stunned or Rooted** when you start. Starting the channel is a bonus action that ends
   your turn, so one crew member can Stun or Root and then siphon in the same turn
   (Mag Tether pulls the target in and Roots it: a natural combo).
2. The siphon tethers the target (it is Rooted while the channel lasts) and completes at
   the start of your next turn.
3. It **succeeds for certain** if your crew member is still up and wasn't stunned or
   moved, and the target is still alive. If anyone kills the target first, the pattern is
   lost.
4. On success the target dies, the crew member can use the stolen skill for the rest of
   the fight (an **echo**), and the **pattern** goes into the contract's haul. You pick
   which skill to take; a Hunt's pattern is listed first.
5. A Hunt completes when its pattern comes home from the named carrier, even if the ship
   already knows it (say, from a carrier met on an earlier contract, or on a replay).

The fight around a capture becomes the puzzle: weaken but don't kill, stun or root the
elite, protect the channelling crew member, and keep the target's friends from breaking
the tether.

### Status combos ✅

Set a foe up with one status, then hit it with the right damage (content `COMBOS`, rules in
`combat/resolve.ts`, preview from `comboOn` in `combat/queries.ts`). Only skill damage sets a
combo off, never status ticks or grazes; the combo uses up the set-up status. Skills that already
carry a bonus against that status (Shatter Strike) are the combo and get nothing on top.

| Combo | Set-up | Damage | Effect |
|---|---|---|---|
| Shatter | Frozen | kinetic | +2d6 kinetic |
| Short Circuit | Chilled | energy | Stunned 1 turn |
| Flashpoint | Corroded | thermal | +2d4 thermal, Burning 2 |
| Mind Break | Hexed | psionic | +1d6 psionic, Dazed 2 |
| Steam Burst | Frozen | thermal | +1d8 thermal, Blinded 1 |
| Thermal Shock | Chilled | thermal | +2d6 thermal |
| Meltdown | Irradiated | energy | +2d6 energy, Burning 2 |
| Feedback | Shocked | psionic | +2d4 psionic, Dazed 1 |
| Hemorrhage | Bleeding | kinetic | +2d4 kinetic, Weakened 2 |
| Nailed Down | Rooted | kinetic | +1d8 kinetic, Bleeding 2 |
| Choking Fumes | Burning | toxic | +1d6 toxic, Blinded 2 |
| Night Terror | Blinded | psionic | +1d6 psionic, Rooted 1 |
| Kindling | Tangled | thermal | +2d6 thermal, Burning 2 |
| Rot | Weakened | toxic | +2d4 toxic, Poisoned 2 |

Combos chain: Steam Burst and Choking Fumes leave Blinded, which Night Terror sets off; Night
Terror leaves Rooted, which Nailed Down sets off; Nailed Down leaves Bleeding for Hemorrhage.

Every class's fifth starting skill is one half of a combo, paired with another class's basic
weapon: Cryo Gauntlet (vanguard, Frozen), Flare Round (marksman, thermal for the medic's
Corrodes), Coolant Spray (engineer, Chilled for its own Arc Caster), Neuro Dart (medic, Hexed for
the psion), Stasis Grip (psion, Frozen), Snare Vines (biomancer, Rooted for the marksman's Rail
Rifle), Grave Chill (necrotech, Chilled for the engineer's Arc Caster). A few hostiles carry them
too. Two more combos came with the callers: **Kindling** (thermal on Tangled: +2d6 and Burning)
and **Rot** (toxic on Weakened: +2d4 and Poisoned; Enfeeble then Leech Bolt).

### The pattern hunt ✅

`progression/hunting.ts`. The archive is a hunting codex: each pattern shows what it does, who
carries it, which contracts they stand in, and the traces held. Up to three patterns can be
followed: the board marks contracts that hold them and the expedition calls out a sighted carrier.
Archive milestones (5, 10, 15, 20, 30, 40 patterns beyond the starters) pay psi points and void
runes. Wanted elites: a finished contract, played again, hides a nicknamed elite of its faction
carrying an elite pattern the ship lacks; a different one turns up after each launch.

### Paths (level 4) ✅

At level 4 each crew member picks one of two paths for their class (content/paths.ts): a stat
package and a skill learned on the spot, without a pattern. A respec frees the choice again.

### Set-piece rules ✅

The big final rooms fight back. A contract group can carry a `rule` (`FightRule`, run by
`combat/rules.ts` at the start of rounds); any fight that group is in uses it. Every rule shows
itself ahead of time: marked tiles glow red like a wind-up, and the HUD counts down to the next
round it goes off. The AI treats marked debris as danger, so foes step off it too.

- **Debris**: every N rounds, kinetic dice on a few tiles marked under or beside the fighters.
- **Overload**: every N rounds, a pulse hits every active unit (crew, foes and summons).
- **Flood**: every N rounds, a surface (toxic, coolant) spreads onto marked tiles next to it.

Used on: Reactor Surge (reactor heist), Falling Girders (foundry), Brood Bile (broodmother),
Gate Core Pulse (gate station), Rising Coolant (drowned gate), The Regent Dreams (regent hull),
The Throne Hall Falls (hollow throne).

## Readability and learning curve ✅

- **One thing at a time:** every action gets an announcement banner (who, what, on whom)
  and the camera follows it. Playback defaults to a readable speed; Space skips it.
- **Telegraphs on the floor** for wind-ups; enemy sight ranges shown out of combat.
- **Previews before commit:** hit %, save %, damage range, what a shot will set off, where a
  shove lands, whether a siphon meets its conditions.
- **Tutorial contracts:** the first contracts each teach one thing in a small site:
  1. Shakedown Run: moving, cover, attacking, extracting.
  2. Firebug Nest: props, oil and chain reactions; ambushes.
  3. The Bruiser: slotting the siphon and capturing a named foe's skill.
  4. Distress Beacon: rescue a recruit; telegraphs and interrupts.
- **Growth pacing:** few skills and small sites early. Party size, site size, enemy
  variety and optional objectives grow with the ship's power core.
- **Auto-battle** stays as an option, but contracts are tuned so the AI loses fights that a
  thinking player wins (see Balance).

## Look and feel ✅

- Pixel art at 16 px per tile, scaled by whole numbers. Sprites are built in code. ✅
- Rooms themed per faction with 3/4 walls, lit strips, platforms, animated surfaces and
  lighting. ✅
- Starfield outside the hull; fog of war; a camera that pans and zooms across large
  sites (drag, WASD, mouse wheel). ✅
- The *Magpie* hub as an animated cross-section: the archive lights a shelf per known
  pattern, plants grow in hydroponics, the reactor glows by core tier, the workshop shows
  what is in stores. Click a room to open its station. ✅
- Life aboard: the crew work the consoles, study the archive, tend the planters, weld,
  check the reactor and sleep in the bunks; they walk and climb the ladder between
  stations and now and then say something that fits what they are doing and who is
  aboard. A ship's cat and a maintenance drone; a gas giant, a nebula and passing traffic
  outside. ✅
- Portraits drawn in code from a description (head, skin, hair, eyes, eyewear, marks,
  collar, gear) for all crew, every enemy, named foes, clients and story speakers. They
  appear wherever someone speaks or acts: comms, parley, the combat bar and inspector,
  the crew screen, the debrief. ✅
- Animation frames derived from each sprite: walk, breathe, lean into attacks, recoil
  from hits; a glow while winding up a telegraphed skill. ✅
- Sound made in code: a synthesised effect for every combat and exploration event,
  panned by the camera. Music composed bar by bar from a seed in five moods (title, hub,
  exploring, combat, boss) with victory and defeat stings. Volumes and mute (M) in the
  settings panel. ✅
- A title screen, a How to play overlay with every key (?), fades between screens, and a
  screen shake switch. ✅

## Balance targets

`npm run sim` plays whole campaigns with the AI controlling the crew (`--trace <contract>`
prints each try of one contract, `--stop-tier 2` stops a campaign once every contract up to
that tier was tried, `--seed` and `--max` set the start seed and the expedition limit).
Targets:

- Normal fights last **4–6 rounds**; elite and boss fights longer.
- With the AI playing the crew, tier-1 contracts past the four tutorials succeed roughly
  **70–85%** of the time on the first try, and tier-3 contracts under half. A thinking
  player should do better than the AI. The tutorials stay near 100% on purpose: they teach.
- Every campaign can still be finished: a contract the AI fails is one it can win on a
  later try.
- Captures happen when the player sets them up, not as a side effect of fighting.

Levers: contract threat (hostile HP, power, accuracy, defense and saves, see Contracts),
group sizes, the XP curve (see Crew), the difficulty setting. Group sizes now: tutorials
2–3 members, the rest of tier 1 4–5 (against a party of 3–4), tier 2 4–6 (party of 4),
tier 3 3–6 (party of 5), tier 4 4–6 (party of 6), tier 5 4–6 (party of 6); set-piece
groups keep the size their room was drawn for.
`npm run sim -- --difficulty veteran` plays at another setting.

**Where it stands** (after M6, 12 campaigns: seeds 1–12, standard difficulty, each
campaign from a quick start whose career, origin, break, companion and repair rotate with
the run): every campaign finishes all 55 board contracts, in 88 expeditions on average,
the crew ending at level 10–11. First-try success with the AI by tier, averaged over
contracts: **85% / 78% / 51% / 87% / 71%**; tier 1 without the tutorials **75%** (Cold
Medbay 92%, Reactor Heist 83%, the Spore Garden 75%, the Chop Shop 67%, Dead Relay 58%).
Tier 2 fails on Warlord's Den (25%) and the Bounty Hunter's Debt (42%); tier 3 on hunts
(the Scrap Baron's Throne 8%, the Choir 8%, Apex 25%) and on wipes (the Butcher's Yard,
52% of tries wiping). The finale comes home on the first try in a third of the
campaigns, and 62% of its tries wipe. Seeds still differ a lot: tier 1 past the
tutorials goes 80%, 95% and 50% across the three groups of four campaigns.

What M6 changed:

- **The crew starts stronger:** level 2 (the prologue's 150 XP), a full party of three
  after the first contract instead of the fourth, and a captain of any class. Cold Medbay and Reactor
  Heist came home every time. Fixes: one more drone in two groups of each, Reactor Heist
  at threat 4, and one more member in the middle groups of the Spore Garden and the Chop
  Shop.
- **The sim plays like a player again.** Campaigns start from a quick start and leave the
  prologue chapters out of the numbers. Three player habits were added after the new
  start broke the old ones: the party brings one of each class before doubling up (with
  the captain first on the roster, the medic sat on the bench); a newly unlocked Stun or
  Root replaces a secondary-class skill on a full bar (starting at level 2 moved when
  points come in, so Rook unlocked Mag Tether after his secondary class filled his bar,
  and tier-2 elite hunts had nobody to hold the carrier: Warlord's Den, Lockdown, the
  Tesla Works and Burrow Deep fell to 13–18% success); and the siphon never takes the
  slot of a Stun or Root, and the holder brought for an elite hunt takes a damage
  dealer's place, not the medic's.
- **Prologue chapters** are not on the board and not in these numbers. Their hostiles come
  at template stats; `tests/lifepath.test.ts` checks that the autopilot finishes every
  chapter for every career, break and companion.

After M5 (12 campaigns: seeds 1–12, standard difficulty): every
campaign finishes all 55 contracts, in 75–85 expeditions, the crew ending at level 10–11
on average (the late tiers at 11–12). First-try success with the AI by tier, averaged over
contracts: **87% / 84% / 60% / 86% / 76%**. Tier 3 fails on hunts (the Scrap Baron's
Throne 25%; Apex, the Choir, the Voice of the Signal 42%) and on wipes (the Ironmark
Redoubt and the Glass Tomb 58%, about 30% of tries wiping). Tier 5 runs from the Vault of
Stars and the War Foundry (100%) down through the Leviathan (50%, 45% of tries wipe) to
the finale: the Heart of the Gate comes home on the first try in half the campaigns, and
56% of its tries wipe.

What M5 changed:

- **The Lattice took double damage from kinetic hits**, the crew's most common damage
  type, so every new Lattice contract came home on the first try. Only the glass
  shardlings are vulnerable now; the standards resist energy, and Encase + Shatter
  Strike is the way in.
- **The Ironmark rank and file carried two or three skills** where scavengers carry
  four. Each standard got one more damaging skill (troopers and marksmen +1 power,
  hirelings a grenade).
- **Bigger groups** on the new tier-3 contracts (5–6) and in tier 5 (6 in most groups),
  threat 5 for the two new tier-2 contracts and the Glass Tomb at 6. The Last Hymn, the
  Leviathan and the War Foundry, still at 100% after that, went to threat 8 (level with
  the finale).
- **Pulled back:** Free Port Rising, whose boss is a Scrap Baron, wiped 68% of its tries
  with one more member; the finale lost two middle-group members when the Lattice got
  tougher. Bigger groups alone did not move the new contracts: the templates were the
  problem.

After M3 (12 campaigns: seeds 1–3 × 4, standard difficulty): every
campaign finishes all 39 contracts, in 59–70 expeditions. Fights average 3–10 rounds per
contract (most 4–8). First-try success with the AI by tier: **89% / 82% / 45% / 85%**; tier 1
without the tutorials **82%**. Tier 3 fails on hunts (the Scrap Baron's Throne and Apex, 17%
first try each) and on wipes (40–48% of tries at the Butcher's Yard and Gate Station
Kestrel); tier 4 on the Hollow King and the Scrap Armada (43–46% of tries wipe). Seeds
differ a lot: tier 1 past the tutorials goes 65%, 85% and 95% across the three seeds, and
12 campaigns still leave about ±10 points of noise on a tier.

What M3 changed:

- **Patrols kept merging fights.** A patrol walked its beat into the next group's room, so
  the first contact at Gate Station Kestrel pulled three groups into one fight and 80% of
  tries wiped. Beats now stop 8 tiles short of other groups (see Stealth).
- **A stand-down could park a patrol on an objective.** It now walks home first.
- **Bigger groups:** one more rank-and-file member per group in tier 1 past the tutorials,
  tier 2 and tier 3. This was the lever that moved tier 2.
- **Threat:** raised where the AI still won every time. The tier-1 side contracts (Chop
  Shop 3, Dead Relay 4, Spore Garden 4, each with a second extra member) are reached with a
  party of four already at level 5, so their rating says what they are by then. In tier 3
  everything but the Butcher's Yard and Apex (already the hardest) went from 5 to 6.
- **Tried and dropped:** a crew AI that ignores wind-ups (no dodging, no going out of its
  way to interrupt), the "weaker auto-battle". It left tiers 1–3 where they were and turned
  the tier-4 bosses into walls: one campaign in four could not finish. A +1 threat bump
  alone barely moved tier 1 or 2 either; bigger groups did.

Tier 1 as a whole sits at 89%: the four tutorials stay near 100%, and pulling the whole
tier to 85% would make the other five harder than tier 2 (tried: the side contracts fell to
42–67%, below tier 2's 81%).

Before M3 (after 3e, 4 campaigns): 97% / 97% / 63% / 82%, the first Gate Station fight a
three-group brawl. After M2 phase 2g (4 campaigns): about 47 expeditions, 97% / 92% / 73% /
82%, the Hollow King at 25% first try.

On **Veteran** (+1 threat; measured after 2g) the same AI finished one campaign in four
within 70 expeditions: 94% / 84% / 53% / 67% by tier.

What 2g changed: a crew used to reach level 10 halfway through tier 2 and played everything
after it at the cap; the curve now tops out at 12 000 XP instead of 4 050. Rank-and-file
hostiles gain more HP with threat (×(1 + 0.25 × threat) instead of ×(1.2 + 0.15 × threat))
and from threat 3 up also defense and saves. The sim's autopilot no longer gives up on an
objective that its guards wall in.

Before 2g (4 campaigns): about 46 expeditions, first-try success 97% / 87% / 80% / 93%, the
crew at level 10 from mid tier 2 on. After the Arsenal expansion (2a, 28 contracts): about
30 expeditions, 94% / 95% / 100% by tier.

Before the expansion (6 campaigns): about 18 expeditions, fights 3.6–6.9 rounds, first-try
success 94% / 93% / 79% by tier.

The old point-crawl baseline (for reference): the AI won 100% of 76 deck-1 fights in 2.5–3
rounds, which is why the game played like an auto battler.
