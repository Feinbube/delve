/**
 * Story beats: short lines spoken during a contract. Each beat fires once, when its trigger
 * happens: on arrival, when the crew first sees a group, when an objective is done, when a
 * group is beaten, or after extracting with the primary objective done (shown in the debrief). Beats with the
 * same trigger play in order, so a client line and a crew reply make a small exchange.
 *
 * Speakers:
 * - 'client': the contract's client (the part of its name before any brackets);
 * - 'lead': whoever leads the party;
 * - a class ('medic'): a crew member of that class in the party (skipped if none);
 * - a crew id ('kaia'): that crew member, if they are in the party (skipped if not);
 * - anything else is a character's name, said as written ('Knuckles', 'Magpie ops').
 */
import type { CrewId, Discipline } from '../types';
import type { ContractId } from './contracts';
import type { BreakId, CareerId, OriginId } from './lifepath';
import { PROLOGUE_STORIES } from './prologue';

export type BeatTrigger =
  | { on: 'arrive' }
  | { on: 'see'; group: number }
  | { on: 'collect'; objective: string }
  | { on: 'defeat'; group: number }
  | { on: 'extract' }
  /** A crew member reaches a walk-here mark of a hand-made site (0 = nearest the airlock). */
  | { on: 'reach'; mark: number };

/** 'captain': the player's captain, if they are in the party. */
export type BeatSpeaker = 'client' | 'lead' | 'captain' | Discipline | CrewId;

export interface StoryBeat {
  trigger: BeatTrigger;
  speaker: BeatSpeaker;
  line: string;
  /**
   * Only when the captain is in the party and their life path matches (`{}`: any captain),
   * and/or when a crossroads (content/saga.ts) was answered this way (no captain needed).
   */
  if?: { origin?: OriginId; career?: CareerId; break?: BreakId; companion?: CrewId; choice?: { id: string; option: string } };
}

const arrive = (speaker: BeatSpeaker, line: string, cond?: StoryBeat['if']): StoryBeat => ({ trigger: { on: 'arrive' }, speaker, line, ...(cond ? { if: cond } : {}) });
const see = (group: number, speaker: BeatSpeaker, line: string): StoryBeat => ({ trigger: { on: 'see', group }, speaker, line });
const got = (objective: string, speaker: BeatSpeaker, line: string, cond?: StoryBeat['if']): StoryBeat => ({ trigger: { on: 'collect', objective }, speaker, line, ...(cond ? { if: cond } : {}) });
const beaten = (group: number, speaker: BeatSpeaker, line: string): StoryBeat => ({ trigger: { on: 'defeat', group }, speaker, line });
const home = (speaker: BeatSpeaker, line: string): StoryBeat => ({ trigger: { on: 'extract' }, speaker, line });
/** An arrival line only if a crossroads (content/saga.ts) was answered this way. */
const ifChose = (id: string, option: string, speaker: BeatSpeaker, line: string): StoryBeat => ({ trigger: { on: 'arrive' }, speaker, line, if: { choice: { id, option } } });

