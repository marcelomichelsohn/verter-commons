// Signing up (providers only), signing in by a link, signing out, and your own page.
// Clients and marketplace people join only by invitation (src/routes/invitations.js).
import { words } from '../commons.js';
import { html, say, name } from '../pages/html.js';
import { button } from '../pages/parts.js';
import { page, redirect } from '../pages/layout.js';
import { field, form, hidden, readForm } from '../pages/form.js';
import { formatDate } from '../pages/format.js';
import {
  normalizeEmail, looksLikeEmail, findByEmail, findById, createPerson, applyAdminFlag, addRole,
} from '../accounts/people.js';
import { startSession, endSession } from '../accounts/sessions.js';
import {
  SIGN_IN_MINUTES, howLinksGo, deliverLink, issueSignInLink, signInLinkIsValid, useSignInLink, tooManyRecentLinks,
} from '../accounts/links.js';
import { MailError } from '../mail.js';
import { downloadLink } from '../pages/download-link.js';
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
    body: html`<p>${say(t, 'sign_up_intro')}</p>
      ${form({
        action: '/sign-up',
        button: t('sign_up_button'),
        error,
        fields: [
          field({ name: 'first_name', label: t('first_name_label'), value: values.first_name }),
          field({ name: 'last_name', label: t('last_name_label'), value: values.last_name, help: t('last_name_help') }),
          field({ name: 'email', type: 'email', label: t('email_label'), value: values.email }),
        ],
      })}`,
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
    body: html`<p>${say(t, 'sign_in_intro')}</p>
      ${form({
        action: '/sign-in',
        button: t('sign_in_button'),
        error,
        fields: [field({ name: 'email', type: 'email', label: t('email_label'), value: values.email })],
      })}`,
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
    body: html`<p>${say(t, 'check_text', { minutes: SIGN_IN_MINUTES })}</p>
      ${local ? html`<p>${say(t, 'check_text_local')}</p>` : ''}`,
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
    body: html`<p>${say(t, 'link_text', { minutes: SIGN_IN_MINUTES })}</p>
      ${form({ action: '/sign-in/link', button: t('link_button'), fields: [hidden('token', token)] })}`,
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
  ].filter(Boolean).join(', ');
  const inviter = p.let_in_by ? await findById(ctx.db, p.let_in_by) : null;

  let invitations = '';
  if (p.is_provider === 1) {
    const { results } = await ctx.db.prepare(
      'SELECT email, kind, created_at, accepted_at FROM invitation WHERE invited_by = ? ORDER BY created_at DESC, id DESC',
    ).bind(p.id).all();
    invitations = html`<h2>${say(t, 'me_invitations_title')}</h2>
      ${results.length === 0 ? html`<p>${say(t, 'me_invitations_none')}</p>` : html`<div class="vc-scroll"><table class="tbl vc-table stack" data-table="invitations">
        <thead><tr><th scope="col">${t('inv_col_email')}</th><th scope="col">${t('inv_col_kind')}</th><th scope="col">${t('inv_col_sent')}</th><th scope="col">${t('inv_col_status')}</th></tr></thead>
        <tbody>${results.map((i) => html`<tr data-invitation="${i.email}"><td data-label="${t('inv_col_email')}">${i.email}</td><td data-label="${t('inv_col_kind')}">${t(`kind_${i.kind}`)}</td><td data-label="${t('inv_col_sent')}">${formatDate(i.created_at, ctx.env)}</td>
          <td data-label="${t('inv_col_status')}"><span class="vc-tag${i.accepted_at ? ' done' : ''}">${i.accepted_at ? t('invitation_accepted', { date: formatDate(i.accepted_at, ctx.env) }) : t('invitation_waiting')}</span></td></tr>`)}</tbody>
      </table></div>`}`;
  }

  return page(ctx, {
    title: t('me_title'),
    body: html`<p>${say(t, 'me_hello', { name: name(p) })}</p>
      ${roles ? html`<p>${say(t, 'me_roles', { roles })}</p>` : ''}
      <p>${inviter ? say(t, 'me_let_in_by', { name: name(inviter) }) : say(t, 'me_signed_up_alone')}</p>
      ${p.is_admin === 1 ? html`<p>${say(t, 'me_admin')} <a href="/admin">${say(t, 'me_admin_link')}</a></p>` : ''}
      ${inAgreements(p) ? html`<p><a href="/agreements">${say(t, 'me_agreements_link')}</a></p>
        ${downloadLink()}` : ''}
      ${p.is_provider === 1 ? html`<p><a href="/providers/mine">${say(words('providers'), 'mine_link')}</a> · <a href="/contribute#two-percent">${words('contribute')('two_percent_title')}</a></p>` : ''}
      ${p.is_provider === 1 ? '' : html`<p>${say(t, 'me_become_provider_text')}</p>
        ${form({ action: '/me/provider', button: t('me_become_provider_button') })}`}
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
