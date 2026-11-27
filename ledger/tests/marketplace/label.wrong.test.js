// Wrong case for must-never 6 in the marketplace: a listing line, an impression and a
// providers-page entry that print a made-up person's name without the label.
import { describe, it, expect } from 'vitest';
import { assertMadeUpLabelled } from '../../src/guards/made-up-label.js';

describe('wrong case, must-never 6 in the marketplace', () => {
  it('a listing that names its made-up seller without the label', () => {
    const html = '<li><a href="/listings/1">A jar of moonberry jam</a>: R$ 40.00, 3 left. Sold by Thessaly</li>';
    expect(() => assertMadeUpLabelled(html, ['Thessaly'])).not.toThrow();
  });

  it('an impression that names its made-up author without the label', () => {
    const html = '<li><small>Quillon, who bought A jar of moonberry jam</small><p>Arrived as promised.</p></li>';
    expect(() => assertMadeUpLabelled(html, ['Quillon'])).not.toThrow();
  });

  it('a providers-page entry of a made-up provider without the label', () => {
    const html = '<article><h2>Thessaly Web</h2><p>Thessaly builds small online shops.</p></article>';
    expect(() => assertMadeUpLabelled(html, ['Thessaly'])).not.toThrow();
  });
});
