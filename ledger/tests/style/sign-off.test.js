// The look is the signed pack: tokens.css and pack.css must be the signed bytes
// (style/sign-off.md), and site.css and landing.css must bring no colour or timing of their own.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import worker from '../../src/index.js';
import { STYLESHEET_PATH } from '../../src/pages/style.js';
import { setup } from '../helpers/worker.js';

const style = (file) => readFileSync(new URL(`../../../style/${file}`, import.meta.url));
const signOff = style('sign-off.md').toString();

describe('the signed pack', () => {
  for (const file of ['tokens.css', 'pack.css']) {
    it(`${file} is the signed file, byte for byte`, () => {
      const row = signOff.match(new RegExp(`^\\| ${file.replace('.', '\\.')} \\| (\\d+) \\| ([0-9a-f]{64}) \\|$`, 'm'));
      expect(row, `no line for ${file} in sign-off.md`).not.toBeNull();
      const bytes = style(file);
      expect(bytes.length).toBe(Number(row[1]));
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(row[2]);
    });
  }

  for (const file of ['site.css', 'landing.css', 'pages-agreements.css', 'pages-market.css', 'pages-people.css']) it(`${file} defines no colour, no token and no timing of its own`, () => {
    const css = style(file).toString().replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(rgb|rgba|hsl|hsla|oklch|color-mix)\(/);
    expect(css).not.toContain(':root');
    expect(css).not.toMatch(/\d+m?s\b(?![a-z-])/);
  });

  it('the pages link the stylesheet, and it is served with all four files', async () => {
    const { env, dispose } = await setup();
    try {
      const home = await (await worker.fetch(new Request('http://localhost:8787/'), env)).text();
      expect(home).toContain(`href="${STYLESHEET_PATH}"`);
      const res = await worker.fetch(new Request(`http://localhost:8787${STYLESHEET_PATH}`), env);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/css');
      const css = await res.text();
      for (const file of ['tokens.css', 'pack.css', 'site.css', 'landing.css', 'pages-agreements.css', 'pages-market.css', 'pages-people.css']) expect(css).toContain(style(file).toString());
    } finally {
      await dispose();
    }
  });
});
