// Two small parts the people pages share (your page, signing in, invitations, providers,
// contributing, the terms); style/pages-people.css places them.
import { html } from './html.js';
import { group } from './parts.js';

// The pack's grouped plate, marked as a people page's so its placement stays on these pages.
//   plateOf(title, body, { tone, attrs })
export const plateOf = (title, body, { tone = '', attrs = '' } = {}) => group(title, body, { tone, attrs: html` data-p${attrs}` });

// The pack's sign-in block: a short lead, the form on a plate, what to know under it.
export const signBlock = (lead, formHtml, after = '') => html`<div class="vc-sign">
    ${lead ? html`<p class="vc-lead">${lead}</p>` : ''}
    ${plateOf(null, formHtml)}
    ${after}</div>`;
