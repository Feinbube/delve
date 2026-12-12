# User stories

Player-facing stories for the redesign. Each lists acceptance criteria and the
requirements it traces to ([REQUIREMENTS.md](REQUIREMENTS.md)). Status: ✅ done · 🛠 being built · 🔭 later.

## Epic A: The ship and the bounty board

**A1. Pick a contract that serves my build.** ✅
As a player, I want to see every available contract with its rewards, threat and named
targets, so that I can choose the one that unlocks what I'm building towards.
- The board lists contracts I meet the requirements for; locked ones show what unlocks them.
- Each entry shows primary and optional objectives, every reward and its XP, the threat
  rating, enemy faction, named elites/bosses, site size and party size.
- Patterns that can be siphoned on the site are listed with their carriers.
- Traces to CON-1, CON-2, CON-4, CON-7, UX-7.

**A2. Know what I risk.** ✅
As a player, I want the brief to say what I lose if the crew is wiped, so that extracting
early is a real choice.
- The brief states: "A wipe loses everything collected on this contract."
- During the expedition, the haul panel lists what I would keep if I extract now.
- Traces to EXP-9, EXP-10, UX-7.

**A3. See my ship grow.** ✅
As a player, I want the ship hub to show the stations I've upgraded and the crew I've
recruited, so that progress feels physical.
- The hub is a cross-section of the *Magpie*; stations are clickable rooms.
- Recruited crew appear idling in the ship.
- The reactor shows the power core tier, party size and contract tier.
- Hydroponics shows the Lumen Vine once installed.
- Traces to SHP-1, SHP-2, SHP-4, ART-2.

**A4. Replay a site to train.** ✅
As a player, I want to replay a completed contract for XP, so that I can level a new
recruit or test a build on a map I know.
- Completed contracts stay on the board, marked "Replay (XP only)".
- Owned rewards are shown as already collected and are not granted again.
- Traces to CON-6, CON-8.

**A5. Finish the campaign.** ✅
As a player, I want the board to build to a last contract and an ending, so that the
campaign has a shape and a payoff, and I can keep playing after it.
- Every faction's story closes at tier 5; the Heart of the Gate needs three of them.
- Bringing the finale home shows the ending; every contract stays on the board.
- Traces to CON-14.

**A6. Keep improving the ship to the end.** ✅
As a player, I want ship upgrades to keep coming in the late tiers, so that late
contracts still pay something that changes how I play.
- New modules and Mk II refits are paid by tier 3–5 contracts; the Core Mk V by tier 4.
- Traces to SHP-2, SHP-7.

## Epic B: Crew progression and builds

**B1. Level up a crew member.** ✅
As a player, I want each crew member to level up from the contracts they went on, so that
the people I bring grow stronger.
- XP per objective (and per hostile defeated) is awarded on extraction to every crew member
  on the contract.
- Level-ups grant skill points, max HP, power at 4 and 8, and implant sockets at 3 and 6.
- The debrief shows XP gained and level-ups.
- Traces to PRG-1, PRG-2, PRG-3.

**B2. Grow a build through a skill tree.** ✅
As a player, I want to spend skill points on a class tree whose best nodes need things I
bring back, so that my delves aim at specific upgrades.
- The tree shows three branches; each node shows what it grants, its cost, its parent and
  its key.
- A node needing a key I don't own names the contract that provides it.
- Unlocking spends points and, for runes and psi points, consumes the key.
- Traces to PRG-4 – PRG-8, UX-8.

**B3. Fill an 8-slot bar.** ✅
As a player, I want to choose 8 skills from what a crew member has unlocked, with one
elite, so that I can try combinations and optimise them.
- Only unlocked skills can be slotted; at most one elite; no duplicates.
- Neural Siphon can be slotted by anyone and takes a slot.
- The bar can't be changed during a contract.
- Traces to PRG-10, PRG-11, PRG-13.

**B4. Decide who gets the implant.** ✅
As a player, I want implants to go into one crew member's socket, so that a find becomes a
choice about who gets stronger.
- Installing consumes the implant; the stats apply right away.
- A crew member needs a free socket (level 3 and 6).
- Traces to PRG-9.

**B5. Recruit new crew.** ✅
As a player, I want to rescue stranded specialists, so that my roster grows and new
classes open up.
- Rescue objectives add the crew member to the roster at level 1 on extraction.
- Traces to CON-3, EXP-8.

## Epic C: Exploring a site

