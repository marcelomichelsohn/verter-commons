// Agreements: your list, writing one (providers), its page, signing, changing it,
// withdrawing a version not in force yet, entries, and the original of an agreement
// signed outside the system. Every /agreements/:id route goes through forParty, so only
// the two people get past it; anyone else sees the page an unknown agreement gives.
import { words, fields } from '../commons.js';
import { assertBothSigned } from '../guards/index.js';
import { html, say, name } from '../pages/html.js';
import { page, redirect, notFound } from '../pages/layout.js';
import { field, readForm, readFormWithFiles } from '../pages/form.js';
import { parseMoney, parseDate, today } from '../pages/format.js';
import { randomToken } from '../accounts/tokens.js';
import { versionDiff } from '../money/version-diff.js';
import { unitsLeft } from '../money/units.js';
import {
  openForParty, forParty, versionsOf, waitingVersion, entriesOf, stateOf,
} from '../agreements/read.js';
import {
  termsInputs, readTerms, rowForStorage, defaultFormValues, formValuesFromVersion, laterThan,
} from '../agreements/terms-form.js';
import { agreementPage, kindsFor, UNIT_KINDS } from '../agreements/page.js';
import { downloadLink } from '../pages/download-link.js';

const t = words('agreements');
const party = (handler) => forParty(handler, notFound);

// The original of an agreement signed outside the system: one file, kept in R2.
const ORIGINAL_MAX_MB = 10;
// Served with its own type only when a browser shows it safely; anything else downloads as bytes.
const SAFE_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg']);

// The terms form: the fieldsets of commons/rules/each-agreement-decides.md, with every
// refusal listed on top.
function termsForm({ action, button, errors, body, files = false }) {
  return html`<form method="post" action="${action}"${files ? html` enctype="multipart/form-data"` : ''}>
    ${errors.length ? html`<div class="error" role="alert">${t('errors_intro')}<ul>${errors.map((e) => html`<li>${e}</li>`)}</ul></div>` : ''}
    ${body}
    <p><button type="submit">${button}</button></p>
  </form>`;
}

// ---------- your agreements ----------

async function list(ctx) {
  const { results } = await ctx.db.prepare(
    'SELECT id FROM agreement WHERE provider_id = ?1 OR client_id = ?1 ORDER BY created_at DESC, id DESC',
  ).bind(ctx.person.id).all();
  const rows = { provider: [], client: [] };
  for (const { id } of results) {
    const opened = await openForParty(ctx, id);
    const state = stateOf(opened, await versionsOf(ctx.db, opened), ctx.env);
    rows[opened.role].push(html`<li>${say(t, 'list_line', { name: name(opened.other), state: t(`state_${state}`) })}
      <a href="/agreements/${id}">${say(t, 'list_open')}</a></li>`);
  }
  const group = (role) => html`<h2>${t(`list_as_${role}`)}</h2>
    ${rows[role].length ? html`<ul>${rows[role]}</ul>` : html`<p>${say(t, 'list_none')}</p>`}`;
  return page(ctx, {
    title: t('list_title'),
    body: html`${ctx.person.is_provider === 1 ? html`<p><a href="/agreements/new">${say(t, 'list_write_link')}</a></p>` : ''}
      ${group('provider')}${group('client')}
      ${downloadLink()}`,
  });
}

// ---------- write an agreement ----------

// The people this provider let in as clients: by an accepted client invitation, or as
// the one who let them in.
async function myClients(db, providerId) {
  const { results } = await db.prepare(
    `SELECT p.* FROM person p
      WHERE p.is_client = 1 AND p.id <> ?1
        AND (p.let_in_by = ?1 OR p.email IN (
          SELECT email FROM invitation WHERE invited_by = ?1 AND kind = 'client' AND accepted_at IS NOT NULL))
      ORDER BY p.first_name, p.id`,
  ).bind(providerId).all();
  return results;
}

const outsideField = () => fields().find((f) => f.key === 'signed_outside_on');

