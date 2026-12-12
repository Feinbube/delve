/**
 * Faces for portraits, drawn on a 32x32 letter grid from a Look: a head (human, synthetic,
 * xeno, hooded or hollow), hair, eyewear, marks, a collar and gear. The grid and its
 * palette go through buildSprite like every other sprite (rim light, outline). Pure: no
 * canvas here, so tests can draw every face in the game.
 */

export type HeadKind = 'human' | 'synth' | 'xeno' | 'hooded' | 'hollow' | 'crystal';
export type Hair = 'crop' | 'buzz' | 'swept' | 'long' | 'bun' | 'ponytail' | 'mohawk' | 'afro' | 'braids' | 'bald';
export type Eyewear = 'goggles' | 'goggles-up' | 'visor' | 'monocle' | 'cyber' | 'glasses' | 'mask';
export type Facial = 'stubble' | 'beard' | 'mustache';
export type Mark = 'scar' | 'tattoo' | 'freckles' | 'sigil' | 'paint' | 'cracks';
export type Collar = 'jumpsuit' | 'high' | 'open' | 'armor' | 'robe' | 'coat';
export type Gear = 'headset' | 'earring' | 'crown' | 'antenna' | 'cap';

export interface Look {
  head: HeadKind;
  /** Skin, or plating / chitin / hood cloth for non-human heads. */
  skin: string;
  hair?: { style: Hair; color: string };
  /** Iris colour (or the glow of a visor slit). */
  eyes: string;
  /** Eyes that glow instead of showing whites. */
  glowEyes?: boolean;
  eyewear?: Eyewear;
  /** Lens colour for goggles, visors and monocles. */
  glass?: string;
  facial?: Facial;
  marks?: Mark[];
  /** Colour of scars, tattoos and paint. */
  markColor?: string;
  outfit: string;
  trim: string;
  collar: Collar;
  gear?: Gear[];
  /** Emissive accents: sigils, synth eyes, xeno eyes. */
  glow?: string;
  /** Background plate. */
  plate: string;
}

export const FACE = 32;

class Grid {
  readonly cells: string[][] = Array.from({ length: FACE }, () => Array<string>(FACE).fill('.'));
  set(x: number, y: number, c: string): void {
    if (x >= 0 && y >= 0 && x < FACE && y < FACE) this.cells[y]![x] = c;
  }
  get(x: number, y: number): string {
    return this.cells[y]?.[x] ?? '.';
  }
  row(y: number, x0: number, x1: number, c: string): void {
    for (let x = x0; x <= x1; x++) this.set(x, y, c);
  }
  rect(x0: number, y0: number, x1: number, y1: number, c: string): void {
    for (let y = y0; y <= y1; y++) this.row(y, x0, x1, c);
  }
  /** Only paint where something is already drawn (shading, marks on skin). */
  over(x: number, y: number, c: string, on: string): void {
    if (on.includes(this.get(x, y))) this.set(x, y, c);
  }
  rows(): string[] {
    return this.cells.map((r) => r.join(''));
  }
}

/** Multiply a hex colour (pure; same maths as pixels.shade). */
export function tint(hex: string, f: number): string {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6);
  const ch = (i: number) => Math.max(0, Math.min(255, Math.round(parseInt(full.slice(i, i + 2), 16) * f + (f > 1 ? 8 : 0))));
  return `#${[0, 2, 4].map((i) => ch(i).toString(16).padStart(2, '0')).join('')}`;
}

const HEAD_ROWS: [number, number, number][] = [
  [7, 12, 19],
  [8, 11, 20],
  ...Array.from({ length: 9 }, (_, i) => [9 + i, 10, 21] as [number, number, number]),
  [18, 11, 20],
  [19, 12, 19],
  [20, 13, 18],
];

