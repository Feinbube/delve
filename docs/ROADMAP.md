# Roadmap

Milestones for the redesign in [DESIGN.md](DESIGN.md). Requirement IDs refer to
[REQUIREMENTS.md](REQUIREMENTS.md).

## M0: Foundation ✅ (done, partly superseded)

- Deterministic rules core: BG3-style combat, statuses, surfaces, props and chain
  reactions, hull breaches, utility AI. Kept.
- Pixel art built in code, event playback director, lighting. Kept.
- Capture v1 (d100 siphon roll), point-crawl decks, hangar archive. **Replaced in M1.**

Why it was replaced: with the AI playing the crew, 20 runs won 76 of 76 fights in 2.5–3
rounds and captured about 5 skills per run without player input. The game played itself.

## M1: The new loop ✅

Goal: one complete loop that feels like the target game, even if content is thin.

1. **Progression core:** collectibles, class skill trees with key-gated nodes, crew levels
   and XP, implants, 8-slot bars, ship tiers, contracts. (PRG, SHP, CON)
2. **Combat rules:** wind-ups and interrupts for elite skills, channelled deterministic
   siphon, Surprised status, large-map support, AI that dodges telegraphs and interrupts.
   (CMB-3 – CMB-9, AI-2 – AI-5)
3. **Expeditions:** fixed-seed site generation with irregular rooms and themes,
   exploration with fog and enemy sight, ambushes, fights in place, objectives,
   extraction and wipes. (EXP, MAP-1 – MAP-6)
4. **Client:** ship hub, bounty board and brief, crew screen with tree and bar, expedition
   screen with camera, fog, sight ranges, telegraphs and an action announcer, debrief.
   (UX, ART-2 – ART-4)
5. **Content:** 12+ contracts over three tiers, four of them tutorials; trees for all five
   classes; void skills. (CON-9)
6. **Tuning:** sim plays contracts; fights 4–6 rounds; AI success below 100%. (TEC-6, CMB-10)
   Done for fight length; AI success is still above the 70–85% target (see DESIGN.md,
   Balance). Carried into M2.

## M2: Arsenal (content expansion) ✅

Goal: Guild Wars breadth. Enough skills, gear and crew that two players' bars look
nothing alike, and every contract brings home something you want.

### What exists vs. what is missing

| Type | At M1 | Target | Missing pieces |
|---|---|---|---|
| Skills | 49 → 166 ✅ (27–31 per class, 19 any-class, 20 elites) | ~150: 20+ per class, 3+ elites per class, ~25 any-class | Done |
| Skill mechanics | damage, heal, shield, status, cleanse, push/pull, teleport, surface, dash, revive | + summon, conditional damage, consume, drain, swap, strip, self-cost | Done (2a, 2b) ✅ |
| Statuses | 12 → 28 ✅ | ~25 | Bleeding, poisoned, weakened, blinded, hasted, empowered, focused, slowed, marked, dazed, hexed, irradiated, evasive, barrier, enraged, frozen |
| Enemies | 22 → 47 in 5 factions ✅ | ~45 in 5 factions | Done: the Hollow (7, void skills) |
| Weapons (schematics) | 1 → 16 schematic rewards ✅ | 15+ schematic rewards | Done: hammers, scatterguns, longshots, lances, flak, bone saws, mind lances... |
| Summons | 0 → 8 kinds, 9 skills ✅ | 10 | Done; the fabricator module makes them last longer |
| Artifacts | 0 → 27 ✅ | 20 | Done: one socket per crew member, conditional triggers (PRG-15), 6 void relics |
| Implants | 5 → 20 ✅ | 20 | Done: resistances and trade-offs, not just flat stats |
| Plants | 1 → 8 ✅ | 8 | Done: med-gel, crew stats, XP |
| Ship | 3 core tiers → + 6 modules ✅ | cores + 6 modules | Done: med bay, sensor suite, fabricator, armory, psi lab, training deck |
| Crew | 7 → 12 ✅ | 12 | Done: recruits for every class, secondary class (PRG-16), respec (PRG-14) |
| Void runes / skills | 5 → 15 ✅ | 15 | Done: three per class, carried by the Hollow |
| Psi nodes | 9 → 20 ✅ | 20 | Done: 14 psi passives and 6 psi techniques (skills keyed by psi points) |
| Contracts | 15 → 39 ✅ | 30 | Done: 7 Hollow contracts, tier 4 (7) with Core Mk IV, party of six |
| Skill points | 9 (1 per level) | 18 (2 per level) | Bigger trees need a bigger budget; respec to experiment |

### Phases

1. **2a Skills and mechanics** ✅: new effect types (conditional damage, consume, drain,
   swap, strip, blood costs), 16 new statuses (28 in all), 85 new skills (134 in all,
   18 elites, 8 schematics), 17 new enemies (39), 13 new contracts (28), trees of 28–35
   nodes drawn as real trees, 2 points per level, free respec, slower XP curve.
