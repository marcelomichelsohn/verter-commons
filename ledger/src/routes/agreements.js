// Agreements: your list, writing one (providers), its page, signing, changing it,
// withdrawing a version not in force yet, entries, and the original of an agreement
// signed outside the system. Every /agreements/:id route goes through forParty, so only
// the two people get past it; anyone else sees the page an unknown agreement gives.
import { words, fields } from '../commons.js';
import { assertBothSigned } from '../guards/index.js';
import { html, raw, say, name } from '../pages/html.js';
import {
  button, box, linkButton, ledgerList, empty, steps, broke, crumbs, pick,
} from '../pages/parts.js';
import { page, redirect, notFound } from '../pages/layout.js';
import { field, readForm, readFormWithFiles } from '../pages/form.js';
import { parseMoney, parseDate, today, formatDate, formatMoney } from '../pages/format.js';
import { randomToken } from '../accounts/tokens.js';
import { versionDiff } from '../money/version-diff.js';
import {
  openForParty, forParty, versionsOf, waitingVersion, entriesOf, reportsOf, stateOf, liveEntries, listedUnitsOf,
} from '../agreements/read.js';
import {
  termsInputs, termsScript, readTerms, rowForStorage, defaultFormValues, formValuesFromVersion, laterThan, anchorOf, setPlate,
} from '../agreements/terms-form.js';
import {
  agreementPage, paymentsPage, kindsFor, UNIT_KINDS, mustWaitForProvider, agreementCrumbs,
} from '../agreements/page.js';
import { paidAndOwed, hasRevenueShare, hasGoods } from '../money/paid-and-owed.js';
import { canSendReport } from '../agreements/reports.js';
import { firstShareMonth } from './results.js';
import { unitCount } from '../money/units.js';
import { downloadLink } from '../pages/download-link.js';

const t = words('agreements');
const party = (handler) => forParty(handler, notFound);

// The original of an agreement signed outside the system: one file, kept in R2.
const ORIGINAL_MAX_MB = 10;
// Served with its own type only when a browser shows it safely; anything else downloads as bytes.
const SAFE_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg']);

// The terms form: the fieldsets of commons/rules/each-agreement-decides.md, with every
// refusal listed on top (the pack's error state: how many things to fix, each a link to
// its field, the field itself marked) (errors: [{ key, message }]).
function termsForm({ action, button: words, errors, body, files = false }) {
  const count = errors.length;
  return html`<form method="post" action="${action}" data-terms${files ? html` enctype="multipart/form-data"` : ''}>
    ${count ? html`<div class="vc-errors" tabindex="-1" data-errors data-error-count="${count}">${broke(
      t('broke_caps'), count === 1 ? t('broke_title_one') : t('broke_title', { count }), t('errors_intro'),
      html`<ul>${errors.map((e) => html`<li><a href="#${anchorOf(e.key)}">${e.message}</a></li>`)}</ul>`,
    )}</div>` : ''}
    ${body}
    <div class="actions">${button(words)}</div>
    ${termsScript()}
  </form>`;
}

// ---------- your agreements ----------

