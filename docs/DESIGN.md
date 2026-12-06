# Delve — Game Design

A 2D sci-fi CRPG about a ship's crew delving into a derelict megastructure. Fights are
turn-based and tactical (in the spirit of Baldur's Gate 3). Character power comes from
**skills captured from enemies** and how a crew builds a skill bar around them (in the
spirit of Guild Wars).

This document describes what exists in the code today (✅) and the intended direction (🔭).

---

## Pillars

1. **Enemies play by the crew's rules.** Every hostile is a stat block plus a skill bar of
   ordinary skills. No hidden enemy-only mechanics: if a Scav Warlord can Seismic Slam,
   so can your Vanguard once you take it from him.
2. **Build before you go, live with it down there.** Loadouts are set in the hangar and
   frozen for the whole delve. Picking 5 of your crew and 7 skills each is the strategy layer.
3. **Push your luck.** Everything you capture is at stake until you extract. Deeper decks
   hold better prey and harsher odds.
4. **Readable tactics.** Every number the rules use (hit chance, save DC, cover, high
   ground) is shown to the player before they commit.

---

## Core loop ✅

```
Hangar ──► pick up to 5 crew, set skill bars ──► Launch
   ▲                                               │
   │                                               ▼
Archive new skills ◄── Extract ◄── Deck map: choose rooms ──► Fight ──► Siphon ──► Imprint
   │                      ▲                         │                                 │
   └── (wipe: lose them) ─┴──── Descend after boss ◄┘◄────────────────────────────────┘
```

---

## Crew ✅

- A roster of 7 crew members (more than fit in a party). Each has a **discipline**
  (profession): Vanguard, Marksman, Engineer, Medic, Psion.
- **Party size: 1–5 per delve.**
- Stats come from the discipline and are flat: there is no XP or levelling. Progression is
  *horizontal* (more options), not vertical (bigger numbers), as in Guild Wars.
- 🔭 Traits/backgrounds per crew member, injuries/trauma that persist between delves,
  recruiting new crew, crew relationships and banter.

## Skills & loadouts ✅

**Skill bar per crew member** (Guild Wars 2-style slot layout):

| Slot    | Count | Role                                                        |
|---------|-------|-------------------------------------------------------------|
| Weapon  | 2     | At-will attacks; the backbone of every turn                  |
| Heal    | 1     | Self/ally sustain                                            |
| Utility | 3     | Control, mobility, buffs, grenades                           |
| Elite   | 1     | Big, long-cooldown plays — only obtainable from elites/bosses |

Plus **universal skills** everyone has and never slots: Dash, Shove (bonus action), and for
the crew Neural Siphon and Stabilise.

- A skill belongs to a discipline or to `any` (xeno skills). A crew member can slot skills
  of their own discipline plus `any`.
- Skills live in the ship's shared **Skill Archive**. The archive starts with 4 skills per
  discipline (2 weapon, 1 heal, 1 utility); every other utility, every elite and all xeno
  skills must be captured.

## Skill capture ✅

Capture is the heart of progression, in the spirit of Guild Wars' *Signet of Capture*, but
it happens mid-fight and it is a gamble:

1. **Find the prey.** Every capturable skill is carried by at least one enemy. The deck map
   lists the deck's **hunting grounds** (uncaptured skills and who carries them). In a fight,
   hostiles carrying a skill the crew lacks wear a purple **◆ data core**, and a banner
   names what is up for grabs.
2. **Wound it.** **Neural Siphon** (universal crew action, range 2) only works on a hostile
   below **75% HP**. Its HP bar shows a purple tick at that line.
3. **Siphon.** The engine rolls d100 against the capture chance, shown before you commit:
   0% at 75% HP rising to 100% at 25% HP; **+25%** if the target is Stunned or Rooted;
   **−15%** for elites, **−25%** for bosses. The player **chooses which of its skills to rip
   out** (new ones first).
   - Success: the target dies, and the caster gains the skill as an **echo**: usable for the
     rest of the fight (a later capture replaces it). A skill the crew didn't know is
     **imprinted** to the run.
   - Failure: 1d6 psionic backlash to the caster, and the action is spent.
4. **Get out alive.** Imprints join the ship's archive **only if the crew extracts**. A wipe
   loses them all.

So capture is a tactical decision (soften a dangerous foe instead of finishing it, then get
within 2 tiles of it; stun or root it first for better odds) and a strategic one (extract
now, or push on with the haul at risk). Supply caches can also hold a data shard with a random
unknown skill from the deck's faction. Hostiles never siphon; the crew's AI (auto-battle)
does when the odds are good.

🔭 Capture conditions per skill (e.g. "must be siphoned while Chilled"), skill mastery from
use, recovering lost imprints from a fallen crew's wreck on a later delve.

---

## Tactical combat ✅

Turn-based on a square grid. **Octile distance everywhere**: orthogonal steps cost 1,
diagonals 1.5, so melee reach (1.5) covers all 8 neighbours.

**Initiative:** d20 + initiative at the start of the fight; fixed order afterwards.
🔭 BG3-style shared turns for adjacent same-side initiative.

**Action economy (BG3):** each turn a unit gets **1 Action, 1 Bonus Action, movement equal
to its speed, and 1 Reaction** (refreshes at the start of its own turn). Movement can be
split around actions. Dash (action) doubles movement.

**Attacks:** d20 + accuracy (+ skill bonus) vs Defense. Natural 20 = critical (damage dice
doubled), natural 1 = miss.
- **Advantage/disadvantage** (roll 2d20, keep high/low; they cancel out):
  - advantage: target Exposed or Stunned
  - disadvantage: attacker Suppressed; target in smoke; **ranged attack while a foe is adjacent**
- **High ground:** attacking from a raised platform +2 to hit; from below −2.
- **Half cover:** +2 Defense when a crate/console sits between target and a non-adjacent attacker.

**Saving throws:** Body, Reflex or Mind. DC = 10 + caster's power. Most area skills use
saves: success halves damage and negates riders (statuses, pushes). Stunned units
automatically fail Body and Reflex saves.

**Damage types & shields:** shields absorb damage before HP and recharge fully between fights.
- energy: double damage to shields
- toxic, psionic: bypass shields entirely
- kinetic, thermal: normal
- units may resist (½), be vulnerable (×2) or immune to a type

**Statuses:** Burning, Corroded, Stunned, Rooted, Exposed, Suppressed, Chilled (−2 speed,
−1 Defense), Shocked (−2 accuracy, Exposed), Overclocked, Fortified, Regenerating.
Durations count the bearer's own turns.

**Surfaces:** plasma fire (Burning), toxic sludge (Corroded), smoke and steam (attacks into
them at disadvantage), oil (flammable), coolant (Chilled, conducts) and live current
(Shocked). Skills create them; some rooms have permanent hazards. Pathing avoids hazards
when it can; forced movement doesn't.

**Forced movement:** Shove, Kinetic Wave, Mag Tether, Singularity. Pushing a unit into a wall
or another unit deals 1d6 impact. Pushing into fire is a valid kill plan, and pushing a foe
through a hull breach is an instant one (see below).

### Environment and chain reactions ✅

Rooms are full of things to shoot, spill and shove people into. All of it runs through the
same skills and the same `applyCommand`, for the crew and for hostiles alike.

- **Props** block movement and give cover. Damaging single-target skills can target them,
  and area attacks catch them.
  - Fuel Cell (6 HP, volatile to thermal): bursts for 3d6 thermal in radius 2, sets Burning
    and leaves fire.
  - Power Node (10 HP, volatile to energy): 2d8 energy in radius 2 and Shocked.
  - Coolant Tank: floods radius 1.5 with coolant and Chills.
  - Toxic Vat: 1d6 toxic in radius 1.5, Corroded, and a sludge pool.
  - Volatile props detonate **instantly** when hit by their damage type, otherwise at 0 HP.
    A burst that reaches another prop sets it off too: chains resolve breadth-first in one
    command.
- **Interactive props** (Coolant Valve, Fuel Pump) are used once with the universal
  **Interact** bonus action (melee reach) to flood an area with coolant or oil.
- **Elements:** thermal and energy damage (and fire) react with the ground they touch.
  - Thermal on oil ignites the **whole connected slick** (8-connected): fire for 3 rounds,
    1d6 flash damage to everyone on it, and 1d6 to props next to it (another chain).
  - Energy on coolant electrifies the whole connected pool: live current for 2 rounds,
    1d8 energy and Shocked to everyone standing in it. Then it reverts to coolant.
  - Fire meets coolant, or thermal hits coolant: it boils into **steam** (obscures).
- **Hull breaches** (void tiles) are open space. Forced movement into one is a fall:
  crew and bosses catch the ledge (3d6), everything else is lost to the void.
- New skills lean into it: Flamer (cone), Accelerant Flask (oil), Cryo Canister (coolant).
- Tooltips preview the consequences before you commit: "Fuel Cell: DETONATES",
  "Ignites 6 tiles of oil", "→ INTO THE VOID".
- The AI understands all of it: it values bursts (with chains), ignitions, electrified
  pools, valves and shoves into the void, and it avoids standing in oil or next to
  volatile props.

**Reactions:** leaving a foe's melee reach provokes an **opportunity attack** (BG3) if the
foe has a melee weapon skill and its reaction ready. Teleports and forced movement don't
provoke. The move preview warns you.

**Downed:** crew at 0 HP are Downed, not dead. An ally can Stabilise them (action). Downed
crew stand back up with 1 HP after a won fight. Hostiles at 0 HP die.

🔭 Line-of-sight fog, stealth/surprise rounds, elevation beyond one level, destructible
cover crates, throwables/consumables, dialogue checks that skip or reshape fights,
summons/drones, gas that spreads, doors and airlocks.

---

## The delve ✅

- The derelict is a stack of **decks**. Each deck is a layered graph of rooms from the
  airlock to a **deck boss**. Pick one room per step, no backtracking (Slay the Spire/FTL-style).
- Each deck belongs to one hostile **faction**, which decides which skills can be captured there:

| Faction    | Fights like      | Signature captures                       |
|------------|------------------|------------------------------------------|
| Scavengers | Vanguard/Marksman/Medic | Mag Tether, Suppressing Fire, Deadeye, Seismic Slam |
| Synthetics | Engineer         | Incendiary Grenade, Smoke, Overload Pulse, Nanite Cloud |
| Xenos      | — (any)          | Rending Claws, Acid Spit, Pounce, Brood Shriek |
| Cult       | Psion            | Stasis Lock, Singularity                 |

- **Rooms:** Hostiles, Elite (one elite + escorts), Supply Cache (med-gel, maybe a data
  shard), Medbay (heal everyone 50%), Extraction Point, Deck Boss.
- **Attrition:** HP carries over between fights; shields and cooldowns reset. **Med-gel**
  heals one crew member by 50% between fights.
- **Alert:** every room entered raises the threat budget of later fights on the deck.
- **Exits:** extract at an Extraction Point or after killing the deck boss; or **descend** to
  the next, harder deck with everything still at stake. Enemies scale with depth (+15% HP
  per deck, accuracy and power every few decks).

🔭 Deck events (choices, skill checks), merchants/fabricators, keys and locked shortcuts, a
persistent map of the derelict, story beats per depth, final boss.

---

## Balance tooling ✅

`npm run sim` lets the AI play complete delves for the crew and reports extraction rate,
fight win rates by faction and room kind, and capture frequency. Use it after every content
change. Baseline (5-crew starter party): deck 1 is a near-certain extraction; pushing to
deck 3 survives about half the time.

---

## Look and feel ✅

Pixel art at 16 px per tile, scaled up by whole numbers so pixels stay crisp.

- Sprites are ASCII templates with palettes: an automatic outline and rim light, one look
  per discipline and per hostile family.
- Rooms are themed per faction, with 3/4 walls, lit wall strips and raised platforms.
  Surfaces are animated (fire, oil sheen, coolant ripples, arcing current, bubbling
  sludge). Real-time lighting darkens the room around light sources.
- Every combat event is played back in sequence: lunges, projectiles, beams, explosions
  that ripple tile by tile, siphon tethers, falls into the void. A chain reaction reads
  as a chain.

`gallery.html` (dev server only) shows every sprite on one page.