**C1. Explore under fog of war.** ✅
As a player, I want to walk my party through a site I can't fully see, so that every room
is a discovery.
- Unexplored tiles are hidden; explored but unseen tiles are dimmed.
- The party moves in real time; others follow the leader; I can move one crew member alone.
- The camera follows the party; I can pan.
- Traces to EXP-1, EXP-2, UX-2, ART-3.

**C2. See enemies before they see me.** ✅
As a player, I want to see enemy sight ranges, so that I can approach without being
spotted and pick my angle.
- Visible enemies show their sight area.
- Entering it starts combat; the path preview warns me first.
- Traces to EXP-3, EXP-4.

**C3. Start the fight on my terms.** ✅
As a player, I want to open with an ambush, so that good positioning is rewarded.
- Using a skill on an unaware enemy or a prop starts combat with a surprise round.
- The ambusher acts first; surprised groups skip their first turn.
- Traces to EXP-5, CMB-8.

**C4. Exploit the room.** ✅
As a player, I want rooms with recognisable setups, so that I can plan a chain reaction
or a shove into space.
- Themes put fuel cells next to oil in depots, power nodes next to coolant in reactors,
  and so on; breached halls open onto space.
- Tooltips preview detonations, ignitions and falls.
- Traces to MAP-4, CMB-2, UX-4.

**C5. Take the loot and get out.** ✅
As a player, I want to walk onto objectives to collect them and leave from the airlock,
so that bringing things home is the goal.
- Objectives are marked once seen; collecting one shows a banner and adds it to the haul.
- Extracting from the airlock ends the contract with the haul.
- Traces to EXP-8, EXP-9.

**C6. Sites get bigger as I do.** ✅
As a player, I want sites to grow from a few rooms to sprawling wrecks, so that the game
gets more complex as I learn it.
- Room count and optional objectives scale with contract tier.
- Traces to MAP-5, SHP-2.

## Epic D: Fighting

**D1. See the big attack coming.** ✅
As a player, I want elite attacks to be telegraphed a turn ahead, so that I can dodge,
interrupt or punish them.
- The area (or target) is drawn on the floor with the caster.
- Stunning, downing or shoving the caster interrupts it.
- Traces to CMB-3 – CMB-5, UX-3.

**D2. Capture a named foe's skill.** ✅
As a player, I want capturing to be a setup I execute, not a dice roll, so that a capture
feels earned.
- Siphon conditions are shown on hover: below half HP, Stunned or Rooted for elites,
  within 2 tiles.
- The channel resolves next turn and succeeds unless I'm interrupted or the target dies.
- I choose which of its skills to take; I can use it for the rest of the fight.
- My crew hold their opportunity attacks on a weakened target, so an automatic hit never
  throws the capture away.
- Traces to CMB-6, CMB-7, CMB-12, AI-4.

**D3. Follow what's happening.** ✅
As a player, I want each action announced and followed by the camera, so that I learn
the game by watching it.
- A banner names actor, skill and target for every action.
- Playback is readable at default speed; Space skips.
- Traces to UX-1, UX-2, UX-5.

**D4. Learn one mechanic at a time.** ✅
As a new player, I want the first contracts to teach one thing each, so that I'm never
overwhelmed.
- Four tutorial contracts in tier 1, each with a hint when its mechanic first matters.
- Traces to UX-6, CON-9.

## Epic F: The start ✅

**F1. Become someone.** ✅
As a new player, I want to make my own captain and choose their past, so that the crew and
the story are mine from the first minute.
- A creator for name and face; three life-path choices that set class, trait and keepsake.
- Traces to ONB-1, ONB-2, ONB-3.

**F2. Learn by playing.** ✅
As a new player, I want the start to be a short story I play, so that I learn moving,
fighting, sneaking and talking without reading a manual.
- Three chapters of 5–8 minutes; each mechanic is introduced when it first matters.
- Traces to ONB-5, ONB-7, ONB-8.

**F3. Skip it next time.** ✅
As a returning player, I want a quick start that gives the same result, so that a second
campaign starts at the board.
- Traces to ONB-9.

## Epic E: Developer and balance

**E1. Measure if fights are puzzles.** ✅
As a designer, I want the sim to play contracts with the AI and report success rate,
fight length and captures, so that I can tune toward fights a thinking player wins and
the AI often doesn't.
- Traces to TEC-6, CMB-10.

**E2. Add content without code.** ✅
As a designer, I want contracts, tree nodes, collectibles and room themes to be data, so
that adding content doesn't touch the rules.
- Content validation fails on unobtainable keys or invalid references.
- Traces to CON-1, TEC-8.
