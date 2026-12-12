# Requirements

Numbered requirements for the redesign described in [DESIGN.md](DESIGN.md). User stories
that trace to them are in [USER_STORIES.md](USER_STORIES.md); milestones are in
[ROADMAP.md](ROADMAP.md).

**Priority:** Must / Should / Could. **Status:** ✅ done · 🛠 being tuned · 🔭 later.

## PRG: Crew progression

| ID | Requirement | Priority | Status |
|---|---|---|---|
| PRG-1 | Each crew member has a level (1–12) and XP. Level thresholds: 0, 150, 375, 675, 1050, 1500, 2400, 4000, 7000, 12000, 18000, 26000. | Must | ✅ |
| PRG-2 | Each level above 1 grants +2 skill points and +2 max HP; levels 4, 8 and 12 grant +1 power; levels 3, 6 and 11 open an implant socket. | Must | ✅ |
| PRG-3 | XP is awarded on extraction to every crew member on the contract: the XP of each objective brought home, plus 5 XP per threat point of hostiles defeated. No XP on a wipe (with Escape Pods, the kill XP still comes home). | Must | ✅ |
| PRG-4 | Each class has a skill tree of 39–45 nodes in 3 branches (about 25 skills, 4–6 of them elite). Nodes grant a skill or a passive stat bonus. | Must | ✅ |
| PRG-5 | Unlocking a node needs its parent node, skill points (skills 1, elites 2, passives 2) and, for many nodes, a key collectible. | Must | ✅ |
| PRG-6 | Patterns and schematics are shared knowledge: once owned they unlock the node for every crew member of that class. Void runes and psi points are consumed by the crew member who unlocks with them. | Must | ✅ |
| PRG-7 | Every locked node names the key it needs and the contract that provides it. | Must | ✅ |
| PRG-8 | Each class starts with 4 skills unlocked at level 1. | Must | ✅ |
| PRG-9 | Implants are installed into a free socket and consumed. Installed implants add stats. | Must | ✅ |
| PRG-10 | The skill bar has 8 slots, holds only unlocked skills, at most one elite, no duplicates. | Must | ✅ |
| PRG-11 | Neural Siphon is a skill every crew member can slot; it is not innate. | Must | ✅ |
| PRG-12 | Universal skills (Dash, Shove, Interact, Stabilise) are innate and take no slot. | Must | ✅ |
| PRG-13 | Skill bars can only be changed on the ship and are locked for a contract. | Must | ✅ |
| PRG-14 | Respec: refund a crew member's skill points (consumed keys are not refunded). Free, at the crew quarters. | Could | ✅ |
| PRG-15 | Conditional passives (e.g. "+1d4 damage against Burning targets") so bars have combos: artifacts, one socket per crew member, 36 of them, each paid by a contract. | Should | ✅ |
| PRG-16 | A secondary class per crew member from level 4 (Guild Wars dual profession): its skill nodes, not its passives; switching refunds. | Could | ✅ |

## ONB: The start (M6)

| ID | Requirement | Priority | Status |
|---|---|---|---|
| ONB-1 | The player is the captain: a crew member with a class, levels, tree, bar, belt, implants and an artifact, who can fight or stay aboard like anyone else. | Must | ✅ |
| ONB-2 | A creator sets the captain's name and face (skin, hair, eyes, eyewear, facial hair, marks, gear, outfit and trim colours) with a live preview and Randomise; it can be changed later in the crew quarters. | Must | ✅ |
| ONB-3 | A life path of three choices (5 origins, 5 careers, 4 breaks) sets a trait, the class and a keepsake artifact. Every choice and its effect is shown before it is made. | Must | ✅ |
| ONB-4 | Origins open parley options (`requires: { origin }`, met by a captain from there in the party). | Should | ✅ |
| ONB-5 | Three short playable chapters on hand-made sites teach movement, sight, fighting, cover, class skills, doors, sneaking, parley, items, objectives and extraction, each when it first matters. A wipe restarts the chapter. | Must | ✅ |
| ONB-6 | The prologue ends with a choice of first crewmate (Rook or Sabine), a livery and a first repair; the ship stays the Magpie. | Should | ✅ |
| ONB-7 | The first visit to the hub is guided (crew quarters, then the bridge); stations open as they first matter; a captain's log lists first goals and ticks them off. | Should | ✅ |
| ONB-8 | Tutorial hints are remembered per save, can be switched off and reset; the tier-1 tutorials no longer repeat what the prologue taught. | Should | ✅ |
| ONB-9 | Quick start: the creator and the choices on one screen give the same save as playing the prologue. Saves without a captain keep working. | Must | ✅ |