function torso(g: Grid, look: Look): void {
  g.row(24, 8, 23, 'o');
  g.row(25, 6, 25, 'o');
  g.row(26, 4, 27, 'o');
  g.rect(3, 27, 28, 31, 'o');
  for (let y = 26; y <= 31; y++) g.set(y < 27 ? 26 : 27, y, 'O');
  g.row(31, 3, 28, 'O');
  switch (look.collar) {
    case 'jumpsuit':
      g.row(23, 12, 19, 't');
      g.row(24, 11, 20, 't');
      for (let y = 25; y <= 31; y++) g.set(15, y, 't');
      g.rect(20, 27, 22, 28, 't');
      break;
    case 'high':
      g.rect(12, 21, 19, 23, 'o');
      g.row(21, 12, 19, 't');
      g.set(19, 22, 'O');
      g.set(19, 23, 'O');
      break;
    case 'open':
      g.row(24, 13, 18, 's');
      g.row(25, 14, 17, 's');
      g.row(26, 15, 16, 's');
      for (const [x, y] of [[12, 24], [13, 25], [14, 26], [15, 27], [19, 24], [18, 25], [17, 26], [16, 27]] as const) g.set(x, y, 't');
      break;
    case 'armor':
      g.rect(3, 24, 9, 28, 't');
      g.rect(22, 24, 28, 28, 't');
      g.row(28, 3, 9, 'O');
      g.row(28, 22, 28, 'O');
      g.rect(12, 22, 19, 24, 'g');
      g.row(29, 11, 20, 't');
      break;
    case 'robe':
      g.rect(11, 21, 20, 24, 'o');
      g.row(21, 11, 20, 'O');
      for (let y = 24; y <= 31; y++) g.row(y, 15, 16, 't');
      g.set(8, 28, 'O');
      g.set(8, 29, 'O');
      g.set(23, 28, 'O');
      g.set(23, 29, 'O');
      break;
    case 'coat':
      for (let i = 0; i <= 7; i++) {
        g.set(13 - Math.floor(i / 2), 24 + i, 't');
        g.set(18 + Math.floor(i / 2), 24 + i, 't');
      }
      for (let y = 24; y <= 31; y++) g.row(y, 14 - Math.floor((y - 24) / 2), 17 + Math.floor((y - 24) / 2), 'O');
      for (let y = 24; y <= 31; y++) g.row(y, 15, 16, 'k');
      break;
  }
}

function humanHead(g: Grid, look: Look): void {
  // Neck.
  g.rect(13, 21, 18, 23, 's');
  g.row(21, 13, 18, 'S');
  g.set(18, 22, 'S');
  // Head.
  for (const [y, x0, x1] of HEAD_ROWS) {
    g.row(y, x0, x1, 's');
    if (y >= 9) g.set(x1, y, 'S');
  }
  g.row(20, 13, 18, 'S');
  for (const y of [12, 13, 14]) {
    g.set(9, y, 'S');
    g.set(22, y, 'S');
  }
  // Eyes, brows, nose, mouth.
  if (look.glowEyes) {
    g.row(13, 12, 13, 'G');
    g.row(13, 18, 19, 'G');
  } else {
    g.set(12, 13, 'e');
    g.set(13, 13, 'i');
    g.set(18, 13, 'i');
    g.set(19, 13, 'e');
  }
  const brow = look.hair && look.hair.style !== 'bald' ? 'H' : 'k';
  g.row(11, 12, 14, brow);
  g.row(11, 17, 19, brow);
  g.set(16, 14, 'S');
  g.set(16, 15, 'S');
  g.set(15, 16, 'S');
  g.row(18, 14, 17, 'm');
}

function hairBack(g: Grid, look: Look): void {
  const hair = look.hair;
  if (!hair) return;
  if (hair.style === 'afro') {
    for (let y = 2; y <= 14; y++) {
      const half = Math.round(Math.sqrt(Math.max(0, 1 - ((y - 8) / 7) ** 2)) * 10);
      g.row(y, 16 - half, 15 + half, 'h');
    }
  }
  if (hair.style === 'long') {
    g.rect(8, 9, 9, 25, 'h');
    g.rect(22, 9, 23, 25, 'H');
    g.row(26, 7, 9, 'h');
    g.row(26, 22, 24, 'H');
  }
  if (hair.style === 'ponytail') g.rect(22, 8, 23, 21, 'H');
  if (hair.style === 'braids') {
    for (let y = 11; y <= 25; y++) {
      g.set(9, y, y % 2 ? 'h' : 'H');
      g.set(22, y, y % 2 ? 'H' : 'h');
    }
  }
}

