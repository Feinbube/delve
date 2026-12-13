/**
 * The prologue's chapters (M6), played as contracts on hand-made sites (content/sites.ts).
 * Each teaches the game a step at a time with hints that fire when a mechanic first
 * matters. They are never on the board, pay nothing (the prologue's end does), and a wipe
 * plays the chapter again.
 *
 * - Chapter 1, The last job: the captain alone. One map, one version per career: the
 *   marine holds a doorway, the tracker takes the raised deck, the engineer sets off a fuel
 *   cell, the medic gets a patient out, the psion shoves and blinks.
 * - Chapter 2, Getting out: the captain, Rook and Sabine, wherever the break left them.
 *   One map, one version per break: selecting one crew member, a patrol to sneak past, a
 *   parley that listens to where the captain was born, a cache of grenades, a chain reaction.
 * - Chapter 3, Claiming the Magpie: the captain and the companion take a derelict hauler
 *   back from scavs: objectives and the haul, a named foe, props, the reactor.
 */
import type { EnemyFaction, TemplateId } from '../types';
import type { ContractDef, GroupMember, HintDef, ObjectiveDef, RoomTheme } from './contracts';
import type { CareerId } from './lifepath';
import type { ParleyDef } from './parleys';
import type { StoryBeat } from './stories';

// ---------------------------------------------------------------------------
// Chapter 1: The last job
// ---------------------------------------------------------------------------

interface LastJob {
  career: CareerId;
  name: string;
  client: string;
  briefing: string;
  faction: EnemyFaction;
  themes: RoomTheme[];
  /** The lone hostile in the work bay. */
  first: TemplateId;
  /** The pair in the back room. */
  back: (TemplateId | GroupMember)[];
  job: Pick<ObjectiveDef, 'label'> & { kind: 'retrieve' | 'rescue'; item: string };
  /** What this class does best, said at the first fight. */
  classTip: string;
  extraHints?: HintDef[];
}

const lastJobHints = (job: LastJob): HintDef[] => [
  { on: 'start', text: 'Click the floor to walk there. Drag the map or use WASD to look around; the mouse wheel zooms.' },
  { on: 'door', text: 'Closed doors block sight. Walk into one to open it: you stop in the doorway and get a look before you go in.' },
  { on: 'reach', mark: 0, text: 'Black is unexplored. Dim floor is somewhere you have seen but cannot see now: hostiles there are hidden from you. The red floor around a hostile is what it can see (V shows or hides it).' },
  { on: 'reach', mark: 1, text: 'Strike first: pick a skill (keys 1-8) and click a hostile that has not seen you. That is an ambush: its whole group loses its first turn.' },
  { on: 'spotted', text: 'Spotted. A fight starts right where everyone stands.' },
  { on: 'fight', text: 'Your turn: pick a skill (1-8), then a target. Hover a target for the hit chance. Crates and consoles give cover: +2 Defense against shots from the far side. E ends your turn.' },
  { on: 'fight', text: job.classTip },
  ...(job.extraHints ?? []),
  { on: 'objective', text: 'The gold marker is the job. Walk onto it.' },
  { on: 'collected', text: 'Done. Walk back to the airlock (the green hatch) and press Extract.' },
];

function lastJob(job: LastJob, seed: number): ContractDef {
  return {
    id: `last_job_${job.career}`,
    name: job.name,
    client: job.client,
    briefing: job.briefing,
    faction: job.faction,
    tier: 1,
    threat: 1,
    prologue: true,
    tutorial: { lesson: 'Moving, looking around, sight, a first fight, cover, your class.', hints: lastJobHints(job) },
    site: { seed, rooms: 3, themes: job.themes, target: 'cargo', layout: 'last_job' },
    groups: [
      { at: 0.5, members: [job.first], piece: true },
      { at: 1, members: job.back, piece: true },
    ],
    objectives: [{ id: 'job', kind: job.job.kind, primary: true, label: job.job.label, item: job.job.item, at: 1, piece: true, xp: 0, rewards: [] }],
    requires: { core: 1, contracts: [] },
  };
}

