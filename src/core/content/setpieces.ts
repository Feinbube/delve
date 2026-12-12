/**
 * Hand-made set pieces: rooms drawn in ASCII that a contract can put at its target (the
 * room farthest from the airlock) instead of a generated one. The outer ring is always
 * floor so corridors arriving from any side connect.
 *
 * Legend:
 *   .  floor              #  wall               c  cover            ^  raised platform
 *   _  open space (a fall) +  closed door        ~  oil              %  toxic sludge
 *   f  fuel cell          p  power node         k  coolant tank     t  toxic vat
 *   v  coolant valve      a  ammo crate         r  resonance crystal  z  cryo pod
 *   1-9  guard spots on the floor, A-I  guard spots on a platform (A = 1, B = 2...). Groups
 *        marked `piece` stand on them in that order.
 *   o  objective spot on the floor, O  on a platform. Objectives marked `piece` lie there.
 */
import type { PropId, SurfaceId } from '../types';
import type { TileKind } from '../grid/map';
import type { RoomTheme } from './contracts';

export type SetPieceId =
  | 'scrap_throne'
  | 'reactor_core'
  | 'chapel_altar'
  | 'hive_nest'
  | 'null_well'
  | 'breach_bridge'
  | 'gun_line'
  | 'vault'
  // M5
  | 'kill_house'
  | 'command_deck'
  | 'prism_hall'
  | 'star_vault'
  | 'gate_heart';

export interface SetPieceDef {
  id: SetPieceId;
  /** Shown as the room's name. */
  name: string;
  /** Floor art. */
  theme: RoomTheme;
  rows: string[];
}

const rows = (text: string): string[] => text.trim().split('\n').map((r) => r.trim());