function hairFront(g: Grid, look: Look): void {
  const hair = look.hair;
  if (!hair || hair.style === 'bald') return;
  const cap = () => {
    g.row(5, 12, 19, 'h');
    g.row(6, 11, 20, 'h');
    g.row(7, 10, 21, 'h');
    g.row(8, 10, 21, 'h');
    g.row(9, 10, 11, 'H');
    g.row(9, 20, 21, 'H');
    g.set(10, 10, 'H');
    g.set(21, 10, 'H');
    g.row(8, 18, 21, 'H');
  };
  switch (hair.style) {
    case 'buzz':
      g.row(6, 12, 19, 'H');
      g.row(7, 11, 20, 'H');
      g.row(8, 10, 21, 'H');
      for (let x = 11; x <= 20; x += 2) g.set(x, 7, 'h');
      break;
    case 'crop':
    case 'ponytail':
    case 'braids':
      cap();
      break;
    case 'swept':
      cap();
      g.row(9, 10, 16, 'h');
      g.row(10, 10, 13, 'h');
      g.set(10, 11, 'h');
      break;
    case 'long':
      cap();
      g.row(9, 12, 14, 'h');
      g.rect(10, 9, 10, 14, 'h');
      g.rect(21, 9, 21, 14, 'H');
      break;
    case 'bun':
      cap();
      g.row(2, 14, 17, 'h');
      g.row(3, 13, 18, 'h');
      g.row(4, 14, 17, 'H');
      break;
    case 'mohawk':
      g.rect(14, 1, 17, 8, 'h');
      g.rect(16, 1, 17, 8, 'H');
      g.row(7, 11, 13, 'H');
      g.row(7, 18, 20, 'H');
      g.row(8, 10, 13, 'H');
      g.row(8, 18, 21, 'H');
      break;
    case 'afro':
      g.row(7, 11, 20, 'h');
      g.row(8, 10, 21, 'h');
      g.row(9, 10, 12, 'H');
      g.row(9, 19, 21, 'H');
      break;
  }
}

function facial(g: Grid, look: Look): void {
  switch (look.facial) {
    case 'stubble':
      for (let y = 17; y <= 20; y++) for (let x = 11; x <= 20; x++) if ((x + y) % 2 === 0) g.over(x, y, 'S', 's');
      break;
    case 'beard':
      g.row(16, 10, 11, 'h');
      g.row(16, 20, 21, 'h');
      g.rect(11, 17, 20, 19, 'h');
      g.row(20, 12, 19, 'h');
      g.row(21, 13, 18, 'H');
      g.row(17, 13, 18, 'H');
      g.row(18, 14, 17, 'm');
      break;
    case 'mustache':
      g.row(17, 13, 18, 'h');
      break;
  }
}

function marks(g: Grid, look: Look): void {
  for (const m of look.marks ?? []) {
    switch (m) {
      case 'scar':
        for (const [x, y] of [[11, 10], [12, 11], [12, 12], [12, 14], [11, 15], [11, 16]] as const) g.set(x, y, 'x');
        break;
      case 'tattoo':
        for (const [x, y] of [[19, 15], [20, 15], [19, 16], [20, 17]] as const) g.set(x, y, 'x');
        break;
      case 'freckles':
        for (const [x, y] of [[12, 15], [14, 15], [18, 15], [19, 16], [13, 16], [20, 15]] as const) g.over(x, y, 'S', 's');
        break;
      case 'sigil':
        g.set(15, 9, 'G');
        g.set(16, 9, 'G');
        g.set(15, 10, 'x');
        g.set(16, 10, 'x');
        break;
      case 'paint':
        for (let x = 10; x <= 21; x++) for (const y of [12, 14]) g.over(x, y, 'x', 'sS');
        break;
      case 'cracks':
        for (const [x, y] of [[11, 16], [12, 17], [12, 18], [13, 19], [20, 8], [19, 9], [19, 10], [20, 11]] as const) g.set(x, y, 'G');
        break;
    }
  }
}

function eyewear(g: Grid, look: Look): void {
  switch (look.eyewear) {
    case 'goggles':
      g.row(11, 11, 14, 'g');
      g.row(11, 17, 20, 'g');
      g.row(15, 11, 14, 'g');
      g.row(15, 17, 20, 'g');
      g.rect(11, 12, 14, 14, 'v');
      g.rect(17, 12, 20, 14, 'v');
      g.row(13, 15, 16, 'g');
      g.set(12, 12, 'w');
      g.set(18, 12, 'w');
      for (const x of [9, 10, 21, 22]) g.set(x, 13, 'k');
      break;
    case 'goggles-up':
      g.row(6, 10, 21, 'k');
      g.rect(11, 7, 14, 9, 'g');
      g.rect(17, 7, 20, 9, 'g');
      g.row(8, 12, 13, 'v');
      g.row(8, 18, 19, 'v');
      g.set(12, 8, 'w');
      break;
    case 'visor':
      g.row(11, 10, 21, 'g');
      g.row(15, 10, 21, 'g');
      g.rect(10, 12, 21, 14, 'v');
      g.row(12, 12, 14, 'w');
      break;
    case 'monocle':
      g.row(12, 17, 20, 'g');
      g.row(14, 17, 20, 'g');
      g.set(17, 13, 'g');
      g.set(20, 13, 'g');
      g.set(18, 13, 'v');
      g.set(19, 13, 'v');
      g.rect(21, 14, 21, 17, 'g');
      break;
    case 'cyber':
      g.rect(17, 11, 21, 15, 'g');
      g.row(13, 18, 19, 'G');
      g.set(21, 12, 'k');
      g.set(21, 14, 'k');
      break;
    case 'glasses':
      g.row(12, 11, 14, 'k');
      g.row(12, 17, 20, 'k');
      g.row(14, 11, 14, 'k');
      g.row(14, 17, 20, 'k');
      for (const x of [11, 14, 17, 20]) g.set(x, 13, 'k');
      g.row(12, 15, 16, 'k');
      break;
    case 'mask':
      g.rect(11, 16, 20, 20, 'g');
      for (const y of [17, 19]) for (let x = 13; x <= 18; x += 2) g.set(x, y, 'k');
      g.set(10, 16, 'k');
      g.set(21, 16, 'k');
      break;
  }
}