## SHP: The ship (hub)

| ID | Requirement | Priority | Status |
|---|---|---|---|
| SHP-1 | The hub is the *Magpie*: stations for the bounty board, crew quarters, reactor, hydroponics, modules and archive. | Must | ✅ |
| SHP-2 | The power core tier (Mk I–V) sets party size (3/4/5/6/6) and which contracts are offered; the Mk V also gives every crew member +4 shield. | Must | ✅ |
| SHP-3 | Installing a power core collectible raises the tier. | Must | ✅ |
| SHP-4 | Plants in hydroponics give every contract med-gel (base 2), crew stats or XP; 10 plants. | Must | ✅ |
| SHP-5 | The archive lists every pattern and schematic owned and every one still missing, with its source contract. | Should | ✅ |
| SHP-6 | Ship modules restored from contract salvage, each a fixed perk: med bay, sensor suite, fabricator (summons last longer), armory, psi lab, training deck. | Could | ✅ |
| SHP-7 | More modules (machine shop: bigger restock; shuttle bay: 3 charges per belt kind; escape pods: kill XP survives a wipe) and Mk II refits of six modules that add to the base room (a refit found first restores the room too). Training Deck Mk II gives the crew who stayed aboard half the contract's XP; Sensor Suite Mk II shows the site's layout on arrival. | Could | ✅ |

## CON: Contracts

| ID | Requirement | Priority | Status |
|---|---|---|---|
| CON-1 | Contracts are authored data: id, name, briefing, faction, tier, threat rating (1–5; 6–7 for tier 4; 7–8 for tier 5 and the finale), map recipe with a fixed seed, objectives, rewards, requirements. | Must | ✅ |
| CON-2 | The bounty board shows available contracts with every reward, its XP, the threat, the named targets and the party size. | Must | ✅ |
| CON-3 | Objectives are Hunt (capture a pattern from a named foe), Retrieve (pick up an item) or Rescue (reach a recruit). One is primary; others optional. | Must | ✅ |
| CON-4 | No random rewards. Every reward is listed before the contract starts. | Must | ✅ |
| CON-5 | A contract is completed when its primary objective is brought home. | Must | ✅ |
| CON-6 | Completed contracts can be replayed for XP; rewards already owned are marked and not given again. | Should | ✅ |
| CON-7 | Requirements gate contracts by power core tier and earlier contracts. | Must | ✅ |
| CON-8 | The same contract always generates the same map. | Must | ✅ |
| CON-9 | At least 12 contracts across the tiers, including 4 tutorial contracts in tier 1. (Now 55: 9/15/14/10/7 by tier.) | Must | ✅ |
| CON-11 | A fifth faction, the Hollow, fights with void skills; Gate Station Kestrel pays a Core Mk IV (party of six) that opens a tier-4 endgame ending at the Hollow King. | Should | ✅ |
| CON-14 | Two more factions with their own skills (Ironmark Company, the Lattice); a tier 5 (Core Mk V) that closes every faction's story; a finale (the Heart of the Gate) whose completion shows an ending. Every contract stays playable afterwards. | Should | ✅ |
| CON-10 | Schematic skills (weapons and kits no enemy carries) come only from Retrieve objectives; every schematic has a contract. | Must | ✅ |
| CON-13 | Every contract has story beats: lines from the client, the crew and named characters on arrival, on first sight of a group, on objectives, on defeating a group and after extraction (debrief). Each fires once; lines for absent crew are skipped. | Should | ✅ |
| CON-12 | A difficulty setting on the ship (Story / Standard / Veteran) shifts every contract's threat by −1 / 0 / +1 (never below 1); the brief shows the threat played. Old saves keep their crew levels when the XP curve changes. | Should | ✅ |

## EXP: Expeditions

