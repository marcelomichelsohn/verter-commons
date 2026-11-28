// Must-never 6: a made-up person is never shown as real. Every page says, at the top,
// that names are made up unless stated differently (Marcelo, 28/11: the "made up" tag on
// each name made the pages hard to read).
import { GuardError } from './guard-error.js';

const RULE = 'must-never 6';

// The sentence commons/alpha-warning.md puts at the top of every page; a test keeps them equal.
export const MADE_UP_NOTICE = 'Names on this website are made up unless stated differently.';

export const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// The one way pages print a person's name: first name only.
export const personName = (person) => escapeHtml(person.first_name);

// The same for plain text (the download of your agreements, emails).
export const personNameText = (person) => String(person.first_name);

// Throws if a page doesn't carry the notice.
export function assertMadeUpNotice(html) {
  if (!String(html).includes(escapeHtml(MADE_UP_NOTICE))) {
    throw new GuardError(RULE, 'a page is shown without the notice that names are made up');
  }
}
