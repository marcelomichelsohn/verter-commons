// Settings: where a person changes their own picture and the email they sign in with,
// and signs out. Reached from the circle with their initials or picture at the top right
// of every page (Marcelo, 28/11). Laid out as the pack's settings block: one plate per job.
import { words } from '../commons.js';
import { html, say } from '../pages/html.js';
import { page, redirect, notFound } from '../pages/layout.js';
import { alert, button, box, group, linkButton } from '../pages/parts.js';
import { field, form, readForm, readFormWithFiles } from '../pages/form.js';
import { findByEmail, normalizeEmail, looksLikeEmail } from '../accounts/people.js';
import { randomToken } from '../accounts/tokens.js';
import { tooManyEmailChanges, issueEmailChange, useEmailChange, EMAIL_CHANGE_MINUTES } from '../accounts/email-change.js';
import { howLinksGo } from '../accounts/links.js';
import { sendLinkOrProblem, linkProblemPage } from './accounts.js';
import { avatar } from '../pages/avatar.js';

const t = words('accounts');
const PICTURE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const PICTURE_MAX_MB = 5;

// What the page says after a change, by the word after ?done= in the address.
const DONE = { picture: 'settings_done_picture', removed: 'settings_done_removed', sent: 'settings_done_sent' };

function settingsPage(ctx, { error = null, status = 200, values = {} } = {}) {
  const p = ctx.person;
  const done = DONE[ctx.url.searchParams.get('done')];
  const pictureForm = html`<form method="post" action="/settings/picture" enctype="multipart/form-data">
      ${error?.picture ? html`<p class="error" role="alert">${error.picture}</p>` : ''}
      <div class="vc-set-pic">${avatar(p, { big: true })}
      ${box({ id: 'f-picture', label: t('settings_picture_label'), control: html`<input id="f-picture" type="file" name="picture" accept="image/jpeg,image/png,image/webp" required>`, help: t('settings_picture_help', { size: PICTURE_MAX_MB }) })}</div>
      <div class="actions">${button(t('settings_picture_button'))}</div>
    </form>
    ${p.picture_key ? html`<form method="post" class="only-button" action="/settings/picture/remove">${button(t('settings_picture_remove'), { look: 'bark', small: true })}</form>` : ''}`;
  const emailForm = html`<p class="vc-set-now"><span class="caps">${say(t, 'settings_email_now')}</span> <b data-email>${p.email}</b></p>
    ${form({
      action: '/settings/email',
      button: t('settings_email_button'),
      error: error?.email,
      fields: [field({ name: 'email', type: 'email', label: t('settings_email_label'), value: values.email, help: t('settings_email_help', { minutes: EMAIL_CHANGE_MINUTES }) })],
    })}`;
  const signOut = html`<p>${say(t, 'settings_sign_out_text')}</p>
    <form method="post" class="only-button" action="/sign-out">${button(t('settings_sign_out_button'), { look: 'verm', small: true })}</form>`;
  return page(ctx, {
    title: t('settings_title'),
    status,
    body: html`${done ? alert('success', say(t, done), null) : ''}
      <div class="vc-set">
        <div class="grid2">${group(t('settings_picture_caps'), pictureForm, { attrs: html` data-plate="picture"` })}
        ${group(t('settings_email_caps'), emailForm, { attrs: html` data-plate="email"` })}</div>
        ${group(t('settings_sign_out_caps'), signOut, { attrs: html` data-plate="sign-out"` })}
      </div>`,
  });
}

