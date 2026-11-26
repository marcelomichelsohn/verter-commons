// Must-never 5: no real money moves during the alpha. Called when the Worker starts
// handling a request, so a live key stops everything.
import { GuardError } from './guard-error.js';

const RULE = 'must-never 5';
export const TEST_CHAINS = new Map([['84532', 'Base Sepolia']]);

// Which prefix each Stripe key must carry. Restricted keys follow the same rule.
const STRIPE_KEYS = [
  ['STRIPE_SECRET_KEY', ['sk_test_', 'rk_test_']],
  ['STRIPE_PUBLISHABLE_KEY', ['pk_test_']],
];

export function assertTestMode(env = {}) {
  for (const [name, prefixes] of STRIPE_KEYS) {
    const v = env[name];
    if (v != null && v !== '' && !prefixes.some((p) => String(v).startsWith(p))) {
      throw new GuardError(RULE, `${name} is not a Stripe test key`);
    }
  }
  // Any other Stripe value that looks live is refused too.
  for (const [name, v] of Object.entries(env)) {
    if (/^STRIPE_/.test(name) && /^(sk|pk|rk)_live_/.test(String(v))) {
      throw new GuardError(RULE, `${name} is a live Stripe key`);
    }
  }
  const chain = env.CHAIN_ID;
  if (chain != null && chain !== '' && !TEST_CHAINS.has(String(chain))) {
    throw new GuardError(RULE, 'CHAIN_ID is not a known test network');
  }
  if (env.CHAIN_RPC_URL && (chain == null || chain === '')) {
    throw new GuardError(RULE, 'a chain endpoint is set without CHAIN_ID, so the network can not be shown to be a test one');
  }
}
