import { describe, expect, it } from 'vitest';
import { CONTRACTS, generateSite, getEnemy, getSetPiece, getSiteLayout, getTile, parseSetPiece, SET_PIECES, TILE_INFO, type Vec } from '../src/core';

describe('set pieces', () => {
  it('are well-formed: a floor ring, everything walkable reachable from it, marks in order', () => {
    for (const def of SET_PIECES) {
      const piece = parseSetPiece(def);
      const { width, height, tiles } = piece;
      const at = (x: number, y: number) => tiles[y * width + x]!;
      for (let x = 0; x < width; x++) expect([def.rows[0]![x], def.rows[height - 1]![x]], def.id).toEqual(['.', '.']);
      for (let y = 0; y < height; y++) expect([def.rows[y]![0], def.rows[y]![width - 1]], def.id).toEqual(['.', '.']);
      // Flood from the ring corner through walkable cells that hold no prop.
      const blocked = new Set(piece.props.map((p) => `${p.x},${p.y}`));
      const passable = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && TILE_INFO[at(x, y)].walkable && !blocked.has(`${x},${y}`);
      const seen = new Set(['0,0']);
      const stack: Vec[] = [{ x: 0, y: 0 }];
      while (stack.length > 0) {
        const p = stack.pop()!;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const n = { x: p.x + dx, y: p.y + dy };
          if (!passable(n.x, n.y) || seen.has(`${n.x},${n.y}`)) continue;
          seen.add(`${n.x},${n.y}`);
          stack.push(n);
        }
      }
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) if (passable(x, y)) expect(seen.has(`${x},${y}`), `${def.id} ${x},${y} is cut off`).toBe(true);
      }
      for (const g of [...piece.guards, ...piece.objectives]) expect(TILE_INFO[at(g.x, g.y)].walkable, def.id).toBe(true);
      expect(piece.guards.length, def.id).toBeGreaterThan(0);
    }
  });

  it('have enough marks for the groups and objectives that ask for them', () => {
    for (const c of CONTRACTS) {
      const wanted = c.groups.filter((g) => g.piece).reduce((n, g) => n + g.members.length, 0);
      const items = c.objectives.filter((o) => o.kind !== 'hunt' && o.piece).length;
      if (!c.site.piece && !c.site.layout) {
        expect(wanted + items, `${c.id} asks for marks but has no set piece`).toBe(0);
        continue;
      }
      const piece = c.site.layout ? parseSetPiece(getSiteLayout(c.site.layout)) : parseSetPiece(getSetPiece(c.site.piece!));
      expect(piece.guards.length, c.id).toBeGreaterThanOrEqual(wanted);
      expect(piece.objectives.length, c.id).toBeGreaterThanOrEqual(items);
    }
  });

  it('become the target room, with guards and objectives on their marks', () => {
    const using = CONTRACTS.filter((c) => c.site.piece);
    expect(using.length).toBeGreaterThanOrEqual(8);
    expect(new Set(using.map((c) => c.site.piece)).size).toBe(SET_PIECES.length);
    for (const c of using) {
      const site = generateSite(c);
      const room = site.rooms.find((r) => r.piece === c.site.piece)!;
      expect(room, c.id).toBeDefined();
      expect(room.rank, c.id).toBe(Math.max(...site.rooms.map((r) => r.rank)));
      const piece = parseSetPiece(getSetPiece(c.site.piece!));
      const origin = { x: room.center.x - Math.floor(piece.width / 2), y: room.center.y - Math.floor(piece.height / 2) };
      // The stamp survived the corridors.
      piece.tiles.forEach((t, i) => {
        const p = { x: origin.x + (i % piece.width), y: origin.y + Math.floor(i / piece.width) };
        expect(getTile(site.map, p), `${c.id} ${p.x},${p.y}`).toBe(t);
      });
      const marks = piece.guards.map((g) => `${origin.x + g.x},${origin.y + g.y}`);
      let next = 0;
      c.groups.forEach((g, i) => {
        if (!g.piece) return;
        for (const m of site.groups[i]!.members) {
          expect(`${m.pos.x},${m.pos.y}`, `${c.id} ${getEnemy(m.template).name}`).toBe(marks[next++]);
        }
      });
      const objectiveMarks = piece.objectives.map((o) => `${origin.x + o.x},${origin.y + o.y}`);
      for (const o of c.objectives) {
        if (o.kind === 'hunt' || !o.piece) continue;
        const placed = site.objectives.find((x) => x.id === o.id)!;
        expect(objectiveMarks, c.id).toContain(`${placed.pos!.x},${placed.pos!.y}`);
      }
    }
  });
});