export const SET_PIECES: SetPieceDef[] = [
  {
    id: 'scrap_throne',
    name: 'Throne Hall',
    theme: 'bridge',
    // The Baron holds court on a dais behind barricades; fuel cells sit by the cover.
    rows: rows(`
      ...................
      .####.........####.
      .#c.............c#.
      .#.f.cc.....cc.f.#.
      .#...............#.
      ...cc....5....cc...
      .#.......~.......#.
      .#..f..^^^^^..f..#.
      .#....^^^^^^^....#.
      .#....^^B^A^C....#.
      .#..o.^^^^^^^.4..#.
      .####.........####.
      ...................
    `),
  },
  {
    id: 'reactor_core',
    name: 'Reactor Core',
    theme: 'reactor',
    // A sealed core chamber in a ring of power nodes, gunners on the corner gantries.
    rows: rows(`
      ...................
      .#######...#######.
      .#^^...........^^#.
      .#^B....p.p....C^#.
      .#....k.....k....#.
      .#.....#####.....#.
      ...p..##...##..p...
      .#....#..1..#....#.
      ...p..##...##..p...
      .#.....##+##.....#.
      .#....k.....k....#.
      .#^D...........E^#.
      .#^^....o......^^#.
      .#######...#######.
      ...................
    `),
  },
  {
    id: 'chapel_altar',
    name: 'High Altar',
    theme: 'chapel',
    // Pews for cover, braziers by the oil, the altar raised at the far end.
    rows: rows(`
      ...................
      .#####.......#####.
      .#f.............f#.
      .#..^^^^^^^^^^^..#.
      .#..^^^^^A^^^^^..#.
      .#..^^^^^O^^^^^..#.
      .#~~...........~~#.
      .#..cc.2...3.cc..#.
      .#...............#.
      .#..cc.4...5.cc..#.
      .#..f.........f..#.
      .#####.......#####.
      ...................
    `),
  },
  {
    id: 'hive_nest',
    name: 'Brood Chamber',
    theme: 'hive',
    // Grown walls and sludge pools around the mound where the brood sleeps.
    rows: rows(`
      ...................
      ..##..##.....##.##.
      .##..%%.......%..#.
      .#..t....###.....#.
      ...%%...##.##..t...
      .#.....##...##...#.
      .##...#..^A^..#.##.
      .#....##.^^^.##..#.
      .#.....##...##...#.
      ..#.%...##.##..%.#.
      .#.....2.....3...#.
      .#.t..%%..o..%...#.
      .##..4.....5...t##.
      ..###..##...##.##..
      ...................
    `),
  },
  {
    id: 'null_well',
    name: 'The Null Well',
    theme: 'chapel',
    // A shaft into nothing in the middle of the nave. Shove them in.
    rows: rows(`
      ...................
      .######.....######.
      .#....^^^A^^^....#.
      .#.#..^^^O^^^..#.#.
      .#...............#.
      .#..#...___...#..#.
      ...2..._____...3...
      .#....._____.....#.
      .#..#...___...#..#.
      .#.......4.......#.
      .#.#..c.....c..#.#.
      .#...5.......6...#.
      .######.....######.
      ...................
    `),
  },
  {
    id: 'breach_bridge',
    name: 'Breached Bridge',
    theme: 'bridge',
    // The deck is gone: one gangway over open space, the crew of the bridge beyond it.
    rows: rows(`
      ...................
      .#######...#######.
      .#...c..2.1.3.c..#.
      .#.......o.......#.
      .#______.4.______#.
      .#______...______#.
      .#______...______#.
      .#...............#.
      .#...c.......c...#.
      .#######...#######.
      ...................
    `),
  },
  {
    id: 'gun_line',
    name: 'Gun Line',
    theme: 'reactor',
    // A firing step over a killing floor, barricades in between.
    rows: rows(`
      ...................
      .####.........####.
      .#^^^^^^^A^^^^^^^#.
      .#^^B^^^^^^^^^C^^#.
      .#...............#.
      .#.cc.cc.4.cc.cc.#.
      .#...............#.
      .#..k.........k..#.
      .#...............#.
      .#..c....5....c..#.
      .#...p.......p...#.
      .####.........####.
      ...................
    `),
  },
  {
    id: 'vault',
    name: 'Core Vault',
    theme: 'reactor',
    // An antechamber with guards, and the vault behind a double blast door.
    rows: rows(`
      .................
      .###.........###.
      .#..c..2.3..c..#.
      .#.............#.
      .#.k...1.4...k.#.
      .#######++######.
      .#.............#.
      .#.^^^.....^^^.#.
      .#.^^^..o..^^^.#.
      .#.............#.
      .###############.
      .................
    `),
  },
  {
    id: 'kill_house',
    name: 'Kill House',
    theme: 'armory',
    // The Company's redoubt: a shooting gallery behind cover lines, a firing step for the officers, and the brig at the back.
    rows: rows(`
      ...................
      .#######...#######.
      .#c.c.c.....c.c.c#.
      .#...............#.
      .#.a..4.....5..a.#.
      .##.cc.......cc.##.
      ...................
      .#..^^^^^A^^^^^..#.
      .#..^^B^^^^^C^^..#.
      .#..a.........a..#.
      .#.#####+#####...#.
      .#.#....o....#.6.#.
      .#.#.........#...#.
      .#.###########...#.
      .#################.
      ...................
    `),
  },
  {
    id: 'command_deck',
    name: 'Command Deck',
    theme: 'bridge',
    // A flagship's bridge: consoles for cover, power nodes on the flanks, the marshal's chair raised over it all.
    rows: rows(`
      ...................
      .#####.......#####.
      .#a..c.......c..a#.
      .#...............#.
      .#.cc..4...5..cc.#.
      .#...............#.
      ...p...........p...
      .#....^^^^^^^....#.
      .#....^B^A^C^....#.
      .#....^^^O^^^....#.
      .#..c....6....c..#.
      .#####.......#####.
      ...................
    `),
  },
  {
    id: 'prism_hall',
    name: 'Prism Hall',
    theme: 'crystal',
    // A round hall of humming crystals around the singing prism. Shatter them and everyone near them reels.
    rows: rows(`
      ...................
      .#####.......#####.
      .##..r.......r..##.
      .#...............#.
      .#..#..2...3..#..#.
      ...r...^^^^^...r...
      .#.....^^A^^.....#.
      .#.....^^O^^.....#.
      ...r...^^^^^...r...
      .#..#..4...5..#..#.
      .#.......6.......#.
      .##..r.......r..##.
      .#####.......#####.
      ...................
    `),
  },
  {
    id: 'star_vault',
    name: 'Star Vault',
    theme: 'crystal',
    // An antechamber of sleeper pods, and behind a double door the dais where the Curator keeps its star in a jar.
    rows: rows(`
      ...................
      .#######...#######.
      .#r....6...7....r#.
      .#...............#.
      .#..z..4...5..z..#.
      .#...............#.
      .########++#######.
      .#...............#.
      .#..^^^^^^^^^^^..#.
      .#..^^B^^A^^C^^..#.
      .#..^^^^^O^^^^^..#.
      .#r.............r#.
      .#################.
      ...................
    `),
  },
  {
    id: 'gate_heart',
    name: 'Heart of the Gate',
    theme: 'crystal',
    // An island over nothing, reached by a causeway and two gangways. Foes shoved off are gone.
    rows: rows(`
      .....................
      .#######.....#######.
      .#r.....4...5.....r#.
      .#.................#.
      .#___.__.....__.___#.
      .#___.___...___.___#.
      .#___.__^^^^^__.___#.
      .#___...^B^C^...___#.
      .#___.__^^A^^__.___#.
      .#___.__^^O^^__.___#.
      .#___.__^^^^^__.___#.
      .#___.___...___.___#.
      .#r....6..........r#.
      .###################.
      .....................
    `),
  },
];

