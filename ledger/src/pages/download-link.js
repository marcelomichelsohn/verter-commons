// The link to download your own agreements, shown on your page and on your list of
// agreements (the file itself: src/routes/download.js).
import { words } from '../commons.js';
import { html, raw, say } from './html.js';

const HREF = '/me/agreements.json';

export const downloadLink = () => {
  const t = words('download');
  return html`<p><a href="${HREF}" download>${say(t, 'link')}</a> <small>${say(t, 'link_note')}</small></p>`;
};

// The same link drawn as the pack's block (bark: a page's other step), and its one-line
// note, for a plate that holds them (your page).
export const downloadButton = () => html`<a class="k b bark sm" href="${HREF}" download>${raw('<span class="kn" aria-hidden="true"></span>')}<span class="w">${say(words('download'), 'link')}</span></a>`;
export const downloadNote = () => say(words('download'), 'link_note');