const LAST_JOBS: LastJob[] = [
  {
    career: 'marine',
    name: 'The last job: boarding action',
    client: 'Belt Militia',
    briefing: 'Scav boarders are stripping a militia supply tender. Clear the work bay, then retake the arms locker in the back. Your last shift before the discharge papers come through.',
    faction: 'scavengers',
    themes: ['cargo', 'armory'],
    first: 'scav_rat',
    back: ['scav_rat', 'scav_rat'],
    job: { kind: 'retrieve', label: 'Retake the arms locker', item: 'Arms locker' },
    classTip: 'Marine: Shock Maul hits hardest up close; Bulwark tops up your shield and gives +2 Defense. Fight in a doorway and only one of them can reach you at a time.',
  },
  {
    career: 'tracker',
    name: 'The last job: the Varr bounty',
    client: 'Free Traders',
    briefing: 'Silas Varr robbed three freighters and holed up in a scrapyard tender. The Free Traders pay double if he never robs a fourth. Bring back his ledger as proof.',
    faction: 'scavengers',
    themes: ['cargo', 'bridge'],
    first: 'scav_rat',
    back: [{ template: 'scav_gunner', name: 'Silas Varr' }],
    job: { kind: 'retrieve', label: "Take Varr's ledger", item: "Varr's ledger" },
    classTip: 'Tracker: Rail Rifle reaches across a room. From a raised deck you get +2 to hit anyone below. Target Paint makes a foe Exposed: every attack on it rolls twice and keeps the best.',
  },
  {
    career: 'yard',
    name: 'The last job: drone trouble',
    client: 'Salvage Guild',
    briefing: 'The yard\'s rivet drones went haywire and sealed the fuel bay. Shut down their controller in the back room before they rivet anyone else to a hull.',
    faction: 'synthetics',
    themes: ['foundry', 'fuel_depot'],
    first: 'rivet_drone',
    back: ['rivet_drone', 'rivet_drone'],
    job: { kind: 'retrieve', label: 'Shut down the drone controller', item: 'Drone controller' },
    classTip: 'Engineer: Frag Grenade blasts a 3x3 area. A fuel cell takes 6 damage, or any thermal hit, and then explodes in a 2-tile fireball. Drones beside one are in trouble.',
    extraHints: [{ on: 'prop', text: 'Props do things: hover one to see what. Fuel cells burn, oil spreads fire, valves and pumps are used with Interact.' }],
  },
  {
    career: 'medic',
    name: 'The last job: house call',
    client: 'Station Medical',
    briefing: 'Scavs hit the clinic tender while you were on shift. One patient is still in the back ward, too weak to walk out alone. Get to him.',
    faction: 'scavengers',
    themes: ['medbay', 'medbay'],
    first: 'scav_rat',
    back: ['scav_rat', 'scav_rat'],
    job: { kind: 'rescue', label: 'Reach your patient', item: 'Patient' },
    classTip: 'Medic: Needle Pistol\'s toxin ignores shields and Corrodes. Sedative Jab Suppresses a foe: its attacks roll twice and keep the worst. Hurt? Triage heals you for 2d8 and a bit.',
  },
  {
    career: 'sensitive',
    name: 'The last job: the singing walls',
    client: 'Orbital Survey',
    briefing: 'A survey tender\'s crew started hearing a hymn in the walls, then stopped answering. The Survey wants the source found and silenced. Something down there will hear you coming.',
    faction: 'cult',
    themes: ['chapel', 'chapel'],
    first: 'cult_thrall',
    back: [{ template: 'cult_acolyte', name: 'Elder Thessaly' }],
    job: { kind: 'retrieve', label: 'Silence the hymn stone', item: 'Hymn stone' },
    classTip: 'Psion: Mind Spike ignores shields. Kinetic Wave shoves everything in a cone 2 tiles back. Phase Step teleports you up to 5 tiles without drawing a parting shot.',
  },
  {
    career: 'handler',
    name: 'The last job: the open pens',
    client: 'Hydroponics Guild',
    briefing: 'Wild xenos broke into the gene farm\'s pens overnight. Your splice wolf is still in its kennel at the back. Clear the grow bay, get to the pen controls and lock the farm down.',
    faction: 'xenos',
    themes: ['hydroponics', 'hive'],
    first: 'xeno_skitter',
    back: ['xeno_skitter', 'xeno_skitter'],
    job: { kind: 'retrieve', label: 'Lock down the pen controls', item: 'Pen controls' },
    classTip: 'Biomancer: your Splice Wolf fights beside you from the first turn. Pack Command (bonus action) makes it strike the foe you point at, right now. Snare Vines roots a group and grows cover that hides you (but burns).',
  },
  {
    career: 'morgue',
    name: 'The last job: night shift',
    client: 'Station Medical',
    briefing: 'Cultists broke into the station morgue to take bodies for their choir. The bodies are your research. Clear the cold room and seal the vault before they carry anything out.',
    faction: 'cult',
    themes: ['medbay', 'chapel'],
    first: 'cult_thrall',
    back: ['cult_thrall', 'cult_thrall'],
    job: { kind: 'retrieve', label: 'Seal the morgue vault', item: 'Morgue vault' },
    classTip: 'Necrotech: your Rigged Corpse fights beside you. Every foe you kill leaves a body: Reanimate raises it on your side with its own skills, and Corpse Burst blows it up under its friends.',
  },
];

