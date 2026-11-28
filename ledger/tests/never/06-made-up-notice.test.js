import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { personName, personNameText, MADE_UP_NOTICE, escapeHtml } from '../../src/guards/made-up-notice.js';
import { neverHappens, alphaWarning } from '../../src/commons.js';
import { setup, browser } from '../helpers/worker.js';

let env, dispose;
beforeAll(async () => { ({ env, dispose } = await setup()); });
afterAll(() => dispose());

describe('must-never 6: a made-up person is never shown as real', () => {
  it('every page says at the top that names are made up unless stated differently', async () => {
    const anon = browser(env);
    for (const path of ['/', '/docs', '/providers', '/contribute', '/look-inside', '/sign-in', '/sign-up', '/terms', '/nothing-here']) {
      const html = await (await anon.get(path)).text();
      const top = html.slice(html.indexOf('<body>'), html.indexOf('<header class="vc-top">'));
      expect(top, path).toContain(escapeHtml(MADE_UP_NOTICE));
    }
  });

  it('a name is printed as the first name only, with no tag', () => {
    expect(personName({ first_name: 'Plimby', made_up: 1 })).toBe('Plimby');
    expect(personNameText({ first_name: 'Plimby', made_up: 1 })).toBe('Plimby');
    expect(personName({ first_name: 'Orla', last_name: 'Wexcombe', made_up: 0 })).toBe('Orla');
  });

  it('the notice is the sentence of the alpha warning, and the rule says it', () => {
    expect(alphaWarning().short).toContain(MADE_UP_NOTICE);
    expect(neverHappens().find((m) => m.number === 6).text).toContain('names are made up unless stated differently');
  });
});