2. **2b Summons** ✅: a `summon` effect; 8 summoned units (auto-turret, combat drone,
   medi-drone, spore pod, attack hound, skitterling, risen faithful, psi phantom) called
   by 9 skills (143 skills in all) that crew and hostiles share. Summons act after their
   caster, run on the AI, last 2–3 turns and collapse when the caster goes down. A new
   Scav Houndmaster (40 enemies) and a Hunt for Unleash Hound.
3. **2c Artifacts and conditional passives** ✅ (PRG-15): one artifact socket per crew
   member, swapped freely; 21 artifacts with triggers (damage against a condition, stats
   while wounded/unhurt/shielded, fight start, turn start, on kill, on crit, last stand),
   each paid by a contract's primary objective.
4. **2d Ship and items** ✅: 20 implants (15 new: resistances and trade-offs), 8 plants
   (med-gel, crew stats, XP), 6 ship modules (med bay, sensor suite, fabricator, armory,
   psi lab, training deck), all paid by contract objectives and listed on the board.
5. **2e Crew** ✅: 5 recruits (Wren, Juno, Oren, Brann, Sable) on rescue objectives, joining
   at the roster's lowest level; a secondary class from level 4 (PRG-16).
6. **2f World** ✅: the Hollow, a fifth faction (7 enemies incl. the Hollow King) that fights
   with 10 new void skills (15 in all, 3 per class); 6 void relics (27 artifacts); 11 new
   contracts (39): the Hollow chain from tier 2 to Gate Station Kestrel, which pays a Core
   Mk IV (party of six), then a tier-4 endgame of seven contracts.
7. **2g Difficulty** ✅ (partly): a Story / Standard / Veteran setting (±1 threat on every
   contract); a steeper XP curve (level 10 at 12 000 XP, so tiers 3–4 are no longer played
   at the cap); hostiles gain more HP with threat, and defense and saves from threat 3;
   the sim's autopilot no longer gives up on guarded objectives. AI first-try success is
   now 97% / 92% / 73% / 82% by tier, with the Hollow King at 25%. Tiers 1–3 are still
   above the targets: carried into M3 (DESIGN.md, Balance).

## M3: World depth ✅

Goal: sites that feel like places, and more ways through them than shooting everyone.

1. **3a Stealth** ✅ (EXP-13): exploration runs in ticks (Wait with Z). Blast doors at room
   mouths block sight until someone walks in. About one group per site patrols a beat, and
   the move preview simulates it. Sneaking (C) shrinks notice range from 6 to 3 tiles, but
   patrols move twice per step. A fight is heard 14 walking tiles away, and groups in
   earshot come to look.
2. **3b Set pieces** ✅ (MAP-7): eight hand-made rooms (throne hall, reactor core, high
   altar, brood chamber, Null Well, breached bridge, gun line, core vault) stamped into the
   generated site as the target room of ten contracts, with groups and objectives on
   their marks.
3. **3c Supplies** ✅ (CMB-14): six items (hand, stun and EMP grenades, stim shot, smoke
   bomb, shield cell), all skills with the item slot and spent by charges. Each crew member
   packs a two-kind belt from the ship's stores. Supply caches sit in side rooms. Five
   enemies carry items under the same rules.
4. **3d Parley** ✅ (EXP-14): 23 groups talk when they spot the crew. Options can need a
   class, a skill or a named crew member, or cost med-gel or items. Each ends in a fight,
   an ambush or a stand-down, and can make the rank and file desert, reveal the map or
   hand over supplies.
5. **3e Story** ✅ (CON-13): 4–6 story beats for each of the 39 contracts (arrival,
   sightings, objectives, bosses falling, extraction), spoken over comms by the client,
   crew members or named characters. An epilogue in the debrief when the primary
   objective came home.
6. **3f Balance** ✅: patrols no longer walk into other groups' rooms (the first fight at
   Gate Station Kestrel used to pull in three groups, and 80% of tries wiped); a group that
   stands down walks back to its post; the sim's autopilot skips a blocked goal instead of
   leaving. One more rank-and-file member per group in tier 1 past the tutorials, tier 2
   and tier 3, and higher threat where the AI still won every time. AI first-try success by
   tier is now 89% / 82% / 45% / 85% over 12 campaigns (was 97% / 97% / 63% / 82%); tier 1
   past the tutorials 82%; every campaign finishes, in 59–70 expeditions. A crew AI that
   ignores wind-ups was tried and dropped: it only turned the tier-4 bosses into walls
   (DESIGN.md, Balance).

## M4: Presentation 🔭

- Sound and music (ART-5).
- Character portraits, more animation frames, a livelier ship.
- UI polish from playtests.

## M5: Campaign 🔭

- More factions, sites and bosses; contracts past tier 4.
- Ship upgrades beyond the power core and the six modules.