| ID | Requirement | Priority | Status |
|---|---|---|---|
| EXP-1 | A site is one map with fog of war: unexplored tiles hidden, explored but unseen tiles dimmed, crew vision radius 8 with line of sight. | Must | ✅ |
| EXP-2 | Out of combat the party moves in real time along a path; the others follow the leader's trail. A single crew member can be moved alone. | Must | ✅ |
| EXP-3 | Enemy groups are placed on the map. Each enemy has a sight range (default 6) and needs line of sight. A crew member entering it starts combat. | Must | ✅ |
| EXP-4 | Enemy sight ranges of visible enemies are shown out of combat. | Must | ✅ |
| EXP-5 | Using a skill on a visible enemy or a prop while undetected starts combat with a surprise round: the affected groups skip their first turn, and the ambusher acts first. | Must | ✅ |
| EXP-6 | Combat happens on the site map with the crew, the triggering group and groups within 6 tiles of it. | Must | ✅ |
| EXP-7 | After a won fight: crew HP carries over, downed crew get up with 1 HP, shields and cooldowns reset, temporary surfaces burn out, destroyed props stay destroyed. | Must | ✅ |
| EXP-8 | Walking onto a Retrieve or Rescue objective collects it. Hunt objectives complete on a successful siphon of the named target. | Must | ✅ |
| EXP-9 | Extraction is possible from the airlock tile when out of combat. It ends the contract with everything collected. | Must | ✅ |
| EXP-10 | A wipe (all crew downed) ends the contract with nothing gained. | Must | ✅ |
| EXP-11 | Med-gel heals one crew member by half max HP out of combat. | Must | ✅ |
| EXP-12 | The whole expedition, mid-fight included, is saved and restored on reload. | Must | ✅ |
| EXP-13 | Stealth/sneak mode, noise, patrols and doors that block sight. | Should | ✅ |
| EXP-14 | Parley: some groups talk when they spot the crew. Options gated by class, slotted skill or crew member, some with costs, lead to a fight, an ambush or a stand-down, and can thin the group, reveal the map or give supplies. | Should | ✅ |

## MAP: Site generation

| ID | Requirement | Priority | Status |
|---|---|---|---|
| MAP-1 | Rooms use varied shapes: chamfered rectangle, circle, octagon, cross, L-shape, ring. | Must | ✅ |
| MAP-2 | Corridors connect all rooms (spanning tree plus extra loops); some run diagonally. | Must | ✅ |
| MAP-3 | Outside the hull is open space (void) drawn as a starfield; walls wrap all floor. | Must | ✅ |
| MAP-4 | Room themes place props, cover, platforms, surfaces and pillars in recognisable setups (fuel depot, reactor, hydroponics, cargo bay, breached hall, faction lair). | Must | ✅ |
| MAP-5 | Size by tier: about 3–4 rooms (tier 1), 6–8 (tier 2), 9–12 (tier 3 and 4). | Must | ✅ |
| MAP-6 | Every room is reachable from the airlock; objectives and enemies sit on reachable tiles; the target room is the farthest from the airlock. | Must | ✅ |
| MAP-7 | Hand-made ASCII set pieces can be inserted into generated sites. | Should | ✅ |

## CMB: Combat

| ID | Requirement | Priority | Status |
|---|---|---|---|
| CMB-1 | BG3-style action economy, d20 attacks, saves, cover, high ground, shields, statuses, reactions, downed state. | Must | ✅ |
| CMB-2 | Props, chain reactions, surface reactions, hull-breach falls. | Must | ✅ |
| CMB-3 | Skills can have a wind-up: using one ends the caster's turn, fixes the target tiles (or target unit), and resolves at the start of the caster's next turn. | Must | ✅ |
| CMB-4 | A wind-up is interrupted when the caster is stunned, downed, killed or moved by force before it resolves. | Must | ✅ |
| CMB-5 | All elite skills have a wind-up. | Must | ✅ |
| CMB-6 | Neural Siphon is a channel (a bonus action that ends the turn) with deterministic success: target below 50% HP within 2 tiles; elites and bosses must also be Stunned or Rooted; the target is Rooted during the channel; success if caster and target are still up and the channel was not interrupted. | Must | ✅ |
| CMB-7 | A siphon lets the player choose which of the target's capturable skills to take; the caster gains it as an echo for the fight. | Must | ✅ |
| CMB-8 | A Surprised status makes a unit skip its next turn without the other effects of Stun. | Must | ✅ |
| CMB-9 | Combat supports large maps (up to about 70×50) and a subset of the units on the map. | Must | ✅ |
| CMB-10 | Normal fights last 4–6 rounds on average (sim after M3: 2.8–9.9 by contract, most 4–8; tier-4 fights 5–9, Distress Beacon about 10). | Should | ✅ |
| CMB-11 | Summons: skills that call units (turrets, drones, brood, thralls, phantoms) onto the field for a few turns, for crew and hostiles alike. They collapse when their caster goes down and never decide a fight. | Could | ✅ |
| CMB-12 | While the party has Neural Siphon slotted, crew hold their reaction against a foe below half HP that carries a pattern the ship lacks. | Must | ✅ |
| CMB-13 | Skill mechanics beyond damage and statuses: conditional damage (status, wounded, winding up, shielded), consuming a status, drain, swap, strip, and self-damage costs. Shared by crew and hostiles. | Must | ✅ |
| CMB-14 | Items: throwables and consumables are skills with the item slot, spent by charges. Crew pack a belt of 2 kinds (2 charges each) from the ship's stores; leftovers return on extraction; caches on the site refill belts; hostiles carry items under the same rules. | Should | ✅ |