function gear(g: Grid, look: Look): void {
  for (const item of look.gear ?? []) {
    switch (item) {
      case 'headset':
        g.row(5, 12, 19, 'g');
        g.set(11, 6, 'g');
        g.set(20, 6, 'g');
        g.rect(8, 11, 9, 15, 'g');
        g.set(8, 13, 'G');
        g.row(17, 10, 12, 'k');
        g.set(13, 17, 'g');
        break;
      case 'earring':
        g.set(22, 15, 'g');
        break;
      case 'crown':
        g.row(5, 11, 20, 'g');
        g.row(4, 11, 20, 'g');
        for (const x of [11, 14, 17, 20]) {
          g.set(x, 3, 'g');
          g.set(x, 2, 'g');
        }
        g.row(4, 15, 16, 'G');
        break;
      case 'antenna':
        g.rect(20, 1, 20, 4, 'g');
        g.set(20, 0, 'G');
        g.set(20, 1, 'G');
        break;
      case 'cap':
        g.row(5, 12, 19, 't');
        g.row(6, 11, 20, 't');
        g.row(7, 10, 21, 't');
        g.row(8, 9, 22, 'O');
        g.set(15, 6, 'g');
        g.set(16, 6, 'g');
        break;
    }
  }
}

function synthHead(g: Grid, look: Look): void {
  g.rect(12, 21, 19, 23, 'k');
  g.rect(13, 21, 13, 23, 'g');
  g.rect(18, 21, 18, 23, 'g');
  g.rect(9, 5, 22, 20, 's');
  for (const [x, y] of [[9, 5], [22, 5], [9, 20], [22, 20]] as const) g.set(x, y, '.');
  g.rect(21, 6, 22, 19, 'S');
  g.row(5, 10, 21, 'g');
  g.rect(15, 5, 16, 9, 't');
  g.row(10, 10, 20, 'S');
  g.rect(10, 11, 21, 14, 'v');
  const wide = (look.eyes.charCodeAt(1) ?? 0) % 2 === 0;
  if (wide) g.row(12, 12, 19, 'G');
  else {
    g.row(12, 12, 13, 'G');
    g.row(12, 18, 19, 'G');
  }
  g.row(13, 11, 20, 'v');
  for (const y of [16, 18]) g.row(y, 12, 19, 'k');
  for (const y of [17, 19]) g.row(y, 12, 19, 'g');
  g.rect(8, 11, 8, 14, 'g');
  g.rect(23, 11, 23, 14, 'g');
}

function xenoHead(g: Grid): void {
  g.rect(12, 21, 19, 23, 'O');
  g.row(22, 12, 19, 'k');
  for (let y = 3; y <= 18; y++) {
    const half = Math.round(Math.sqrt(Math.max(0, 1 - ((y - 10) / 8.5) ** 2)) * 7.5);
    g.row(y, 16 - half, 15 + half, 's');
  }
  // A crest sweeping back.
  for (let i = 0; i < 6; i++) g.row(1 + i, 17 + i, 20 + i, i % 2 ? 'S' : 'c');
  for (let y = 4; y <= 9; y++) g.set(14 + Math.floor((y - 4) / 2), y, 'c');
  for (let y = 6; y <= 16; y++) g.set(21, y, 'S');
  for (const [x, y] of [[12, 11], [13, 11], [18, 11], [19, 11], [13, 13], [18, 13]] as const) g.set(x, y, 'G');
  // Mandibles.
  g.rect(13, 16, 18, 19, 'k');
  for (let i = 0; i < 6; i++) {
    g.set(10 + Math.floor(i / 2), 16 + i, 'O');
    g.set(11 + Math.floor(i / 2), 16 + i, 'c');
    g.set(21 - Math.floor(i / 2), 16 + i, 'O');
    g.set(20 - Math.floor(i / 2), 16 + i, 'c');
  }
}

