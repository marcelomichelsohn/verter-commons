// Signing up (providers only), signing in by a link, signing out, and your own page.
// Clients and marketplace people join only by invitation (src/routes/invitations.js).
import { words } from '../commons.js';
import { html, say, name } from '../pages/html.js';
import { button, linkButton, alert } from '../pages/parts.js';
import { plateOf, signBlock } from '../pages/people-parts.js';
import { fig } from '../agreements/page.js';
import { page, redirect } from '../pages/layout.js';
import { field, form, hidden, readForm } from '../pages/form.js';
import { formatDate, formatMoney } from '../pages/format.js';
import {
  normalizeEmail, looksLikeEmail, findByEmail, findById, createPerson, applyAdminFlag, addRole,
} from '../accounts/people.js';
import { startSession, endSession } from '../accounts/sessions.js';
import {
  SIGN_IN_MINUTES, howLinksGo, deliverLink, issueSignInLink, signInLinkIsValid, useSignInLink, tooManyRecentLinks,
} from '../accounts/links.js';
import { MailError } from '../mail.js';
import { downloadButton, downloadNote } from '../pages/download-link.js';
import { twoPercentFor } from './contribute.js';
import { termsVersion } from '../accounts/terms-version.js';
import { acceptedCurrentTerms } from '../guards/index.js';

const t = words('accounts');


// The page shown when a link can't be sent: email not set up, or the service refused.
export function linkProblemPage(ctx, title, problem) {
  const key = problem === 'not set up' ? 'mail_not_set_up' : 'mail_failed';
  return page(ctx, { title, body: html`<p class="error" role="alert">${say(t, key)}</p>`, status: 503 });
}

// Sends a link the way the sign-in-link guard decides. Returns null when it went, or
// the problem page.
export async function sendLinkOrProblem(ctx, title, message) {
  try {
    await deliverLink(ctx.env, ctx.request.url, message);
    return null;
  } catch (e) {
    if (e instanceof MailError) return linkProblemPage(ctx, title, 'failed');
    throw e;
  }
}

async function sendSignInLink(ctx, email, title) {
  if (await tooManyRecentLinks(ctx.db, email)) return null;
  const link = await issueSignInLink(ctx.db, ctx.url.origin, email);
  return sendLinkOrProblem(ctx, title, {
    to: email,
    link,
    subject: t('sign_in_email_subject'),
    text: [t('sign_in_email_body', { link }), t('sign_in_email_limit', { minutes: SIGN_IN_MINUTES })].join('\n\n'),
  });
}

// ---------- sign up ----------

function signUpPage(ctx, { values = {}, error = null, status = 200 } = {}) {
  return page(ctx, {
    title: t('sign_up_title'),
    status,
    body: signBlock(say(t, 'sign_up_intro'), form({
        action: '/sign-up',
        button: t('sign_up_button'),
        error,
        fields: [
          field({ name: 'first_name', label: t('first_name_label'), value: values.first_name }),
          field({ name: 'last_name', label: t('last_name_label'), value: values.last_name, help: t('last_name_help') }),
          field({ name: 'email', type: 'email', label: t('email_label'), value: values.email }),
        ],
      })),
  });
}

async function signUp(ctx) {
  const v = await readForm(ctx.request);
  if (!v.first_name || !v.last_name) return signUpPage(ctx, { values: v, error: t('names_missing'), status: 400 });
  const email = normalizeEmail(v.email);
  if (!looksLikeEmail(email)) return signUpPage(ctx, { values: v, error: t('email_invalid'), status: 400 });
  const how = howLinksGo(ctx.env, ctx.request.url);
  if (how === 'not set up') return linkProblemPage(ctx, t('sign_up_title'), how);

  // Only providers sign up. An email that already has an account just gets a sign-in
  // link, so this page never tells anyone whether an email is registered.
  if (!(await findByEmail(ctx.db, email))) {
    await createPerson(ctx.db, ctx.env, { firstName: v.first_name, lastName: v.last_name, email, role: 'provider' });
  }
  return (await sendSignInLink(ctx, email, t('sign_up_title'))) ?? redirect('/sign-in/check-your-email');
}

// ---------- sign in ----------

function signInPage(ctx, { values = {}, error = null, status = 200 } = {}) {
  return page(ctx, {
    title: t('sign_in_title'),
    status,
    body: signBlock(say(t, 'sign_in_intro'), form({
      action: '/sign-in',
      button: t('sign_in_button'),
      error,
      fields: [field({ name: 'email', type: 'email', label: t('email_label'), value: values.email })],
    })),
  });
}

