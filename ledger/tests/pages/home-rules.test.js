// The rules files on the Docs page are shown for people: each rule's date with the month
// by name, and no field key, kind or (`key` = value) hint.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, browser } from '../helpers/worker.js';
import { words, fields, rules, drawers } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-notice.js';
import { formatDate } from '../../src/pages/format.js';

const common = words('common');

let env, dispose, html;
beforeAll(async () => {
  ({ env, dispose } = await setup());
  html = await (await browser(env).get('/docs')).text();
});
afterAll(() => dispose());

describe('the Docs page shows the rules for people', () => {
  it('shows every rules file a drawer names', () => {
    const shown = new Set(drawers().flatMap((d) => d.shows.map((s) => s.name)));
    expect(shown.has('each-agreement-decides.md')).toBe(true);
    expect(shown.has('defaults.md')).toBe(true);
  });

  it('has no rule date written the way the files write it', () => {
    expect(html).not.toMatch(/\d{2}\/\d{2}\/\d{4}/);
    expect(html).not.toContain('in force since:');
  });

  it('has no field key in code font, and no default hint', () => {
    for (const f of fields()) expect(html, f.key).not.toContain(`<code>${f.key}</code>`);
    expect(html).not.toMatch(/<code>[a-z_]+<\/code> =/);
  });

  it('shows a rule\'s date with the month by name, in a muted span', () => {
    const r = rules().find((x) => x.file === 'hard-lines.md');
    const since = escapeHtml(common('rule_in_force_since', { date: formatDate(r.date) }));
    expect(since).toMatch(/[A-Z][a-z]{2} \d{4}/);
    expect(html).toContain(`<span class="muted">${since}</span>`);
  });

  it('shows a field as its label and what it means', () => {
    const f = fields().find((x) => x.key === 'price');
    expect(html).toContain(`<strong>${escapeHtml(f.label)}</strong>: ${escapeHtml(f.help)}`);
  });
});
