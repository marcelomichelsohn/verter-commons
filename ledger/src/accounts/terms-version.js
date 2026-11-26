// The version of the terms: a short hash of the exact text the terms page shows (the
// alpha warning and the terms of service). Change a word in either file and the version
// changes, so everyone is asked to accept the terms again.
import { alphaWarning, termsOfService } from '../commons.js';
import { sha256Hex } from './tokens.js';

const VERSION_LENGTH = 16;

export function termsText() {
  const alpha = alphaWarning();
  return [alpha.heading, alpha.short, alpha.list, termsOfService()].join('\n\n');
}

// Worked out once per isolate: the files can't change while it runs.
let version;
export const termsVersion = () => {
  version ??= sha256Hex(termsText()).then((hex) => hex.slice(0, VERSION_LENGTH));
  return version;
};
