// A provider invites a client, or someone to the marketplace. The invited person opens
// the link, fills in their name, and gets an account let in by that provider. This is
// the only way an account becomes a client or a marketplace person.
import { words } from '../commons.js';
import { personNameText } from '../guards/index.js';
import { html, raw, say, name } from '../pages/html.js';
import { alert, pick } from '../pages/parts.js';
import { page } from '../pages/layout.js';
import { field, form, hidden, readForm } from '../pages/form.js';
import {
  normalizeEmail, looksLikeEmail, findByEmail, findById, createPerson, addRole,
} from '../accounts/people.js';
import { howLinksGo, INVITATION_DAYS } from '../accounts/links.js';
import { randomToken, sha256Hex, nowIso, inMinutes } from '../accounts/tokens.js';
import { linkProblemPage, sendLinkOrProblem, signInAs } from './accounts.js';
import { signBlock } from '../pages/people-parts.js';

const t = words('accounts');

// The invitation's kind and the role it gives.
const ROLE_OF = { client: 'client', marketplace: 'market' };
const INVITED_KEY = { client: 'invited_as_client', marketplace: 'invited_to_marketplace' };


// ---------- invite ----------

// The two kinds of invitation as the pack's radio, each with what it means under it.
const kinds = (value) => html`<fieldset class="picks vc-kinds" id="kind" tabindex="-1"><legend class="caps">${t('invite_kind_label')}</legend>
    ${['client', 'marketplace'].map((k) => pick(
    html`<input type="radio" class="k rd" name="kind" value="${k}"${k === value ? raw(' checked') : ''} required>`,
    html`${t(k === 'client' ? 'invite_kind_client' : 'invite_kind_marketplace')}<small>${t(INVITED_KEY[k])}</small>`,
  ))}</fieldset>`;

function invitePage(ctx, { values = {}, error = null, notice = null, status = 200 } = {}) {
  if (ctx.person.is_provider !== 1) {
    return page(ctx, { title: t('invite_title'), status: 403, body: alert('warning', say(t, 'invite_only_providers'), '') });
  }
  return page(ctx, {
    title: t('invite_title'),
    status,
    body: html`${notice}
      ${signBlock(say(t, 'invite_intro', { days: INVITATION_DAYS }), form({
        action: '/invite',
        button: t('invite_button'),
        error,
        fields: [
          field({ name: 'email', type: 'email', label: t('email_label'), value: values.email }),
          kinds(values.kind),
        ],
      }))}`,
  });
}

async function invite(ctx) {
  if (ctx.person.is_provider !== 1) return invitePage(ctx);
  const v = await readForm(ctx.request);
  const email = normalizeEmail(v.email);
  if (!looksLikeEmail(email)) return invitePage(ctx, { values: v, error: t('email_invalid'), status: 400 });
  if (!(v.kind in ROLE_OF)) return invitePage(ctx, { values: v, error: t('invite_kind_missing'), status: 400 });
  if (email === ctx.person.email) return invitePage(ctx, { values: v, error: t('invite_yourself'), status: 400 });
  const how = howLinksGo(ctx.env, ctx.request.url);
  if (how === 'not set up') return linkProblemPage(ctx, t('invite_title'), how);

  const token = randomToken();
  await ctx.db.prepare('INSERT INTO invitation (token_hash, email, kind, invited_by, expires_at) VALUES (?, ?, ?, ?, ?)')
    .bind(await sha256Hex(token), email, v.kind, ctx.person.id, inMinutes(INVITATION_DAYS * 24 * 60)).run();
  const link = `${ctx.url.origin}/invitation?token=${encodeURIComponent(token)}`;
  // A made-up inviter keeps the label in a plain-text email too.
  const inviter = personNameText(ctx.person);
  const problem = await sendLinkOrProblem(ctx, t('invite_title'), {
    to: email,
    link,
    subject: t('invitation_email_subject', { name: inviter }),
    text: [
      t('invitation_email_body', { name: inviter, kind: t(INVITED_KEY[v.kind]), link }),
      t('invitation_email_limit', { name: inviter, days: INVITATION_DAYS }),
    ].join('\n\n'),
  });
  if (problem) return problem;
  const notice = alert('success', say(t, 'invite_sent', { email }), how === 'log' ? say(t, 'invite_sent_local') : '');
  return invitePage(ctx, { notice });
}

// ---------- the invited person ----------

// An invitation that is neither used nor expired, or null.
const openInvitation = async (db, token) => (token ? db.prepare(
  'SELECT * FROM invitation WHERE token_hash = ? AND accepted_at IS NULL AND expires_at > ?',
).bind(await sha256Hex(token), nowIso()).first() : null);

function invitationRefused(ctx) {
  return page(ctx, {
    title: t('invitation_refused_title'), status: 400, body: html`<p>${say(t, 'invitation_refused_text')}</p>`,
  });
}

async function invitationPage(ctx, { token, values = {}, error = null, status = 200 }) {
  const inv = await openInvitation(ctx.db, token);
  if (!inv) return invitationRefused(ctx);
  const inviter = await findById(ctx.db, inv.invited_by);
  const existing = await findByEmail(ctx.db, inv.email);
  const vars = { name: name(inviter), kind: t(INVITED_KEY[inv.kind]) };
  const fields = existing ? [hidden('token', token)] : [
    hidden('token', token),
    field({ name: 'first_name', label: t('first_name_label'), value: values.first_name }),
    field({ name: 'last_name', label: t('last_name_label'), value: values.last_name, help: t('last_name_help') }),
  ];
  return page(ctx, {
    title: t('invitation_title'),
    status,
    body: signBlock(
      say(t, existing ? 'invitation_text_existing' : 'invitation_text', vars),
      form({ action: '/invitation', button: t('invitation_button'), error, fields }),
      html`<p class="help-under">${say(t, 'invitation_limit', { days: INVITATION_DAYS })}</p>`,
    ),
  });
}

async function acceptInvitation(ctx) {
  const v = await readForm(ctx.request);
  const inv = await openInvitation(ctx.db, v.token);
  if (!inv) return invitationRefused(ctx);
  const existing = await findByEmail(ctx.db, inv.email);
  if (!existing && (!v.first_name || !v.last_name)) {
    return invitationPage(ctx, { token: v.token, values: v, error: t('names_missing'), status: 400 });
  }
  // One UPDATE claims the invitation, so the same link can't make two accounts.
  const claimed = await ctx.db.prepare(
    'UPDATE invitation SET accepted_at = ?1 WHERE id = ?2 AND accepted_at IS NULL AND expires_at > ?1 RETURNING id',
  ).bind(nowIso(), inv.id).first();
  if (!claimed) return invitationRefused(ctx);

  const role = ROLE_OF[inv.kind];
  let person;
  if (existing) {
    // An existing account gains the role; who let it in stays as it was.
    await addRole(ctx.db, existing.id, role);
    person = await findById(ctx.db, existing.id);
  } else {
    person = await createPerson(ctx.db, ctx.env, {
      firstName: v.first_name, lastName: v.last_name, email: inv.email, role, letInBy: inv.invited_by,
    });
  }
  return signInAs(ctx, person);
}

export const routes = [
  { method: 'GET', path: '/invite', handler: (ctx) => invitePage(ctx), signedIn: true },
  { method: 'POST', path: '/invite', handler: invite, signedIn: true },
  { method: 'GET', path: '/invitation', handler: (ctx) => invitationPage(ctx, { token: ctx.url.searchParams.get('token') }) },
  { method: 'POST', path: '/invitation', handler: acceptInvitation },
];
