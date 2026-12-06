# Delve

A 2D sci-fi CRPG foundation: lead a ship's crew into a derelict megastructure, fight
turn-based tactical battles, and **steal your enemies' skills**.

- **Crew & party:** a roster of crew across five disciplines; take **up to 5** on each delve.
- **Skill capture:** enemies use the same skills as the crew. Siphon a weakened foe to imprint one
  of its skills, then extract alive to keep it in the ship's archive.
- **Loadouts before the run:** each crew member slots 2 weapon, 1 heal, 3 utility and 1 elite
  skill in the hangar. The bar is locked for the whole delve.
- **Tactical fights:** action / bonus action / movement / reaction economy, d20 attacks with
  advantage, cover, high ground, saving throws, shields and damage types, statuses, surfaces,
  shoves into hazards, and opportunity attacks.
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
3. **Combat:** click a blue tile to move. Press `1`–`9` (or click) to pick a skill, then click a target.
   Hover targets for hit chances and save odds. `E` ends the turn, `Esc` or right-click cancels.
   The purple tick on enemy HP bars marks the 25% **Neural Siphon** threshold.
4. **After a fight:** choose which of a siphoned foe's skills to imprint.
5. **Extract** at an extraction point or after the deck boss to bank your imprints, or **descend**.

## Project layout

- `src/core/`: the deterministic rules engine and all game content. No UI code.
- `src/client/`: the browser front end (DOM + Canvas 2D with placeholder art).
- `tests/`: Vitest suites.
- `scripts/simulate.ts`: headless balance simulation.
- `docs/DESIGN.md`: game design: systems as built and what's next.
- `docs/ARCHITECTURE.md`: code structure, principles, and how to add skills, enemies and rooms.
