/**
 * Parleys: some groups talk before they shoot. When such a group is the one that spots the
 * crew, the expedition pauses on a choice. Options can need a class, a slotted skill or a
 * named crew member in the party, can cost med-gel or belt items, and end in a fight, an
 * ambush (the group is Surprised and the talker acts first) or a stand-down (the group
 * leaves the crew alone unless attacked). Some also make the rank and file desert, reveal
 * the site's layout, or hand over supplies.
 */
import type { CrewId, Discipline, SkillId } from '../types';
import type { OriginId } from './lifepath';
import { PROLOGUE_PARLEYS } from './prologue';

export type ParleyId = string;
export type ParleyResult = 'fight' | 'ambush' | 'standDown';

export interface ParleyOption {
  /** What the crew says or does. */
  say: string;
  /** How the other side answers (shown after the choice). */
  reply: string;
  result: ParleyResult;
  /**
   * Someone in the party must have this class, have this skill on the bar, or be this crew
   * member; `origin`: the captain is along and was born there (M6).
   */
  requires?: { discipline?: Discipline; skill?: SkillId; crew?: CrewId; origin?: OriginId };
  /** Paid on the spot: med-gel and/or belt items (taken from whoever carries them). */
  cost?: { medgel?: number; item?: SkillId; count?: number };
  /** The rank and file (minions and standard foes, but not the group's leader) walk away. */
  desert?: boolean;
  /** They tell you the layout: the whole site map is revealed. */
  reveal?: boolean;
  /** They hand over supplies, onto the talker's belt. */
  gift?: { item: SkillId; count: number };
}

export interface ParleyDef {
  id: ParleyId;
  /** Who does the talking. */
  speaker: string;
  /** What they say when they spot the crew. */
  opening: string;
  options: ParleyOption[];
}

const fight = (say: string, reply: string): ParleyOption => ({ say, reply, result: 'fight' });

