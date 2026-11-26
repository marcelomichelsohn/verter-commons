// The signing day is the ledger's local day, not the UTC one: the second signature lands
// late in the evening in the ledger's time zone, when it is already the next day in UTC.
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { setup, captureLog } from '../helpers/worker.js';
import { providerAndClient, writeAgreement, sign } from '../helpers/agreements.js';

// 22:30 on 25 Nov 2026 in America/Sao_Paulo; 01:30 on the 26th in UTC.
const LATE_EVENING = new Date('2026-11-26T01:30:00.000Z');

let env, dispose, log;
beforeAll(async () => { ({ env, dispose } = await setup()); log = captureLog(); });
afterAll(async () => { vi.useRealTimers(); log.stop(); await dispose(); });

describe('the ledger\'s time zone', () => {
  it('an agreement signed late in the evening is signed on the local day', async () => {
    expect(env.LEDGER_TIMEZONE).toBe('America/Sao_Paulo');
    const p = await providerAndClient(env, log);
    const id = await writeAgreement(p.provider, p.clientId);
    await sign(p.provider, id);
    // Only the clock the Worker reads is moved; the database keeps its own.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(LATE_EVENING);
    try {
      await sign(p.client, id);
    } finally {
      vi.useRealTimers();
    }
    const row = await env.DB.prepare('SELECT signed_on FROM agreement WHERE id = ?').bind(id).first();
    expect(row.signed_on).toBe('2026-11-25');
  });
});