async function signIn(ctx) {
  const v = await readForm(ctx.request);
  const email = normalizeEmail(v.email);
  if (!looksLikeEmail(email)) return signInPage(ctx, { values: v, error: t('email_invalid'), status: 400 });
  const how = howLinksGo(ctx.env, ctx.request.url);
  if (how === 'not set up') return linkProblemPage(ctx, t('sign_in_title'), how);
  // A link goes only to an email with an account; the next page reads the same either way.
  if (await findByEmail(ctx.db, email)) {
    const problem = await sendSignInLink(ctx, email, t('sign_in_title'));
    if (problem) return problem;
  }
  return redirect('/sign-in/check-your-email');
}

function checkYourEmail(ctx) {
  const local = howLinksGo(ctx.env, ctx.request.url) === 'log';
  return page(ctx, {
    title: t('check_title'),
    body: html`${alert('success', say(t, 'check_alert'), say(t, 'check_text', { minutes: SIGN_IN_MINUTES }))}
      ${local ? alert('info', null, say(t, 'check_text_local')) : ''}`,
  });
}

function linkRefused(ctx) {
  return page(ctx, {
    title: t('link_refused_title'),
    status: 400,
    body: html`<p>${say(t, 'link_refused_text')}</p><p><a href="/sign-in">${say(t, 'link_ask_again')}</a></p>`,
  });
}

// Opening the link shows a button; pressing it uses the link (see signInLinkIsValid).
async function linkLanding(ctx) {
  const token = ctx.url.searchParams.get('token') || '';
  if (!(await signInLinkIsValid(ctx.db, token))) return linkRefused(ctx);
  return page(ctx, {
    title: t('link_title'),
    body: signBlock(say(t, 'link_text', { minutes: SIGN_IN_MINUTES }), form({ action: '/sign-in/link', button: t('link_button'), fields: [hidden('token', token)] })),
  });
}

// After signing in, a person who has not accepted the current terms lands on /terms.
export async function signInAs(ctx, person) {
  const signedIn = await applyAdminFlag(ctx.db, ctx.env, person);
  const cookie = await startSession(ctx.db, ctx.request, signedIn.id);
  const accepted = acceptedCurrentTerms(signedIn, await termsVersion());
  return redirect(accepted ? '/me' : '/terms', { 'Set-Cookie': cookie });
}

async function useLink(ctx) {
  const { token } = await readForm(ctx.request);
  const email = await useSignInLink(ctx.db, token);
  const person = email && await findByEmail(ctx.db, email);
  if (!person) return linkRefused(ctx);
  return signInAs(ctx, person);
}

async function signOut(ctx) {
  return redirect('/', { 'Set-Cookie': await endSession(ctx.db, ctx.request) });
}

// ---------- your own page ----------

// Someone only in the marketplace has no agreements: their page doesn't show doors to them.
const inAgreements = (p) => p.is_provider === 1 || p.is_client === 1;

// The ledger's front door, vertercommons.org/ledger: signed out goes to sign in (the router
// does that), signed in goes to your own page. B4 sends marketplace-only people to /market.
const ledgerDoor = () => redirect('/me');

