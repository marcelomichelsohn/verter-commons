// Signing and changing: a version with one signature is not in force, a version with
// no change is refused, only one version waits at a time, and a version in force is
// never withdrawn.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog } from '../helpers/worker.js';
import {
  providerAndClient, writeAgreement, agreementInForce, sign, waitingVersionId, termsForm, section,
} from '../helpers/agreements.js';
import { words } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-notice.js';

const t = words('agreements');
const says = async (res, key) => expect(await res.text()).toContain(escapeHtml(t(key)));

let env, dispose, log, p;
beforeAll(async () => {
  ({ env, dispose } = await setup());
  log = captureLog();
  p = await providerAndClient(env, log);
});
afterAll(async () => { log.stop(); await dispose(); });

describe('signing', () => {
  it('a version with one signature is not in force on the page', async () => {
    const id = await writeAgreement(p.provider, p.clientId);
    await sign(p.provider, id);
    const html = await (await p.client.get(`/agreements/${id}`)).text();
    expect(html).toContain(t('none_in_force'));
    expect(section(html, 'paid')).toContain(t('paid_not_in_force'));
    // The signature still missing is a tag of its own.
    expect(section(html, 'waiting')).toContain(`">${escapeHtml(t('not_signed_yet', { name: 'Vostra' }))}</span>`);
    const row = await env.DB.prepare('SELECT signed_on FROM agreement WHERE id = ?').bind(id).first();
    expect(row.signed_on).toBeNull();
  });

  it('signing twice is refused', async () => {
    const id = await writeAgreement(p.provider, p.clientId);
    const versionId = await waitingVersionId(p.provider, id);
    await p.provider.post(`/agreements/${id}/sign`, { version_id: versionId });
    const res = await p.provider.post(`/agreements/${id}/sign`, { version_id: versionId });
    expect(res.status).toBe(409);
    await says(res, 'sign_refused_already');
    const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM signature WHERE version_id = ?').bind(versionId).first()).n;
    expect(n).toBe(1);
  });

  it('a version in force can\'t be signed again', async () => {
    const id = await agreementInForce(p);
    const v1 = (await env.DB.prepare('SELECT id FROM agreement_version WHERE agreement_id = ?').bind(id).first()).id;
    const res = await p.client.post(`/agreements/${id}/sign`, { version_id: String(v1) });
    expect(res.status).toBe(409);
    await says(res, 'sign_refused_not_waiting');
  });
});

describe('changing', () => {
  let id;
  beforeAll(async () => { id = await agreementInForce(p); });

  it('a version with no change is refused', async () => {
    const res = await p.client.post(`/agreements/${id}/change`, termsForm());
    expect(res.status).toBe(400);
    await says(res, 'error_no_change');
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM agreement_version WHERE agreement_id = ?').bind(id).first()).n).toBe(1);
  });

  it('the change form starts from the version in force', async () => {
    const html = await (await p.client.get(`/agreements/${id}/change`)).text();
    expect(html).toContain('name="goods_units" value="66"');
    expect(html).toContain('name="money_installments_amount_0" value="560.00"');
  });

  it('only one version waits at a time', async () => {
    expect((await p.client.post(`/agreements/${id}/change`, termsForm({ goods_units: '60' }))).status).toBe(303);
    const res = await p.provider.post(`/agreements/${id}/change`, termsForm({ goods_units: '61' }));
    expect(res.status).toBe(409);
    await says(res, 'change_one_waiting');
  });

  it('only the person who wrote a waiting version can withdraw it, and it goes with its signatures', async () => {
    const versionId = await waitingVersionId(p.provider, id);
    await sign(p.provider, id);
    let res = await p.provider.post(`/agreements/${id}/withdraw`, { version_id: versionId });
    expect(res.status).toBe(409);
    await says(res, 'withdraw_refused');
    res = await p.client.post(`/agreements/${id}/withdraw`, { version_id: versionId });
    expect(res.status).toBe(303);
    expect(await env.DB.prepare('SELECT id FROM agreement_version WHERE id = ?').bind(versionId).first()).toBeNull();
    expect(await env.DB.prepare('SELECT id FROM signature WHERE version_id = ?').bind(versionId).first()).toBeNull();
  });

  it('a version in force can\'t be withdrawn', async () => {
    const v1 = (await env.DB.prepare('SELECT id FROM agreement_version WHERE agreement_id = ? AND version = 1').bind(id).first()).id;
    const res = await p.provider.post(`/agreements/${id}/withdraw`, { version_id: String(v1) });
    expect(res.status).toBe(409);
    await says(res, 'withdraw_refused');
    expect(await env.DB.prepare('SELECT id FROM agreement_version WHERE id = ?').bind(v1).first()).not.toBeNull();
  });

  it('a first version withdrawn before both signed leaves the agreement withdrawn', async () => {
    const other = await writeAgreement(p.provider, p.clientId);
    const versionId = await waitingVersionId(p.provider, other);
    expect((await p.provider.post(`/agreements/${other}/withdraw`, { version_id: versionId })).status).toBe(303);
    expect(await (await p.provider.get('/agreements')).text()).toContain(t('state_withdrawn'));
    expect(await (await p.client.get(`/agreements/${other}`)).text()).toContain(t('withdrawn_note'));
  });
});
