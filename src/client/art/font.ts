/** A 3x5 pixel font for in-world floaters (damage numbers, MISS, CAPTURED...). */
import { canvas, cached, ctx2d } from './pixels';

const GLYPHS: Record<string, string> = {
  '0': '###|#.#|#.#|#.#|###', '1': '.#.|##.|.#.|.#.|###', '2': '###|..#|###|#..|###', '3': '###|..#|.##|..#|###',
  '4': '#.#|#.#|###|..#|..#', '5': '###|#..|###|..#|###', '6': '###|#..|###|#.#|###', '7': '###|..#|..#|.#.|.#.',
  '8': '###|#.#|###|#.#|###', '9': '###|#.#|###|..#|###',
  A: '.#.|#.#|###|#.#|#.#', B: '##.|#.#|##.|#.#|##.', C: '.##|#..|#..|#..|.##', D: '##.|#.#|#.#|#.#|##.',
  E: '###|#..|##.|#..|###', F: '###|#..|##.|#..|#..', G: '.##|#..|#.#|#.#|.##', H: '#.#|#.#|###|#.#|#.#',
  I: '###|.#.|.#.|.#.|###', J: '..#|..#|..#|#.#|.#.', K: '#.#|#.#|##.|#.#|#.#', L: '#..|#..|#..|#..|###',
  M: '#.#|###|###|#.#|#.#', N: '##.|#.#|#.#|#.#|#.#', O: '.#.|#.#|#.#|#.#|.#.', P: '##.|#.#|##.|#..|#..',
  Q: '.#.|#.#|#.#|##.|.##', R: '##.|#.#|##.|#.#|#.#', S: '.##|#..|.#.|..#|##.', T: '###|.#.|.#.|.#.|.#.',
  U: '#.#|#.#|#.#|#.#|###', V: '#.#|#.#|#.#|#.#|.#.', W: '#.#|#.#|###|###|#.#', X: '#.#|#.#|.#.|#.#|#.#',
  Y: '#.#|#.#|.#.|.#.|.#.', Z: '###|..#|.#.|#..|###',
  '+': '...|.#.|###|.#.|...', '-': '...|...|###|...|...', '!': '.#.|.#.|.#.|...|.#.', '?': '##.|..#|.#.|...|.#.',
  '%': '#.#|..#|.#.|#..|#.#', '.': '...|...|...|...|.#.', ':': '...|.#.|...|.#.|...', '/': '..#|..#|.#.|#..|#..',
  '(': '.#.|#..|#..|#..|.#.', ')': '.#.|..#|..#|..#|.#.', "'": '.#.|.#.|...|...|...', ' ': '...|...|...|...|...',
};

export const GLYPH_W = 3;
export const GLYPH_H = 5;
const ADVANCE = 4;

export function textWidth(text: string): number {
  return Math.max(0, text.length * ADVANCE - 1);
}

/** Text rendered once per colour into a canvas with a 1px dark outline. */
export function textSprite(text: string, color: string, outline = '#07090f'): HTMLCanvasElement {
  const t = text.toUpperCase();
  return cached(`text:${t}:${color}:${outline}`, () => {
    const c = canvas(textWidth(t) + 2, GLYPH_H + 2);
    const ctx = ctx2d(c);
    const paint = (fill: string, dx: number, dy: number) => {
      ctx.fillStyle = fill;
      [...t].forEach((ch, i) => {
        const rows = (GLYPHS[ch] ?? GLYPHS['?']!).split('|');
        rows.forEach((row, y) => {
          for (let x = 0; x < row.length; x++) if (row[x] === '#') ctx.fillRect(1 + i * ADVANCE + x + dx, 1 + y + dy, 1, 1);
        });
      });
    };
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) paint(outline, dx, dy);
    paint(color, 0, 0);
    return c;
  });
}
