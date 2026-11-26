// The alpha warning and the terms of service, and the one button that accepts them.
// Anyone can read this page; only a signed-in person sees the button.
import { alphaWarning, termsOfService, words } from '../commons.js';
import { html, say } from '../pages/html.js';
import { markdown } from '../pages/markdown.js';
import { page, redirect } from '../pages/layout.js';
import { form } from '../pages/form.js';
import { formatDate } from '../pages/format.js';
import { nowIso } from '../accounts/tokens.js';

const t = words('accounts');

function termsPage(ctx) {
  const alpha = alphaWarning();
  const p = ctx.person;
  let accept = '';
  if (p && p.terms_accepted_at) accept = html`<p>${say(t, 'terms_accepted_on', { date: formatDate(p.terms_accepted_at, ctx.env) })}</p>`;
  else if (p) accept = form({ action: '/terms', button: t('terms_button') });
  return page(ctx, {
    title: t('terms_title'),
    body: html`<p>${say(t, 'terms_intro')}</p>
      <section>
        <h2>${alpha.heading}</h2>
        <p>${alpha.short}</p>
        ${markdown(alpha.list)}
      </section>
      <section>${markdown(termsOfService(), { shift: 1 })}</section>
      ${accept}`,
  });
}

async function acceptTerms(ctx) {
  await ctx.db.prepare('UPDATE person SET terms_accepted_at = ? WHERE id = ? AND terms_accepted_at IS NULL')
    .bind(nowIso(), ctx.person.id).run();
  return redirect('/me');
}

export const routes = [
  { method: 'GET', path: '/terms', handler: termsPage },
  { method: 'POST', path: '/terms', handler: acceptTerms, signedIn: true },
];
