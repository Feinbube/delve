/** Dev-only art gallery (npm run dev, then open /gallery.html). Not part of the build. */
import { applySetting, CREW, DISCIPLINES, ENEMIES, PROPS, SUMMONS } from '../core';
import { coverSprite, crewFrame, crewSprite, hostileSprite, POSES, propSprite, unitFrame } from './art/sprites';
import { spriteImg } from './art/pixels';

// /gallery.html?fantasy shows the fantasy dress.
if (location.search.includes('fantasy')) applySetting('fantasy');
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
for (const faction of ['scavengers', 'synthetics', 'xenos', 'cult', 'hollow', 'ironmark', 'lattice'] as const) {
  section(faction, ENEMIES.filter((e) => e.faction === faction).map((e) => [e.id, hostileSprite(e.id)]));
}
section('Summons', SUMMONS.map((s) => [s.id, hostileSprite(s.id)]));
section('Props', PROPS.map((p) => [p.id, propSprite(p.id)]));
section('Cover', [0, 1, 2].map((i) => [`crate ${i}`, coverSprite(i)]));
// Animation frames (M4).
for (const d of ['vanguard', 'medic'] as const) section(`Poses: ${d}`, POSES.map((p) => [p, crewFrame(d, p)]));
for (const id of ['scav_thug', 'bastion_frame', 'broodling', 'hollow_king']) {
  const e = ENEMIES.find((x) => x.id === id);
  if (e) section(`Poses: ${id}`, POSES.map((p) => [p, unitFrame({ faction: 'hostile', sourceId: id, glyph: e.glyph }, p)]));
}

const extra = (window as unknown as { galleryExtra?: (root: HTMLElement) => void }).galleryExtra;
extra?.(root);

// Portraits (M4).
import('./art/portraits').then(({ crewPortrait, templatePortrait, speakerPortrait }) =>
  import('./art/looks').then(({ NAMED_HOSTILES }) => {
    section('Crew portraits', CREW.map((c) => [c.id, crewPortrait(c.id)]), 4);
    section('Named', [...Object.keys(NAMED_HOSTILES), 'Magpie ops', 'Dock Authority', 'Free Clinic Ceres', 'Belt Militia', 'Quarantine Office', 'Consortium Salvage Court', 'Dockmaster Petrov', 'Lane Authority', 'Hydroponics Guild', 'Station Medical', 'Kessler Penal Colony', 'Orbital Survey', 'Mining Consortium', 'Free Traders', 'Salvage Guild', 'A rival salvage crew', 'Ilse', 'Moll', 'Stranger Danger'].map((n) => [n, speakerPortrait(n)]), 3);
    section('Hostile portraits', [...ENEMIES.map((e) => e.id), ...SUMMONS.map((s) => s.id)].map((id) => [id, templatePortrait(id)]), 3);
  }),
);
