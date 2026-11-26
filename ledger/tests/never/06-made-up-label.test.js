import { describe, it, expect } from 'vitest';
import { personName, assertMadeUpLabelled, MADE_UP_LABEL } from '../../src/guards/made-up-label.js';
import { neverHappens } from '../../src/commons.js';

describe('must-never 6: a made-up person is never shown as real', () => {
  it('a page that prints names through personName passes', () => {
    const html = `<ul><li>${personName({ first_name: 'Plimby', made_up: 1 })}</li>`
      + `<li>${personName({ first_name: 'Vostra', made_up: 1 })} sold to ${personName({ first_name: 'Plimby', made_up: 1 })}</li></ul>`;
    assertMadeUpLabelled(html, ['Plimby', 'Vostra']);
  });

  it('a real person gets no label and only a first name', () => {
    expect(personName({ first_name: 'Orla', last_name: 'Wexcombe', made_up: 0 })).toBe('Orla');
  });

  it('the label is the word the rules use', () => {
    expect(neverHappens().find((m) => m.number === 6).text).toContain(`"${MADE_UP_LABEL}"`);
  });
});