## AI

| ID | Requirement | Priority | Status |
|---|---|---|---|
| AI-1 | One utility AI drives hostiles and auto-battle crew through the same commands. | Must | ✅ |
| AI-2 | The AI avoids ending its move inside enemy telegraphs. | Must | ✅ |
| AI-3 | The AI values interrupting enemy wind-ups (stun, shove, kill). | Must | ✅ |
| AI-4 | The crew AI starts a siphon only when conditions are met and values captures of new patterns. It spares capture targets it can take (no likely kills, no wall slams or falls; elites only if the party can stun or root them), values holding elites, and keeps the siphon holder's bonus action for the siphon. | Must | ✅ |
| AI-5 | Decision time stays under 50 ms average on large maps. | Must | ✅ |

## UX: Readability and learning

| ID | Requirement | Priority | Status |
|---|---|---|---|
| UX-1 | Every action shows an announcement banner with actor, skill and target. | Must | ✅ |
| UX-2 | The camera follows the acting unit on large maps; the player can pan and recentre. | Must | ✅ |
| UX-3 | Wind-up areas are drawn on the floor with the caster and the turn they fire. | Must | ✅ |
| UX-4 | Tooltips preview hit %, save %, what a shot sets off, where a shove lands, and siphon conditions (met / not met and why). | Must | ✅ |
| UX-5 | Default playback speed is readable; Space skips; speed can be raised. | Must | ✅ |
| UX-6 | Tutorial contracts each introduce one mechanic, with a short in-game hint when it first matters. | Must | ✅ |
| UX-7 | The contract brief shows objectives, rewards, threat and what is lost on a wipe. | Must | ✅ |
| UX-8 | The crew screen shows the tree, node requirements (points, parent, key and its contract), the bar and stats. | Must | ✅ |
| UX-9 | A title screen, and a How to play overlay listing every key, reachable from anywhere. | Should | ✅ |
| UX-10 | Settings: sound volumes, mute, screen shake; preferences survive a reload. | Should | ✅ |

## ART

| ID | Requirement | Priority | Status |
|---|---|---|---|
| ART-1 | Pixel art built in code, 16 px tiles, whole-number scaling. | Must | ✅ |
| ART-2 | The ship hub is a pixel-art cross-section with clickable stations and idle crew. | Must | ✅ |
| ART-3 | Fog of war, starfield outside the hull, objective markers and sight-range overlays. | Must | ✅ |
| ART-4 | Larger crew portraits on the crew screen. | Should | ✅ |
| ART-5 | Sound effects and music, made in code; volumes and mute in settings. | Could | ✅ |
| ART-6 | Portraits for crew, enemies, named characters and clients, shown wherever they speak or act. | Should | ✅ |
| ART-7 | Units animate: walk, breathe, lean into attacks, recoil from hits, glow while winding up. | Should | ✅ |

## TEC: Technical

| ID | Requirement | Priority | Status |
|---|---|---|---|
| TEC-1 | `src/core` stays pure and deterministic: no DOM, no timers, no `Math.random`; all randomness from state RNGs. | Must | ✅ |
| TEC-2 | Meta, expedition and combat state are JSON-serialisable plain data. | Must | ✅ |
| TEC-3 | Combat changes only through `applyCommand`; exploration only through expedition functions in core. | Must | ✅ |
| TEC-4 | Saves carry a version; an old-version save is replaced by a fresh one with a notice (no migration for the prototype). | Must | ✅ |
| TEC-5 | `npm test` covers progression rules, tree unlocking, contracts, map generation invariants, exploration, wind-ups, siphon conditions and full simulated contracts. | Must | ✅ |
| TEC-6 | `npm run sim` plays contracts and reports success rate, fight length and captures per contract, first-try success by tier, and parleys, noise and items used. | Must | ✅ |
| TEC-7 | `src/client` holds no game rules; numbers shown come from core queries. | Must | ✅ |
| TEC-8 | Content validation: every key a node needs is obtainable from some contract; every capturable skill is carried by an enemy; contract maps generate without errors. | Must | ✅ |
