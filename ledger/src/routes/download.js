// Download your own agreements: one JSON file with every agreement the signed-in person
// is one of the two people in. Each agreement is read through openForParty, so nothing of
// an agreement they are not part of can get in, and a party reading their own writes no
// opening. People appear by first name and role; no email and no last name is written.
// The names inside the file come from commons/pages/download.md.
import { words, versionFields } from '../commons.js';
import { personNameText } from '../guards/index.js';
import { formatAmount, today } from '../pages/format.js';
import { nowIso } from '../accounts/tokens.js';
import {
  openForParty, versionsOf, entriesOf, reportsOf, openingsOf,
} from '../agreements/read.js';
import { kindWord } from '../agreements/page.js';

const t = words('download');
const roleWord = (role) => words('accounts')(`role_${role}`);

// A stored value as the file shows it: amounts like the pages do, installments as a list.
function plainValue(f, value) {
  if (value == null || value === '') return null;
  if (f.kind === 'money') return formatAmount(value);
  if (f.kind === 'installments') {
    const list = typeof value === 'string' ? JSON.parse(value) : value;
    return list.map((i) => ({ [t('key_amount')]: formatAmount(i.amount), [t('key_due')]: i.due }));
  }
  return value;
}

function agreementFile(opened, { versions, entries, reports, openings, originalName }) {
  const fields = versionFields();
  const byKey = new Map(fields.map((f) => [f.key, f]));
  const roleOf = (id) => (id === opened.provider.id ? 'provider' : 'client');
  const who = (id) => {
    const p = id === opened.provider.id ? opened.provider : opened.client;
    return { [t('key_first_name')]: personNameText(p), [t('key_role')]: roleWord(roleOf(id)) };
  };
  const changes = (diff) => (diff ? Object.fromEntries(Object.entries(JSON.parse(diff)).map(([key, { from, to }]) => {
    const f = byKey.get(key) ?? { label: key, kind: 'text' };
    return [f.label, { [t('key_from')]: plainValue(f, from), [t('key_to')]: plainValue(f, to) }];
  })) : null);
  const amount = (cents) => formatAmount(cents);

  return {
    [t('key_number')]: opened.agreement.id,
    [t('key_people')]: [who(opened.provider.id), who(opened.client.id)],
    [t('key_you_are')]: roleWord(opened.role),
    [t('key_signed_on')]: opened.agreement.signed_on,
    [t('key_signed_outside_on')]: opened.agreement.signed_outside_on,
    [t('key_original')]: originalName,
    [t('key_versions')]: versions.map((v) => ({
      [t('key_version')]: v.version,
      [t('key_written_by')]: who(v.written_by),
      [t('key_written_at')]: v.written_at,
      [t('key_terms')]: Object.fromEntries(fields.map((f) => [f.label, plainValue(f, v[f.key])])),
      [t('key_changes')]: changes(v.diff),
      [t('key_signatures')]: v.signatures.map((s) => ({ [t('key_signed_by')]: who(s.person_id), [t('key_signed_at')]: s.signed_at })),
    })),
    [t('key_entries')]: entries.map((e) => ({
      [t('key_day')]: e.on_date,
      [t('key_what_happened')]: kindWord(e.kind),
      [t('key_amount')]: e.amount == null ? null : amount(e.amount),
      [t('key_units')]: e.units,
      [t('key_entered_by')]: who(e.entered_by),
      [t('key_entered_at')]: e.entered_at,
    })),
    [t('key_reports')]: reports.map((r) => ({
      [t('key_month')]: r.period,
      [t('key_revenue')]: amount(r.revenue),
      [t('key_costs')]: amount(r.costs),
      [t('key_taxes')]: amount(r.taxes),
      [t('key_net_profit')]: amount(r.net_profit),
      [t('key_sent_by')]: who(r.uploaded_by),
      [t('key_sent_at')]: r.uploaded_at,
    })),
    [t('key_openings')]: openings.map((o) => ({
      [t('key_opened_as')]: t(o.who_kind === 'admin' ? 'opened_as_admin' : 'opened_as_visitor'),
      [t('key_opened_by')]: o.who_first_name == null ? null
        : personNameText({ first_name: o.who_first_name, made_up: o.who_made_up }),
      [t('key_opened_at')]: o.opened_at,
    })),
  };
}

async function originalNameOf(env, opened) {
  const key = opened.agreement.original_file;
  if (!key) return null;
  const head = await env.FILES.head(key);
  return head?.customMetadata?.filename || null;
}

async function download(ctx) {
  const { results } = await ctx.db.prepare(
    'SELECT id FROM agreement WHERE provider_id = ?1 OR client_id = ?1 ORDER BY id',
  ).bind(ctx.person.id).all();
  const agreements = [];
  for (const { id } of results) {
    const opened = await openForParty(ctx, id);
    if (!opened) continue;
    agreements.push(agreementFile(opened, {
      versions: await versionsOf(ctx.db, opened),
      entries: await entriesOf(ctx.db, opened),
      reports: await reportsOf(ctx.db, opened),
      openings: await openingsOf(ctx.db, opened, ctx.person),
      originalName: await originalNameOf(ctx.env, opened),
    }));
  }
  const file = {
    [t('key_about')]: t('about', { currency: ctx.env.LEDGER_CURRENCY, zone: ctx.env.LEDGER_TIMEZONE }),
    [t('key_downloaded_at')]: nowIso(),
    [t('key_currency')]: ctx.env.LEDGER_CURRENCY,
    [t('key_agreements')]: agreements,
  };
  const filename = t('file_name', { date: today(ctx.env) }).replace(/[^\w.\-]+/g, '_');
  return new Response(JSON.stringify(file, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="${filename}"`,
      'x-content-type-options': 'nosniff',
      'cache-control': 'private, no-store',
    },
  });
}

export const routes = [
  { method: 'GET', path: '/me/agreements.json', handler: download, signedIn: true },
];
