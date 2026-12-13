/**
 * Hand-written fantasy text, keyed by table and content id. It wins over the names table
 * and the glossary. Only string leaves are allowed: a setting never changes a number
 * (tests/setting.test.ts checks it). Text not written here is converted automatically.
 */
type TextPatch = { [key: string]: string | TextPatch | (TextPatch | undefined)[] };

export const FANTASY_TEXT: Record<string, Record<string, TextPatch>> = {

  skills: {
    coolant_spray: { description: 'Range 5, 3x3 burst: Chilled 2 turns (Body negates) and a frost pool. Storm damage on a Chilled foe sets off Thunderclap (Stunned 1 turn).' },
    flare_round: { description: 'Range 8: a burning arrow for 1d6 + power fire. On a Corroded foe it sets off Flashpoint: +2d4 fire and Burning.' },
    quickdraw: { description: 'Bonus-action hand crossbow shot for 1d6 physical.' },
    rivet_driver: { description: 'Short-range bolt thrower for 1d10+power physical.' },
    null_round: { description: 'An arrow of unmaking: 2d6+power mind (ignores wards) and Exposed for 2 turns.' },
    void_aegis: { description: 'Wrap yourself in the dark between stars: ward 3d6+power and Barrier for 1 turn.' },
    rift_step: { description: 'Step through a tear in the air to an empty tile within 5 and become Evasive for 1 turn.' },
    entropy_cell: { description: 'A cursed stone that drinks storm: radius 1.5, 2d6 storm and Weakened for 2 turns (Body half, not weakened).' },
    lancer_beam: { description: 'Wind-up. A lance of sunlight down a 12-tile line: 4d8 storm (double against wards) and Blighted 2 turns (Reflex half, not blighted).' },
    prism_beam: { name: 'Prism Ray', description: 'A ray of split light down a 6-tile line: 2d6 + power storm (double against wards; Reflex half).' },
    chain_lightning: { description: 'Range 6: the target and foes within 2 of it take 1d10 storm (Reflex half). Charges frost with lightning.' },
    thermite_charge: { description: 'Press a wyrmfire flask onto an adjacent foe: 3d6 fire and Burning 2 turns (Reflex half, no burn).' },
    quarantine: { description: 'Range 6: a hoarfrost circle Freezes the target 2 turns (cannot move, -2 Defense) and Weakens it 2 turns (Body negates).' },
    flak_launcher: { description: 'Formula. A clay pot of nails bursts in radius 1.5 at range 8: 2d6 physical and Bleeding for 2 turns (Reflex half, no bleeding).' },
    hailstorm: { description: 'Wind-up. A storm of iron hail sweeps a 5-tile cone: 3d10 physical and Pinned 1 turn (Reflex half, not pinned).' },
    starfall: { description: 'Wind-up. Call down a falling star on a tile within 12: 4d10 storm in a 1-tile blast and Blighted 2 turns (Reflex half, not blighted).' },
    deploy_turret: { description: 'Range 3: set up an Arbalest (12 HP, 6 ward, twin bolts) for 3 turns.' },
  },
  combos: {
    short_circuit: { description: 'Storm damage on a Chilled target (the frost carries the spark) Stuns it for a turn, and Chilled ends.' },
  },
  surfaces: {
    coolant: { description: 'Chills units in it. Storm damage charges the whole connected pool; fire boils it into steam.' },
    shock: { description: 'Lightning-charged frost: Shocks units in it. Reverts to frost when the charge fades.' },
  },
  plants: {
    shield_lichen: { description: 'Silver lichen for warding charms: every companion +2 ward.' },
    bitter_kelp: { description: 'Venom-binding river weed: every companion +1 Body saves.' },
    redbean: { description: 'Ironmark camp brew, grown in a bucket: every companion +2 initiative.' },
  },
  props: {
    power_node: { description: 'A crackling rune stone. Bursts when destroyed or hit by storm: 2d8 storm in 2 tiles (Reflex halves) and Shocked; charges frost.' },
    cryo_pod: { description: 'A sealed coffin of rime and old salve. Shatters into frost and freezes whoever stands close (Body negates).' },
    fuel_cell: { description: 'A cask of lamp oil. Explodes in a 2-tile fireball (3d6 fire, Reflex save halves) when destroyed or hit by fire damage.' },
    ammo_crate: { description: 'Black powder. Goes off when destroyed or hit by fire damage: 2d6 physical splinters in 1.5 tiles (Reflex halves) and Bleeding.' },
  },
  summons: {
    autoturret: { description: 'A staked-down twin arbalest. Does not move; shoots twice a turn.' },
    combat_drone: { description: 'Brass hawk with a spark in its beak. Harasses from range.' },
    medi_drone: { description: 'A kindly wisp: mends and wards its side.' },
    war_hound: { description: 'A mastiff in iron barding. Runs you down.' },
    faithful: { description: 'A soul called back from the grave, wearing whatever body answered.' },
  },
  modules: {
    fabricator: { description: 'Arbalests, hawks and other company summons last 1 turn longer.' },
    shuttle_bay: { description: 'Each kind on a companion\'s belt packs 3 charges instead of 2.' },
    training_deck_2: { description: 'Another +15% XP (30% in all), and companions who stay with the caravan get half the contract\'s XP.' },
  },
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
    hydroponics: { name: 'Herb boxes', description: 'Clear the weeds and turn the boxes on the wagon roof. A patch fern takes root: +1 salve on every contract.' },
    lockers: { name: 'Store chests', description: 'Force the jammed chests: +2 hand bombs and +2 healing draughts in the stores.' },
    scanners: { name: 'Lookout perch', description: 'Mend the perch on the lead wagon: the company see 1 tile further until a Crow\'s Nest is built.' },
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
        { line: 'A great road-wagon in a ditch off the ruin road, axle cracked and stove cold, brigands camped inside. The sign on its side says: The Magpie.' },
        { line: 'If we can light the stove and get her rolling, she\'s ours.' },
      ],
    },
    ship: {
      lines: [
        { line: 'The hearthstone\'s glowing. The wheels turn again, and the oxen pull.' },
        { line: 'There\'s enough coin for one more wagon. And enough paint for the sign.' },
      ],
    },
  },
};
