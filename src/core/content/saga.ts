/**
 * The saga: what ties the contracts into one story.
 *
 * - **The black box.** The Magpie had a pilot before you: Ione Marsh, who flew her as the
 *   tender of the survey ship Pale Regent, the ship that opened the void gate. The black
 *   box has been recording all along; once the ship has power to read it, an entry opens
 *   after each of a few key contracts. Together they tell why the Magpie was found adrift
 *   and empty, and who the Hollow King used to be.
 * - **Crossroads.** After a few contracts the crew must decide something. Each option pays
 *   something now, moves the threat of later contracts (shown on the board with its reason)
 *   and adds its own lines to the ending. The last one, at the gate, picks the ending.
 *
 * Speakers are as in scenes: 'captain' is the player's captain, a crew id is that crew
 * member (skipped if they are not aboard), anything else is a name said as written.
 */
import type { CrewId, EnemyFaction } from '../types';
import type { ContractId, Reward } from './contracts';
import type { SceneLine } from './lifepath';

export interface BlackBoxLog {
  id: string;
  /** Opens once this contract is completed. */
  after: ContractId;
  title: string;
  lines: SceneLine[];
}

/** Later contracts get harder or easier because of a choice. */
export interface ThreatShift {
  /** These contracts, and/or every contract of this faction. */
  contracts?: ContractId[];
  faction?: EnemyFaction;
  shift: number;
  /** Why, as the board says it ("the Company remembers the box"). */
  reason: string;
}

export interface CrossroadsOption {
  id: string;
  /** What the captain decides (the button). */
  label: string;
  /** What it means, shown under the label before choosing. */
  detail: string;
  /** Paid at once. */
  rewards?: Reward[];
  threat?: ThreatShift[];
  /** How someone answers, shown after the choice. */
  reply: SceneLine;
  /** Added to the ending. */
  ending: SceneLine[];
}

export interface CrossroadsDef {
  id: string;
  /** Asked once this contract is completed. */
  after: ContractId;
  /** Only if this crew member is aboard (a recruit the choice is about). */
  requires?: { crew?: CrewId };
  title: string;
  lines: SceneLine[];
  question: string;
  options: CrossroadsOption[];
}

/** The pilot before you. */
export const PREVIOUS_PILOT = 'Ione Marsh';

export const BLACK_BOX: BlackBoxLog[] = [
  {
    id: 'log_power',
    after: 'reactor_heist',
    title: 'The black box wakes',
    lines: [
      { speaker: 'Magpie ops', line: 'The new core reached a box behind the bridge panel. A black box. It has been recording since long before we found her. There is a voice on it.' },
      { speaker: 'Ione Marsh', line: 'Tender Magpie, pilot Ione Marsh, day one of the Pale Regent survey. Captain Vahl says the void gate is just old rock. He says that about everything he wants.' },
      { speaker: 'Ione Marsh', line: 'If somebody finds this: she pulls left under thrust. Be nice to her.' },
      { speaker: 'captain', line: 'She does pull left.' },
    ],
  },
  {
    id: 'log_hum',
    after: 'pale_wake',
    title: 'Day forty',
    lines: [
      { speaker: 'Ione Marsh', line: 'Day forty. The Regent\'s arrays picked up a hum from inside the gate. The crew hum it back now. Nobody admits it.' },
      { speaker: 'Ione Marsh', line: 'Aurek wants to cut a seam and take a sample. I told him we do not take samples of things that hum.' },
      { speaker: 'psion', line: 'That tender in the Regent\'s wake today. Its crew were humming the same three notes.' },
    ],
  },
  {
    id: 'log_seam',
    after: 'gate_station',
    title: 'The seam',
    lines: [
      { speaker: 'Ione Marsh', line: 'Kestrel told us to stand off. Aurek cut the seam anyway. For a second every light on the Regent went out, and every one of them was facing the gate.' },
      { speaker: 'Ione Marsh', line: 'I am alone on the Magpie. I am the only one who is not singing.' },
      { speaker: 'Magpie ops', line: 'Kestrel\'s logs say the same. One ship opened it. Forty years of watching, and one ship.' },
    ],
  },
  {
    id: 'log_undock',
    after: 'regent_hull',
    title: 'Undocking',
    lines: [
      { speaker: 'Ione Marsh', line: 'I undocked. They called my name through the hull. All of them, in his voice.' },
      { speaker: 'Ione Marsh', line: 'I am burning the reactor dry to get clear. If she drifts, she drifts. Better an empty ship than a full one.' },
      { speaker: 'captain', line: 'So that is why she was dead in the water when we found her. Ione ran her dry getting away.' },
    ],
  },
  {
    id: 'log_last',
    after: 'hollow_throne',
    title: 'Last entry',
    lines: [
      { speaker: 'Ione Marsh', line: 'Last entry. A salvage beacon found us, so somebody will come. Look after her.' },
      { speaker: 'Ione Marsh', line: 'I am taking the lifeboat back. Somebody has to tell Aurek to stop steering.' },
      { speaker: 'Magpie ops', line: 'There was a woman beside the Hollow King on the throne deck. She never raised a hand. She just watched our crew, like she knew the ship.' },
    ],
  },
];

