// How a sign-in link reaches a person. Printing it to the log is only for running the
// ledger on your own machine: the switch lives in .dev.vars (ignored by git), never in wrangler.toml,
// and it is refused on any host but localhost.
import { GuardError } from './guard-error.js';

const RULE = 'sign-in link';
export const PRINT_FLAG = 'LOCAL_PRINT_SIGNIN_LINK';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

// Returns 'log' or 'email'.
export function signInLinkDelivery(env = {}, requestUrl) {
  const flag = env[PRINT_FLAG];
  if (flag == null || flag === '') return 'email';
  const host = new URL(requestUrl).hostname;
  if (!LOCAL_HOSTS.has(host)) throw new GuardError(RULE, `${PRINT_FLAG} is set on a host that is not localhost`);
  return flag === '1' ? 'log' : 'email';
}
