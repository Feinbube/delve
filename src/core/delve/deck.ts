/**
 * A deck is one floor of the derelict: a layered graph of rooms from the airlock to
 * the deck boss. The party picks a path forward one room at a time (no backtracking).
 */
import { pick, pickWeighted, chance, nextInt, type RngState } from '../rng';
import type { EnemyFaction } from '../types';

export type RoomKind = 'entry' | 'combat' | 'elite' | 'cache' | 'medbay' | 'extraction' | 'boss';

export interface Room {
  id: string;
  kind: RoomKind;
  layer: number;
  /** Position within its layer, 0-based. */
  lane: number;
  next: string[];
  visited: boolean;
}

export interface Deck {
  depth: number;
  faction: EnemyFaction;
  rooms: Room[];
  entryId: string;
  bossId: string;
  layers: number;
}

export const ROOM_INFO: Record<RoomKind, { name: string; description: string }> = {
  entry: { name: 'Airlock', description: 'Where the party came in.' },
  combat: { name: 'Hostiles', description: 'A fight. Siphon foes to capture their skills.' },
  elite: { name: 'Elite', description: 'A dangerous foe with an elite skill worth capturing.' },
  cache: { name: 'Supply Cache', description: 'Med-gel and, sometimes, a neural data shard.' },
  medbay: { name: 'Medbay', description: 'Heal every crew member by half their max HP.' },
  extraction: { name: 'Extraction Point', description: 'Leave now and keep everything captured so far.' },
  boss: { name: 'Deck Boss', description: 'Defeat it to descend deeper — or extract with the spoils.' },
};

const FACTIONS: EnemyFaction[] = ['scavengers', 'synthetics', 'xenos', 'cult'];
const MIDDLE_LAYERS = 5;

function middleKind(rng: RngState, layer: number): RoomKind {
  if (layer === 1) return 'combat';
  return pickWeighted<RoomKind>(rng, [
    { item: 'combat', weight: 5 },
    { item: 'elite', weight: layer >= 2 ? 1.6 : 0 },
    { item: 'cache', weight: 1.5 },
    { item: 'medbay', weight: layer >= 3 ? 0.8 : 0 },
  ]);
}

export function generateDeck(rng: RngState, depth: number, faction: EnemyFaction = pick(rng, FACTIONS)): Deck {
  const rooms: Room[] = [];
  const layers: Room[][] = [];
  let nextId = 0;
  const makeRoom = (kind: RoomKind, layer: number, lane: number): Room => {
    const room: Room = { id: `d${depth}r${nextId++}`, kind, layer, lane, next: [], visited: false };
    rooms.push(room);
    return room;
  };

  layers.push([makeRoom('entry', 0, 0)]);
  for (let layer = 1; layer <= MIDDLE_LAYERS; layer++) {
    const width = nextInt(rng, 2, 3);
    const row: Room[] = [];
    for (let lane = 0; lane < width; lane++) row.push(makeRoom(middleKind(rng, layer), layer, lane));
    // Guarantees: an extraction point mid-deck and a medbay or cache before the boss.
    if (layer === 3) pick(rng, row).kind = 'extraction';
    if (layer === MIDDLE_LAYERS && !row.some((r) => r.kind === 'medbay' || r.kind === 'cache')) {
      pick(rng, row).kind = 'medbay';
    }
    layers.push(row);
  }
  layers.push([makeRoom('boss', MIDDLE_LAYERS + 1, 0)]);

  // Connect consecutive layers: proportional lane mapping plus occasional cross-links,
  // then make sure every room has at least one way in.
  for (let l = 0; l < layers.length - 1; l++) {
    const cur = layers[l]!;
    const nxt = layers[l + 1]!;
    for (const room of cur) {
      const ratio = cur.length === 1 ? 0.5 : room.lane / (cur.length - 1);
      const target = Math.round(ratio * (nxt.length - 1));
      const links = new Set([target]);
      if (cur.length === 1) nxt.forEach((r) => links.add(r.lane));
      else if (chance(rng, 0.45)) links.add(Math.min(nxt.length - 1, Math.max(0, target + (chance(rng, 0.5) ? 1 : -1))));
      room.next = [...links].sort((a, b) => a - b).map((lane) => nxt[lane]!.id);
    }
    for (const target of nxt) {
      if (cur.some((r) => r.next.includes(target.id))) continue;
      const closest = cur.reduce((best, r) =>
        Math.abs(r.lane / Math.max(1, cur.length - 1) - target.lane / Math.max(1, nxt.length - 1)) <
        Math.abs(best.lane / Math.max(1, cur.length - 1) - target.lane / Math.max(1, nxt.length - 1))
          ? r
          : best,
      );
      closest.next.push(target.id);
    }
  }

  const entry = layers[0]![0]!;
  entry.visited = true;
  return { depth, faction, rooms, entryId: entry.id, bossId: layers[layers.length - 1]![0]!.id, layers: layers.length };
}

export function getRoom(deck: Deck, id: string): Room {
  const room = deck.rooms.find((r) => r.id === id);
  if (!room) throw new Error(`Unknown room ${id}`);
  return room;
}
