// Must-never 6: a made-up person is never shown as real.
import { GuardError } from './guard-error.js';

const RULE = 'must-never 6';

// The label is the word commons/rules/never-happens.md uses; a test keeps them equal.
export const MADE_UP_LABEL = 'made up';
const LABEL_HTML = `<span class="made-up-label">${MADE_UP_LABEL}</span>`;

export const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// The one way pages print a person's name: first name only, with the label when the
// person is made up.
export function personName(person) {
  const name = escapeHtml(person.first_name);
  return person.made_up === 1 || person.made_up === true ? `${name} ${LABEL_HTML}` : name;
}

// The same for plain text (the download of your agreements): "Plimby (made up)".
export function personNameText(person) {
  const name = String(person.first_name);
  return person.made_up === 1 || person.made_up === true ? `${name} (${MADE_UP_LABEL})` : name;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Throws if the HTML shows any of these made-up names without the label right after it.
export function assertMadeUpLabelled(html, madeUpNames) {
  for (const raw of madeUpNames) {
    const name = escapeRe(escapeHtml(raw));
    const any = new RegExp(`(^|[^\\p{L}])${name}(?![\\p{L}])`, 'gu');
    const labelled = new RegExp(`^\\s*${escapeRe(LABEL_HTML)}`);
    for (const m of html.matchAll(any)) {
      const after = html.slice(m.index + m[0].length);
      if (!labelled.test(after)) throw new GuardError(RULE, 'a made-up person is shown without the made-up label');
    }
  }
}