// The months after `from` up to `to`, both 'YYYY-MM', `from` included.
function monthsBetween(from, to) {
  const out = [];
  let [y, m] = from.split('-').map(Number);
  for (let month = from; month <= to && out.length < 600; month = `${y}-${String(m).padStart(2, '0')}`) {
    out.push(month);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}

// What waits on an agreement in force, for the list of agreements: money installments
// whose date has come and that the entries don't cover yet, and, for the person who
// sends the monthly report, the finished months with no report yet.
async function waitingOn(ctx, opened) {
  const version = opened.inForce;
  const entries = liveEntries(await entriesOf(ctx.db, opened));
  const reports = hasRevenueShare(version) ? await reportsOf(ctx.db, opened) : [];
  const owed = paidAndOwed({ version, entries, reports });
  const day = today(ctx.env);
  const due = owed.money.installments.filter((i) => !i.covered && i.due <= day).length;
  let toSend = 0;
  const first = firstShareMonth(opened.agreement.signed_on);
  if (hasRevenueShare(version) && canSendReport(opened) && first && owed.share.left > 0) {
    // A month is reported once it is over, and not after the agreement's end date.
    const [y, m] = day.slice(0, 7).split('-').map(Number);
    let last = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
    if (version.end_date && version.end_date.slice(0, 7) < last) last = version.end_date.slice(0, 7);
    const sent = new Set(reports.map((r) => r.period));
    toSend = monthsBetween(first, last).filter((month) => !sent.has(month)).length;
  }
  return { due, toSend };
}

// What waits on the person on one agreement, as tags on its row: a version waiting for
// their signature, installments come due, months with no report.
async function tagsFor(ctx, opened, versions) {
  const tags = [];
  const waiting = waitingVersion(opened, versions);
  if (waiting && !waiting.signatures.some((s) => s.person_id === ctx.person.id) && !mustWaitForProvider(opened, waiting)) {
    tags.push(html`<span class="vc-tag" data-waits="sign">${say(t, 'list_tag_sign')}</span>`);
  }
  if (opened.inForce) {
    const { due, toSend } = await waitingOn(ctx, opened);
    if (due > 0) tags.push(html`<span class="vc-tag" data-waits="payments">${say(t, due === 1 ? 'list_payments_due_one' : 'list_payments_due', { count: due })}</span>`);
    if (toSend > 0) tags.push(html`<span class="vc-tag" data-waits="reports">${say(t, toSend === 1 ? 'list_reports_to_send_one' : 'list_reports_to_send', { count: toSend })}</span>`);
  }
  return tags;
}

// One row per agreement, under the role the person has in it: its number, the other
// person, where it stands, what waits on them, and the block that opens it. The tabs
// inside lead to its other pages.
async function list(ctx) {
  const { results } = await ctx.db.prepare(
    'SELECT id FROM agreement WHERE provider_id = ?1 OR client_id = ?1 ORDER BY created_at DESC, id DESC',
  ).bind(ctx.person.id).all();
  const rows = { provider: [], client: [] };
  // Every row is read through the same checks as its own page, all rows at once (Marcelo,
  // 28/11, "2a"); they go into the list in the order the query gave them.
  const built = await Promise.all(results.map(async ({ id }) => {
    const opened = await openForParty(ctx, id);
    const versions = await versionsOf(ctx.db, opened);
    const state = stateOf(opened, versions, ctx.env);
    const tags = await tagsFor(ctx, opened, versions);
    return {
      role: opened.role,
      row: {
        n: String(id),
        title: name(opened.other),
        sub: t(`state_${state}`),
        action: html`${tags}${linkButton(`/agreements/${id}`, say(t, 'list_open'), { look: 'bark', small: true })}`,
        attrs: html` data-agreement="${id}" data-state="${state}"`,
      },
    };
  }));
  for (const { role, row } of built) rows[role].push(row);
  const count = (n) => (n === 1 ? t('list_count_one') : t('list_count', { count: n }));
  const group = (role) => (rows[role].length ? ledgerList({
    head: t(`list_as_${role}`), count: count(rows[role].length), label: t(`list_as_${role}`), rows: rows[role],
  }) : '');
  const provider = ctx.person.is_provider === 1;
  const write = linkButton('/agreements/new', say(t, 'list_write_link'));
  return page(ctx, {
    title: t('list_title'),
    body: results.length === 0
      ? html`${empty(t('list_empty_title'), provider ? html`${say(t, 'write_intro')} ${say(t, 'write_in_force_note')}` : '', provider ? write : '')}
        ${downloadLink()}`
      : html`${provider ? html`<div class="actions">${write}</div>` : ''}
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

// The messages for one field, joined, or null.
const errorOf = (errors, key) => {
  const list = errors.filter((e) => e.key === key).map((e) => e.message);
  return list.length ? list.join(' ') : null;
};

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
    above: crumbs([['/agreements', say(t, 'list_title')], [null, say(t, 'write_title')]], t('crumbs_label')),
    body: html`${steps([
      { words: t('step_write'), state: 'cur' }, { words: t('step_client_reads') }, { words: t('step_both_sign') },
    ], t('write_steps_label'))}
      <p>${say(t, 'write_in_force_note')}</p>
      ${termsForm({
        action: '/agreements',
        button: t('write_button'),
        files: true,
        errors,
        body: html`${setPlate(t('outside_question'), html`<div class="vc-pair">${field({
              name: outside.key, id: anchorOf(outside.key), type: 'date', label: t('optional_label', { label: outside.label }),
              value: values[outside.key], help: `${t('outside_help')} ${outside.help}`, required: false,
              error: errorOf(errors, outside.key),
            })}
            ${box({
              id: anchorOf('original'), label: t('original_label'), control: html`<input id="${anchorOf('original')}" type="file" name="original">`,
              help: t('original_help', { size: ORIGINAL_MAX_MB }), error: errorOf(errors, 'original'),
            })}</div>`)}
          ${setPlate(t('client_label'), html`<div class="picks">${clients.map((c) => pick(
            html`<input type="radio" class="k rd" name="client_id" value="${c.id}"${String(c.id) === values.client_id ? raw(' checked') : ''} required>`,
            say(t, 'client_option', { name: name(c), email: c.email }),
          ))}</div>${errorOf(errors, 'client_id') ? html`<strong class="error">${errorOf(errors, 'client_id')}</strong>` : ''}`,
          html` id="${anchorOf('client_id')}" tabindex="-1"${errorOf(errors, 'client_id') ? raw(' aria-invalid="true"') : ''}`)}
          ${termsInputs(values, {
            exempt: laterThan(outsideDay(values, ctx.env)).required, signedOutsideOn: outsideDay(values, ctx.env), errors, outsideAllowed: true,
          })}`,
      })}`,
  });
}

async function write(ctx) {
  if (ctx.person.is_provider !== 1) return writePage(ctx);
  const { values, files } = await readFormWithFiles(ctx.request);
  const errors = [];

  const clients = await myClients(ctx.db, ctx.person.id);
  const client = clients.find((c) => String(c.id) === values.client_id);
  if (!client) errors.push({ key: 'client_id', message: t('error_client') });

  // Signed outside the system: the date, not after today, and the original with it.
  const outside = outsideField();
  const original = files.original ?? null;
  const signedOutsideOn = outsideDay(values, ctx.env);
  if (values[outside.key]) {
    const day = parseDate(values[outside.key]);
    if (!day) errors.push({ key: outside.key, message: t('error_date', { label: outside.label }) });
    else if (day > today(ctx.env)) errors.push({ key: outside.key, message: t('error_outside_future') });
    if (!original) errors.push({ key: 'original', message: t('error_original_missing') });
  } else if (original) {
    errors.push({ key: outside.key, message: t('error_original_without_date') });
  }

  // The rules dated after the day it was signed outside don't apply to it.
  const { row, errors: termErrors } = readTerms(values, { signedOutsideOn, today: today(ctx.env) });
  errors.push(...termErrors);
  if (original && original.size > ORIGINAL_MAX_MB * 1024 * 1024) errors.push({ key: 'original', message: t('error_original_too_big', { size: ORIGINAL_MAX_MB }) });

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
  if (mustWaitForProvider(opened, waiting)) {
    return agreementPage(ctx, opened, { error: t('sign_refused_provider_first'), status: 409 });
  }
  await ctx.db.prepare('INSERT INTO signature (version_id, person_id) VALUES (?, ?)').bind(waiting.id, ctx.person.id).run();

  const signers = new Set([...waiting.signatures.map((s) => s.person_id), ctx.person.id]);
  if (signers.has(opened.provider.id) && signers.has(opened.client.id)) {
    // The guard decides that the version is in force: both signatures, and a diff that
    // matches what changed.
    await assertBothSigned(ctx.db, waiting.id);
    {
      // The day it was signed: the day of the second signature, or, for an agreement
      // signed outside the system, the day it was signed there.
      await ctx.db.prepare('UPDATE agreement SET signed_on = coalesce(signed_outside_on, ?) WHERE id = ? AND signed_on IS NULL')
        .bind(today(ctx.env), opened.agreement.id).run();
    }
  }
  return redirect(`/agreements/${opened.agreement.id}`);
}

// ---------- change ----------

// What a change starts from: the version in force, or, before the first signatures,
// the version waiting (a change then replaces it). null when nothing can be changed.
async function changeBase(ctx, opened) {
  const waiting = waitingVersion(opened, await versionsOf(ctx.db, opened));
  if (!opened.inForce) return waiting ? { from: waiting, replaces: waiting } : null;
  if (waiting) return { refusal: 'change_one_waiting' };
  return { from: opened.inForce, replaces: null };
}

async function changeRefusal(ctx, opened) {
  const base = await changeBase(ctx, opened);
  if (!base) return agreementPage(ctx, opened, { error: t('change_needs_in_force'), status: 409 });
  if (base.refusal) return agreementPage(ctx, opened, { error: t(base.refusal), status: 409 });
  return null;
}

async function changePage(ctx, opened, { values = null, errors = [], status = 200 } = {}) {
  const refused = await changeRefusal(ctx, opened);
  if (refused) return refused;
  const base = await changeBase(ctx, opened);
  const signedOutsideOn = opened.agreement.signed_outside_on;
  return page(ctx, {
    title: t('change_title'),
    status,
    above: agreementCrumbs(opened, say(t, 'change_title')),
    body: html`${steps([
      { words: t('step_propose'), state: 'cur' }, { words: t('step_other_reads') }, { words: t('step_both_sign') },
    ], t('write_steps_label'))}
      <p>${base.replaces ? say(t, 'change_intro_waiting') : say(t, 'change_intro', { number: base.from.version })}</p>
      ${termsForm({
        action: `/agreements/${opened.agreement.id}/change`,
        button: t('change_button'),
        errors,
        body: termsInputs(values ?? formValuesFromVersion(base.from), {
          exempt: laterThan(signedOutsideOn).required, signedOutsideOn, errors,
        }),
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

  // The units can't go below what already moved or sits in an open listing.
  if (opened.inForce && opened.inForce.goods_units != null) {
    const c = unitCount(opened.inForce.goods_units, liveEntries(await entriesOf(ctx.db, opened)), await listedUnitsOf(ctx.db, opened));
    const moved = c.sold + c.used + c.given + c.listed;
    if ((row.goods_units ?? 0) < moved) {
      return changePage(ctx, opened, { values, errors: [{ key: 'goods_units', message: t('error_goods_below_moved', { moved }) }], status: 400 });
    }
  }

  const base = await changeBase(ctx, opened);
  const stored = rowForStorage(row);
  const diff = versionDiff(base.from, stored);
  if (Object.keys(diff).length === 0) {
    return changePage(ctx, opened, { values, errors: [{ key: 'what_provider_does', message: t('error_no_change') }], status: 400 });
  }

  const keys = Object.keys(stored);
  // Before the first signatures the new version is the next one too: the one it replaces
  // was never in force, stays in the history, and both sign the new one.
  await ctx.db.prepare(
    `INSERT INTO agreement_version (agreement_id, version, written_by, diff, ${keys.join(', ')})
     VALUES (?, ?, ?, ?, ${keys.map(() => '?').join(', ')})`,
  ).bind(opened.agreement.id, base.from.version + 1, ctx.person.id, JSON.stringify(diff), ...keys.map((k) => stored[k])).run();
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

// ---------- payments and units ----------

// The entry being corrected, from ?correct=<id>: one of this agreement's live entries
// that a person recorded (never a sale), or null.
async function correctable(ctx, opened, idText) {
  if (!/^[1-9]\d{0,15}$/.test(idText ?? '')) return null;
  const all = await entriesOf(ctx.db, opened);
  const e = liveEntries(all).find((x) => x.id === Number(idText));
  return e && e.kind !== 'sale' ? e : null;
}

const showPayments = async (ctx, opened) => {
  const id = new URL(ctx.request.url).searchParams.get('correct');
  return paymentsPage(ctx, opened, { correcting: id ? await correctable(ctx, opened, id) : null });
};

// Reads and checks one entry. Returns { entry } or { error }.
//   replacing  the entry a correction replaces: what it moved doesn't count against what is left
async function readEntry(ctx, opened, values, replacing = null) {
  const version = opened.inForce;
  if (!kindsFor(version).includes(values.kind)) return { error: t('error_entry_kind') };
  const onDate = parseDate(values.on_date);
  if (!onDate) return { error: t('error_entry_date') };
  // An entry records something that already happened, after the agreement was signed.
  if (onDate > today(ctx.env)) return { error: t('error_entry_date_future') };
  const from = opened.agreement.signed_on;
  if (from && onDate < from) return { error: t('error_entry_date_before', { date: formatDate(from) }) };

  const entries = liveEntries(await entriesOf(ctx.db, opened)).filter((e) => !replacing || e.id !== replacing.id);
  const listed = await listedUnitsOf(ctx.db, opened);
  const p = paidAndOwed({ version, entries, reports: await reportsOf(ctx.db, opened), listed });
  let amount = null;
  let units = null;
  if (UNIT_KINDS.has(values.kind)) {
    units = /^\d+$/.test(values.units ?? '') ? Number(values.units) : 0;
    if (!Number.isSafeInteger(units) || units < 1) return { error: t('error_entry_units') };
    const left = p.goods ? p.goods.left : 0;
    if (units > left) return { error: t('error_entry_units_left', { left, units }) };
  } else {
    amount = parseMoney(values.amount);
    if (amount === null || amount <= 0) return { error: t('error_entry_amount') };
    if (values.kind === 'money installment' && amount > p.money.left) {
      return { error: t('error_entry_money_over', { left: formatMoney(p.money.left, ctx.env) }) };
    }
    if (values.kind === 'revenue-share payment' && p.share && p.share.cap != null && amount > p.share.left) {
      return { error: t('error_entry_share_over', { left: formatMoney(p.share.left, ctx.env) }) };
    }
  }
  return { entry: { kind: values.kind, amount, units, onDate } };
}

const insertEntry = (ctx, opened, e, { corrects = null, removed = 0 } = {}) => ctx.db.prepare(
  'INSERT INTO entry (agreement_id, kind, amount, units, on_date, entered_by, corrects_id, removed) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
).bind(opened.agreement.id, e.kind, e.amount, e.units, e.onDate, ctx.person.id, corrects, removed).run();

async function addEntry(ctx, opened) {
  const values = await readForm(ctx.request);
  if (!opened.inForce) return paymentsPage(ctx, opened, { error: t('entry_needs_in_force'), status: 409 });
  const { entry, error } = await readEntry(ctx, opened, values);
  if (error) return paymentsPage(ctx, opened, { error, values, status: 400 });
  await insertEntry(ctx, opened, entry);
  return redirect(`/agreements/${opened.agreement.id}/payments#entries`);
}

// A correction: a new entry pointing at the one it replaces; the old one stays.
async function correctEntry(ctx, opened) {
  const values = await readForm(ctx.request);
  if (!opened.inForce) return paymentsPage(ctx, opened, { error: t('entry_needs_in_force'), status: 409 });
  const old = await correctable(ctx, opened, ctx.params.entry);
  if (!old) return paymentsPage(ctx, opened, { error: t('error_entry_cant_correct'), status: 409 });
  const { entry, error } = await readEntry(ctx, opened, values, old);
  if (error) return paymentsPage(ctx, opened, { error, values, correcting: old, status: 400 });
  await insertEntry(ctx, opened, entry, { corrects: old.id });
  return redirect(`/agreements/${opened.agreement.id}/payments#entries`);
}

// A removal: a correction that counts for nothing; the old line stays, crossed out.
async function removeEntry(ctx, opened) {
  const old = await correctable(ctx, opened, ctx.params.entry);
  if (!old) return paymentsPage(ctx, opened, { error: t('error_entry_cant_correct'), status: 409 });
  await insertEntry(ctx, opened, { kind: old.kind, amount: old.amount, units: old.units, onDate: old.on_date }, { corrects: old.id, removed: 1 });
  return redirect(`/agreements/${opened.agreement.id}/payments#entries`);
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
  { method: 'GET', path: '/agreements/:id/payments', handler: party(showPayments) },
  { method: 'POST', path: '/agreements/:id/payments', handler: party(addEntry) },
  { method: 'POST', path: '/agreements/:id/payments/:entry/correct', handler: party(correctEntry) },
  { method: 'POST', path: '/agreements/:id/payments/:entry/remove', handler: party(removeEntry) },
  { method: 'GET', path: '/agreements/:id/original', handler: party(original) },
];
