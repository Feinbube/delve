/** Dev-only art gallery (npm run dev, then open /gallery.html). Not part of the build. */
import { DISCIPLINES, ENEMIES, PROPS, SUMMONS } from '../core';
import { coverSprite, crewSprite, hostileSprite, propSprite } from './art/sprites';
import { spriteImg } from './art/pixels';

const root = document.getElementById('app')!;
const section = (title: string, items: [string, HTMLCanvasElement][], scale = 6) => {
  const h = document.createElement('h2');
  h.textContent = title;
  const row = document.createElement('div');
  row.className = 'row';
  for (const [label, sprite] of items) {
    const fig = document.createElement('figure');
    fig.append(spriteImg(sprite, scale));
    const cap = document.createElement('figcaption');
    cap.textContent = label;
    fig.append(cap);
    row.append(fig);
  }
  root.append(h, row);
};

section('Crew', DISCIPLINES.map((d) => [d, crewSprite(d)]));
for (const faction of ['scavengers', 'synthetics', 'xenos', 'cult', 'hollow'] as const) {
  section(faction, ENEMIES.filter((e) => e.faction === faction).map((e) => [e.id, hostileSprite(e.id)]));
}
section('Summons', SUMMONS.map((s) => [s.id, hostileSprite(s.id)]));
section('Props', PROPS.map((p) => [p.id, propSprite(p.id)]));
section('Cover', [0, 1, 2].map((i) => [`crate ${i}`, coverSprite(i)]));

const extra = (window as unknown as { galleryExtra?: (root: HTMLElement) => void }).galleryExtra;
extra?.(root);