// ---------------------------------------------------------------------------
// Chapter 2: Getting out
// ---------------------------------------------------------------------------

interface GettingOut {
  break: 'claim' | 'debt' | 'void' | 'tomb';
  name: string;
  client: string;
  briefing: string;
  faction: EnemyFaction;
  themes: RoomTheme[];
  patrol: TemplateId[];
  talkers: TemplateId[];
  /** The group standing in oil by the fuel cell. */
  bay: TemplateId[];
  parley: string;
}

const GETTING_OUT_HINTS: HintDef[] = [
  { on: 'start', text: 'You have a crew now. Click a portrait (or press Tab) to select someone. A plain click moves everyone; Shift+click moves only the one selected.' },
  { on: 'reach', mark: 0, text: 'Scout with one: Shift+click to send the selected crew member ahead while the others hang back out of sight.' },
  { on: 'patrol', text: 'A patrol walks a beat. Press C to sneak: hostiles notice sneakers only up close, but patrols move twice as fast. Z waits a moment and lets them walk on.' },
  { on: 'parley', text: 'They would rather talk. Some answers need a class, a crew member, or a captain born in the right place. A greyed-out answer says what it needs.' },
  { on: 'supplied', text: 'Hand grenades, now on a belt. In a fight they sit after the skill bar; out of a fight they open an ambush like any skill.' },
  { on: 'reach', mark: 1, text: 'Beyond that door they stand in oil next to a fuel cell. One grenade into the cell, or any thermal hit, and the whole slick goes up. Hit them before they see you.' },
  { on: 'fight', text: 'Everyone takes turns in initiative order, shown at the top. Keep Rook in front and let Sabine shoot from behind cover.' },
  { on: 'collected', text: 'Your gear is back. Now the shuttle: the green hatch on the far side of the bay. Extract there.' },
];

function gettingOut(g: GettingOut, seed: number): ContractDef {
  return {
    id: `getting_out_${g.break}`,
    name: g.name,
    client: g.client,
    briefing: g.briefing,
    faction: g.faction,
    tier: 1,
    threat: 1,
    prologue: true,
    tutorial: { lesson: 'A crew, doors, patrols and sneaking, talking, items, chain reactions.', hints: GETTING_OUT_HINTS },
    site: { seed, rooms: 6, themes: g.themes, target: 'cargo', layout: 'getting_out' },
    groups: [
      { at: 0.4, members: g.patrol, patrol: true, piece: true },
      { at: 0.6, members: g.talkers, parley: g.parley, piece: true },
      { at: 0.9, members: g.bay, piece: true },
    ],
    objectives: [{ id: 'gear', kind: 'retrieve', primary: true, label: 'Take back your gear', item: 'Your gear', at: 0.6, piece: true, xp: 0, rewards: [] }],
    requires: { core: 1, contracts: [] },
  };
}