// The day an agreement was signed outside the system, as typed in the form: a real day,
// not after today, or null.
function outsideDay(values, env) {
  const day = parseDate(values[outsideField().key]);
  return day && day <= today(env) ? day : null;
}

async function writePage(ctx, { values = defaultFormValues(), errors = [], status = 200 } = {}) {
  if (ctx.person.is_provider !== 1) {
    return page(ctx, { title: t('write_title'), status: 403, body: html`<p>${say(t, 'write_only_providers')}</p>` });
  }
  const clients = await myClients(ctx.db, ctx.person.id);
  if (clients.length === 0) {
    return page(ctx, {
      title: t('write_title'),
      body: html`<p>${say(t, 'write_no_clients')}</p><p><a href="/invite">${say(t, 'write_invite_link')}</a></p>`,
    });
  }
  const outside = outsideField();
  return page(ctx, {
    title: t('write_title'),
    status,
    body: html`<p>${say(t, 'write_intro')}</p>
      ${termsForm({
        action: '/agreements',
        button: t('write_button'),
        files: true,
        errors,
        body: html`${field({
            name: 'client_id', type: 'radio', label: t('client_label'), value: values.client_id,
            options: clients.map((c) => ({ value: String(c.id), label: say(t, 'client_option', { name: name(c), email: c.email }) })),
          })}
          ${termsInputs(values, { exempt: laterThan(outsideDay(values, ctx.env)).required })}
          <fieldset><legend>${outside.section}</legend>
            <p>${field({
              name: outside.key, type: 'date', label: t('optional_label', { label: outside.label }),
              value: values[outside.key], help: outside.help, required: false,
            })}</p>
            <p><label>${t('original_label')}<br><input type="file" name="original"></label>
              <small>${t('original_help', { size: ORIGINAL_MAX_MB })}</small></p>
          </fieldset>`,
      })}`,
  });
}

async function write(ctx) {
  if (ctx.person.is_provider !== 1) return writePage(ctx);
  const { values, files } = await readFormWithFiles(ctx.request);
  const errors = [];

  const clients = await myClients(ctx.db, ctx.person.id);
  const client = clients.find((c) => String(c.id) === values.client_id);
  if (!client) errors.push(t('error_client'));

  // Signed outside the system: the date, not after today, and the original with it.
  const outside = outsideField();
  const original = files.original ?? null;
  const signedOutsideOn = outsideDay(values, ctx.env);
  if (values[outside.key]) {
    const day = parseDate(values[outside.key]);
    if (!day) errors.push(t('error_date', { label: outside.label }));
    else if (day > today(ctx.env)) errors.push(t('error_outside_future'));
    if (!original) errors.push(t('error_original_missing'));
  } else if (original) {
    errors.push(t('error_original_without_date'));
  }

  // The rules dated after the day it was signed outside don't apply to it.
  const { row, errors: termErrors } = readTerms(values, { signedOutsideOn });
  errors.push(...termErrors);
  if (original && original.size > ORIGINAL_MAX_MB * 1024 * 1024) errors.push(t('error_original_too_big', { size: ORIGINAL_MAX_MB }));

  if (errors.length) return writePage(ctx, { values, errors, status: 400 });

  let originalKey = null;
  if (signedOutsideOn) {
    originalKey = `originals/${randomToken()}`;
    await ctx.env.FILES.put(originalKey, await original.arrayBuffer(), {
      httpMetadata: { contentType: original.type || 'application/octet-stream' },
      customMetadata: { filename: original.name || 'original' },
    });
  }

  // One batch, so the agreement never exists without its first version.
  const stored = rowForStorage(row);
  const keys = Object.keys(stored);
  const [made] = await ctx.db.batch([
    ctx.db.prepare('INSERT INTO agreement (provider_id, client_id, signed_outside_on, original_file) VALUES (?, ?, ?, ?)')
      .bind(ctx.person.id, client.id, signedOutsideOn, originalKey),
    ctx.db.prepare(
      `INSERT INTO agreement_version (agreement_id, version, written_by, ${keys.join(', ')})
       VALUES (last_insert_rowid(), 1, ?, ${keys.map(() => '?').join(', ')})`,
    ).bind(ctx.person.id, ...keys.map((k) => stored[k])),
  ]);
  return redirect(`/agreements/${made.meta.last_row_id}`);
}

