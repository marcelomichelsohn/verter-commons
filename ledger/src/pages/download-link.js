// The link to download your own agreements, shown on your page and on your list of
// agreements (the file itself: src/routes/download.js).
import { words } from '../commons.js';
import { html, say } from './html.js';

export const downloadLink = () => {
  const t = words('download');
  return html`<p><a href="/me/agreements.json" download>${say(t, 'link')}</a> <small>${say(t, 'link_note')}</small></p>`;
};
