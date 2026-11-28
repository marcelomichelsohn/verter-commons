import { describe, it, expect } from 'vitest';
import { assertMadeUpNotice } from '../../src/guards/made-up-notice.js';

describe('wrong case, must-never 6', () => {
  it('a page that names a made-up person without the notice at the top', () => {
    const html = '<body><p class="vc-alpha">This is an alpha test.</p><ul><li>Plimby</li></ul></body>';
    expect(() => assertMadeUpNotice(html)).not.toThrow();
  });
});