export const PARLEYS: ParleyDef[] = [
  // --- Scavengers --------------------------------------------------------------------------
  {
    id: 'rat_toll',
    speaker: 'Toll Rat',
    opening: "Knuckles says nobody walks his yard without paying. Pay up, or he hears about it.",
    options: [
      { say: 'Toss them a stim shot.', reply: "The rat pockets it. 'Never saw you.'", result: 'standDown', cost: { item: 'stim_shot', count: 1 } },
      { say: 'Step close and crack your knuckles.', reply: 'One of them remembers somewhere else to be.', result: 'fight', requires: { discipline: 'vanguard' }, desert: true },
      { say: "Captain: 'I grew up in the Drift. Tell Knuckles the toll's on my tab.'", reply: "The rat grins. 'Drift kid, huh? Go on. He'll never know.'", result: 'standDown', requires: { origin: 'dockside' } },
      fight('Draw on them.', "'Knuckles! Company!'"),
    ],
  },
  {
    id: 'den_gate',
    speaker: 'Militia Gatekeeper',
    opening: "Gorran's den. State your business or start bleeding.",
    options: [
      { say: "Hand over two grenades as a 'gift for Gorran'.", reply: "He weighs them, grins and points the way to the boss.", result: 'standDown', cost: { item: 'hand_grenade', count: 2 }, reveal: true },
      { say: 'Shoot the lamp above his head.', reply: 'Glass rains down. Most of the gate crew runs for it.', result: 'fight', requires: { discipline: 'marksman' }, desert: true },
      fight('Business is bleeding.', "'Wake the den!'"),
    ],
  },
  {
    id: 'kaia_collectors',
    speaker: 'Debt Collector',
    opening: 'You here for Moreno too? Get in line, or get in the ground.',
    options: [
      { say: "Get in line. We'll wait our turn.", reply: "'Smart. She's in the back. Good luck with her.'", result: 'standDown' },
      { say: 'Read out the bounty on their own heads.', reply: 'Two of them decide this job pays too little.', result: 'fight', requires: { discipline: 'marksman' }, desert: true },
      fight("We're the ones collecting today.", "'Then you're collecting lead.'"),
    ],
  },
  {
    id: 'chop_shop_closed',
    speaker: 'Shop Hand',
    opening: "We're closed. Unless you're selling parts. Are you parts?",
    options: [
      { say: 'Sell them a hand grenade.', reply: "They pay in directions: 'The good stuff's in the back.'", result: 'standDown', cost: { item: 'hand_grenade', count: 1 }, reveal: true },
      { say: "'Do I look like parts?'", reply: 'The cutter takes one look and finds a reason to leave.', result: 'fight', requires: { discipline: 'vanguard' }, desert: true },
      fight('We came for the schematic.', "'Then you're parts.'"),
    ],
  },
  {
    id: 'rustbucket_regulars',
    speaker: 'Barfly',
    opening: "Bar's for regulars, stranger. You a regular?",
    options: [
      { say: "Stand them a round (one med-gel's worth of trade).", reply: "'Now you're a regular. Jo's in the back room, by the way.'", result: 'standDown', cost: { medgel: 1 }, reveal: true },
      { say: 'Shoot the glass out of his hand.', reply: 'The regulars remember they have tabs to settle elsewhere.', result: 'fight', requires: { discipline: 'marksman' }, desert: true },
      fight("We're last call.", 'Chairs scrape. Guns come out.'),
    ],
  },
  {
    id: 'vesna_rustbucket',
    speaker: 'Vesna Crane',
    opening: "Magpie! Small Drift. Moll's coilgun is mine, I called it first. Walk away and we both drink tonight.",
    options: [
      { say: 'Split it: you take the flak schematic, we take the coilgun.', reply: "'Fine. You always were good at sharing my things.' The Shrike's crew slip out the back.", result: 'standDown' },
      { say: "Captain: 'Freighter kids share. Take two med-gels for the road and stay out of the bar.'", reply: "'Ha. Born between ports? Me too. Deal.'", result: 'standDown', requires: { origin: 'freighter' }, cost: { medgel: 2 } },
      fight('Called it? We are standing in it.', "'I hoped you would say that.'"),
    ],
  },
  {
    id: 'cookhouse_inspector',
    speaker: 'Cookhouse Guard',
    opening: 'Smells like trouble. You from Station Medical?',
    options: [
      { say: 'Flash a health-inspector badge.', reply: "'Kitchen's that way, inspector. Don't tell the Cook I let you in.'", result: 'standDown', requires: { discipline: 'medic' }, reveal: true },
      { say: 'Trade them a stim shot to look the other way.', reply: 'The guard looks the other way.', result: 'standDown', cost: { item: 'stim_shot', count: 1 } },
      fight('We are Station Medical. This is the cure.', "'Cook! We've got guests!'"),
    ],
  },
  {
    id: 'yard_boss',
    speaker: 'Yard Boss Mac',
    opening: 'Fresh meat for the Butcher? Or fresh customers?',
    options: [
      { say: "Dutch: 'Still running dogfights, Mac?'", reply: "Mac laughs, tosses Dutch two grenades and waves the yard aside.", result: 'standDown', requires: { crew: 'dutch' }, gift: { item: 'hand_grenade', count: 2 } },
      { say: "Customers. Here's our deposit (one med-gel).", reply: "'Pleasure doing business. Mind the hounds.'", result: 'standDown', cost: { medgel: 1 } },
      { say: 'Lift the nearest one off the floor.', reply: 'The yard hands scatter. Mac stays, swearing.', result: 'fight', requires: { discipline: 'vanguard' }, desert: true },
      fight('Meat bites back.', "'Ring the bell!'"),
    ],
  },
  {
    id: 'baron_tithe',
    speaker: 'Tithe Collector',
    opening: 'The Baron takes a tithe from everyone. Everyone.',
    options: [
      { say: 'Pay the tithe: two med-gel.', reply: "'Wise. The Baron holds court up top. Don't keep him waiting.'", result: 'standDown', cost: { medgel: 2 }, reveal: true },
      { say: 'Lean in and explain what happens next.', reply: "The collector's crew suddenly remembers other rounds to make.", result: 'fight', requires: { skill: 'intimidate' }, desert: true },
      { say: 'Pay it in shrapnel.', reply: 'The grenade lands before the collector finishes his sentence.', result: 'ambush', cost: { item: 'hand_grenade', count: 1 } },
      fight('The Baron can bill us.', "'He will. In blood.'"),
    ],
  },
  {
    id: 'armada_bosun',
    speaker: 'Bosun Hask',
    opening: 'Boarders! Weapons up! ...wait. Is that Moreno?',
    options: [
      { say: "Kaia: 'Long time, Hask. You still owe me for Ceres.'", reply: 'Hask pays the debt in stims and looks the other way.', result: 'standDown', requires: { crew: 'kaia' }, gift: { item: 'stim_shot', count: 2 } },
      { say: 'Pop a smoke bomb and board through it.', reply: 'The bosun is still squinting into the smoke when you hit.', result: 'ambush', cost: { item: 'smoke_bomb', count: 1 } },
      fight('Repel this.', "'All hands! Boarders!'"),
    ],
  },
  // --- Cult --------------------------------------------------------------------------------
  {
    id: 'chapel_flock',
    speaker: 'Acolyte',
    opening: 'Do you hear it? The Signal sings for all of us. Kneel and listen.',
    options: [
      { say: "Answer in the Signal's own voice.", reply: "The acolyte weeps and points you deeper in: 'The hierophant waits at the altar.'", result: 'standDown', requires: { discipline: 'psion' }, reveal: true },
      { say: 'Kneel... and pull the pin on a stun grenade.', reply: 'The flock never sees it coming.', result: 'ambush', cost: { item: 'stun_grenade', count: 1 } },
      { say: 'Captain: sing the next verse of the hymn, the way the commune taught you.', reply: "The acolyte's eyes go wide. 'A sister of the hymn.' The flock parts and bows its heads.", result: 'standDown', requires: { origin: 'choir' } },
      fight("We don't kneel.", "'Then you will be knelt.'"),
    ],
  },
  {
    id: 'voice_zealots',
    speaker: 'Zealot Ireth',
    opening: "Unbelievers in the Voice's house. The Voice told us you would come.",
    options: [
      { say: "Ves'tari: 'I left the choir. So can you.'", reply: 'The thralls lower their hands and walk out. Ireth screams after them.', result: 'fight', requires: { crew: 'vestari' }, desert: true },
      { say: 'Throw a smoke bomb and slip in close.', reply: "Ireth is still preaching into the smoke when you strike.", result: 'ambush', cost: { item: 'smoke_bomb', count: 1 } },
      fight('Then you know how this ends.', "'In the Voice!'"),
    ],
  },
  {
    id: 'market_whisperer',
    speaker: 'Market Whisperer',
    opening: 'Everything is for sale in the Whispering Market. Even you.',
    options: [
      { say: 'Buy a map of the market for a smoke bomb.', reply: "'A fair trade. The Bender keeps his stall by the vault.'", result: 'standDown', cost: { item: 'smoke_bomb', count: 1 }, reveal: true },
      { say: 'Whisper back, louder.', reply: 'The thralls clutch their heads and wander off.', result: 'fight', requires: { discipline: 'psion' }, desert: true },
      fight('Not for sale.', "'Everything is. Even your blood.'"),
    ],
  },
  {
    id: 'choir_novices',
    speaker: 'Choir Novice',
    opening: 'Sing with us! The Harbinger listens from the loft.',
    options: [
      { say: 'Sable sings the counter-hymn.', reply: 'The novices clutch their ears and flee down the nave.', result: 'fight', requires: { crew: 'sable' }, desert: true },
      { say: 'Join the hymn, flawlessly.', reply: "The novice beams: 'The loft stairs are past the font. Go, sing for Him!'", result: 'standDown', requires: { discipline: 'psion' }, reveal: true },
      fight('We sing a different song.', 'The hymn turns into a scream.'),
    ],
  },
  {
    id: 'cathedral_penitents',
    speaker: 'Thrall Penitent',
    opening: 'The Hollow hollowed us out. Free us, or join us.',
    options: [
      { say: 'Push the Hollow out of their heads.', reply: 'The thralls blink awake and run. The husk does not.', result: 'fight', requires: { discipline: 'psion' }, desert: true },
      { say: 'Offer the youngest a stim shot.', reply: 'The stim clears her head. She drags the others out with her.', result: 'fight', cost: { item: 'stim_shot', count: 1 }, desert: true },
      fight('We can free you the hard way.', 'The penitents raise their hands, and the husk moves.'),
    ],
  },
  {
    id: 'source_wardens',
    speaker: 'Signal Warden',
    opening: "The Source hears every footstep. Turn back, and it may forget you.",
    options: [
      { say: "Ves'tari answers with the name the cult gave her.", reply: 'The thralls drop to their knees and crawl away. The warden stands alone.', result: 'fight', requires: { crew: 'vestari' }, desert: true },
      { say: 'Throw a stun grenade mid-sermon.', reply: 'The sermon ends early.', result: 'ambush', cost: { item: 'stun_grenade', count: 1 } },
      fight("We came to make it forget everything.", "'Then the Source will remember your screams.'"),
    ],
  },
  // --- Synthetics --------------------------------------------------------------------------
  {
    id: 'drone_scan',
    speaker: 'Sentry Drone',
    opening: 'SCANNING. UNREGISTERED PERSONNEL. PRESENT CLEARANCE WITHIN TEN SECONDS.',
    options: [
      { say: 'Spoof a clinic staff ID.', reply: 'CLEARANCE ACCEPTED. HAVE A HEALTHY DAY.', result: 'standDown', requires: { discipline: 'engineer' } },
      { say: "Recite the clinic's triage code.", reply: 'CODE ACCEPTED. PATIENT LOCATIONS UPLOADED.', result: 'standDown', requires: { discipline: 'medic' }, reveal: true },
      { say: 'Captain: recite a Consortium employee number from memory.', reply: 'EMPLOYEE RECOGNISED. WELCOME BACK. FLOOR PLAN UPLOADED.', result: 'standDown', requires: { origin: 'consortium' }, reveal: true },
      fight('Shoot it while it counts.', 'THREAT CONFIRMED.'),
    ],
  },
  {
    id: 'heist_lockdown',
    speaker: 'Rivet Drone',
    opening: 'HALT. THIS SECTOR IS UNDER LOCKDOWN.',
    options: [
      { say: 'Patch into the lockdown and add yourselves as staff.', reply: 'STAFF CONFIRMED. CARRY ON.', result: 'standDown', requires: { discipline: 'engineer' } },
      { say: 'Throw an EMP grenade into the patrol.', reply: 'The drones twitch and spark.', result: 'ambush', cost: { item: 'emp_grenade', count: 1 } },
      fight('Keep walking.', 'LOCKDOWN VIOLATION.'),
    ],
  },
  {
    id: 'foundry_work_order',
    speaker: 'Gate Sentry',
    opening: 'WORK ORDER REQUIRED BEYOND THIS POINT.',
    options: [
      { say: 'Forge a work order.', reply: 'WORK ORDER VALID. ROUTE TO SMELTER UPLOADED.', result: 'standDown', requires: { discipline: 'engineer' }, reveal: true },
      { say: "Hand it a shield cell as 'replacement parts'.", reply: 'PARTS RECEIVED. PROCEED.', result: 'standDown', cost: { item: 'shield_cell', count: 1 } },
      fight('Here is our work order.', 'INVALID.'),
    ],
  },
  {
    id: 'relay_maintenance',
    speaker: 'Relay Drone',
    opening: 'RELAY MAINTENANCE IN PROGRESS. STAND CLEAR.',
    options: [
      { say: 'Log a maintenance ticket and join the queue.', reply: 'TICKET LOGGED. ESTIMATED WAIT: 4 YEARS. MAP ATTACHED.', result: 'standDown', requires: { discipline: 'engineer' }, reveal: true },
      { say: 'Stand clear... behind a smoke bomb.', reply: 'The drones lose you in the smoke.', result: 'ambush', cost: { item: 'smoke_bomb', count: 1 } },
      fight('We are the maintenance.', 'UNAUTHORISED MAINTENANCE.'),
    ],
  },
  {
    id: 'lockdown_headcount',
    speaker: 'Riot Android',
    opening: 'HEADCOUNT MISMATCH. RETURN TO YOUR CELLS.',
    options: [
      { say: 'Edit the headcount.', reply: 'HEADCOUNT CORRECT. HAVE A PRODUCTIVE SENTENCE.', result: 'standDown', requires: { discipline: 'engineer' } },
      { say: 'Hit it with a stun grenade.', reply: 'The android locks up mid-sentence.', result: 'ambush', cost: { item: 'stun_grenade', count: 1 } },
      fight("We're not prisoners.", 'RESISTANCE NOTED.'),
    ],
  },
  {
    id: 'foundry_enforcers',
    speaker: 'Foundry Enforcer',
    opening: 'INTRUDERS IN THE HEART. ALL UNITS CONVERGE.',
    options: [
      { say: "Taro: 'I built half of you. Stand down.'", reply: "MAKER'S MARK RECOGNISED. STANDING DOWN.", result: 'standDown', requires: { crew: 'taro' } },
      { say: 'Throw an EMP grenade before they converge.', reply: 'The enforcers stagger in a shower of sparks.', result: 'ambush', cost: { item: 'emp_grenade', count: 1 } },
      fight('Converge on this.', 'ENGAGING.'),
    ],
  },
  // --- Xenos (no words, but still a choice) ------------------------------------------------
  {
    id: 'burrow_feeders',
    speaker: 'Feeding Pack',
    opening: 'The pack looks up from its meal and hisses. It has not decided yet whether you are the next course.',
    options: [
      { say: 'Throw them a ration pack (one med-gel).', reply: 'They fight over it and forget you.', result: 'standDown', cost: { medgel: 1 } },
      { say: 'Mask your scent with antiseptic.', reply: 'The pack sniffs, loses interest, and goes back to its meal.', result: 'standDown', requires: { discipline: 'medic' } },
      { say: 'Roll a grenade into the feeding pile.', reply: 'Dinner is over.', result: 'ambush', cost: { item: 'hand_grenade', count: 1 } },
      { say: 'Captain: back away slowly, eyes down, the way you did on the colony.', reply: 'The pack watches you go and decides you are not worth the chase.', result: 'standDown', requires: { origin: 'frontier' } },
      fight('Open fire.', 'The pack screeches and comes on.'),
    ],
  },
  {
    id: 'brood_pickets',
    speaker: 'Brood Pickets',
    opening: 'The skitters freeze and start to screech the alarm.',
    options: [
      { say: 'Spray brood pheromone over the crew.', reply: 'The screeching dies. To them you smell like the nest.', result: 'standDown', requires: { discipline: 'medic' } },
      { say: 'Hurl a stun grenade into the knot of them.', reply: 'The alarm never finishes.', result: 'ambush', cost: { item: 'stun_grenade', count: 1 } },
      fight('Shoot before the alarm spreads.', 'The pickets charge.'),
    ],
  },
  // --- The Ironmark Company (M5) ----------------------------------------------------------
  {
    id: 'ironmark_picket',
    speaker: 'Ironmark Picket',
    opening: 'This hulk is Company property under Consortium charter. Turn around, or be billed for trespass.',
    options: [
      { say: 'Pay the trespass fee in med-gel.', reply: "'Receipt's in the post.' They wave you through and go back to their cards.", result: 'standDown', cost: { medgel: 1 } },
      { say: 'Spoof a Company transponder code.', reply: "'Codes check. Sorry, sir. Deck plan's on your feed.'", result: 'standDown', requires: { discipline: 'engineer' }, reveal: true },
      { say: 'Captain: quote the charter clause that voids their claim on salvage.', reply: "The picket checks it twice. 'Legal says... fine. Your hulk. We were never here.'", result: 'standDown', requires: { origin: 'consortium' } },
      fight('Bill this.', "'Hostiles! Form up!'"),
    ],
  },
  {
    id: 'payroll_guard',
    speaker: "Paymaster's Guard",
    opening: 'Payroll stays sealed till the shuttle leaves. Nobody touches it, nobody gets hurt. Company policy.',
    options: [
      { say: 'Point out the Company pays no hazard rates.', reply: 'Two of them look at each other, then at the exit, and take it.', result: 'fight', requires: { discipline: 'vanguard' }, desert: true },
      { say: 'Offer them a cut, in grenades.', reply: "The guard pockets them. 'Payroll's three rooms down. You didn't hear it from me.'", result: 'standDown', cost: { item: 'hand_grenade', count: 2 } },
      fight('Policy just changed.', "'Contact!'"),
    ],
  },
  {
    id: 'yard_foreman',
    speaker: 'Yard Foreman',
    opening: "Shift change isn't for an hour. Who signed you in?",
    options: [
      { say: "Hal steps forward: 'Brask, combat engineering. Remember me, Doyle?'", reply: "'Brask? They said you were dead.' He looks away. 'Sully's in the test bay. I never saw you.'", result: 'standDown', requires: { crew: 'hal' }, reveal: true },
      { say: 'Claim to be the safety inspector.', reply: 'He turns to fetch the logbook, and never turns back.', result: 'ambush', requires: { discipline: 'engineer' } },
      fight('Nobody signed us in.', "'Intruders on the floor!'"),
    ],
  },
  {
    id: 'unbroken_deck',
    speaker: 'Deck Sergeant',
    opening: "The writ's no good here, salvager. The Marshal is the law aboard the Unbroken.",
    options: [
      { say: "Hal: 'Half of you served under me. He'll spend you like ammo.'", reply: 'Half the squad lowers their weapons and walks off the line.', result: 'fight', requires: { crew: 'hal' }, desert: true },
      { say: 'Offer your med-gel for their wounded.', reply: "The sergeant hesitates, then takes it. 'We were never here.'", result: 'standDown', cost: { medgel: 2 } },
      fight('Then we serve it the hard way.', "'For the Marshal!'"),
    ],
  },
  {
    id: 'blockade_pilots',
    speaker: 'Exo Pilot',
    opening: "We're contractors, not martyrs. What's the Company paying us to die here?",
    options: [
      { say: "Hal: 'Less than it paid me. And look how that ended.'", reply: "A long pause. 'Fair.' The exo-frames power down and step aside.", result: 'standDown', requires: { crew: 'hal' } },
      { say: 'Hand them your shield cells for the trip home.', reply: "'Now that's a severance package.' They clear the corridor.", result: 'standDown', cost: { item: 'shield_cell', count: 2 } },
      { say: "Captain: 'I was born on a hauler. Pilots don't die for a Company that bills them for the air.'", reply: "'Spacer's word?' A nod. The frames step aside, and two of the pilots walk off with them.", result: 'standDown', requires: { origin: 'freighter' } },
      fight('Not enough.', "'Then we earn it the hard way.'"),
    ],
  },
  {
    id: 'halcyon_clans',
    speaker: 'Clan Lookout',
    opening: 'You Company? You smell Company.',
    options: [
      { say: "Kaia: 'It's Moreno. Tell Mags I'm back.'", reply: "'Moreno!' He tosses you a satchel of stims. 'The Tyrant's on the bridge. Go get him.'", result: 'standDown', requires: { crew: 'kaia' }, gift: { item: 'stim_shot', count: 2 } },
      { say: "We're here for the Tyrant, not for you.", reply: "'Then be quick. He's got the docks and he's got the Company.'", result: 'standDown' },
      fight('We smell like whoever pays.', "'Company scum! Get them!'"),
    ],
  },
  {
    id: 'hymn_doubters',
    speaker: 'Doubting Harbinger',
    opening: 'The hymn is in my head and I cannot make it stop. Are you here to make it stop?',
    options: [
      { say: 'Sable sings the counter-verse, the one the Choir forbade.', reply: 'The harbinger weeps. The thralls sit down where they stand. The way ahead is open.', result: 'standDown', requires: { crew: 'sable' }, reveal: true },
      { say: "Ves'tari steps in close: 'Let me help.'", reply: 'She touches its temple, and it never sees what comes next.', result: 'ambush', requires: { crew: 'vestari' } },
      { say: 'A psion reaches out and quiets the thralls.', reply: 'The thralls wander off, humming. The harbinger screams.', result: 'fight', requires: { discipline: 'psion' }, desert: true },
      fight('We are here to make it stop.', 'It understands, and it fights anyway.'),
    ],
  },
  // The prologue's Chapter 2 (M6).
  ...PROLOGUE_PARLEYS,
];
