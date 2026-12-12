/**
 * Fantasy wording for the interface. The content tables are converted in the core
 * (applySetting); this converts the interface's own words (labels, buttons, tooltips,
 * log lines) as they reach the page, with the same glossary. In the sci-fi setting it does
 * nothing. The glossary is idempotent, so text that was already converted is left alone.
 */
import { currentSetting, settingText } from '../core';

const ATTRS = ['title', 'aria-label', 'placeholder'];

function convertNode(node: Node): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.nodeValue ?? '';
    const next = settingText(text);
    if (next !== text) node.nodeValue = next;
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const el = node as Element;
  // What the player types (names) is theirs.
  // data-keep-words: text that must read the same in every setting (the setting picker).
  if (el.hasAttribute('data-keep-words')) return;
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
  for (const attr of ATTRS) {
    const value = el.getAttribute(attr);
    if (value) {
      const next = settingText(value);
      if (next !== value) el.setAttribute(attr, next);
    }
  }
  for (const child of Array.from(el.childNodes)) convertNode(child);
}

/** Convert everything under `root` now and whenever it changes. */
export function installSettingText(root: HTMLElement): void {
  const run = (nodes: Iterable<Node>) => {
    if (currentSetting() === 'scifi') return;
    for (const n of nodes) convertNode(n);
  };
  new MutationObserver((records) => {
    if (currentSetting() === 'scifi') return;
    for (const r of records) {
      if (r.type === 'childList') run(r.addedNodes);
      else run([r.target]);
    }
  }).observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  run([root]);
}
