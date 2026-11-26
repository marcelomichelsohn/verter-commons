import { describe, it, expect } from 'vitest';
import { assertMadeUpLabelled } from '../../src/guards/made-up-label.js';

describe('wrong case, must-never 6', () => {
  it('a made-up person printed without the label', () => {
    const html = '<ul><li>Plimby</li></ul>';
    expect(() => assertMadeUpLabelled(html, ['Plimby'])).not.toThrow();
  });
});
