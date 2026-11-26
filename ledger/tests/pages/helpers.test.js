import { describe, it, expect } from 'vitest';
import {
  formatMoney, parseMoney, formatDate, parseDate, formatMoment, today,
} from '../../src/pages/format.js';
import { LEDGER_TIMEZONE } from '../helpers/worker.js';

const env = { LEDGER_TIMEZONE };
import { markdown } from '../../src/pages/markdown.js';
import { html, raw } from '../../src/pages/html.js';

describe('money and dates on pages', () => {
  it('shows cents as 1,500.00 with the ledger currency', () => {
    expect(formatMoney(150000, { LEDGER_CURRENCY: 'BRL' })).toBe('R$ 1,500.00');
    expect(formatMoney(5, { LEDGER_CURRENCY: 'BRL' })).toBe('R$ 0.05');
    expect(formatMoney(123456789, {})).toBe('R$ 1,234,567.89');
  });
  it('reads amounts typed as 1,500.00 or 1500', () => {
    expect(parseMoney('1,500.00')).toBe(150000);
    expect(parseMoney('1500')).toBe(150000);
    expect(parseMoney('1500.5')).toBe(150050);
    expect(parseMoney('1.500,00')).toBeNull();
    expect(parseMoney('abc')).toBeNull();
  });
  it('shows the month by name', () => {
    expect(formatDate('2026-11-05')).toBe('5 Nov 2026');
    expect(formatDate('2026-09-13T09:00:00.000Z', env)).toBe('13 Sep 2026');
    expect(parseDate('2026-02-30')).toBeNull();
    expect(parseDate('2026-02-28')).toBe('2026-02-28');
  });
});

describe('the ledger\'s clock', () => {
  // 01:30 UTC on the 26th is still the evening of the 25th in the ledger's zone.
  const lateEvening = '2026-11-26T01:30:00.000Z';
  it('today and stored moments are on the ledger\'s clock, not UTC', () => {
    expect(LEDGER_TIMEZONE).toBe('America/Sao_Paulo');
    expect(today(env, new Date(lateEvening))).toBe('2026-11-25');
    expect(formatDate(lateEvening, env)).toBe('25 Nov 2026');
    expect(formatMoment(lateEvening, env)).toEqual({ date: '25 Nov 2026', time: '22:30' });
    expect(formatMoment('2026-11-26T03:05:00.000Z', env)).toEqual({ date: '26 Nov 2026', time: '00:05' });
  });
  it('a plain day is shown as it is, and a moment needs the time zone', () => {
    expect(formatDate('2026-11-26')).toBe('26 Nov 2026');
    expect(() => formatDate(lateEvening, {})).toThrow(/LEDGER_TIMEZONE/);
    expect(() => today({})).toThrow(/LEDGER_TIMEZONE/);
  });
});

describe('HTML on pages', () => {
  it('escapes by default', () => {
    expect(String(html`<p>${'<b>&'}</p>`)).toBe('<p>&lt;b&gt;&amp;</p>');
    expect(String(html`<p>${raw('<b>ok</b>')}</p>`)).toBe('<p><b>ok</b></p>');
  });
  it('renders headings, paragraphs and lists from markdown, escaped', () => {
    const out = String(markdown('# Title\n\nA line\nand more.\n\n- one\n- **two**\n\n1. first\n2. <second>', { shift: 1 }));
    expect(out).toBe('<h2>Title</h2>\n<p>A line and more.</p>\n<ul><li>one</li><li><strong>two</strong></li></ul>\n<ol><li>first</li><li>&lt;second&gt;</li></ol>');
  });
});