// Rooms by distance from the shuttle: the bay, the store, the hall, the locker, the cell.
const GETTING_OUTS: GettingOut[] = [
  {
    break: 'claim',
    name: 'Getting out: the Company brig',
    client: 'Rook',
    briefing: 'Ironmark took your claim and locked you in a brig with two strangers. The guards are hired hands, the doors are cheap, and there is a shuttle in the bay.',
    faction: 'ironmark',
    themes: ['armory', 'cargo', 'barracks', 'armory', 'cryo'],
    patrol: ['ironmark_hireling', 'ironmark_hireling'],
    talkers: ['ironmark_hireling', 'ironmark_hireling'],
    bay: ['ironmark_hireling', 'ironmark_hireling', 'ironmark_marksman'],
    parley: 'brig_turnkey',
  },
  {
    break: 'debt',
    name: 'Getting out: the clan pen',
    client: 'Rook',
    briefing: 'The clan that bought your debt keeps its debtors in a pen until they are sold on. Two others share it with you. The clan\'s shuttle is in the bay.',
    faction: 'scavengers',
    themes: ['fuel_depot', 'cargo', 'barracks', 'cargo', 'cargo'],
    patrol: ['scav_rat', 'scav_rat'],
    talkers: ['scav_rat', 'scav_thug'],
    bay: ['scav_rat', 'scav_rat', 'scav_gunner'],
    parley: 'pen_boss',
  },
  {
    break: 'void',
    name: 'Getting out: the Hollow hulk',
    client: 'Rook',
    briefing: 'The Hollow dragged you into their hulk with two other survivors. They walk the halls like a crew that forgot it died. A shuttle still sits in the bay.',
    faction: 'hollow',
    themes: ['breached', 'cargo', 'breached', 'cryo', 'chapel'],
    patrol: ['hollow_husk', 'hollow_husk'],
    talkers: ['hollow_husk', 'hollow_drifter'],
    bay: ['hollow_husk', 'hollow_husk', 'hollow_mender'],
    parley: 'hulk_drifter',
  },
  {
    break: 'tomb',
    name: 'Getting out: the crystal hall',
    client: 'Rook',
    briefing: 'The tomb sealed behind you, and its keepers filed you away with two others as exhibits. The survey shuttle you came in is still docked at the far end.',
    faction: 'lattice',
    themes: ['crystal', 'cargo', 'crystal', 'cryo', 'crystal'],
    patrol: ['lattice_shardling', 'lattice_shardling'],
    talkers: ['lattice_shardling', 'lattice_sentinel'],
    bay: ['lattice_shardling', 'lattice_shardling', 'lattice_weaver'],
    parley: 'hall_sentinel',
  },
];

// ---------------------------------------------------------------------------
// Chapter 3: Claiming the Magpie
// ---------------------------------------------------------------------------

const CLAIMING: ContractDef = {
  id: 'claiming_the_magpie',
  name: 'Claiming the Magpie',
  client: 'Magpie ops',
  briefing: 'A salvage hauler adrift off the lane: dead reactor, scavs aboard, registry Magpie. Restart her reactor and she is yours. The crew quarters may still hold her papers.',
  faction: 'scavengers',
  tier: 1,
  threat: 1,
  prologue: true,
  tutorial: {
    lesson: 'Objectives and the haul, a named foe, props, taking a ship.',
    hints: [
      { on: 'start', text: 'The gold markers are objectives: the reactor is the one that matters (primary); the papers are optional. Whatever you finish comes home when you extract.' },
      { on: 'reach', mark: 0, text: 'Fuel cells and oil in the hold. Thermal damage lights a whole oil slick, and a fuel cell blows in a 2-tile fireball. Hover a prop to see what it does.' },
      { on: 'prop', text: 'Valves and pumps are used with Interact: a bonus action, from next to them. A coolant valve vents a freezing cloud.' },
      { on: 'fight', text: 'A named foe leads this crew: tougher than the rest, and the others follow. Hover any hostile to see its skills and what it carries.' },
      { on: 'collected', text: 'Done. Any objective you finish is in the haul (top right) until you extract. When you are ready, the airlock is where you came in.' },
    ],
  },
  site: { seed: 9907, rooms: 4, themes: [], target: 'reactor', layout: 'claiming' },
  groups: [
    { at: 0.4, members: ['scav_rat', 'scav_rat'], piece: true },
    { at: 0.7, members: ['scav_rat', 'scav_patcher'], piece: true },
    { at: 1, members: [{ template: 'scav_thug', name: 'Gutter' }, 'scav_rat'], piece: true },
  ],
  objectives: [
    { id: 'papers', kind: 'retrieve', label: "Find the Magpie's papers", item: 'Ship papers', at: 0.7, piece: true, xp: 0, rewards: [] },
    { id: 'reactor', kind: 'retrieve', primary: true, label: 'Restart the reactor', item: 'Reactor console', at: 1, piece: true, xp: 0, rewards: [] },
  ],
  requires: { core: 1, contracts: [] },
};

