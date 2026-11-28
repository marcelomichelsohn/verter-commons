// The alpha warning and the terms of service, and the one button that accepts them.
// Anyone can read this page; only a signed-in person sees the button.
import { alphaWarning, termsOfService, words } from '../commons.js';
import { html, say } from '../pages/html.js';
import { markdown } from '../pages/markdown.js';
import { alert } from '../pages/parts.js';
import { plateOf } from '../pages/people-parts.js';
import { page, redirect } from '../pages/layout.js';
import { form } from '../pages/form.js';
import { formatDate } from '../pages/format.js';
import { nowIso } from '../accounts/tokens.js';
import { termsVersion } from '../accounts/terms-version.js';
import { acceptedCurrentTerms } from '../guards/index.js';

const t = words('accounts');

async function termsPage(ctx) {
  const alpha = alphaWarning();
  const p = ctx.person;
  const current = p && acceptedCurrentTerms(p, await termsVersion());
  // Accepted before, but the terms changed since.
  const changed = p && !current && p.terms_accepted_at;
  let accept = '';
  if (current) accept = plateOf(null, html`<p><span class="vc-tag done">${say(t, 'terms_accepted_on', { date: formatDate(p.terms_accepted_at, ctx.env) })}</span></p>`, { attrs: html` data-plate="accept"` });
  else if (p) accept = plateOf(null, form({ action: '/terms', button: t('terms_button') }), { tone: 'mint', attrs: html` data-plate="accept"` });
  return page(ctx, {
    title: t('terms_title'),
    body: html`${changed ? alert('warning', say(t, 'terms_changed_title'), say(t, 'terms_changed', {
      date: formatDate(p.terms_accepted_at, ctx.env),
    })) : ''}<p>${say(t, 'terms_intro')}</p>
      <div class="vc-terms-alpha" id="alpha">${alert('warning', alpha.heading, alpha.short, markdown(alpha.list))}</div>
      <section>${markdown(termsOfService(), { shift: 1 })}</section>
      ${accept}`,
  });
}

// Stores the version accepted; terms_accepted_at is the moment of the latest acceptance.
// Pressing the button again on the same version changes nothing.
async function acceptTerms(ctx) {
  const version = await termsVersion();
  await ctx.db.prepare('UPDATE person SET terms_accepted_at = ?, terms_version = ? WHERE id = ? AND terms_version IS NOT ?')
    .bind(nowIso(), version, ctx.person.id, version).run();
  return redirect('/me');
}

export const routes = [
  { method: 'GET', path: '/terms', handler: termsPage },
  { method: 'POST', path: '/terms', handler: acceptTerms, signedIn: true },
];
