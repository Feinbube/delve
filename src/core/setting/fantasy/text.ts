/**
 * Hand-written fantasy text, keyed by table and content id. It wins over the names table
 * and the glossary. Only string leaves are allowed: a setting never changes a number
 * (tests/setting.test.ts checks it). Text not written here is converted automatically.
 */
type TextPatch = { [key: string]: string | TextPatch | (TextPatch | undefined)[] };

export const FANTASY_TEXT: Record<string, Record<string, TextPatch>> = {
  disciplines: {
    vanguard: { role: 'Frontline knight. Wards, heavy weapons and crowd control.' },
    marksman: { role: 'Bows from afar and marking prey.' },
    engineer: { role: 'Storm wands, alchemical bombs and warding runes.' },
    medic: { role: 'Healing, blessings and poisons.' },
    psion: { role: 'Witchcraft that slips past wards, blinks and binds.' },
  },
  crew: {
    rook: { bio: 'Disgraced gate captain of a river town. Walks into fire so others don\'t have to.' },
    sabine: { bio: 'Former royal huntress. Counts every arrow.' },
    taro: { bio: 'Keeps wagons rolling with twine and spite. Stranded when his last company ran.' },
    mireille: { bio: 'Battlefield surgeon. Calm in every crisis but her own.' },
    vestari: { bio: 'Bell-touched witch who hunts the choir that made her.' },
    kaia: { bio: 'Bounty hunter who owes the wrong people.' },
    dutch: { bio: 'Barrow diver with more iron pins than bone.' },
    wren: { bio: 'Galley-prison archer. Never says what she was in for.' },
    juno: { bio: 'Powder-mistress who sealed herself in a fuse vault when the golems woke.' },
    oren: { bio: 'Temple healer, cast out for treating the wrong side. Still treats everyone.' },
    brann: { bio: 'Siege sergeant, the last of his squad. Hits doors and foes the same way.' },
    sable: { bio: 'Choir defector who still hears the Deep Bell at night, and answers it with violence.' },
    hal: { bio: 'Ironmark sapper, jailed for refusing to undermine a town with families inside. Knows every Company trick.' },
    isolde: { bio: 'Loremistress and field surgeon. Went into the Lattice tombs after a lost hawk and came out reading their walls.' },
  },
  origins: {
    dockside: {
      name: 'The Wharf, Driftmouth',
      blurb: 'Raised in the warehouse alleys of Driftmouth, where everyone owes someone.',
      born: 'Born in the alleys of Driftmouth.',
      tag: 'Brigands and dock gangs',
    },
    consortium: {
      name: 'Guild city',
      blurb: 'A guild-house childhood: clean water, good tutors, and an indenture you signed at nine.',
      born: 'Born in a guild city.',
      tag: 'Ironmark, guild guards and constructs',
      contact: 'The Guild Court of Claims',
    },
    choir: {
      name: 'Choir village',
      blurb: 'You grew up singing to the Deep Bell. You left before it started ringing back.',
      born: 'Raised in a Choir village.',
      tag: 'The Choir of the Deep Bell',
    },
    frontier: {
      name: 'Borderland steading',
      blurb: 'A palisade farm at the edge of the wild. You learned to mend, hunt and run.',
      born: 'Born on a borderland steading.',
      tag: 'Brood packs that have not made up their minds, and settlers',
      contact: 'The Herbalists\' Guild',
    },
    freighter: {
      name: 'River-born',
      blurb: 'Born between ports on a merchant barge. Solid ground is a suggestion.',
      born: 'Born on a merchant barge.',
      trait: { name: 'River legs' },
      tag: 'Free Traders, pilots and the River Wardens',
    },
  },
  careers: {
    marine: { name: 'Border Watch soldier', blurb: 'Storming gates and holding doorways.' },
    tracker: { name: 'Bounty tracker', blurb: 'Patient work from high ground.' },
    yard: { name: 'Guild artificer', blurb: 'Locks, clockwork and things that go bang.' },
    medic: { name: 'Temple healer', blurb: 'Keeping people alive in places that would rather they died.' },
    sensitive: { name: 'Hedge witch', blurb: 'You hear minds. Some of them hear you back.' },
  },
  breaks: {
    claim: { name: 'Claim-jumped', blurb: 'Ironmark took the ruin you found, and took you with it.', place: 'an Ironmark stockade' },
    debt: { name: 'The gang debt', blurb: 'The Ragged Hand bought your debt. They want it paid in blood or years.', place: 'a Ragged Hand pen' },
    void: { name: 'The hollow barrow', blurb: 'A plunder run to a barrow that should not have been there. The Hollow were inside.', place: 'a Hollow barrow' },
    tomb: { name: 'The tomb', blurb: 'You opened a door in a Lattice tomb. The tomb closed behind you.' },
  },
  liveries: {
    magpie: { name: 'Magpie black' },
    rust: { name: 'Oak and rust' },
    ice: { name: 'River white' },
    ember: { name: 'Ember red' },
    void: { name: 'Twilight violet' },
  },
  repairs: {
    hydroponics: { name: 'Herb garden', description: 'Clear the weeds and turn the beds. A patch fern takes root: +1 salve on every contract.' },
    lockers: { name: 'Store cupboards', description: 'Force the jammed cupboards: +2 hand bombs and +2 healing draughts in the stores.' },
    scanners: { name: 'Lookout tower', description: 'Shore up the old lookout: the company see 1 tile further until a Watchtower is built.' },
  },
  scenes: {
    last_job: { lines: [{ line: 'One more job. Then the coin, then out.' }] },
    getting_out: {
      lines: [
        { line: 'You awake? Good. I\'m Rook. That\'s Sabine. We were hoping you\'d be the one with a plan.' },
        { line: 'The lock on this cell is older than I am. Let\'s go.' },
      ],
    },
    companion: {
      lines: [
        { line: 'The boat seats two. Somebody stays and holds the door.' },
        { line: 'Then pick, captain. Quickly. We\'ll argue about it later.' },
      ],
    },
    claiming: {
      lines: [
        { line: 'An old coaching inn on the ruin road, shuttered and dark. Hearth cold, brigands inside. The sign says: The Magpie.' },
        { line: 'If we can light the hearth again, she\'s ours.' },
      ],
    },
    ship: {
      lines: [
        { line: 'The hearthstone\'s glowing. Warmth crept back one room at a time.' },
        { line: 'There\'s enough coin for one more room. And enough paint for the sign.' },
      ],
    },
  },
};