export const CROSSROADS: CrossroadsDef[] = [
  {
    id: 'the_box',
    after: 'claim_jumpers',
    title: 'The Saint Agathe\'s box',
    lines: [
      { speaker: 'Free Traders', line: 'Six years of logs, and the proof that the Company jumped our claim. Bring it to us and the Salvage Court has to listen.' },
      { speaker: 'Factor Dorne', line: 'Ironmark Company, salvager. Name a price for that box. The Company pays its friends. It also remembers everyone else.' },
    ],
    question: 'Who gets the black box?',
    options: [
      {
        id: 'traders',
        label: 'Give it to the Free Traders',
        detail: 'The traders arm a Leg Servos implant for you and fight beside you later. Every Company contract gets 1 threat harder.',
        rewards: [{ kind: 'implant', implant: 'leg_servos' }],
        threat: [
          { faction: 'ironmark', shift: 1, reason: 'the Company remembers the box' },
          { contracts: ['free_port'], shift: -1, reason: 'the traders fight beside you' },
        ],
        reply: { speaker: 'Free Traders', line: 'The court sits next month. Every trader on the lane will know who brought this in.' },
        ending: [{ speaker: 'Free Traders', line: 'The Saint Agathe flies again, under her own name. The Salvage Court ruled for us, with a box you brought home.' }],
      },
      {
        id: 'company',
        label: 'Sell it to the Company',
        detail: 'The Company refits your workshop (a Machine Shop). Company contracts get 1 threat easier; Free Port Rising gets 2 harder.',
        rewards: [{ kind: 'module', module: 'machine_shop' }],
        threat: [
          { faction: 'ironmark', shift: -1, reason: 'the Company knows your face' },
          { contracts: ['free_port'], shift: 2, reason: 'the clans know who sold the box' },
        ],
        reply: { speaker: 'Factor Dorne', line: 'A sensible captain. The Company will send a crew to fit out your workshop. Do not mention the box again.' },
        ending: [{ speaker: 'Factor Dorne', line: 'The Company never lost a claim in the Drift. You helped with that. It is in a ledger somewhere.' }],
      },
    ],
  },
  {
    id: 'sables_song',
    after: 'the_choir',
    requires: { crew: 'sable' },
    title: 'Sable\'s song',
    lines: [
      { speaker: 'sable', line: 'The hymn is still in me. Ves\'tari says she can quiet it. Or I could teach it to you. It opens doors, the hymn.' },
      { speaker: 'vestari', line: 'Do not learn it. It is not a song. It is the gate, wearing a tune.' },
    ],
    question: 'What happens to the hymn?',
    options: [
      {
        id: 'quiet',
        label: 'Let Ves\'tari quiet it',
        detail: 'Sable sleeps again, and an Iron Will Chip is fitted to keep it that way. Nothing else changes.',
        rewards: [{ kind: 'implant', implant: 'iron_will' }],
        reply: { speaker: 'sable', line: 'It is so quiet. I did not know my own head could be this quiet.' },
        ending: [{ speaker: 'Sable', line: 'I sleep through the night now. Ves\'tari checks on me anyway.' }],
      },
      {
        id: 'learn',
        label: 'Have Sable teach the crew',
        detail: '3 psi points now, and the Choir hesitates when it hears its own song: the Last Hymn and the Source of the Signal get 1 threat easier. The gate hears it too: the Heart of the Gate gets 1 harder.',
        rewards: [{ kind: 'psi', count: 3 }],
        threat: [
          { contracts: ['last_hymn', 'signal_source'], shift: -1, reason: 'the choir hears its own song from you' },
          { contracts: ['gate_heart'], shift: 1, reason: 'the gate hears the hymn in your crew' },
        ],
        reply: { speaker: 'vestari', line: 'Then learn it well, and never sing it near me.' },
        ending: [{ speaker: 'Magpie ops', line: 'Sometimes the crew hum three notes on the night watch. Nobody admits it.' }],
      },
    ],
  },
  {
    id: 'the_curator',
    after: 'curators_archive',
    title: 'The Curator\'s heart',
    lines: [
      { speaker: 'Isolde', line: 'It is dying. It asks to be put back to sleep in the archive, with the plans it kept for a million years.' },
      { speaker: 'Magpie ops', line: 'Its heart is a lattice crystal the size of a fist. Do you know what that would do for the crew?' },
    ],
    question: 'What do you do with the Curator?',
    options: [
      {
        id: 'sleep',
        label: 'Let it sleep',
        detail: 'Nothing now. The constructs that remain know you spared it: the Vault of Stars and the Heart of the Gate get 1 threat easier.',
        threat: [{ contracts: ['vault_of_stars', 'gate_heart'], shift: -1, reason: 'the constructs know you spared the Curator' }],
        reply: { speaker: 'Isolde', line: 'It said thank you. I think. It took a long time to say it.' },
        ending: [{ speaker: 'Isolde', line: 'The Curator still sleeps in its archive. I visit. Someone should.' }],
      },
      {
        id: 'heart',
        label: 'Take its heart',
        detail: '4 psi points and a Lattice Graft now. The Vault of Stars knows what you did: 1 threat harder.',
        rewards: [{ kind: 'psi', count: 4 }, { kind: 'implant', implant: 'lattice_graft' }],
        threat: [{ contracts: ['vault_of_stars'], shift: 1, reason: 'the vault knows what you did to the Curator' }],
        reply: { speaker: 'Isolde', line: 'It did not fight you. It just stopped. I will not forget that, and neither will you.' },
        ending: [{ speaker: 'Isolde', line: 'The crystal still glows in the Magpie\'s workshop. Some nights it hums.' }],
      },
    ],
  },
];