async function savePicture(ctx) {
  const { files } = await readFormWithFiles(ctx.request);
  const file = files.picture ?? null;
  let problem = null;
  if (!file) problem = t('settings_picture_missing');
  else if (!PICTURE_TYPES.has(file.type)) problem = t('settings_picture_type');
  else if (file.size > PICTURE_MAX_MB * 1024 * 1024) problem = t('settings_picture_big', { size: PICTURE_MAX_MB });
  if (problem) return settingsPage(ctx, { error: { picture: problem }, status: 400 });
  const key = `people/${randomToken()}`;
  await ctx.env.FILES.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
  const old = ctx.person.picture_key;
  await ctx.db.prepare('UPDATE person SET picture_key = ?, picture_type = ? WHERE id = ?').bind(key, file.type, ctx.person.id).run();
  if (old) await ctx.env.FILES.delete(old);
  return redirect('/settings?done=picture');
}

async function removePicture(ctx) {
  const old = ctx.person.picture_key;
  await ctx.db.prepare('UPDATE person SET picture_key = NULL, picture_type = NULL WHERE id = ?').bind(ctx.person.id).run();
  if (old) await ctx.env.FILES.delete(old);
  return redirect('/settings?done=removed');
}

// A person's picture is shown only to themselves: it isn't on any other page.
async function ownPicture(ctx) {
  const p = ctx.person;
  const file = p.picture_key && PICTURE_TYPES.has(p.picture_type) ? await ctx.env.FILES.get(p.picture_key) : null;
  if (!file) return notFound(ctx);
  return new Response(await file.arrayBuffer(), {
    headers: { 'content-type': p.picture_type, 'x-content-type-options': 'nosniff', 'cache-control': 'private, no-store' },
  });
}

async function askEmailChange(ctx) {
  const v = await readForm(ctx.request);
  const email = normalizeEmail(v.email);
  const refuse = (key) => settingsPage(ctx, { error: { email: t(key) }, values: v, status: 400 });
  if (!looksLikeEmail(email)) return refuse('email_invalid');
  if (email === ctx.person.email) return refuse('settings_email_same');
  const how = howLinksGo(ctx.env, ctx.request.url);
  if (how === 'not set up') return linkProblemPage(ctx, t('settings_title'), how);
  // An address that already has an account gets no link, and the page reads the same, so
  // the form can't be used to find out who has an account here.
  if (!(await findByEmail(ctx.db, email)) && !(await tooManyEmailChanges(ctx.db, ctx.person.id))) {
    const link = await issueEmailChange(ctx.db, ctx.url.origin, ctx.person.id, email);
    const problem = await sendLinkOrProblem(ctx, t('settings_title'), {
      to: email,
      link,
      subject: t('email_change_subject'),
      text: [t('email_change_body', { name: ctx.person.first_name, link }), t('email_change_limit', { minutes: EMAIL_CHANGE_MINUTES })].join('\n\n'),
    });
    if (problem) return problem;
  }
  return redirect('/settings?done=sent');
}

// Opening the link sent to the new address. Works signed in or not: having the link is
// what proves the address is yours.
async function confirmEmailChange(ctx) {
  const result = await useEmailChange(ctx.db, ctx.url.searchParams.get('token') || '');
  if (!result || result.taken) {
    return page(ctx, {
      title: t('email_change_refused_title'),
      status: 400,
      body: html`<p>${say(t, result?.taken ? 'email_change_taken' : 'email_change_refused')}</p>`,
    });
  }
  return page(ctx, {
    title: t('email_change_done_title'),
    body: alert('success', say(t, 'email_change_done', { email: result.newEmail }), null,
      ctx.person ? linkButton('/me', t('email_change_to_me'), { small: true }) : linkButton('/sign-in', t('email_change_to_sign_in'), { small: true })),
  });
}

export const routes = [
  { method: 'GET', path: '/settings', handler: (ctx) => settingsPage(ctx), signedIn: true },
  { method: 'POST', path: '/settings/picture', handler: savePicture, signedIn: true },
  { method: 'POST', path: '/settings/picture/remove', handler: removePicture, signedIn: true },
  { method: 'GET', path: '/settings/picture', handler: ownPicture, signedIn: true },
  { method: 'POST', path: '/settings/email', handler: askEmailChange, signedIn: true },
  { method: 'GET', path: '/settings/email', handler: confirmEmailChange },
];
