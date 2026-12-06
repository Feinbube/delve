# Delve

A 2D sci-fi CRPG foundation: lead a ship's crew into a derelict megastructure, fight
turn-based tactical battles, and **steal your enemies' skills**.

- **Crew & party:** a roster of crew across five disciplines; take **up to 5** on each delve.
- **Skill capture:** enemies use the same skills as the crew. Wound a foe, then **siphon** it:
  roll against a capture chance, pick which of its skills to rip out, use it as an echo for
  the rest of the fight, and extract alive to keep it in the ship's archive.
- **Loadouts before the run:** each crew member slots 2 weapon, 1 heal, 3 utility and 1 elite
  skill in the hangar. The bar is locked for the whole delve.
- **Tactical fights:** action / bonus action / movement / reaction economy, d20 attacks with
  advantage, cover, high ground, saving throws, shields and damage types, statuses, surfaces,
  shoves into hazards, and opportunity attacks.
- **Environment and chain reactions:** fuel cells and power nodes that detonate, oil slicks
  that ignite all at once, coolant pools that conduct current, valves and pumps, steam, and
  hull breaches to shove enemies into.
- **Pixel art:** code-generated sprites, faction-themed rooms, animated surfaces, lighting,
  and every event animated in order.
- **The delve:** branching decks of rooms (fights, elites, caches, medbays, extraction points,
  bosses), HP attrition, rising alert, and the choice to extract or descend.

## Quick start

```bash
npm install
npm run dev        # play in the browser at http://localhost:5173
npm test           # rules, AI and delve test suites
npm run sim        # AI plays whole delves; prints balance stats
npm run build      # typecheck + production build into dist/
```

`npm run sim -- --runs 200 --push 3 --party rook,sabine,taro` simulates deeper runs with a custom party.

## How to play

1. **Hangar:** add up to 5 crew to the party. Click a crew member to edit their skill bar.
   Greyed `???` chips in the Skill Archive show what is left to capture and who carries it.
2. **Deck map:** click a highlighted room. Hover rooms for what they do.
   The deck map lists the **hunting grounds**: skills on this deck you haven't captured, and who carries them.
3. **Combat:** click a highlighted tile to move. Press `1`–`9` (or click) to pick a skill, then click a
   target. Hover for hit chances, save odds and what the shot will set off. `E` ends the turn,
   `Esc` or right-click cancels, `Space` skips animations.
4. **Capture:** hostiles with a purple **◆** carry a skill you don't have. Wound one below the
   purple tick on its HP bar (75%), get within 2 tiles, press `C` (**Siphon**) and click it. Lower
   HP, Stunned or Rooted means better odds. Pick which skill to take; you can use it right away
   as an echo.
5. **Use the room:** shoot fuel cells and power nodes, set oil alight with thermal attacks,
   electrify coolant with energy, open valves and pumps (Interact), and shove foes into hull breaches.
6. **Extract** at an extraction point or after the deck boss to bank your imprints, or **descend**.

## Project layout

- `src/core/`: the deterministic rules engine and all game content. No UI code.
- `src/client/`: the browser front end (DOM + pixel-art Canvas 2D). `gallery.html` shows every sprite (dev server).
- `tests/`: Vitest suites.
- `scripts/simulate.ts`: headless balance simulation.
- `docs/DESIGN.md`: game design: systems as built and what's next.
- `docs/ARCHITECTURE.md`: code structure, principles, and how to add skills, enemies and rooms.