/** The last choice: what to do at the gate once the Heart of the Gate is won. */
export const GATE_CHOICE: CrossroadsDef = {
  id: 'the_gate',
  after: 'gate_heart',
  title: 'The keystone',
  lines: [
    { speaker: 'Isolde', line: 'The keystone fits. Turn it and the gate closes for good. Nothing comes out again, and nobody goes in.' },
    { speaker: 'Factor Dorne', line: 'Or hand it to the Company. Whoever holds that key holds every lane. Name your price, captain. Any price.' },
    { speaker: 'Ione Marsh', line: 'This is Ione, on the Magpie\'s old channel. I am inside. There are hundreds of us, and we are not singing any more. We can walk out, if someone holds the door.' },
  ],
  question: 'What do you do with the key?',
  options: [
    {
      id: 'close',
      label: 'Close the gate',
      detail: 'The gate shuts for good. The lanes are safe; whoever is inside stays inside.',
      reply: { speaker: 'Isolde', line: 'The keystone is in. I can hear it settle, like a sigh.' },
      ending: [],
    },
    {
      id: 'sell',
      label: 'Sell the key to the Company',
      detail: 'The Magpie\'s crew retire rich. The Company holds every lane.',
      reply: { speaker: 'Factor Dorne', line: 'Wise. The Company thanks you, and the Company pays.' },
      ending: [],
    },
    {
      id: 'hold',
      label: 'Hold the door for Ione',
      detail: 'The Magpie goes in after the lost crews. Nobody knows what comes back out.',
      reply: { speaker: 'Ione Marsh', line: 'I see your lights. She still pulls left. Come in slow.' },
      ending: [],
    },
  ],
};

/** The ending for each answer at the gate: a title and its closing lines. */
export const ENDINGS: Record<string, { title: string; lines: SceneLine[] }> = {
  close: {
    title: 'THE GATE IS SHUT',
    lines: [
      { speaker: 'Magpie ops', line: 'Gate telemetry is flat. No hymn, no signal, no void. Just cold rock and starlight.' },
      { speaker: 'Isolde', line: 'The builders kept that door shut for a million years. Now it is our turn. I think we can manage it.' },
      { speaker: 'Belt Militia', line: 'The lanes are quiet for the first time in a decade. Convoys are moving without escorts.' },
      { speaker: 'Ione Marsh', line: 'Tell Aurek I tried. Look after her. She pulls left.' },
    ],
  },
  sell: {
    title: 'THE KEY IS SOLD',
    lines: [
      { speaker: 'Factor Dorne', line: 'Every lane pays the Company a toll now. The gate opens when the Company says, and for whom.' },
      { speaker: 'Moll', line: 'You could buy the whole station with what they paid you. Funny. Nobody here wants to drink with you.' },
      { speaker: 'Magpie ops', line: 'Ione\'s channel went quiet the day the Company fitted its own lock. The Magpie is the richest ship in the Drift.' },
    ],
  },
  hold: {
    title: 'THE DOOR IS HELD',
    lines: [
      { speaker: 'Magpie ops', line: 'Three hundred and twelve people walked out of the gate behind the Magpie. Most of them remember their names.' },
      { speaker: 'Ione Marsh', line: 'Aurek stayed. He said someone has to stop the thing on the other side from steering. I think he meant it.' },
      { speaker: 'Isolde', line: 'The gate is still open. It is quiet. We will have to watch it, forever. I can live with that.' },
    ],
  },
};

/** Lines every ending shares at its close. */
export const ENDING_CODA: SceneLine[] = [
  { speaker: 'Consortium Salvage Court', line: 'The court records the Magpie\'s crew as the salvagers of the void gate. Whatever that is worth, it is yours.' },
  { speaker: 'Magpie ops', line: 'And the board? Still full. Wrecks to strip, crews to rescue, debts to collect. The Drift goes on, and so do we.' },
];
