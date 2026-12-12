/**
 * Portraits: a face from faces.ts on a lit background plate, 32x32, cached by key. Busts for
 * the crew screen, comms and parley; a tighter head crop for cards and the combat bar.
 */
import { currentSetting, type CrewId } from '../../core';
import { drawFace, FACE, tint, type Look } from './faces';
import { crewLook, crewLookKey, lookForSpeaker, lookForTemplate, NAMED_HOSTILES } from './looks';
import { buildSprite, cached, canvas, ctx2d, spriteImg } from './pixels';

function mix(a: string, b: string, t: number): string {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const c = [0, 1, 2].map((i) => Math.round(p(a, i) * (1 - t) + p(b, i) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** The fantasy setting dresses the same faces for a candlelit world: no visors or headsets. */
function fantasyLook(look: Look): Look {
  const out: Look = { ...look, plate: mix(look.plate, '#6a4020', 0.65) };
  if (out.eyewear === 'visor') out.eyewear = undefined;
  if (out.eyewear === 'cyber') out.eyewear = 'monocle';
  if (out.collar === 'jumpsuit') out.collar = 'coat';
  out.gear = look.gear?.filter((g) => g !== 'antenna').map((g) => (g === 'headset' ? 'earring' : g));
  if (out.glass) out.glass = '#ffcf6a';
  if (look.head === 'synth') {
    out.skin = '#9a6a3a';
    out.glow = '#ffb347';
    out.eyes = '#ffb347';
  }
  if (look.head === 'hollow') {
    out.glow = '#7affc8';
    out.eyes = '#7affc8';
  }
  return out;
}

function render(original: Look): HTMLCanvasElement {
  const fantasy = currentSetting() === 'fantasy';
  const look = fantasy ? fantasyLook(original) : original;
  const c = canvas(FACE, FACE);
  const ctx = ctx2d(c);
  // Plate: a dark gradient in the plate colour, a soft halo behind the head, scanlines.
  const grad = ctx.createLinearGradient(0, 0, 0, FACE);
  grad.addColorStop(0, tint(look.plate, 0.9));
  grad.addColorStop(1, tint(look.plate, 0.3));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FACE, FACE);
  const halo = ctx.createRadialGradient(16, 13, 2, 16, 13, 15);
  halo.addColorStop(0, look.head === 'hollow' ? (fantasy ? 'rgba(140,255,200,0.4)' : 'rgba(192,180,255,0.45)') : fantasy ? 'rgba(255,200,120,0.28)' : 'rgba(255,255,255,0.18)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, FACE, FACE);
  if (!fantasy) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let y = 1; y < FACE; y += 2) ctx.fillRect(0, y, FACE, 1);
  }
  const { rows, palette } = drawFace(look);
  // buildSprite pads by one pixel for the outline: draw it shifted so the bust is cut by the frame.
  ctx.drawImage(buildSprite(rows, palette), -1, -1);
  return c;
}

/** The head-and-shoulders crop used on small cards (24x24). */
function crop(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = canvas(24, 24);
  ctx2d(c).drawImage(src, 4, 1, 24, 24, 0, 0, 24, 24);
  return c;
}

export function lookPortrait(look: Look, key: string): HTMLCanvasElement {
  return cached(`portrait:${key}`, () => render(look));
}

export function crewPortrait(id: CrewId): HTMLCanvasElement {
  return lookPortrait(crewLook(id) ?? lookForTemplate('scav_rat', id), `crew:${crewLookKey(id)}`);
}

export function templatePortrait(templateId: string, name?: string): HTMLCanvasElement {
  return lookPortrait(lookForTemplate(templateId, name ?? templateId), `tpl:${templateId}:${name ?? ''}`);
}

export function speakerPortrait(speaker: string, crewId?: CrewId): HTMLCanvasElement {
  const found = lookForSpeaker(speaker, crewId);
  return found.kind === 'crew' ? crewPortrait(found.crewId) : lookPortrait(found.look, found.key);
}

const crops = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();

/** A portrait as an <img>: the bust, or the head crop for tight spots. */
export function portraitImg(src: HTMLCanvasElement, factor: number, head = false, className = 'px face'): HTMLImageElement {
  let img = src;
  if (head) {
    img = crops.get(src) ?? crop(src);
    crops.set(src, img);
  }
  return spriteImg(img, factor, className);
}

/** Portrait for any combat unit: crew by their id, everyone else by template. */
export function unitPortrait(u: { faction: string; sourceId: string; name?: string }): HTMLCanvasElement {
  if (u.faction === 'crew' && crewLook(u.sourceId as CrewId)) return crewPortrait(u.sourceId as CrewId);
  return templatePortrait(u.sourceId, u.name && NAMED_HOSTILES[u.name] ? u.name : undefined);
}
