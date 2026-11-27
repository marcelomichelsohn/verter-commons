// The providers page: public, no sign-in. Each provider writes their own entry and
// appears only once they have; a made-up provider carries the label.
import { words } from '../commons.js';
import { personName } from '../guards/index.js';
import { html, raw, say } from '../pages/html.js';
import { page, redirect } from '../pages/layout.js';
import { field, form, readForm } from '../pages/form.js';

const t = words('providers');
const MAX = { shown_name: 80, offers: 600, contact: 200, links: 400 };

async function providersPage(ctx) {
  const { results } = await ctx.db.prepare(
    `SELECT e.*, p.made_up FROM provider_entry e JOIN person p ON p.id = e.person_id
      WHERE p.is_provider = 1 ORDER BY e.shown_name COLLATE NOCASE, e.person_id`,
  ).all();
  return page(ctx, {
    title: t('title'),
    body: html`<p>${say(t, 'intro')}</p>
      ${ctx.person?.is_provider === 1 ? html`<p><a href="/providers/mine">${say(t, 'mine_link')}</a></p>` : ''}
      ${results.length === 0 ? html`<p>${say(t, 'none')}</p>` : results.map((e) => html`<section>
        <h2>${raw(personName({ first_name: e.shown_name, made_up: e.made_up }))}</h2>
        <p>${say(t, 'offers', { text: e.offers })}</p>
        <p>${say(t, 'contact', { text: e.contact })}</p>
        ${e.links ? html`<p>${say(t, 'links', { text: e.links })}</p>` : ''}</section>`)}`,
  });
}

const myEntry = (ctx) => ctx.db.prepare('SELECT * FROM provider_entry WHERE person_id = ?').bind(ctx.person.id).first();

async function minePage(ctx, { values = null, error = null, status = 200 } = {}) {
  if (ctx.person.is_provider !== 1) return page(ctx, { title: t('mine_title'), status: 403, body: html`<p>${say(t, 'only_providers')}</p>` });
  const entry = await myEntry(ctx);
  const v = values ?? entry ?? {};
  return page(ctx, {
    title: t('mine_title'),
    status,
    body: html`<p>${say(t, 'mine_intro')}</p>
      ${form({
        action: '/providers/mine',
        button: t('save_button'),
        error,
        fields: [
          field({ name: 'shown_name', label: t('name_label'), value: v.shown_name ?? '', help: t('name_help') }),
          field({ name: 'offers', type: 'textarea', label: t('offers_label'), value: v.offers ?? '' }),
          field({ name: 'contact', label: t('contact_label'), value: v.contact ?? '', help: t('contact_help') }),
          field({ name: 'links', label: t('links_label'), value: v.links ?? '', required: false }),
        ],
      })}
      ${entry ? form({ action: '/providers/mine/remove', button: t('remove_button'), look: 'bark' }) : ''}
      <p><a href="/providers">${t('title')}</a></p>`,
  });
}

async function save(ctx) {
  if (ctx.person.is_provider !== 1) return minePage(ctx);
  const values = await readForm(ctx.request);
  const cut = (k) => (values[k] ?? '').slice(0, MAX[k]);
  const row = { shown_name: cut('shown_name'), offers: cut('offers'), contact: cut('contact'), links: cut('links') };
  if (!row.shown_name || !row.offers || !row.contact) return minePage(ctx, { values, error: t('error_missing'), status: 400 });
  await ctx.db.prepare(
    `INSERT INTO provider_entry (person_id, shown_name, offers, contact, links) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (person_id) DO UPDATE SET shown_name = excluded.shown_name, offers = excluded.offers,
       contact = excluded.contact, links = excluded.links, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
  ).bind(ctx.person.id, row.shown_name, row.offers, row.contact, row.links || null).run();
  return redirect('/providers');
}

async function remove(ctx) {
  await ctx.db.prepare('DELETE FROM provider_entry WHERE person_id = ?').bind(ctx.person.id).run();
  return redirect('/providers/mine');
}

// '/providers/mine' comes before nothing that would match it: the public page has no :id.
export const routes = [
  { method: 'GET', path: '/providers', handler: providersPage },
  { method: 'GET', path: '/providers/mine', handler: (ctx) => minePage(ctx), signedIn: true },
  { method: 'POST', path: '/providers/mine', handler: save, signedIn: true },
  { method: 'POST', path: '/providers/mine/remove', handler: remove, signedIn: true },
];
