/**
 * Talk aboard: once a recruit has come home from two contracts with the crew, they want a
 * word with the captain. One conversation each, with two answers. Each answer is a bond:
 * a small, permanent perk that says who this person becomes on the Magpie. Neither answer
 * is wrong; they pull the character two different ways.
 *
 * Speakers as in scenes: 'captain', a crew id, or a name.
 */
import type { CrewId, StatBonus } from '../types';
import type { SceneLine } from './lifepath';

export interface BondDef {
  id: string;
  /** What the captain says. */
  say: string;
  /** How they answer. */
  reply: string;
  /** The bond's name and what it does, as the crew screen shows it. */
  name: string;
  description: string;
  bonus: StatBonus;
}

export interface TalkDef {
  crew: CrewId;
  title: string;
  lines: SceneLine[];
  bonds: [BondDef, BondDef];
}

/** Contracts a recruit must come home from before they talk. */
export const TALK_AFTER_OUTINGS = 2;

const bond = (id: string, say: string, reply: string, name: string, description: string, bonus: StatBonus): BondDef => ({ id, say, reply, name, description, bonus });

export const TALKS: TalkDef[] = [
  {
    crew: 'rook',
    title: 'The door',
    lines: [{ speaker: 'rook', line: 'I keep thinking about that shuttle door. I would hold it again. I just wish somebody had asked me first.' }],
    bonds: [
      bond('asked', 'Next time, I ask. You get a say.', 'That is all I wanted. Now let us go hold some doors.', 'Asked first', '+2 initiative: Rook moves when he is ready, not when he is told.', { initiative: 2 }),
      bond('wall', 'You are the best door we have. That is why.', 'Fair. Then I had better be a good one.', 'The wall', '+1 Defense.', { defense: 1 }),
    ],
  },
  {
    crew: 'sabine',
    title: 'Counting rounds',
    lines: [{ speaker: 'sabine', line: 'I count every round I fire. Two hundred and six since I came aboard. Tell me that is not strange.' }],
    bonds: [
      bond('count', 'Keep counting. It keeps you sharp.', 'Two hundred and seven, then. Watch.', 'Counted', '+1 accuracy.', { accuracy: 1 }),
      bond('stop', 'You can stop counting here. You are safe.', 'I do not know how. But I will try, for you.', 'Breathing room', '+2 Mind saves and +3 max HP.', { saves: { mind: 2 }, maxHp: 3 }),
    ],
  },
  {
    crew: 'taro',
    title: 'Tape and spite',
    lines: [{ speaker: 'taro', line: 'My last crew ran and left me on that hauler. I keep a go-bag under my bunk. Just so you know.' }],
    bonds: [
      bond('unpack', 'Unpack it. Nobody here runs.', 'Huh. Fine. But I am keeping the tape.', 'Unpacked', '+4 max HP.', { maxHp: 4 }),
      bond('keep', 'Keep it packed. I would too.', 'Ha. A captain who gets it. I will fix your pull-left problem for that.', 'Go-bag', '+1 speed.', { speed: 1 }),
    ],
  },
  {
    crew: 'mireille',
    title: 'Her own crisis',
    lines: [{ speaker: 'mireille', line: 'I am calm in every emergency but mine. When I locked that medbay door I was shaking so hard I dropped the key.' }],
    bonds: [
      bond('steady', 'Then I will be calm for you, when you need it.', 'That is a kind thing to promise a surgeon.', 'Steadied', '+2 Mind saves and +1 initiative.', { saves: { mind: 2 }, initiative: 1 }),
      bond('shaking', 'You locked the door anyway. That is what counts.', 'I suppose I did. Shaking and all.', 'Shaking hands', '+1 power.', { power: 1 }),
    ],
  },
  {
    crew: 'vestari',
    title: 'The quiet',
    lines: [{ speaker: 'vestari', line: 'The Signal raised me. Some nights I miss the noise. Is that a terrible thing to say to you?' }],
    bonds: [
      bond('miss', 'You can miss it and still fight it.', 'Yes. Both at once. That is exactly it.', 'Both at once', '+1 power and +1 Mind saves.', { power: 1, saves: { mind: 1 } }),
      bond('fill', 'Then we will make enough noise for you.', 'You already do. All of you. All the time.', 'Ship noise', '+5 max HP.', { maxHp: 5 }),
    ],
  },
  {
    crew: 'kaia',
    title: 'Who owes who',
    lines: [{ speaker: 'kaia', line: 'You paid my ransom. In my trade that means I owe you. I hate owing people.' }],
    bonds: [
      bond('square', 'We are square. You owe me nothing.', 'Nobody has ever said that to me. I do not trust it. Thank you.', 'Square', '+2 initiative.', { initiative: 2 }),
      bond('owe', 'Then pay it back one shot at a time.', 'Ha. Now that I understand.', 'Debt collector', '+1 accuracy.', { accuracy: 1 }),
    ],
  },
  {
    crew: 'dutch',
    title: 'More titanium than bone',
    lines: [{ speaker: 'dutch', line: 'Every dive, something gets replaced. Knee, hip, half a lung. One day there will not be any Dutch left in Dutch.' }],
    bonds: [
      bond('still', 'There is plenty of Dutch left. I can hear it.', 'Ha! The loud part, maybe.', 'Still Dutch', '+2 to every save.', { saves: { body: 2, reflex: 2, mind: 2 } }),
      bond('upgrade', 'Then make every part the best part.', 'Now you are talking my language. Titanium it is.', 'Upgraded', '+4 shield.', { maxShield: 4 }),
    ],
  },
  {
    crew: 'wren',
    title: 'What she was in for',
    lines: [{ speaker: 'wren', line: 'You never asked what I was in for. Everyone asks. Why not you?' }],
    bonds: [
      bond('ask', 'I am asking now.', 'I shot a warden who was going to shoot a kid. It is not a story I like. Thanks for asking straight.', 'Told', '+1 accuracy and +1 initiative.', { accuracy: 1, initiative: 1 }),
      bond('dontask', 'Because it is your story to tell, not mine to ask.', 'Then I will keep it. And I will keep you.', 'Kept', '+1 Defense.', { defense: 1 }),
    ],
  },
  {
    crew: 'juno',
    title: 'The fuse vault',
    lines: [{ speaker: 'juno', line: 'Three days in that fuse vault. I counted fuses to stay sane. Two thousand and eleven. I like it better out here.' }],
    bonds: [
      bond('bang', 'Then let us find you something to blow up.', 'Now that is a captain.', 'Something to blow up', '+1 power.', { power: 1 }),
      bond('air', 'Out here, you get air. Take it slow.', 'Air. Yes. I could get used to air.', 'Air', '+1 speed and +2 Reflex saves.', { speed: 1, saves: { reflex: 2 } }),
    ],
  },
  {
    crew: 'oren',
    title: 'The wrong side',
    lines: [{ speaker: 'oren', line: 'They struck me off for treating the wrong side. If we ever pull a wounded scav out of a wreck, I will treat them too. You should know that.' }],
    bonds: [
      bond('everyone', 'Good. On the Magpie, everyone gets treated.', 'Then this is the first ship I have been proud of.', 'Everyone', '+1 power: his heals reach a little further.', { power: 1 }),
      bond('crewfirst', 'Crew first. Then whoever you like.', 'Fair. Crew first, then everyone.', 'Crew first', '+1 initiative and +3 max HP.', { initiative: 1, maxHp: 3 }),
    ],
  },
  {
    crew: 'brann',
    title: 'The last of his squad',
    lines: [{ speaker: 'brann', line: 'Eleven of us went into Iron Bastion. One came out. I keep their tags in my boot.' }],
    bonds: [
      bond('carry', 'Carry them. They walk with you.', 'They do. They always do.', 'Eleven tags', '+1 power.', { power: 1 }),
      bond('rest', 'Let them rest. You have a new squad now.', 'A new squad. Yeah. Do not die on me, then.', 'New squad', '+1 Defense and +3 max HP.', { defense: 1, maxHp: 3 }),
    ],
  },
  {
    crew: 'sable',
    title: 'Answering it',
    lines: [{ speaker: 'sable', line: 'When the hymn comes at night I answer it with my fists. I put a dent in the bunk wall. I am sorry about the bunk wall.' }],
    bonds: [
      bond('dent', 'Dent all the walls you need.', 'You will regret saying that. But thank you.', 'Dented', '+1 power.', { power: 1 }),
      bond('wake', 'Wake me next time. We will sit up together.', 'I might. I might actually do that.', 'Night watch', '+3 Mind saves.', { saves: { mind: 3 } }),
    ],
  },
  {
    crew: 'hal',
    title: 'Every Company trick',
    lines: [{ speaker: 'hal', line: 'I know every trick the Company uses. Some of them work. Want me to teach the crew, or keep my hands clean?' }],
    bonds: [
      bond('teach', 'Teach them. We need every edge.', 'Then lesson one: never stand where a breaching charge would.', 'Company drills', '+2 initiative.', { initiative: 2 }),
      bond('clean', 'Keep your hands clean. That is why you are here.', 'Yeah. It is, isn\'t it.', 'Clean hands', '+1 Defense and +2 Mind saves.', { defense: 1, saves: { mind: 2 } }),
    ],
  },
  {
    crew: 'isolde',
    title: 'Reading the walls',
    lines: [{ speaker: 'isolde', line: 'I read the tomb walls because I could not stop. They are beautiful. I am not sure they are kind.' }],
    bonds: [
      bond('read', 'Keep reading. We need what they know.', 'I will. I will tell you when it gets dark.', 'Reader', '+1 power and +1 accuracy.', { power: 1, accuracy: 1 }),
      bond('look', 'Look up from the walls sometimes. At us.', 'At you. Yes. That is a good place to look.', 'Looked up', '+5 max HP.', { maxHp: 5 }),
    ],
  },  {
    crew: 'tamsin',
    title: 'The kennel',
    lines: [{ speaker: 'tamsin', line: 'She sleeps by my bunk. The others step around her like she is a bomb. She is not a bomb. She is the only one who never left.' }],
    bonds: [
      bond('pack', 'Then we are her pack now. All of us.', 'Pack. All right. Then she will bite for you too.', 'One pack', '+2 initiative: Tamsin and the wolf move as one.', { initiative: 2 }),
      bond('wild', 'Some things should stay a little wild.', 'Good. So should I.', 'Still wild', '+1 power.', { power: 1 }),
    ],
  },
  {
    crew: 'corvin',
    title: 'Night shift',
    lines: [{ speaker: 'corvin', line: 'People ask what it feels like, wiring the dead. Nothing. It feels like nothing. That is the part that keeps me up.' }],
    bonds: [
      bond('tool', 'It is a tool. You use it to bring us home.', 'A tool. Yes. I can live with a tool.', 'Just a tool', '+2 Mind saves and +3 max HP.', { saves: { mind: 2 }, maxHp: 3 }),
      bond('feel', 'Then let it feel like something. Anger, if you have to.', 'Anger. That I have plenty of.', 'Cold anger', '+1 accuracy.', { accuracy: 1 }),
    ],
  },
];

export function talkFor(crew: CrewId): TalkDef | undefined {
  return TALKS.find((t) => t.crew === crew);
}

/** A crew member's chosen bond, if it exists. */
export function bondOf(crew: CrewId, bondId: string): BondDef | undefined {
  return talkFor(crew)?.bonds.find((b) => b.id === bondId);
}
