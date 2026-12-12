# Delve

A 2D sci-fi tactical RPG. Captain the salvage ship *Magpie*, take contracts from the bounty
board, explore derelicts and alien hulks, and bring back what makes your crew stronger:
abilities ripped from named foes, implants, psi points, void runes, weapon schematics,
stranded crew, a strange plant, power cores for the ship.

Inspired by **Guild Wars** (small skill bars, elite skills hunted from bosses, interrupts)
and **Baldur's Gate 3** (explore a place, pick how the fight starts, use the room).

- **Bounty board:** authored contracts with fixed maps, listed rewards, threat ratings and
  named targets. No random drops: you know what is there and what you risk.
- **Crew progression:** every crew member levels up, spends skill points in a class skill
  tree and fills an 8-slot skill bar (one elite). The best tree nodes need a key you brought
  home: a captured pattern, a schematic, a void rune or psi points.
- **Exploration:** walk your party through a site under fog of war. Enemies have sight
  ranges; slip past them or open with an ambush. Blast doors block sight, patrols walk
  their beats, sneaking shrinks how far you're noticed, and a fight is heard down the
  corridors.
- **Talk first:** some groups speak up when they spot you. Bribe, bluff, call in an old
  favour or answer with a grenade: a fight, an ambush, or no fight at all.
- **Supplies:** grenades, stims, smoke and shield cells on a belt, packed from the ship's
  stores and topped up from caches on site.
- **Story beats:** every contract has its client, named foes and crew who talk over comms,
  and an epilogue if you bring the job home.
- **A campaign with an ending:** 55 contracts over five tiers and seven factions
  (scavengers, synthetics, xenos, the Choir, the Hollow, the Ironmark Company and the
  Lattice), every story closing at tier 5 and a finale at the Heart of the Gate. The ship
  grows with it: five power cores, ten plants, nine modules and six Mk II refits.
- **Tactical fights in place:** action / bonus action / movement / reaction, d20 attacks,
  cover, high ground, saves, shields, statuses, surfaces, opportunity attacks. Elite
  attacks are telegraphed a turn ahead and can be interrupted.
- **Skill capture as a hunt:** slot Neural Siphon, weaken a named foe, stun or root it,
  and hold the channel for a turn. The pattern is yours if you make it out.
- **Environment and chain reactions:** fuel cells, power nodes, oil, coolant, steam, valves,
  and hull breaches to shove enemies into.
- **Pixel art built in code:** the ship hub, sites, sprites, lighting, and every event
  animated in order. Units walk, breathe, lean into attacks and flinch; the crew go about
  their day aboard the Magpie, with a ship's cat.
- **Portraits for everyone:** crew, named foes, clients and story speakers, drawn in code.
- **Sound and music made in code:** synthesised effects for every action and a composer
  that writes each bar of music from a seed, with moods for the hub, exploring, fights
  and bosses. No audio files.

The design is in [docs/DESIGN.md](docs/DESIGN.md), with numbered requirements, user stories
and a roadmap next to it.

## Quick start

```bash
npm install
npm run dev        # play in the browser at http://localhost:5173
npm test           # rules, AI, progression and expedition test suites
npm run sim        # the AI plays every contract; prints balance stats
npm run build      # typecheck + production build into dist/
```

## How to play

1. **The Magpie:** click a station. The **bridge** has the bounty board; **crew quarters**
   is where you level crew, unlock tree nodes, install implants and set skill bars.
2. **Bounty board:** pick a contract. The brief lists objectives, every reward, XP, the
   threat, named targets and party size. Choose your crew and launch.
3. **Explore:** click to move the party; shift-click (or select a portrait first) to move
   one crew member alone. Drag or `WASD` to pan, the mouse wheel to zoom. Red areas are
   enemy sight ranges (`V` toggles them); a path that would be seen turns red. Step into
   one and the fight starts. Use a skill (`1`–`8`) on an unaware enemy, or the fuel cell
   next to it, to ambush: they lose their first turn. Time only moves when you do: `Z`
   waits a tick for a patrol to pass, `C` toggles sneaking. When a group talks, pick an
   answer (click or press its number); each one shows what it costs and how it ends.
4. **Fight:** click a highlighted tile to move. Press `1`–`8` (or click) to pick a skill,
   then a target. Hover for hit chances, save odds and what a shot sets off. `E` ends the
   turn, `Esc` cancels, `Space` skips animations. Red floor markings are telegraphed
   attacks: get out, or stun, shove or down the caster to interrupt.
5. **Capture:** with Neural Siphon slotted, get within 2 tiles of a foe below half HP
   (elites must be stunned or rooted) and siphon it: a bonus action that ends your turn,
   so a Mag Tether or Stasis Lock followed by the siphon is one turn's work. Keep the
   target's friends from breaking the channel until your next turn.
6. **Collect and extract:** walk onto items and stranded crew, then return to the airlock.
   A wipe loses everything from the contract.

Press `?` anywhere for the rules and every key, and `M` to mute. Volumes, screen shake and
New game are in the settings panel (⚙).

## Project layout

- `src/core/`: the deterministic rules engine and all game content. No UI code.
- `src/client/`: the browser front end (DOM + pixel-art Canvas 2D). `gallery.html` shows
  every sprite (dev server).
- `tests/`: Vitest suites.
- `scripts/simulate.ts`: headless balance simulation.
- `docs/`: [design](docs/DESIGN.md), [requirements](docs/REQUIREMENTS.md),
  [user stories](docs/USER_STORIES.md), [roadmap](docs/ROADMAP.md) and
  [architecture](docs/ARCHITECTURE.md).
