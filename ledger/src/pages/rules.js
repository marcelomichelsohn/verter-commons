// Rules as people read them: a rule's text without the parts meant for the system (a
// field's key and kind, a default's hint), and its date with the month by name, since
// 05/11/2026 reads as May 11 in some countries. Built from the parsed rules in
// src/commons.js, never by rewriting the file's text.
import { ruleFileBlocks, words } from '../commons.js';
import { html, raw } from './html.js';
import { markdown } from './markdown.js';
import { formatDate } from './format.js';

const common = words('common');

// A rule's text keeps its bold and code marks, without the paragraph around it.
const inlineMarkdown = (text) => raw(String(markdown(text)).replace(/^<p>|<\/p>$/g, ''));

// One rule: its text, then the day it came into force in a muted span.
export const ruleText = (rule) => html`${inlineMarkdown(rule.shown)}
  <span class="muted">${common('rule_in_force_since', { date: formatDate(rule.date) })}</span>`;

// A whole rules file: its headings and explanations as markdown, its rules through
// ruleText, rules that sit in a list kept together in one list.
//   shift  how many levels to push the file's headings down
export function ruleFile(file, { shift = 0 } = {}) {
  const out = [];
  let list = null; // { tag, items }
  const flush = () => {
    if (list) out.push(raw(`<${list.tag}>${list.items.map((i) => `<li>${i}</li>`).join('')}</${list.tag}>`));
    list = null;
  };
  for (const block of ruleFileBlocks(file)) {
    if ('md' in block) { flush(); out.push(markdown(block.md, { shift })); continue; }
    const { rule } = block;
    if (!rule.list) { flush(); out.push(html`<p>${ruleText(rule)}</p>`); continue; }
    if (list && list.tag !== rule.list) flush();
    if (!list) list = { tag: rule.list, items: [] };
    list.items.push(String(ruleText(rule)));
  }
  flush();
  return out;
}