// ---------- sign ----------

async function sign(ctx, opened) {
  const { version_id: versionId } = await readForm(ctx.request);
  const versions = await versionsOf(ctx.db, opened);
  const waiting = waitingVersion(opened, versions);
  if (!waiting || String(waiting.id) !== versionId) {
    return agreementPage(ctx, opened, { error: t('sign_refused_not_waiting'), status: 409 });
  }
  if (waiting.signatures.some((s) => s.person_id === ctx.person.id)) {
    return agreementPage(ctx, opened, { error: t('sign_refused_already'), status: 409 });
  }
  await ctx.db.prepare('INSERT INTO signature (version_id, person_id) VALUES (?, ?)').bind(waiting.id, ctx.person.id).run();

  const signers = new Set([...waiting.signatures.map((s) => s.person_id), ctx.person.id]);
  if (signers.has(opened.provider.id) && signers.has(opened.client.id)) {
    // The guard decides that the version is in force: both signatures, and a diff that
    // matches what changed.
    await assertBothSigned(ctx.db, waiting.id);
    if (waiting.version === 1) {
      // The day it was signed: the day of the second signature, or, for an agreement
      // signed outside the system, the day it was signed there.
      await ctx.db.prepare('UPDATE agreement SET signed_on = coalesce(signed_outside_on, ?) WHERE id = ? AND signed_on IS NULL')
        .bind(today(ctx.env), opened.agreement.id).run();
    }
  }
  return redirect(`/agreements/${opened.agreement.id}`);
}

// ---------- change ----------

async function changeRefusal(ctx, opened) {
  if (!opened.inForce) return agreementPage(ctx, opened, { error: t('change_needs_in_force'), status: 409 });
  if (waitingVersion(opened, await versionsOf(ctx.db, opened))) {
    return agreementPage(ctx, opened, { error: t('change_one_waiting'), status: 409 });
  }
  return null;
}

async function changePage(ctx, opened, { values = formValuesFromVersion(opened.inForce), errors = [], status = 200 } = {}) {
  const refused = await changeRefusal(ctx, opened);
  if (refused) return refused;
  return page(ctx, {
    title: t('change_title'),
    status,
    body: html`<p>${say(t, 'change_intro', { number: opened.inForce.version })}</p>
      ${termsForm({
        action: `/agreements/${opened.agreement.id}/change`,
        button: t('change_button'),
        errors,
        body: termsInputs(values, { exempt: laterThan(opened.agreement.signed_outside_on).required }),
      })}
      <p><a href="/agreements/${opened.agreement.id}">${say(t, 'back_to_agreement')}</a></p>`,
  });
}

async function change(ctx, opened) {
  const refused = await changeRefusal(ctx, opened);
  if (refused) return refused;
  const values = await readForm(ctx.request);
  // A change to an agreement signed outside the system is still that agreement: the
  // rules dated after the day it was signed still don't apply to it.
  const { row, errors } = readTerms(values, { signedOutsideOn: opened.agreement.signed_outside_on });
  if (errors.length) return changePage(ctx, opened, { values, errors, status: 400 });

  const stored = rowForStorage(row);
  const diff = versionDiff(opened.inForce, stored);
  if (Object.keys(diff).length === 0) return changePage(ctx, opened, { values, errors: [t('error_no_change')], status: 400 });

  const keys = Object.keys(stored);
  await ctx.db.prepare(
    `INSERT INTO agreement_version (agreement_id, version, written_by, diff, ${keys.join(', ')})
     VALUES (?, ?, ?, ?, ${keys.map(() => '?').join(', ')})`,
  ).bind(opened.agreement.id, opened.inForce.version + 1, ctx.person.id, JSON.stringify(diff), ...keys.map((k) => stored[k])).run();
  return redirect(`/agreements/${opened.agreement.id}#waiting`);
}

// ---------- withdraw ----------

