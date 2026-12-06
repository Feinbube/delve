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

Capturing works like Guild Wars 1's *Signet of Capture*, but it's universal and in combat:

1. **Neural Siphon** (universal action, melee reach): execute a hostile at **≤25% HP**. Its
   HP bar shows a purple tick at the threshold.
2. After the fight, for each siphoned foe, choose **one** of its skills you don't already know
   (or discard). It becomes a **pending imprint**.
3. Pending imprints join the archive **only if the crew extracts**. A wipe loses them all.

This makes capture a tactical decision (spend an action and get adjacent to a dangerous foe
instead of just finishing it) and a strategic one (extract now, or push on with the haul at risk).
Supply caches can also hold a data shard with a random unknown skill from the deck's faction.

🔭 Capture conditions per skill (e.g. "must be siphoned while Stunned"), skill mastery from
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

**Statuses:** Burning, Corroded, Stunned, Rooted, Exposed, Suppressed, Overclocked,
Fortified, Regenerating. Durations count the bearer's own turns.

**Surfaces:** plasma fire (Burning), toxic sludge (Corroded), smoke (attacks into it at
disadvantage). Skills create them; some rooms have permanent hazards. Pathing avoids
hazards when it can; forced movement doesn't.

**Forced movement:** Shove, Kinetic Wave, Mag Tether, Singularity. Pushing a unit into a wall
or another unit deals 1d6 impact. Pushing into fire is a valid kill plan.

**Reactions:** leaving a foe's melee reach provokes an **opportunity attack** (BG3) if the
foe has a melee weapon skill and its reaction ready. Teleports and forced movement don't
provoke. The move preview warns you.

**Downed:** crew at 0 HP are Downed, not dead. An ally can Stabilise them (action). Downed
crew stand back up with 1 HP after a won fight. Hostiles at 0 HP die.

🔭 Line-of-sight fog, stealth/surprise rounds, elevation beyond one level, destructible
cover, throwables/consumables, dialogue checks that skip or reshape fights, summons/drones.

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
deck 3 survives ~55–60% of the time.
