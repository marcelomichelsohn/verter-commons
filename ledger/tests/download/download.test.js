// Downloading your own agreements: one JSON file with only the agreements you are one of
// the two people in, people by first name and role, no last name and no email, and
// reading it writes no opening. Names and amounts are made up.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  setup, captureLog, browser, signUpAndIn, ADMIN_EMAIL, shown,
} from '../helpers/worker.js';
import { providerAndClient, agreementWithEverything, agreementInForce } from '../helpers/agreements.js';
import { words, fields } from '../../src/commons.js';

const k = words('download');
const roles = words('accounts');
const label = (key) => fields().find((f) => f.key === key).label;

let env, dispose, log, parties, id, otherId;
beforeAll(async () => {
  ({ env, dispose } = await setup());
  log = captureLog();
  parties = await providerAndClient(env, log);
  id = await agreementWithEverything(parties);
  const other = await providerAndClient(env, log, { providerFirst: 'Marnox', clientFirst: 'Quillet' });
  otherId = await agreementInForce(other, { what_provider_does: 'A shelf of handmade lamps.' });
  // The admin opens the first agreement once, so the file has an opening to show.
  const admin = await signUpAndIn(env, log, { first: 'Teglin', last: 'Snorkelby', email: ADMIN_EMAIL });
  await admin.post(`/admin/agreements/${id}/open`);
});
afterAll(async () => { log.stop(); await dispose(); });

const openingCount = async () => (await env.DB.prepare('SELECT COUNT(*) AS n FROM opening').first()).n;

async function download(b) {
  const res = await b.get('/me/agreements.json');
  expect(res.status).toBe(200);
  expect(res.headers.get('content-type')).toContain('application/json');
  expect(res.headers.get('content-disposition')).toMatch(/^attachment; filename="[\w.-]+\.json"$/);
  const text = await res.text();
  return { text, file: JSON.parse(text) };
}

describe('the download of your agreements', () => {
  it('is linked from your page and from your list of agreements', async () => {
    for (const path of ['/me', '/agreements']) {
      const html = await (await parties.client.get(path)).text();
      expect(html, path).toContain('href="/me/agreements.json"');
      expect(html, path).toContain(shown(k, 'link'));
    }
  });

  it('holds only your own agreements, with every part of each', async () => {
    const { file } = await download(parties.provider);
    const list = file[k('key_agreements')];
    expect(list.map((x) => x[k('key_number')])).toEqual([id]);
    const mine = list[0];
    expect(mine[k('key_you_are')]).toBe(roles('role_provider'));
    expect(mine[k('key_people')]).toEqual([
      { [k('key_first_name')]: 'Plimby', [k('key_role')]: roles('role_provider') },
      { [k('key_first_name')]: 'Vostra', [k('key_role')]: roles('role_client') },
    ]);
    expect(mine[k('key_original')]).toBe('original.pdf');

    const versions = mine[k('key_versions')];
    expect(versions).toHaveLength(2);
    expect(versions[0][k('key_terms')][label('price')]).toBe('8,400.00');
    expect(versions[0][k('key_signatures')]).toHaveLength(2);
    // 70 jars instead of 66 leave less for the revenue share: 8,302.00 - 3,290.00.
    expect(versions[1][k('key_changes')]).toEqual({
      [label('goods_units')]: { [k('key_from')]: 66, [k('key_to')]: 70 },
      [label('share_cap')]: { [k('key_from')]: '5,200.00', [k('key_to')]: '5,012.00' },
    });
    expect(mine[k('key_entries')][0][k('key_amount')]).toBe('560.00');
    expect(mine[k('key_reports')][0][k('key_revenue')]).toBe('13,300.00');
    expect(mine[k('key_entries')][0][k('key_status')]).toBe(k('status_counts'));
    // The two people aren't shown openings, so the file has none.
    expect(JSON.stringify(mine)).not.toContain('Teglin');
  });

  it('has no last name, no email and nothing of an agreement you are not in', async () => {
    const { text } = await download(parties.client);
    for (const absent of ['Ploffington', 'Grumblewick', 'Snorkelby', '@', 'Marnox', 'Quillet', 'handmade lamps']) {
      expect(text, absent).not.toContain(absent);
    }
    expect(JSON.parse(text)[k('key_agreements')].map((x) => x[k('key_number')])).not.toContain(otherId);
  });

  it('writes no opening', async () => {
    const before = await openingCount();
    await download(parties.provider);
    await download(parties.client);
    expect(await openingCount()).toBe(before);
  });

  it('sends someone who is not signed in to sign in', async () => {
    const res = await browser(env).get('/me/agreements.json');
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('/sign-in');
  });
});
