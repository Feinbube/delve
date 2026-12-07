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

## M2: Build depth 🔭

- Difficulty: bring AI-played success down to the targets without making the first
  contracts harsh (DESIGN.md, Balance).

- Conditional passives and skill keywords so bars have engines (PRG-15).
- Secondary class (PRG-16), respec (PRG-14).
- Fabricator and drone summons for the Engineer (SHP-6, CMB-11).
- More skills per class so trees have real forks.

## M3: World depth 🔭

- Hand-made set pieces inside generated sites (MAP-7).
- Doors that block sight, patrols, sneaking and noise (EXP-13).
- Throwables and consumables; dialogue or choices that skip or reshape fights.
- Story beats per contract; named characters with lines.

## M4: Presentation 🔭

- Sound and music (ART-5).
- Character portraits, more animation frames, a livelier ship.
- UI polish from playtests.

## M5: Campaign 🔭

- More factions, sites and bosses; an endgame contract chain.
- Ship upgrades beyond the power core.