const TILES: Record<string, TileKind> = { '.': 'floor', '#': 'wall', c: 'cover', '^': 'platform', _: 'void', O: 'platform' };
const PROPS: Record<string, PropId> = { f: 'fuel_cell', p: 'power_node', k: 'coolant_tank', t: 'toxic_vat', v: 'coolant_valve', a: 'ammo_crate', r: 'resonance_crystal', z: 'cryo_pod' };
const SURFACES: Record<string, SurfaceId> = { '~': 'oil', '%': 'toxic' };
/** Marks only whole-site layouts use (content/sites.ts): start, airlock, corridor, cache, walk-here. */
const LAYOUT_MARKS = ['@', '=', ',', '$', '*'];
const LEGEND = new Set([...Object.keys(TILES), ...Object.keys(PROPS), ...Object.keys(SURFACES), '+', 'o', ...'123456789ABCDEFGHI', ...LAYOUT_MARKS]);

/** A set piece read into tiles and marks, in coordinates relative to its top-left corner. */
export interface ParsedSetPiece {
  width: number;
  height: number;
  /** Row-major. */
  tiles: TileKind[];
  props: { x: number; y: number; prop: PropId }[];
  surfaces: { x: number; y: number; surface: SurfaceId }[];
  doors: { x: number; y: number }[];
  /** Guard spots in order (index 0 = mark 1 or A). */
  guards: { x: number; y: number }[];
  objectives: { x: number; y: number }[];
  /** Layouts only: the crew's start (@), the airlock (=), corridor floor (,), caches ($), walk-here marks (*). */
  starts: { x: number; y: number }[];
  exits: { x: number; y: number }[];
  corridors: { x: number; y: number }[];
  caches: { x: number; y: number }[];
  marks: { x: number; y: number }[];
}

export function parseSetPiece(def: { id: string; rows: string[] }): ParsedSetPiece {
  const height = def.rows.length;
  const width = def.rows[0]!.length;
  const out: ParsedSetPiece = { width, height, tiles: [], props: [], surfaces: [], doors: [], guards: [], objectives: [], starts: [], exits: [], corridors: [], caches: [], marks: [] };
  const ranked: { rank: number; x: number; y: number }[] = [];
  def.rows.forEach((row, y) => {
    if (row.length !== width) throw new Error(`Set piece ${def.id}: row ${y} is ${row.length} wide, not ${width}`);
    for (let x = 0; x < width; x++) {
      const ch = row[x]!;
      if (!LEGEND.has(ch)) throw new Error(`Set piece ${def.id}: unknown mark '${ch}' at ${x},${y}`);
      const digit = '123456789'.indexOf(ch);
      const raised = 'ABCDEFGHI'.indexOf(ch);
      out.tiles.push(TILES[ch] ?? (raised >= 0 ? 'platform' : 'floor'));
      if (PROPS[ch]) out.props.push({ x, y, prop: PROPS[ch]! });
      if (SURFACES[ch]) out.surfaces.push({ x, y, surface: SURFACES[ch]! });
      if (ch === '+') out.doors.push({ x, y });
      if (ch === 'o' || ch === 'O') out.objectives.push({ x, y });
      if (ch === '@') out.starts.push({ x, y });
      if (ch === '=') out.exits.push({ x, y });
      if (ch === ',') out.corridors.push({ x, y });
      if (ch === '$') out.caches.push({ x, y });
      if (ch === '*') out.marks.push({ x, y });
      if (digit >= 0 || raised >= 0) ranked.push({ rank: Math.max(digit, raised) + 1, x, y });
    }
  });
  ranked.sort((a, b) => a.rank - b.rank);
  ranked.forEach((r, i) => {
    if (r.rank !== i + 1) throw new Error(`Set piece ${def.id}: guard marks must run 1, 2, 3... without gaps or repeats`);
  });
  out.guards = ranked.map(({ x, y }) => ({ x, y }));
  return out;
}
