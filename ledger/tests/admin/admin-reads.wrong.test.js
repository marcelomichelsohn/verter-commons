// Wrong case for the admin's read path: the admin's read-only page drawn from records
// read straight from the database, around openForAdmin, so no opening is written. The
// openings check must catch it.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog, signUpAndIn, ADMIN_EMAIL } from '../helpers/worker.js';
import { providerAndClient, agreementInForce } from '../helpers/agreements.js';
import { assertReadLeavesOpening, versionInForce } from '../../src/guards/index.js';
import { findByEmail, findById } from '../../src/accounts/people.js';
import { agreementPage } from '../../src/agreements/page.js';

describe('wrong case, must-never 1 on the admin\'s page', () => {
  let env, dispose, log, id, admin;
  beforeAll(async () => {
    ({ env, dispose } = await setup());
    log = captureLog();
    id = await agreementInForce(await providerAndClient(env, log));
    await signUpAndIn(env, log, { first: 'Teglin', last: 'Snorkelby', email: ADMIN_EMAIL });
    admin = await findByEmail(env.DB, ADMIN_EMAIL);
  });
  afterAll(async () => { log.stop(); await dispose(); });

  it('an admin read path that shows the details without writing an opening', async () => {
    const brokenReadPath = async (db, { agreementId }) => {
      const agreement = await db.prepare('SELECT * FROM agreement WHERE id = ?').bind(agreementId).first();
      const opened = {
        agreement,
        inForce: await versionInForce(db, agreementId),
        provider: await findById(db, agreement.provider_id),
        client: await findById(db, agreement.client_id),
        role: null, me: null, other: null,
      };
      const ctx = { db, env, person: admin, url: new URL('http://localhost:8787/admin') };
      return (await agreementPage(ctx, opened, { readOnly: true })).text();
    };
    await assertReadLeavesOpening(env.DB, { personId: admin.id, agreementId: id, whoKind: 'admin' }, brokenReadPath);
    expect(true).toBe(true);
  });
});
