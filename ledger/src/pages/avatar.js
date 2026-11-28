// The circle with a person's picture, or their initials when they have none: the pack's
// avatar knot. It sits at the top right of every page, for the person signed in, and opens
// their settings. Their picture is served only to them (/settings/picture).
import { html } from './html.js';
import { initialsOf } from './parts.js';

export function avatar(person, { big = false, now = false } = {}) {
  const cls = ['av', 'vc-av', big ? 'big' : '', now ? 'now' : ''].filter(Boolean).join(' ');
  // The address changes with the picture, so a new picture shows at once.
  return person.picture_key
    ? html`<span class="${cls}"><img src="/settings/picture?v=${person.picture_key.slice(-8)}" alt="" width="50" height="50"></span>`
    : html`<span class="${cls}">${initialsOf(person.first_name)}</span>`;
}