function hoodedHead(g: Grid): void {
  g.row(3, 12, 19, 'o');
  g.row(4, 10, 21, 'o');
  g.row(5, 9, 22, 'o');
  g.rect(8, 6, 23, 22, 'o');
  g.rect(7, 23, 24, 24, 'o');
  g.rect(21, 6, 23, 24, 'O');
  g.row(8, 12, 19, 'K');
  g.rect(11, 9, 20, 20, 'K');
  g.row(21, 12, 19, 'K');
  g.rect(12, 16, 19, 20, 's');
  g.row(20, 13, 18, 'S');
  g.set(19, 17, 'S');
  g.set(19, 18, 'S');
  g.row(18, 14, 17, 'm');
  g.row(13, 12, 13, 'G');
  g.row(13, 18, 19, 'G');
  for (let y = 9; y <= 20; y++) {
    g.set(10, y, 't');
    g.set(21, y, 't');
  }
  g.row(8, 11, 20, 't');
  g.rect(15, 5, 16, 6, 't');
}

function crystalHead(g: Grid, look: Look): void {
  // A faceted prism on a glowing stalk: no face, just a core that looks back.
  g.rect(14, 20, 17, 23, 'S');
  g.rect(15, 20, 16, 23, 'c');
  for (let y = 2; y <= 20; y++) {
    const half = y <= 9 ? Math.round(((y - 2) / 7) * 8) : Math.round(((20 - y) / 11) * 8);
    if (half > 0) g.row(y, 16 - half, 15 + half, 's');
  }
  // Facets: a lit left face, a shaded right face, bright ridges.
  for (let y = 3; y <= 19; y++) {
    for (let x = 16; x <= 24; x++) g.over(x, y, 'S', 's');
    g.over(16, y, 'c', 'sS');
  }
  for (let i = 0; i < 7; i++) {
    g.over(9 + i, 9 - i, 'c', 'sS');
    g.over(9 + i, 9 + i, 'c', 'sS');
  }
  // Shards jutting from the crown.
  const tall = (look.eyes.charCodeAt(2) ?? 0) % 2 === 0;
  for (let i = 0; i < (tall ? 5 : 3); i++) {
    g.set(11 - Math.floor(i / 2), 6 - i, 'c');
    g.set(21 + Math.floor(i / 2), 7 - i, 'S');
  }
  // The core: a ring of glow around a white heart.
  g.rect(13, 10, 18, 13, 'G');
  g.row(9, 14, 17, 'G');
  g.row(14, 14, 17, 'G');
  g.rect(15, 11, 16, 12, 'w');
  if (look.marks?.includes('cracks')) for (let i = 0; i < 5; i++) g.over(19 + Math.floor(i / 2), 14 + i, 'K', 'sS');
}

/** Draw a face: rows of palette letters plus the palette. */
export function drawFace(look: Look): { rows: string[]; palette: Record<string, string> } {
  const g = new Grid();
  hairBack(g, look);
  torso(g, look);
  switch (look.head) {
    case 'human':
    case 'hollow':
      humanHead(g, look);
      break;
    case 'synth':
      synthHead(g, look);
      break;
    case 'xeno':
      xenoHead(g);
      break;
    case 'hooded':
      hoodedHead(g);
      break;
    case 'crystal':
      crystalHead(g, look);
      break;
  }
  if (look.head === 'human' || look.head === 'hollow') {
    facial(g, look);
    hairFront(g, look);
    marks(g, look);
    eyewear(g, look);
  } else if (look.head === 'hooded') marks(g, { ...look, marks: (look.marks ?? []).filter((m) => m === 'sigil') });
  gear(g, look);
  const skin = look.skin;
  const hair = look.hair?.color ?? '#20160f';
  const palette: Record<string, string> = {
    s: skin,
    S: tint(skin, look.head === 'human' || look.head === 'hollow' ? 0.8 : 0.68),
    c: tint(skin, 1.35),
    h: hair,
    H: tint(hair, 0.7),
    e: '#f2f4f8',
    i: look.eyes,
    k: '#121318',
    K: '#07070c',
    m: tint(skin, look.head === 'hollow' ? 0.6 : 0.62),
    o: look.outfit,
    O: tint(look.outfit, 0.72),
    t: look.trim,
    g: look.head === 'synth' || look.head === 'crystal' ? tint(skin, 1.25) : '#c9d3e0',
    v: look.glass ?? '#2a4a6a',
    w: '#ffffff',
    x: look.markColor ?? '#c26a6a',
    G: look.glow ?? look.eyes,
  };
  if (look.gear?.includes('crown')) palette['g'] = '#e0b030';
  return { rows: g.rows(), palette };
}
