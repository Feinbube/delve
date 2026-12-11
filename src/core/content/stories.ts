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

export type BeatTrigger =
  | { on: 'arrive' }
  | { on: 'see'; group: number }
  | { on: 'collect'; objective: string }
  | { on: 'defeat'; group: number }
  | { on: 'extract' };

export type BeatSpeaker = 'client' | 'lead' | Discipline | CrewId;

export interface StoryBeat {
  trigger: BeatTrigger;
  speaker: BeatSpeaker;
  line: string;
}

const arrive = (speaker: BeatSpeaker, line: string): StoryBeat => ({ trigger: { on: 'arrive' }, speaker, line });
const see = (group: number, speaker: BeatSpeaker, line: string): StoryBeat => ({ trigger: { on: 'see', group }, speaker, line });
const got = (objective: string, speaker: BeatSpeaker, line: string): StoryBeat => ({ trigger: { on: 'collect', objective }, speaker, line });
const beaten = (group: number, speaker: BeatSpeaker, line: string): StoryBeat => ({ trigger: { on: 'defeat', group }, speaker, line });
const home = (speaker: BeatSpeaker, line: string): StoryBeat => ({ trigger: { on: 'extract' }, speaker, line });

export const STORIES: Partial<Record<ContractId, StoryBeat[]>> = {
  // --- Tier 1 ------------------------------------------------------------------------------
  shakedown: [
    arrive('Magpie ops', 'Shakedown run. Squatters aboard, nothing you can\'t handle. Nav core is aft. Keep together.'),
    arrive('lead', 'Copy. Stay on my shoulder, everyone.'),
    got('nav', 'Magpie ops', 'Core\'s reading clean. Bring it home.'),
    home('Magpie ops', 'Good first run. The board has more work when you\'re ready.'),
  ],
  firebug_nest: [
    arrive('Dock Authority', 'They\'ve torched two of our tugs. Mind the fuel cells, and mind the oil.'),
    see(0, 'lead', 'Firebugs. Don\'t stand in anything that shines.'),
    got('schematic', 'Dock Authority', 'That\'s our flamer schematic. Try not to burn the dock down with it.'),
    home('Dock Authority', 'Depot\'s quiet. Payment\'s on its way.'),
  ],
  the_bruiser: [
    arrive('Magpie ops', 'Knuckles runs this yard. Wound him, then siphon the tether trick out of his head.'),
    see(1, 'Knuckles', 'Wrong yard, Magpie. Come here.'),
    got('tether', 'psion', 'Got it. His whole trick is in my head now. It itches.'),
    got('tether', 'Magpie ops', 'Pattern secured. Now get out before his friends wake up.'),
    home('Magpie ops', 'Mag Tether\'s in the archive. That\'s how we grow: one stolen trick at a time.'),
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
};