export const PROLOGUE_CONTRACTS: ContractDef[] = [...LAST_JOBS.map((j, i) => lastJob(j, 9101 + i * 11)), ...GETTING_OUTS.map((g, i) => gettingOut(g, 9301 + i * 11)), CLAIMING];

// ---------------------------------------------------------------------------
// Parleys of Chapter 2: each listens to a captain born in the right place.
// ---------------------------------------------------------------------------

export const PROLOGUE_PARLEYS: ParleyDef[] = [
  {
    id: 'brig_turnkey',
    speaker: 'Ironmark Turnkey',
    opening: 'Prisoners out of their cells. That is a write-up for me and a beating for you. Back inside.',
    options: [
      { say: 'Quote the Company\'s own detention code at them, chapter and clause.', reply: 'He checks his slate, goes pale, and waves you through.', result: 'standDown', requires: { origin: 'consortium' } },
      { say: 'Claim Lane Authority right of passage for a stranded crew.', reply: '"...That is actually still on the books." They step aside.', result: 'standDown', requires: { origin: 'freighter' } },
      { say: 'Rook steps up: "You do not get paid enough for this."', reply: 'One of them agrees and walks off.', result: 'fight', requires: { crew: 'rook' }, desert: true },
      { say: 'Rush them.', reply: '"Guards! Guards!"', result: 'fight' },
    ],
  },
  {
    id: 'pen_boss',
    speaker: 'Pen Boss',
    opening: 'Debts do not walk out on their own. Back in the pen, all of you.',
    options: [
      { say: 'Talk dock cant: you know whose debt this really is, and who would like to hear about it.', reply: 'The boss goes quiet, then points you to the bay. "Never saw you."', result: 'standDown', requires: { origin: 'dockside' }, reveal: true },
      { say: 'Show the colony brand on your wrist. "We run from the same people."', reply: 'A long look. "...Go on, then."', result: 'standDown', requires: { origin: 'frontier' } },
      { say: 'Sabine shoots the lamp above their heads.', reply: 'Glass rains down. One of them bolts.', result: 'fight', requires: { crew: 'sabine' }, desert: true },
      { say: 'Fight your way out.', reply: '"Pen break! Pen break!"', result: 'fight' },
    ],
  },
  {
    id: 'hulk_drifter',
    speaker: 'Hollow Drifter',
    opening: 'The husk tilts its head. Something in it remembers how to ask a question: "Crew... or cargo?"',
    options: [
      { say: 'Hum the first bars of the Choir\'s hymn.', reply: 'It sways, and lets you pass, humming along off-key.', result: 'standDown', requires: { origin: 'choir' } },
      { say: '"Crew," you say, and give a freighter\'s call sign.', reply: '"Crew," it agrees, and goes back to its post.', result: 'standDown', requires: { origin: 'freighter' } },
      { say: 'Reach into what is left of its mind and hold it still.', reply: 'It freezes mid-step. You move first.', result: 'ambush', requires: { discipline: 'psion' } },
      { say: 'Cargo bites back.', reply: 'It screams with a dozen voices.', result: 'fight' },
    ],
  },
  {
    id: 'hall_sentinel',
    speaker: 'Prism Sentinel',
    opening: 'A chime. Light sweeps over you. CATALOGUE ENTRY NOT FOUND. EXHIBITS DO NOT WALK.',
    options: [
      { say: 'Recite a Consortium asset tag in a flat voice.', reply: 'ENTRY ACCEPTED. PROCEED, ASSET.', result: 'standDown', requires: { origin: 'consortium' } },
      { say: 'Hold perfectly still, the way the colony taught you around xenos.', reply: '...EXHIBIT IS STILL. EXHIBIT IS FINE. It drifts away.', result: 'standDown', requires: { origin: 'frontier' } },
      { say: 'Short its scanner with a spark from your tools.', reply: 'Its light stutters. You get the first move.', result: 'ambush', requires: { discipline: 'engineer' } },
      { say: 'Shatter it.', reply: 'EXHIBIT IS DAMAGED. CORRECTING.', result: 'fight' },
    ],
  },
];