// Only the version waiting for signatures, and only by whoever wrote it. A version in
// force is never deleted or changed.
async function withdraw(ctx, opened) {
  const { version_id: versionId } = await readForm(ctx.request);
  const waiting = waitingVersion(opened, await versionsOf(ctx.db, opened));
  if (!waiting || String(waiting.id) !== versionId || waiting.written_by !== ctx.person.id) {
    return agreementPage(ctx, opened, { error: t('withdraw_refused'), status: 409 });
  }
  await ctx.db.batch([
    ctx.db.prepare('DELETE FROM signature WHERE version_id = ?').bind(waiting.id),
    ctx.db.prepare('DELETE FROM agreement_version WHERE id = ?').bind(waiting.id),
  ]);
  return redirect(`/agreements/${opened.agreement.id}`);
}

// ---------- entries ----------

async function addEntry(ctx, opened) {
  const values = await readForm(ctx.request);
  const version = opened.inForce;
  if (!version) return agreementPage(ctx, opened, { error: t('entry_needs_in_force'), status: 409 });
  const refuse = (key, vars) => agreementPage(ctx, opened, { error: t(key, vars), entryValues: values, status: 400 });

  if (!kindsFor(version).includes(values.kind)) return refuse('error_entry_kind');
  const onDate = parseDate(values.on_date);
  if (!onDate) return refuse('error_entry_date');
  // An entry records something that already happened.
  if (onDate > today(ctx.env)) return refuse('error_entry_date_future');

  let amount = null;
  let units = null;
  if (UNIT_KINDS.has(values.kind)) {
    units = /^\d+$/.test(values.units ?? '') ? Number(values.units) : 0;
    if (!Number.isSafeInteger(units) || units < 1) return refuse('error_entry_units');
    const left = unitsLeft(version.goods_units, await entriesOf(ctx.db, opened));
    if (units > left) return refuse('error_entry_units_left', { left, units });
  } else {
    amount = parseMoney(values.amount);
    if (amount === null || amount <= 0) return refuse('error_entry_amount');
  }

  await ctx.db.prepare('INSERT INTO entry (agreement_id, kind, amount, units, on_date, entered_by) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(opened.agreement.id, values.kind, amount, units, onDate, ctx.person.id).run();
  return redirect(`/agreements/${opened.agreement.id}#entries`);
}

// ---------- the original ----------

async function original(ctx, opened) {
  const key = opened.agreement.original_file;
  const file = key ? await ctx.env.FILES.get(key) : null;
  if (!file) return notFound(ctx);
  const type = file.httpMetadata?.contentType;
  const filename = (file.customMetadata?.filename || 'original').replace(/[^\w.\- ]+/g, '_');
  return new Response(await file.arrayBuffer(), {
    headers: {
      'content-type': SAFE_TYPES.has(type) ? type : 'application/octet-stream',
      'content-disposition': `attachment; filename="${filename}"`,
      'x-content-type-options': 'nosniff',
      'cache-control': 'private, no-store',
    },
  });
}

// '/agreements/new' comes before '/agreements/:id', which would match it too.
export const routes = [
  { method: 'GET', path: '/agreements', handler: list, signedIn: true },
  { method: 'GET', path: '/agreements/new', handler: (ctx) => writePage(ctx), signedIn: true },
  { method: 'POST', path: '/agreements', handler: write, signedIn: true },
  { method: 'GET', path: '/agreements/:id', handler: party((ctx, opened) => agreementPage(ctx, opened)) },
  { method: 'POST', path: '/agreements/:id/sign', handler: party(sign) },
  { method: 'GET', path: '/agreements/:id/change', handler: party((ctx, opened) => changePage(ctx, opened)) },
  { method: 'POST', path: '/agreements/:id/change', handler: party(change) },
  { method: 'POST', path: '/agreements/:id/withdraw', handler: party(withdraw) },
  { method: 'POST', path: '/agreements/:id/entries', handler: party(addEntry) },
  { method: 'GET', path: '/agreements/:id/original', handler: party(original) },
];
