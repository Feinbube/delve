/**
 * Whole sites drawn by hand (M6): the prologue's chapters are short, readable maps where
 * every crate, door and hostile is placed to teach something. They use the set-piece
 * legend (content/setpieces.ts) plus:
 *
 *   @  where the crew starts (and the airlock, unless there is a =)
 *   =  the airlock: where the crew extracts, if not at the start
 *   ,  corridor floor (belongs to no room)
 *   $  a supply cache (what it holds: `caches`, nearest the start first)
 *   *  a walk-here mark (story beats and hints can fire on it; 0 = nearest the start)
 *
 * Rooms are the areas of floor between walls, doors and corridors. Their themes follow
 * `themes`, from the airlock's room outwards (the airlock's own room first); a contract's
 * recipe can swap in its own themes for the other rooms. Guard marks (1-9, A-I) go to the
 * groups marked `piece`, in order; objectives marked `piece` lie on the `o` marks, nearest
 * the start first. Open space (_) frames the hull.
 */
import type { SkillId } from '../types';
import type { RoomTheme } from './contracts';

export type SiteLayoutId = 'last_job' | 'getting_out' | 'claiming';

export interface SiteLayoutDef {
  id: SiteLayoutId;
  /** Shown nowhere; for the author. */
  name: string;
  /** Room themes by distance from the airlock, the airlock's room first. */
  themes: RoomTheme[];
  /** What each cache holds, nearest the start first. */
  caches?: { item: SkillId; count: number }[];
  rows: string[];
}

const rows = (text: string): string[] => text.trim().split('\n').map((r) => r.trim());

export const SITE_LAYOUTS: SiteLayoutDef[] = [
  {
    id: 'last_job',
    name: 'Chapter 1: an entry, a work bay with cover, a back room with a raised deck and a fuel cell',
    themes: ['airlock', 'cargo', 'fuel_depot'],
    rows: rows(`
      ##########_______##################
      #........#########................#
      #........,,,,,,,,+....c...........#
      #..@.....,,,,,,,,+....c.*......c..#
      #........#########................#
      #....cc..#_______#................#
      ##########_______#.........cc.....#
      _________________#...........1....#
      _________________#..cc...*........#
      _________________#................#
      _________________########++########
      ________________________#,,#_______
      ________________________#,,#_______
      _________________########++########
      _________________#................#
      _________________#.^^^.......f....#
      _________________#.^^^......~~~...#
      _________________#..........~2....#
      _________________#......cc........#
      _________________#.............3..#
      _________________#..o.............#
      _________________#................#
      _________________##################
    `),
  },
  {
    id: 'getting_out',
    name: 'Chapter 2: a cell, a patrolled hall, a guarded locker, a store with a cache, a bay with a fuel cell, the shuttle',
    themes: ['airlock', 'cargo', 'barracks', 'cargo', 'fuel_depot', 'barracks'],
    caches: [{ item: 'hand_grenade', count: 2 }],
    rows: rows(`
      _____________##################__________________________
      _____________#................#__##########______________
      #########____#...c.........c..#__#........#______________
      #.c.....######...c............####......$.#______________
      #.....*.+,,,,,..........1.....+,,+........#______________
      #...@...+,,,,,...........2....+,,+........#______________
      #.......######................####........#______________
      #.....c.#____#................#__#.cc....c#______________
      #########____#..c.....cc......#__#....*...#______________
      _____________#................#__####++####______________
      _____________#................#_____#,,#_________________
      _____________#####++###########_____#,,#_________________
      _________________#,,#____________####++########__________
      _________________#,,#____________#............#__________
      _________________#,,#____________#............#__########
      ______________####++######_______#..c......7..####......#
      ______________#..........#_______#..c...5~~...+,,,......#
      ______________#.......c..#_______#.....~~f~...+,,,...=..#
      ______________#....3.....#_______#......~~6...####......#
      ______________#......4...#_______#............#__#......#
      ______________#.c........#_______#...cc.......#__########
      ______________#.c......o.#_______#............#__________
      ______________#..........#_______##############__________
      ______________############_______________________________
    `),
  },
  {
    id: 'claiming',
    name: 'Chapter 3: the Magpie: airlock, cargo hold, crew quarters, reactor',
    themes: ['airlock', 'cargo', 'barracks', 'reactor'],
    rows: rows(`
      _________________________________############______
      _________________________________#..........#______
      ____________###################__#..cc....o.#______
      ____________#.................####.....3....#______
      ____________#...cc............+,,+..........#______
      ____________#..........~f~....+,,+......4...#______
      #########___#........c.~1~....####.......c..#______
      #....cc.#####........c........#__#..........#______
      #.......,,,,+..*..........2...#__############______
      #..@....,,,,+.................#____################
      #.......#####.................#____#..............#
      #.......#___#.............cc..######...p.......p..#
      #########___#...c.............+,,,,+..............#
      ____________#...c...c.........+,,,,+....5^^^^...c.#
      ____________#.................######.....^^O^.....#
      ____________###################____#..v..^^^^.6...#
      ___________________________________#.....^^^^.....#
      ___________________________________#.c............#
      ___________________________________#..............#
      ___________________________________#...k.......k..#
      ___________________________________#..............#
      ___________________________________################
    `),
  },
];