async function me(ctx) {
  const p = ctx.person;
  const roles = [
    p.is_provider === 1 && t('role_provider'),
    p.is_client === 1 && t('role_client'),
    p.is_market === 1 && t('role_market'),
  ].filter(Boolean);
  const inviter = p.let_in_by ? await findById(ctx.db, p.let_in_by) : null;
  const provider = p.is_provider === 1;

  // One plate per thing a person comes here for, each with its one button (the pack's dashboard).
  const plates = [];
  if (inAgreements(p)) {
    const inForce = (await ctx.db.prepare(
      'SELECT COUNT(*) AS n FROM agreement WHERE (provider_id = ?1 OR client_id = ?1) AND signed_on IS NOT NULL',
    ).bind(p.id).first()).n;
    plates.push(plateOf(t('me_caps_agreements'), html`<dl>${fig('me.in_force', t('me_in_force'), String(inForce), { lead: true })}</dl>
      ${linkButton('/agreements', say(t, 'me_agreements_link'))}`, { attrs: html` data-plate="agreements"` }));
    plates.push(plateOf(t('me_caps_copy'), html`<p class="vc-pnote">${downloadNote()}</p>${downloadButton()}`, { attrs: html` data-plate="download"` }));
  }
  if (provider) {
    const entry = await ctx.db.prepare('SELECT 1 AS n FROM provider_entry WHERE person_id = ?').bind(p.id).first();
    plates.push(plateOf(t('me_caps_entry'), html`<p><span class="vc-tag${entry ? ' done' : ''}" data-entry="${entry ? 'written' : 'none'}">${entry ? t('me_entry_on') : t('me_entry_off')}</span></p>
      ${linkButton('/providers/mine', say(words('providers'), 'mine_link'), { look: 'bark', small: true })}`, { attrs: html` data-plate="entry"` }));
    const two = await twoPercentFor(ctx.db, p);
    const c = words('contribute');
    const m = (n) => formatMoney(n, ctx.env);
    plates.push(plateOf(c('two_percent_title'), html`${two.received > 0 ? html`<dl>${fig('me.two', c('fig_two_percent'), m(two.suggested))}${fig('me.given', c('fig_given'), m(two.given))}</dl>` : ''}
      ${linkButton('/contribute#two-percent', say(t, 'me_two_percent_link'), { look: 'bark', small: true })}`, { attrs: html` data-plate="two-percent"` }));
  } else {
    plates.push(plateOf(t('role_provider'), html`<p class="vc-pnote">${say(t, 'me_become_provider_text')}</p>
      ${form({ action: '/me/provider', button: t('me_become_provider_button') })}`, { attrs: html` data-plate="become-provider"` }));
  }
  if (p.is_admin === 1) {
    plates.push(plateOf(t('me_caps_admin'), html`<p class="vc-pnote">${say(t, 'me_admin')}</p>
      ${linkButton('/admin', say(t, 'me_admin_link'), { look: 'bark', small: true })}`, { tone: 'tan', attrs: html` data-plate="admin"` }));
  }

  let invitations = '';
  if (provider) {
    const { results } = await ctx.db.prepare(
      'SELECT email, kind, created_at, accepted_at FROM invitation WHERE invited_by = ? ORDER BY created_at DESC, id DESC',
    ).bind(p.id).all();
    invitations = plateOf(t('me_invitations_title'), html`${results.length === 0 ? html`<p class="vc-pnote">${say(t, 'me_invitations_none')}</p>` : html`<div class="vc-scroll"><table class="tbl vc-table stack wide" data-table="invitations">
        <thead><tr><th scope="col">${t('inv_col_email')}</th><th scope="col">${t('inv_col_kind')}</th><th scope="col">${t('inv_col_sent')}</th><th scope="col">${t('inv_col_status')}</th></tr></thead>
        <tbody>${results.map((i) => html`<tr data-invitation="${i.email}"><td data-label="${t('inv_col_email')}">${i.email}</td><td data-label="${t('inv_col_kind')}">${t(`kind_${i.kind}`)}</td><td data-label="${t('inv_col_sent')}">${formatDate(i.created_at, ctx.env)}</td>
          <td data-label="${t('inv_col_status')}"><span class="vc-tag${i.accepted_at ? ' done' : ''}">${i.accepted_at ? t('invitation_accepted', { date: formatDate(i.accepted_at, ctx.env) }) : t('invitation_waiting')}</span></td></tr>`)}</tbody>
      </table></div>`}
      ${linkButton('/invite', say(words('common'), 'nav_invite'), { look: 'bark', small: true })}`, { attrs: html` data-plate="invitations"` });
  }

  // The slip on the band says who and what you are; a phone hides the slip, so the same
  // words sit under the band there. How you came in is one small line.
  return page(ctx, {
    title: t('me_title'),
    slip: { caps: roles.join(' · '), text: name(p) },
    body: html`<p class="vc-me-who"><span class="vc-me-phone">${say(t, 'me_hello', { name: name(p) })}${roles.length ? html` ${say(t, 'me_roles', { roles: roles.join(', ') })}` : ''} </span>${inviter ? say(t, 'me_let_in_by', { name: name(inviter) }) : say(t, 'me_signed_up_alone')}</p>
      <div class="vc-me-plates">${plates}</div>
      ${invitations}
      <form method="post" class="only-button" action="/sign-out">${button(words('common')('nav_sign_out'), { look: 'bark', small: true })}</form>`,
  });
}

// The rules let a client become a provider too: anyone can sign up as a provider.
async function becomeProvider(ctx) {
  await addRole(ctx.db, ctx.person.id, 'provider');
  return redirect('/me');
}

export const routes = [
  { method: 'GET', path: '/sign-up', handler: (ctx) => signUpPage(ctx) },
  { method: 'POST', path: '/sign-up', handler: signUp },
  { method: 'GET', path: '/sign-in', handler: (ctx) => signInPage(ctx) },
  { method: 'POST', path: '/sign-in', handler: signIn },
  { method: 'GET', path: '/sign-in/check-your-email', handler: checkYourEmail },
  { method: 'GET', path: '/sign-in/link', handler: linkLanding },
  { method: 'POST', path: '/sign-in/link', handler: useLink },
  { method: 'POST', path: '/sign-out', handler: signOut },
  { method: 'GET', path: '/ledger', handler: ledgerDoor, signedIn: true },
  { method: 'GET', path: '/me', handler: me, signedIn: true },
  { method: 'POST', path: '/me/provider', handler: becomeProvider, signedIn: true },
];