export const STORIES: Partial<Record<ContractId, StoryBeat[]>> = {
  ...PROLOGUE_STORIES,
  // --- Tier 1 ------------------------------------------------------------------------------
  shakedown: [
    arrive('Magpie ops', 'Scav squatters, a gutted freighter, and one of ours in the hold. Bring them home.'),
    arrive('captain', 'We left them holding a door. We don\'t leave them anywhere else.'),
    arrive('sabine', 'Hold on, Rook. We\'re coming.', { companion: 'sabine' }),
    arrive('rook', 'Sabine, if you can hear this: keep your head down. We\'re coming.', { companion: 'rook' }),
    got('nav', 'Rook', 'Took you long enough. I held that door for an hour, you know.', { companion: 'sabine' }),
    got('nav', 'Sabine', 'You came back. I had a bet with myself that you would.', { companion: 'rook' }),
    home('Magpie ops', 'Everyone\'s aboard. The board has more work when you\'re ready.'),
  ],
  firebug_nest: [
    arrive('Dock Authority', 'They\'ve torched two of our tugs. Mind the fuel cells, and mind the oil.'),
    see(0, 'lead', 'Firebugs. Don\'t stand in anything that shines.'),
    got('schematic', 'Dock Authority', 'That\'s our flamer schematic. Try not to burn the dock down with it.'),
    home('Dock Authority', 'Depot\'s quiet. Payment\'s on its way.'),
  ],
  the_bruiser: [
    arrive('Vesna Crane', 'Vesna Crane, the Shrike. Knuckles has a trick I want and you have a siphon. Paid in advance. Don\'t make me regret it.'),
    arrive('Magpie ops', 'Knuckles runs this yard. Wound him, then siphon the tether trick out of his head.'),
    see(1, 'Knuckles', 'Wrong yard, Magpie. Come here.'),
    got('tether', 'psion', 'Got it. His whole trick is in my head now. It itches.'),
    got('tether', 'Magpie ops', 'Pattern secured. Now get out before his friends wake up.'),
    home('Magpie ops', 'Mag Tether\'s in the archive. That\'s how we grow: one stolen trick at a time.'),
    home('Vesna Crane', 'Nice work. Keep the pattern, I only wanted to see if you could do it. We will be seeing a lot of each other, Magpie.'),
  ],
  distress_beacon: [
    arrive('Taro', 'If anyone hears this: I\'m in the reactor room. There\'s a warden outside. It charges before it hits. Please hurry.'),
    see(1, 'lead', 'Warden mech. When it starts charging, get out of the circle.'),
    got('taro', 'Taro', 'You came. You actually came. Get me off this hulk and I\'ll fix anything you own.'),
    home('Taro', 'Your ship\'s held together with tape. I can work with that.'),
  ],
  cold_medbay: [
    arrive('Free Clinic Ceres', 'Doctor Osei sealed herself in the medbay. The drones have been knocking for three days.'),
    see(1, 'engineer', 'Sentry drones. Those cryo canisters on their backs are worth having.'),
    got('mireille', 'Mireille', 'Took you long enough. I\'ve been rationing my own stitches. Let\'s go.'),
    home('Mireille', 'I\'ll take the sickbay. Nobody touches my scalpels.'),
  ],
  reactor_heist: [
    arrive('Magpie ops', 'Old refinery, Mk II core still in the reactor. Fit it and we carry a fourth crew member.'),
    see(2, 'lead', 'Demolition bots on the reactor. Watch for the charges.'),
    got('core', 'Magpie ops', 'Core\'s out. Careful, it bites. Bring it to the airlock.'),
    home('Magpie ops', 'Mk II fitted. The Magpie feels heavier already. In a good way.'),
  ],
  chop_shop: [
    arrive('Dockmaster Petrov', 'Half the ships stolen off my dock end up in that hauler. Get the fist schematic from the foreman\'s locker.'),
    see(1, 'Slice', 'Fresh hulls walking in on their own. Saves us the towing.'),
    got('fist', 'vanguard', 'Power fist schematic. Oh, I am going to enjoy this.'),
    home('Dockmaster Petrov', 'Shop\'s closed for good. My dock thanks you.'),
  ],
  dead_relay: [
    arrive('Lane Authority', 'The relay went dark with six techs aboard. Assume the drones are not friendly.'),
    see(1, 'engineer', 'A mender unit. Kill it first, or it patches the rest back together.'),
    got('gauss', 'Lane Authority', 'Gauss driver schematic recovered. The techs would have wanted it used.'),
    home('Lane Authority', 'Relay\'s silent, which is the best we can hope for now.'),
  ],
  spore_garden: [
    arrive('Hydroponics Guild', 'Something is growing in the seed vault that we did not plant. The lab is past the grow rooms.'),
    see(2, 'medic', 'That sporecaster heals the others. Bloom, they call it. Take it out early.'),
    got('rifle', 'Hydroponics Guild', 'The sedative rifle schematic. Our lab tech left it to be found.'),
    see(1, 'lead', 'That soft one with the vines. The others guard it like it matters.'),
    got('tamsin', 'tamsin', 'Easy. Easy! I\'m the gene tech, not the crop. My wolf\'s in a cage two rooms back. Get me out, and you get both of us.'),
    home('Hydroponics Guild', 'We\'ll burn the vault from the outside. Thank you for going in.'),
  ],
  // --- Tier 2 ------------------------------------------------------------------------------
  warlords_den: [
    arrive('Belt Militia', 'Gorran\'s den. His slam rig stuns anything next to him. Don\'t hug the wall.'),
    see(3, 'Gorran the Wall', 'Little ship, big mouth. I\'ll fold you into my hull.'),
    got('slam', 'Belt Militia', 'Seismic Slam is yours. The Wall\'s just a wall now.'),
    beaten(3, 'lead', 'The Wall\'s down. Grab what we came for.'),
    home('Belt Militia', 'With Gorran gone, someone worse will step up. Someone always does.'),
  ],
  hive_ship: [
    arrive('Ilse', 'The lumen vine is in the hydroponics bay. The stalkers pounce from the dark. Please don\'t trample my vine.'),
    see(1, 'lead', 'Stalker. Keep your backs to a wall.'),
    got('vine', 'Ilse', 'You have it! Keep it moist and warm and it will keep you in med-gel for years.'),
    home('Ilse', 'Plant it in the hydroponics bay. And thank you. Truly.'),
  ],
  signal_chapel: [
    arrive('Ves\'tari', 'They know I am here. The hierophant is leading the rite at the altar. I can hear it singing.'),
    see(1, 'psion', 'Zealots. Their stasis lock grabs the mind. Do not let it hold you.'),
    got('vestari', 'Ves\'tari', 'You are real. I thought you were another of its voices. Take me away from here.'),
    home('Ves\'tari', 'I will hunt them with you. All of them. Starting with whatever sings to them.'),
  ],
  kaia_bounty: [
    arrive('Kaia', 'This is a collect call from a medical barge. I\'m the patient. Come get me and I pay in rifles.'),
    see(1, 'medic', 'Patchers. Their purge protocol wipes every status we put on them.'),
    got('kaia', 'Kaia', 'Took you long enough. Give me a rifle and point me at the exit.'),
    home('Kaia', 'I owe you. I hate owing people. I\'ll work it off.'),
  ],
  foundry_breach: [
    arrive('Magpie ops', 'Drone foundry, Mk III core at the heart. With it we field five. The warden guards the reactor.'),
    see(3, 'lead', 'Warden mech on the reactor. Overload pulse charges a turn: get clear when it hums.'),
    got('core', 'Magpie ops', 'Mk III core out. That\'s a full crew of five and the deep wrecks.'),
    home('Magpie ops', 'Mk III fitted. The board just got a lot longer.'),
  ],
  rustbucket: [
    arrive('Moll', 'Jo and her gunslingers are drinking my bar dry. Get them out. There\'s a coilgun behind the counter.'),
    see(3, 'Silver Jo', 'Last call, Magpies. Count to one.'),
    beaten(4, 'lead', 'Vesna fired a line into the vents and was gone before her gunner hit the floor. The Shrike always has a way out.'),
    got('fan', 'marksman', 'Fan the Hammer. Her whole cylinder in one breath. I see it now.'),
    home('Moll', 'First round\'s on the house. Every round, actually. For a year.'),
  ],
  cookhouse: [
    arrive('Station Medical', 'The drugs are cooked on that ship. Varn\'s catalyst turns any poison lethal. Stop it at the source.'),
    see(3, 'Head Cook Varn', 'Visitors in my kitchen? Then you\'re in my recipe.'),
    got('catalyst', 'medic', 'Catalyst. Horrible stuff. I know exactly what to do with it.'),
    home('Station Medical', 'Overdoses are down already. Thank you.'),
  ],
  lockdown: [
    arrive('Kessler Penal Colony', 'The security AI sealed the decks. A prisoner, Achterberg, is still in cell block C.'),
    see(3, 'Warden Bastion', 'ALL PERSONS ON THIS DECK ARE PRISONERS. THIS INCLUDES YOU.'),
    got('wren', 'Wren', 'You\'re not guards. Good. Give me something long and I\'ll cover you all the way out.'),
    home('Wren', 'Don\'t ask what I was in for. I won\'t ask what you do for a living.'),
  ],
  tesla_works: [
    arrive('Orbital Survey', 'The plant builds weapons for nobody. Our engineer, Juno Strand, sealed herself in the fuse vault.'),
    see(3, 'lead', 'Siege Walker. When the circle lights up, be somewhere else.'),
    got('juno', 'Juno', 'Is it over? No? Fine. Give me five minutes and something to blow up.'),
    home('Juno', 'Your reactor\'s wired backwards. I\'m fixing it. Don\'t thank me.'),
  ],
  burrow_deep: [
    arrive('Mining Consortium', 'Our miners cut into a warren. Something invisible hunts the tunnels. A medic is still down there.'),
    see(3, 'lead', 'Where is it? I can hear it breathing.'),
    got('oren', 'Oren', 'I stopped counting the days. Thank you. I\'ll patch up anyone who needs it, whatever side.'),
    home('Oren', 'I\'ll keep my kit packed. You lot get hurt a lot.'),
  ],
  whisper_market: [
    arrive('Free Traders', 'The cult sells anything in that bazaar. The psi blade schematic is on a stall near the vault.'),
    see(2, 'Whisper', 'Come closer. I have something to tell you. Only you.'),
    got('blade', 'psion', 'A psi blade. A knife made of intent. I like it.'),
    home('Free Traders', 'The bazaar is drifting off the lanes. Good riddance.'),
  ],
  pale_wake: [
    arrive('Salvage Guild', 'The tender came back through the gate. Its crew are still aboard. We want the gate log.'),
    see(0, 'lead', 'They\'re not breathing. They\'re still walking.'),
    see(3, 'First Mate Orsolya', 'We saw the other side. Come. We will show you.'),
    got('log', 'Salvage Guild', 'The log is intact. Whatever it says, we need to read it.'),
    see(1, 'lead', 'That one is pulling the dead crew back up off the deck. Kill it first, and burn what it leaves.'),
    got('corvin', 'corvin', 'Took you long enough. The walking ones keep the morgue tidy, I\'ll give them that. Hand me my rig: I know how they do it now.'),
    home('Salvage Guild', 'The log names the Pale Regent. That ship went through first.'),
  ],
  lacuna: [
    arrive('Ves\'tari', 'They are singing the station into the gate. I can feel it from here. The rune vault is deep inside.'),
    see(1, 'psion', 'That engine feeds them. Break it and the menders starve.'),
    got('vault', 'Ves\'tari', 'The vault is open. Take every rune. They must not go through.'),
    home('Ves\'tari', 'Lacuna is gone. We saved what we could. That will have to do.'),
  ],
  // --- Tier 3 ------------------------------------------------------------------------------
  baron_throne: [
    arrive('Belt Militia', 'The Baron\'s city. Nobody survives his deadeye shot twice. Dutch went in last month.'),
    see(4, 'Scrap Baron', 'My city, my throne, my shot. You get one look at it.'),
    got('dutch', 'Dutch', 'I was wondering when someone would come. The Baron uses me as a target dummy. Let\'s go.'),
    got('deadeye', 'Belt Militia', 'You took his shot from him. The throne is empty.'),
    home('Belt Militia', 'The clans are already fighting over his city. That is a problem for tomorrow.'),
  ],
  broodmother: [
    arrive('Quarantine Office', 'The hive\'s queen. Her brutes shriek loud enough to rattle a mind loose. Burn the nest on the way out.'),
    see(4, 'psion', 'Her shriek. I can hear it in my teeth already.'),
    got('shriek', 'Quarantine Office', 'Brood Shriek captured. Now finish the nest.'),
    beaten(4, 'lead', 'Queen\'s down. Let\'s not wait for the next one to hatch.'),
    home('Quarantine Office', 'Readings show a second signal deeper out. She was not the only one.'),
  ],
  foundry_mind: [
    arrive('Consortium Salvage Court', 'The intelligence behind the foundries hides in that core ship. Its nanite cloud rebuilds what serves it.'),
    see(4, 'The Foundry Mind', 'YOU ARE INEFFICIENT. I WILL REBUILD YOU.'),
    got('nanites', 'engineer', 'Nanite cloud. It is beautiful. It is also terrifying.'),
    home('Consortium Salvage Court', 'The court rules the core forfeit. Taro says it left a backup. Of course it did.'),
  ],
  voice_signal: [
    arrive('Ves\'tari', 'The prophet\'s cathedral. The Voice broadcasts from the altar. End the broadcast.'),
    see(4, 'Voice of the Signal', 'Listen. Do you not hear it? It is calling you home.'),
    got('singularity', 'Ves\'tari', 'Their singularity is ours. Now let it swallow the altar.'),
    home('Ves\'tari', 'The broadcast is silent. The Signal is not. Something else is still singing.'),
  ],
  butchers_yard: [
    arrive('Belt Militia', 'With Gorran gone, the Butcher took the gang. His Rampage clears rooms. Sharpshooters cover the yard.'),
    see(1, 'marksman', 'Hawkeye on the gantry. Get behind something solid.'),
    see(4, 'The Butcher', 'Fresh cuts. I\'ll take my time with you.'),
    got('rampage', 'vanguard', 'Rampage. I can feel it in my arms. Let\'s see who clears rooms now.'),
    home('Belt Militia', 'The yard\'s quiet. The clans are gathering somewhere else.'),
  ],
  iron_bastion: [
    arrive('Lane Authority', 'The Foundry\'s grid woke up on that fortress. A breach team went in. One survivor, Sergeant Okafor.'),
    see(4, 'The Overseer', 'LANCER BEAM CHARGING. CLEAR THE HALL OR BE CLEARED.'),
    got('brann', 'Brann', 'My squad held the door for six hours. I\'m the door now. Let\'s go.'),
    home('Lane Authority', 'The fortress is dark. Okafor asked to stay with you. We said yes.'),
  ],
  apex: [
    arrive('Ilse', 'The brood that fled the queen nested here. Ravagers stalk the decks. I want samples of everything!'),
    see(1, 'lead', 'Ghost. You only see it when it bites.'),
    see(4, 'lead', 'The Ram. Spread out, or it flattens us all in one charge.'),
    got('ram', 'Ilse', 'Battering Ram! Do you know how many bulkheads I could open with that?'),
    home('Ilse', 'The samples are wonderful. You all look terrible. Rest.'),
  ],
  the_choir: [
    arrive('Ves\'tari', 'The Signal speaks through a Harbinger now. A defector named Sable is trapped in the choir loft.'),
    see(4, 'The Harbinger', 'Sing with us. Or scream. It is all one song.'),
    got('sable', 'Sable', 'You came for me. Nobody comes for choir. Get me out and I\'ll show you how to make them scream back.'),
    got('storm', 'Ves\'tari', 'Psychic Storm. It rages in my skull. It is ours now.'),
    home('Ves\'tari', 'The choir is silent. Sable still hums in her sleep. We will help her stop.'),
  ],
  null_cathedral: [
    arrive('Ves\'tari', 'A choir ship that hums. The Hollow walked in and some of the faithful followed them.'),
    see(4, 'The Altar Seer', 'The gate is open. The gate was always open. Look.'),
    got('reliquary', 'Ves\'tari', 'The null reliquary. Hold it away from you. It listens.'),
    home('Ves\'tari', 'The cathedral reads the gate. That means the gate can be read. And found.'),
  ],
  gate_station: [
    arrive('Salvage Guild', 'Kestrel watched the gate for forty years. Its reactor is a Mk IV core. Yours if you carry it out.'),
    see(4, 'The Core Keeper', 'THE CORE KEEPS. THE KEEPER KEEPS. YOU WILL BE KEPT.'),
    got('core', 'Salvage Guild', 'A Mk IV core. That\'s a road through the gate, if you\'re mad enough to take it.'),
    home('Salvage Guild', 'Kestrel is dark at last. The gate is not. The Regent is waiting beyond it.'),
  ],
  // --- Tier 4 ------------------------------------------------------------------------------
  drowned_gate: [
    arrive('Salvage Guild', 'Four void-forged anchors hold the gate\'s mouth open. Cut one and the Hollow lose their road home.'),
    see(4, 'lead', 'They\'re all here. Every one of them is guarding that anchor.'),
    got('anchor', 'Salvage Guild', 'Anchor cut. The gate shudders. We felt it from here.'),
    home('Salvage Guild', 'The gate is narrower now. The Regent is still inside it.'),
  ],
  regent_hull: [
    arrive('Salvage Guild', 'The Pale Regent. Every crew member still at their post. The captain\'s log says who steers it now.'),
    see(4, 'The Navigator', 'Course plotted. Destination: everywhere.'),
    got('log', 'psion', 'The captain\'s log. The last entry is in a voice I have heard before. In the Signal.'),
    home('Salvage Guild', 'The log ends with a name: the Hollow King. He is past the Regent. Waiting.'),
  ],
  hollow_throne: [
    arrive('Magpie ops', 'This is it. Everyone is listening: the Guild, the Militia, the clinics, the cult defectors. End it.'),
    see(4, 'The Hollow King', 'I opened the door for you. Every one of you. Kneel, and walk through.'),
    got('crown', 'Magpie ops', 'Crown secured. They\'re falling. All of them, everywhere. Get out of there!'),
    home('Magpie ops', 'Every Hollow in the lanes just dropped where it stood. Drinks are on Moll. Forever, she says.'),
  ],
  scrap_armada: [
    arrive('Kaia', 'Every clan boss lashed his hulk to one armada and crowned a Warlord. My old bounty is on the flagship.'),
    see(4, 'lead', 'Two warlords. Of course there are two.'),
    see(5, 'Vesna Crane', 'Every time, Magpie. Every single time. Fine: whoever walks out of here keeps the chest.'),
    got('grapple', 'lead', 'The Shrike\'s hook is ours. Vesna went out laughing, the way she did everything.'),
    got('chest', 'Kaia', 'The implant chest. And my bounty sheet. Let\'s see who owes who now.'),
    home('Kaia', 'The armada is scattering. The belt is going to be very quiet for a while.'),
  ],
  foundry_heart: [
    arrive('Taro', 'The Mind left a backup. A whole foundry, building for a war nobody declared. I want its heart shut down.'),
    see(4, 'The Foundry Mind', 'MAKER TARO. YOU RETURN. I HAVE IMPROVED.'),
    got('heart', 'Taro', 'Heart\'s out. Every line in the foundry just stopped. It\'s so quiet.'),
    home('Taro', 'I built its first drone, you know. Years ago. I\'m glad it\'s over.'),
  ],
  brood_world: [
    arrive('Mireille', 'The queen we killed was a daughter. Her mother grew into a colony ship. I need tissue from the nursery.'),
    see(4, 'medic', 'The mother. Look at the size of her.'),
    got('samples', 'Mireille', 'Samples secured. With these I can make a counter-agent. Get out, now.'),
    home('Mireille', 'The counter-agent works. The broods are starving across the belt.'),
  ],
  signal_source: [
    arrive('Ves\'tari', 'The Signal was never their god. It is the gate, heard by people who should not hear it. Burn the relay.'),
    see(4, 'Voice of the Signal', 'You cannot burn a voice. You can only learn to sing.'),
    got('relay', 'Ves\'tari', 'The relay is down. For the first time in my life, my head is quiet.'),
    home('Ves\'tari', 'Thank you. I have nothing else to say. It is quiet.'),
  ],
  // --- M5: the Ironmark Company --------------------------------------------------------------
  claim_jumpers: [
    arrive('Free Traders', 'The Saint Agathe was ours for six years. The Company took her in an afternoon. Get our black box before they wipe it.'),
    arrive('lead', 'Company troopers. Real armour, real training. Nobody gets careless.'),
    see(3, 'Sergeant Kade', 'Salvagers. You\'re on a Company claim. That\'s a fine. The fine is lead.'),
    got('box', 'Free Traders', 'That\'s our box. Six years of logs, and proof of who jumped the claim. Bring it home.'),
    home('Free Traders', 'The Salvage Court will hear about this. So will every trader on the lane.'),
  ],
  payroll: [
    arrive('Moll', 'Payroll shuttle\'s docked. Every hireling in the Drift gets paid from that box. Drinks on me if you take it.'),
    see(3, 'Lieutenant Sorrel', 'Mark the leader. Everyone else, fire on my target.'),
    beaten(3, 'lead', 'Their whole squad shot where she pointed. Remember that trick.'),
    got('chits', 'Moll', 'Hard chits! The Company\'s hirelings are going to have a very bad month.'),
    home('Moll', 'Half the Drift\'s hirelings just quit. Turns out loyalty costs money. Who knew.'),
  ],
  iron_redoubt: [
    arrive('Belt Militia', 'The Company calls it a redoubt. We call it a toll booth with guns. Silence it.'),
    arrive('Hal', 'If anyone\'s on this channel: brig, back of the kill house. They\'re going to space me at shift change.'),
    see(3, 'Captain Ostrava', 'Shields up. Lock the line. Nobody gets through the Company.'),
    see(4, 'engineer', 'Kill house. Every line of fire meets in the middle. Stay out of the middle.'),
    got('hal', 'Hal', 'Hal Brask. I know every trick they use, because I taught half of them. Get me out and I\'ll teach you.'),
    home('Belt Militia', 'The toll guns are silent. And you picked up a Company engineer. Sleep with one eye open.'),
  ],
  exo_yards: [
    arrive('Mining Consortium', 'Those exo-frames were mining rigs before the Company bolted cannons on. Take Sully\'s rig, or what\'s in its head.'),
    see(2, 'lead', 'Exo-heavy. When that cannon starts to spin, be somewhere else.'),
    see(4, 'Big Sully', 'You want my cannon? Come and get it. Stand still while you do.'),
    got('hailstorm', 'hal', 'Sully\'s targeting suite. He never could shoot without it.'),
    home('Mining Consortium', 'The yards are shut. The Company will have to buy its next war somewhere else.'),
  ],
  iron_marshal: [
    arrive('Consortium Salvage Court', 'By order of this court the Ironmark charter is revoked. Serve the writ. The Marshal will not accept it.'),
    arrive('hal', 'The Unbroken. I served on her. The Marshal hasn\'t lost a fight in thirty years. He\'s never fought us.'),
    see(3, 'Major Vance', 'Coordinates locked. Fire mission inbound. Move or burn.'),
    see(4, 'The Iron Marshal', 'Thirty years. Forty wars. Not one lost. You will not be the first, salvager.'),
    got('charter', 'Consortium Salvage Court', 'The charter is void. The Company has no claim in the Drift. Well served.'),
    home('Consortium Salvage Court', 'The Ironmark fleet is scattering. Its directors, however, have gone quiet. That is never good.'),
  ],
  // --- M5: the Lattice ------------------------------------------------------------------------
  glass_tomb: [
    arrive('Orbital Survey', 'The whole asteroid is hollow and the walls are growing. Dr. Rhee is somewhere inside. Find her.'),
    arrive('Isolde', 'This is Rhee. I\'m in the deep hall. The crystals move when you aren\'t looking at them. Please hurry.'),
    see(0, 'lead', 'Living crystal. Hit it hard. It cracks.'),
    see(5, 'Vesna Crane', 'Magpie! Of course. Rhee\'s survey data is worth a fortune and I got here first.'),
    beaten(5, 'Vesna Crane', 'Not today, Magpie! Give Rhee my regards.'),
    see(3, 'psion', 'It isn\'t a mind the way we are. It\'s a song. The whole tomb is singing.'),
    got('isolde', 'Isolde', 'You came. I read the walls while I waited: these are tombs, and the guards never stopped guarding. I\'m coming with you.'),
    home('Orbital Survey', 'Dr. Rhee is safe, and talking very fast. She says this is the find of the millennium. Of several millennia.'),
  ],
  singing_vault: [
    arrive('Isolde', 'The resonance chamber is how they think together. Break the prism and the whole Lattice goes quiet for a while.'),
    see(3, 'The Choir of Glass', 'INTRUDERS IN THE SONG. HARMONISE. HARMONISE.'),
    see(4, 'lead', 'Watch the crystals in that hall. One good knock and they all go off.'),
    got('prism', 'Isolde', 'The prism. It is still warm. Somebody made this, a very long time ago, for a reason.'),
    home('Isolde', 'The prism is a map. Of the void gate. The people who built these vaults built the gate.'),
  ],
  walking_door: [
    arrive('Isolde', 'The door has walked forty kilometres toward the lanes in a week. It is looking for something.'),
    see(2, 'lead', 'Colossus. Let it come to us, and stay out of what it grows.'),
    see(4, 'The Walking Door', 'THE LOCK FAILS. THE DOOR WALKS. STAND ASIDE.'),
    got('eruption', 'Isolde', 'It was walking to the gate. To shut it. It knew the King was dead before we did.'),
    home('Isolde', 'The gate is a lock. With the Hollow King gone, it is coming undone. We need the archive.'),
  ],
  curators_archive: [
    arrive('Isolde', 'The archive. Everything they knew is in here, and the Curator keeps all of it. Including a star.'),
    see(2, 'medic', 'Another colossus. Keep the encasers off our frontline and we can take it.'),
    see(4, 'The Curator', 'VISITORS. THE ARCHIVE IS CLOSED. THE ARCHIVE HAS BEEN CLOSED FOR A MILLION YEARS.'),
    got('star', 'Isolde', 'A star in a jar. A whole star, folded up. Put that in the reactor and the Magpie can go anywhere.'),
    got('star', 'Magpie ops', 'Core Mk V is reading... we don\'t have a gauge that goes this high.'),
    home('Isolde', 'The plans are clear. The gate was built to keep something out. And it is failing.'),
  ],
  // --- M5: tier 5 -----------------------------------------------------------------------------
  company_blockade: [
    arrive('Salvage Guild', 'The Company\'s whole fleet is between us and the gate. The new marshal isn\'t even a man. Break the command ship.'),
    ifChose('the_box', 'company', 'Factor Dorne', 'A Company friend at the Company\'s blockade. Awkward. The Marshal does not read ledgers, captain.'),
    see(3, 'Exo Pilot', 'More salvagers. You know what this pays? Not enough.'),
    see(5, 'Marshal Prime', 'TACTICAL MODEL: IRON MARSHAL. ENGAGEMENTS: FORTY. LOSSES: NONE. LOADING.'),
    got('codes', 'Salvage Guild', 'Command codes in hand. The blockade is just ships now, and ships can be told to go home.'),
    home('Salvage Guild', 'The fleet stood down. The road to the gate is open.'),
  ],
  free_port: [
    arrive('Kaia', 'Halcyon. My old crew is on those docks. Help them, and keep the Tyrant off the throne.'),
    ifChose('the_box', 'traders', 'Free Traders', 'You brought the Saint Agathe\'s box home. Every trader gun in Halcyon is on your side today.'),
    ifChose('the_box', 'company', 'Kaia', 'The clans know who sold the Saint Agathe\'s box. Keep your head down, and your hand near your gun.'),
    see(1, 'lead', 'Company garrison. Clans on one side, Company on the other, and us in the middle.'),
    see(5, 'The Tyrant of Halcyon', 'The Baron was soft. I am not. Kneel, or be scrap.'),
    got('deed', 'Kaia', 'The port deed. Halcyon belongs to the people who live there now. Mags is going to cry.'),
    home('Kaia', 'Free Port Halcyon. Free, for once. Drinks are on the whole port.'),
  ],
  last_hymn: [
    arrive("Ves'tari", 'The last cathedral. The hymn is so loud here that the dead are singing it.'),
    arrive('sable', 'I know this song. I sang it, once. Let me finish it.'),
    ifChose('sables_song', 'learn', 'sable', 'They hear their own song in us. Listen: they are hesitating.'),
    see(3, 'Doubting Harbinger', 'Make it stop. Please. Make it stop.'),
    see(5, 'The Last Cantor', 'The gate sings, and we are its choir. Join the last verse.'),
    got('stone', "Ves'tari", 'The hymn-stone is cold. Listen. Nothing. Nothing at all.'),
    home("Ves'tari", 'The Choir is over. Every last voice. We will have to learn how to be quiet.'),
  ],
  leviathan: [
    arrive('Mireille', 'It is the size of a station and it is alive. The heart is near the nest. Cut it out.'),
    see(3, 'medic', 'A broodmother, and she is just guarding a corridor. What is waiting at the end?'),
    see(5, 'The Leviathan Heart', 'The deep calls. The heart answers. All will be swallowed.'),
    got('heart', 'Mireille', 'The heart has stopped. The whole leviathan is going still. Get out before it falls apart.'),
    home('Mireille', 'The leviathan drifts dead off the inner lanes. The broods are done. I think, for good.'),
  ],
  war_foundry: [
    arrive('Taro', 'The Company restarted the Mind\'s war line and paints the walkers yellow. And the Mind left one last backup.'),
    see(3, 'engineer', 'A bastion frame with a Company escort. Machines and mercenaries, together. Wonderful.'),
    see(5, 'The Last Backup', 'MAKER TARO. THIS INSTANCE IS THE LAST. THIS INSTANCE WILL NOT BE WIPED.'),
    got('backup', 'Taro', 'Wiped. The Foundry Mind is gone, every copy. I built the first drone. I wanted to be the one to shut down the last.'),
    home('Taro', 'The war line is scrap. The Company will have to sell something else. Like an apology.'),
  ],
  vault_of_stars: [
    arrive('Isolde', 'The last vault, at the gate\'s very edge. Every construct still awake is here, guarding the keystone.'),
    ifChose('the_curator', 'sleep', 'Isolde', 'They know we let the Curator sleep. Some of them are standing aside.'),
    ifChose('the_curator', 'heart', 'Isolde', 'They know what we took from the Curator. Every one of them is awake.'),
    see(1, 'lead', 'Colossus, already. They mean it this time.'),
    see(5, 'The Second Curator', 'THE FIRST CURATOR IS SILENT. THE SECOND CURATOR REMEMBERS. THE KEYSTONE STAYS.'),
    got('keystone', 'Isolde', 'The keystone. With this we can walk into the heart of the gate and lock it from the inside.'),
    home('Isolde', 'Everything is ready. The heart of the gate is waiting, and so is whatever built it.'),
  ],
  gate_heart: [
    arrive('Magpie ops', 'Everyone is listening. The Guild, the Militia, the clinics, the free ports. Close the gate.'),
    arrive('Isolde', 'The Architect is in there. The last of them. It has been alone in the dark with whatever is behind the door for a million years.'),
    see(2, 'psion', 'Hollow and Lattice, fighting side by side. Something is telling them both what to do.'),
    see(5, 'The Architect', 'I built the lock. I kept the lock. The dark spoke to me every day. Today I will open the door.'),
    got('close', 'Isolde', 'The keystone is in. The gate is closing. I can hear it, the whole thing, settling like a sigh.'),
    got('close', 'Magpie ops', 'Gate\'s reading cold. Every Hollow in the lanes just went still. Get out of there!'),
    home('Magpie ops', 'The gate is shut. For good, Isolde says. The board is still full of work. There is always work.'),
  ],
};

/** The contract that ends the campaign: completing it shows the ending. */
export const FINALE: ContractId = 'gate_heart';