// ---------------------------------------------------------------------------
// Story beats
// ---------------------------------------------------------------------------

const arrive = (speaker: string, line: string, cond?: StoryBeat['if']): StoryBeat => ({ trigger: { on: 'arrive' }, speaker, line, ...(cond ? { if: cond } : {}) });
const see = (group: number, speaker: string, line: string): StoryBeat => ({ trigger: { on: 'see', group }, speaker, line });
const got = (objective: string, speaker: string, line: string, cond?: StoryBeat['if']): StoryBeat => ({ trigger: { on: 'collect', objective }, speaker, line, ...(cond ? { if: cond } : {}) });
const reach = (mark: number, speaker: string, line: string): StoryBeat => ({ trigger: { on: 'reach', mark }, speaker, line });
const home = (speaker: string, line: string, cond?: StoryBeat['if']): StoryBeat => ({ trigger: { on: 'extract' }, speaker, line, ...(cond ? { if: cond } : {}) });

export const PROLOGUE_STORIES: Record<string, StoryBeat[]> = {
  last_job_marine: [
    arrive('Lieutenant Vasquez', 'Boarders in the work bay, more in the arms locker. Clear them out. Last shift, marine: make it a clean one.'),
    arrive('captain', 'Copy. One more door.'),
    see(1, 'captain', 'Two in the locker. Take the doorway, make them come to me.'),
    got('job', 'Lieutenant Vasquez', 'Locker secured. Your papers are signed. Come home.'),
    home('Lieutenant Vasquez', 'Good luck out there, civilian. You will need it.'),
  ],
  last_job_tracker: [
    arrive('captain', 'Varr\'s in the back somewhere. Quiet now.'),
    see(1, 'Silas Varr', 'Bounty hunter? Bounty corpse, more like.'),
    got('job', 'captain', 'Ledger. Three freighters, every one of them in here.'),
    home('Free Traders', 'Paid in full, with the bonus. Pleasure doing business, tracker.'),
  ],
  last_job_yard: [
    arrive('Yard Boss Hennig', 'The rivet drones locked the fuel bay. The controller\'s in the back. Mind the cells: they go up if you look at them wrong.'),
    see(1, 'captain', 'Drones by the fuel cell. That is either a problem or a solution.'),
    got('job', 'Yard Boss Hennig', 'They\'re dropping like stones. Nice work. Collect your pay on the way out.'),
    home('Yard Boss Hennig', 'Best engineer I ever had. Shame you\'re quitting.'),
  ],
  last_job_medic: [
    arrive('Doctor Amsel', 'Scavs are in the ward. Mr. Pell is still in the back bed. Please. He can\'t walk.'),
    see(1, 'captain', 'Two of them between me and my patient. Not for long.'),
    got('job', 'Patient', 'Doc? Thought nobody was coming.'),
    home('Doctor Amsel', 'He\'ll live. Because of you. Take the bonus, you earned it.'),
  ],
  last_job_sensitive: [
    arrive('captain', 'There it is. The hymn. It knows I can hear it.'),
    see(1, 'Elder Thessaly', 'You hear it too. Stay. Sing with us.'),
    got('job', 'captain', 'Quiet. Finally quiet.'),
    home('Orbital Survey', 'The tender\'s silent. Whatever you did, it worked. Payment sent.'),
  ],
  last_job_handler: [
    arrive('captain', 'The pens are open. Something is eating the seedlings. Hold on, girl, I\'m coming.'),
    see(1, 'captain', 'Two more by the controls. Wolf, with me.'),
    got('job', 'captain', 'Pens locked. Every gate, every vent.'),
    home('Hydroponics Guild', 'The farm\'s quiet. Keep the wolf. Nobody else can get near it anyway.'),
  ],
  last_job_morgue: [
    arrive('Doctor Amsel', 'They\'re in the cold room. Taking bodies. Please, those are people\'s families.'),
    see(1, 'captain', 'Two of them by the vault. Fine. I have friends in here too.'),
    got('job', 'captain', 'Vault sealed. Nobody leaves who came in on a gurney.'),
    home('Doctor Amsel', 'I saw what you did in there. I won\'t write it down. Go, before someone else does.'),
  ],
  getting_out_claim: [
    arrive('Rook', 'Ironmark cells. They took our claim and they\'ll sell us to the mines. Not today.'),
    arrive('Sabine', 'Our gear is in a locker somewhere south. The shuttle is east, past the bay.'),
    reach(0, 'captain', 'Old lock. Old door. Let\'s go.'),
    got('gear', 'Sabine', 'My rifle. Hello, gorgeous.'),
    home('Rook', 'Shuttle\'s ours. Now we just need somewhere to fly it.', {}),
  ],
  getting_out_debt: [
    arrive('Rook', 'The clan pen. They sell the debts on at the next port. I don\'t plan to be at the next port.'),
    arrive('Sabine', 'Gear\'s in the locker to the south. Their shuttle is east, past the fuel bay.'),
    reach(0, 'captain', 'Pen door\'s rusted half through. One shove.'),
    got('gear', 'Sabine', 'My rifle. Hello, gorgeous.'),
    home('Rook', 'Debt paid. In full. With interest.', {}),
  ],
  getting_out_void: [
    arrive('Rook', 'They walk like a crew on shift. A crew that died years ago. Keep your voice down.'),
    arrive('Sabine', 'Our gear is south, I saw them carry it. There\'s a shuttle in the bay to the east.'),
    reach(0, 'captain', 'The door is cold. Everything here is cold.'),
    got('gear', 'Sabine', 'My rifle. Hello, gorgeous.'),
    home('Rook', 'I am never boarding a ghost ship again. Never.', {}),
  ],
  getting_out_tomb: [
    arrive('Rook', 'Exhibits. They filed us as exhibits. I want to break something.'),
    arrive('Sabine', 'Our gear is in a case to the south. The survey shuttle is still docked east.'),
    reach(0, 'captain', 'The glass hums when you touch it. Like it\'s listening.'),
    got('gear', 'Sabine', 'My rifle. Hello, gorgeous.'),
    home('Rook', 'Next time you want to open a tomb, maybe don\'t.', {}),
  ],
  claiming_the_magpie: [
    arrive('captain', 'There she is. Dark from bow to stern. Registry says Magpie.'),
    arrive('rook', 'Scavs in the hold. We clear them, we light the reactor, she\'s ours.'),
    arrive('sabine', 'Scavs in the hold. Clear them, light the reactor, and she\'s ours.'),
    see(2, 'Gutter', 'This hulk is ours, salvage rats. Finders keepers.'),
    got('papers', 'captain', 'Registry papers. No owner listed. There is now.'),
    got('reactor', 'rook', 'Lights are coming on. Deck by deck. She\'s waking up.'),
    got('reactor', 'sabine', 'Lights are coming on, deck by deck. Listen to her hum.'),
    home('captain', 'Seal the airlock. She\'s ours now.'),
  ],
};
