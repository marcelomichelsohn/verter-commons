// Reads the rules from ../commons/rules/*.md. The files are the source of truth:
// when a line can't be read, this throws instead of guessing, so a broken file
// stops the Worker and the tests rather than silently changing what the system does.
import eachAgreementDecidesMd from '../../commons/rules/each-agreement-decides.md';
import defaultsMd from '../../commons/rules/defaults.md';
import neverHappensMd from '../../commons/rules/never-happens.md';
import hardLinesMd from '../../commons/rules/hard-lines.md';
import principlesMd from '../../commons/rules/principles.md';
import notDecidedMd from '../../commons/rules/not-decided.md';
import textOnlyMd from '../../commons/rules/text-only.md';
// The words on the pages, the alpha warning, the terms and the homepage texts.
import commonPagesMd from '../../commons/pages/common.md';
import accountsPagesMd from '../../commons/pages/accounts.md';
import agreementsPagesMd from '../../commons/pages/agreements.md';
import resultsPagesMd from '../../commons/pages/results.md';
import adminPagesMd from '../../commons/pages/admin.md';
import downloadPagesMd from '../../commons/pages/download.md';
import marketplacePagesMd from '../../commons/pages/marketplace.md';
import contributePagesMd from '../../commons/pages/contribute.md';
import providersPagesMd from '../../commons/pages/providers.md';
import homePagesMd from '../../commons/pages/home.md';
import lookInsidePagesMd from '../../commons/pages/look-inside.md';
import docsPagesMd from '../../commons/pages/docs.md';
import alphaWarningMd from '../../commons/alpha-warning.md';
import costsMd from '../../commons/costs.md';
import termsOfServiceMd from '../../commons/terms-of-service.md';
import introMd from '../../commons/homepage/intro.md';
import networkMd from '../../commons/homepage/network.md';
import stepsMd from '../../commons/homepage/steps.md';
import drawerAgreementMd from '../../commons/docs/how-an-agreement-works.md';
import drawerMarketplaceMd from '../../commons/docs/the-marketplace.md';
import drawerProvidersMd from '../../commons/docs/the-providers.md';
import drawerRulesMd from '../../commons/docs/the-rules.md';
import drawerNeverMd from '../../commons/docs/what-never-happens.md';

// A Worker can't list a folder, so every rules file is imported by name.
// A test compares this list with the folder, so a new file can't be missed.
export const RULE_FILES = {
  'each-agreement-decides.md': eachAgreementDecidesMd,
  'defaults.md': defaultsMd,
  'never-happens.md': neverHappensMd,
  'hard-lines.md': hardLinesMd,
  'principles.md': principlesMd,
  'not-decided.md': notDecidedMd,
  'text-only.md': textOnlyMd,
};

// In these files every list item sets a rule, so an item without a date is a mistake.
// principles.md and not-decided.md also hold explanations and open questions as list
// items; from those, only the dated lines are rules. text-only.md sets no rule: it says
// which rules the system doesn't check, so none of its lines carries a date.
const EVERY_ITEM_IS_A_RULE = new Set([
  'each-agreement-decides.md', 'defaults.md', 'never-happens.md', 'hard-lines.md',
]);

export const FIELD_KINDS = new Set([
  'text', 'money', 'installments', 'percent', 'choice', 'number', 'day of the month', 'date',
]);

const DATE_TAIL = /\s*in force since: (\d{4})-(\d{2})-(\d{2})$/;
const LIST_ITEM = /^\s*(?:- |\d+\. )/;

export class CommonsParseError extends Error {
  constructor(file, lineNo, why) {
    super(`commons/rules/${file} line ${lineNo}: ${why}`);
    this.name = 'CommonsParseError';
  }
}

function isoDate(yyyy, mm, dd, file, lineNo) {
  const d = new Date(Date.UTC(+yyyy, +mm - 1, +dd));
  if (d.getUTCFullYear() !== +yyyy || d.getUTCMonth() !== +mm - 1 || d.getUTCDate() !== +dd) {
    throw new CommonsParseError(file, lineNo, `not a real date: ${yyyy}-${mm}-${dd}`);
  }
  return `${yyyy}-${mm}-${dd}`;
}

// Splits "text in force since: yyyy-mm-dd" into the text and the date, or null.
function splitDate(line, file, lineNo) {
  if (line.includes('in force since') && !DATE_TAIL.test(line)) {
    throw new CommonsParseError(file, lineNo, '"in force since" must end the line as yyyy-mm-dd');
  }
  const m = line.match(DATE_TAIL);
  if (!m) return null;
  return { text: line.slice(0, m.index).trim(), date: isoDate(m[1], m[2], m[3], file, lineNo) };
}

const lines = (md) => md.replace(/\r\n/g, '\n').split('\n');

// ---------- fields ----------

const FIELD_LINE = /^- \*\*(.+?)\*\* \(`([a-z_]+)`, ([^)]+)\):\s*(.*)$/;

// Each field also carries the ## heading it sits under, so the form can group the
// fields the way the file does.
// The words after a field's kind, in each-agreement-decides.md: "optional", "worked out"
// (the form fills it in), the part of the agreement that makes it required, or
// "before YYYY-MM-DD" (only for agreements signed before that day).
const WHEN_REST = "when part of the price isn't paid in money";
const FIELD_CONDITIONS = new Set(['optional', 'worked out', 'with a revenue share', 'with goods or services', WHEN_REST]);

export function parseFields(md, file = 'each-agreement-decides.md') {
  const out = [];
  const seen = new Set();
  let section = null;
  lines(md).forEach((raw, i) => {
    const lineNo = i + 1;
    if (raw.startsWith('## ')) { section = raw.slice(3).trim(); return; }
    if (!LIST_ITEM.test(raw)) return;
    const dated = splitDate(raw, file, lineNo);
    if (!dated) throw new CommonsParseError(file, lineNo, 'a field line has no "in force since" date');
    const m = dated.text.match(FIELD_LINE);
    if (!m) throw new CommonsParseError(file, lineNo, 'not a field line: expected - **Label** (`key`, kind): ...');
    const [, label, key, kindPart, rest] = m;
    const parts = kindPart.split(',').map((s) => s.trim());
    const optional = parts.includes('optional');
    // What makes the line required, besides itself: the part of the agreement it belongs to.
    const when = parts.includes('with a revenue share') ? 'share'
      : parts.includes('with goods or services') ? 'goods'
        : parts.includes(WHEN_REST) ? 'rest' : null;
    const workedOut = parts.includes('worked out');
    const beforeWord = parts.find((x) => /^before \d{4}-\d{2}-\d{2}$/.test(x));
    const before = beforeWord ? beforeWord.slice('before '.length) : null;
    let kind = parts[0];
    let choices;
    if (kind.startsWith('choice:')) {
      choices = kind.slice('choice:'.length).split('|').map((s) => s.trim()).filter(Boolean);
      kind = 'choice';
      if (choices.length < 2) throw new CommonsParseError(file, lineNo, 'a choice needs at least two options');
    }
    if (!FIELD_KINDS.has(kind)) throw new CommonsParseError(file, lineNo, `unknown kind "${kind}"`);
    if (parts.slice(1).some((p) => !FIELD_CONDITIONS.has(p) && !/^before \d{4}-\d{2}-\d{2}$/.test(p))) {
      throw new CommonsParseError(file, lineNo, `unexpected word in "${kindPart}"`);
    }
    if (seen.has(key)) throw new CommonsParseError(file, lineNo, `key ${key} appears twice`);
    seen.add(key);
    let help = rest;
    let example = null;
    const ex = rest.search(/(^|\s)Example: /);
    if (ex >= 0) {
      help = rest.slice(0, ex).trim();
      example = rest.slice(ex).trim().slice('Example: '.length).trim();
    }
    const field = {
      label, key, kind, optional, when, workedOut, before, help, example, section, inForceSince: dated.date,
    };
    if (choices) field.choices = choices;
    out.push(field);
  });
  if (out.length === 0) throw new CommonsParseError(file, 0, 'no fields found');
  return out;
}

// ---------- defaults ----------

const HINT = /\(`([a-z_]+)` = (.+)\)$/;

function hintValue(v, file, lineNo) {
  v = v.trim();
  let m;
  if ((m = v.match(/^"(.*)"$/))) return m[1];
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  if ((m = v.match(/^(\d+(?:\.\d+)?)% of `([a-z_]+)`$/))) return { percent: Number(m[1]), of: m[2] };
  if (/^[a-z][a-z ]*$/.test(v)) return v;
  throw new CommonsParseError(file, lineNo, `can't read the default value "${v}"`);
}

export function parseDefaults(md, file = 'defaults.md') {
  const out = {};
  lines(md).forEach((raw, i) => {
    const lineNo = i + 1;
    if (!LIST_ITEM.test(raw)) return;
    const dated = splitDate(raw, file, lineNo);
    if (!dated) throw new CommonsParseError(file, lineNo, 'a rule line has no "in force since" date');
    const m = dated.text.match(HINT);
    if (!m) {
      if (dated.text.includes('(`')) throw new CommonsParseError(file, lineNo, 'malformed (`key` = value) hint');
      return;
    }
    if (m[1] in out) throw new CommonsParseError(file, lineNo, `two defaults for ${m[1]}`);
    out[m[1]] = hintValue(m[2], file, lineNo);
  });
  return out;
}

// ---------- rules ----------

// What a person reads of a rule: a field line without its key and kind
// ("**The price**: ..."), a default without its (`key` = value) hint. key is the field
// the line is about, when it is about one.
function forPeople(file, text) {
  if (file === 'each-agreement-decides.md') {
    const m = text.match(/^\*\*(.+?)\*\* \(`([a-z_]+)`, [^)]+\):\s*(.*)$/);
    if (m) return { shown: `**${m[1]}**: ${m[3]}`, key: m[2] };
  }
  if (file === 'defaults.md') {
    const m = text.match(HINT);
    if (m) return { shown: text.slice(0, m.index).trim(), key: m[1] };
  }
  return { shown: text, key: null };
}

// Each rule: { file, text, shown, key, date, line, list }, where line is its line in the
// file and list is 'ul' or 'ol' when it is a list item.
export function parseRules(file, md) {
  const strict = EVERY_ITEM_IS_A_RULE.has(file);
  const out = [];
  lines(md).forEach((raw, i) => {
    const lineNo = i + 1;
    const dated = splitDate(raw, file, lineNo);
    if (dated) {
      const text = dated.text.replace(LIST_ITEM, '').trim();
      const list = /^\s*\d+\. /.test(raw) ? 'ol' : (/^\s*- /.test(raw) ? 'ul' : null);
      out.push({ file, text, ...forPeople(file, text), date: dated.date, line: lineNo, list });
    } else if (strict && LIST_ITEM.test(raw)) {
      throw new CommonsParseError(file, lineNo, 'a rule line has no "in force since" date');
    }
  });
  return out;
}

// ---------- never happens ----------

export function parseNeverHappens(md, file = 'never-happens.md') {
  const out = [];
  lines(md).forEach((raw, i) => {
    const lineNo = i + 1;
    const m = raw.match(/^(\d+)\. (.*)$/);
    if (!m) {
      if (/^\s*- /.test(raw)) throw new CommonsParseError(file, lineNo, 'must-nevers are a numbered list');
      return;
    }
    const dated = splitDate(raw, file, lineNo);
    if (!dated) throw new CommonsParseError(file, lineNo, 'a must-never has no "in force since" date');
    const number = Number(m[1]);
    if (number !== out.length + 1) throw new CommonsParseError(file, lineNo, `expected number ${out.length + 1}`);
    out.push({ number, text: dated.text.replace(/^\d+\. /, '') });
  });
  if (out.length === 0) throw new CommonsParseError(file, 0, 'no must-nevers found');
  return out;
}

// ---------- the parsed commons, read once ----------

let cache;
function parsed() {
  if (!cache) {
    const f = parseFields(eachAgreementDecidesMd);
    const d = parseDefaults(defaultsMd);
    const keys = new Set(f.map((x) => x.key));
    for (const k of Object.keys(d)) {
      if (!keys.has(k)) throw new CommonsParseError('defaults.md', 0, `default for unknown field ${k}`);
      const ref = d[k] && d[k].of;
      if (ref && !keys.has(ref)) throw new CommonsParseError('defaults.md', 0, `default refers to unknown field ${ref}`);
    }
    const r = Object.entries(RULE_FILES).flatMap(([file, md]) => parseRules(file, md));
    cache = { fields: f, defaults: d, rules: r, neverHappens: parseNeverHappens(neverHappensMd) };
  }
  return cache;
}

export const fields = () => parsed().fields;
export const defaults = () => parsed().defaults;
export const rules = () => parsed().rules;
export const neverHappens = () => parsed().neverHappens;

// The day the default for a field came into force (its line in defaults.md), or null.
export const defaultSince = (key) => rules().find((r) => r.file === 'defaults.md' && r.key === key)?.date ?? null;

// A rules file in the order it is written: the text between the rules as markdown, and
// each rule as its parsed entry, so a page can show every rule the way people read it.
//   [{ md }, { rule }, ...]
export function ruleFileBlocks(file) {
  if (!(file in RULE_FILES)) throw new CommonsParseError(file, 0, 'not a rules file');
  const byLine = new Map(rules().filter((r) => r.file === file).map((r) => [r.line, r]));
  const out = [];
  lines(RULE_FILES[file]).forEach((raw, i) => {
    const rule = byLine.get(i + 1);
    if (rule) out.push({ rule });
    else if (out.length && 'md' in out.at(-1)) out.at(-1).md += `\n${raw}`;
    else out.push({ md: raw });
  });
  return out;
}

// Fields that live on the agreement itself rather than on each version.
export const AGREEMENT_LEVEL_FIELDS = new Set(['signed_outside_on']);
export const versionFields = () => fields().filter((f) => !AGREEMENT_LEVEL_FIELDS.has(f.key));

// ---------- the words on the pages ----------
// Every sentence a page shows comes from ../commons/. Page words are lines of the form
// - `key`: text, one file per area in ../commons/pages/. A missing key throws, so a
// page can't quietly show an empty space or a key name.

// One entry per file in ../commons/pages/; a test compares this list with the folder.
export const PAGE_FILES = {
  'common.md': commonPagesMd,
  'accounts.md': accountsPagesMd,
  'agreements.md': agreementsPagesMd,
  'results.md': resultsPagesMd,
  'admin.md': adminPagesMd,
  'download.md': downloadPagesMd,
  'marketplace.md': marketplacePagesMd,
  'contribute.md': contributePagesMd,
  'providers.md': providersPagesMd,
  'home.md': homePagesMd,
  'look-inside.md': lookInsidePagesMd,
  'docs.md': docsPagesMd,
};

// The drawers of the Docs page (/docs), in the order of their file names; a test compares this list
// with the folder.
export const DRAWER_FILES = {
  'how-an-agreement-works.md': drawerAgreementMd,
  'the-marketplace.md': drawerMarketplaceMd,
  'the-providers.md': drawerProvidersMd,
  'the-rules.md': drawerRulesMd,
  'what-never-happens.md': drawerNeverMd,
};

export class PageWordsError extends Error {
  constructor(where, why) {
    super(`commons/${where}: ${why}`);
    this.name = 'PageWordsError';
  }
}

const WORD_LINE = /^- `([a-z0-9_]+)`: (.+)$/;

export function parsePageWords(md, file) {
  const out = new Map();
  lines(md).forEach((raw, i) => {
    if (!raw.startsWith('- ')) return;
    const m = raw.match(WORD_LINE);
    if (!m) throw new PageWordsError(`pages/${file} line ${i + 1}`, 'expected - `key`: text');
    if (out.has(m[1])) throw new PageWordsError(`pages/${file} line ${i + 1}`, `key ${m[1]} appears twice`);
    out.set(m[1], m[2].trim());
  });
  if (out.size === 0) throw new PageWordsError(`pages/${file}`, 'no words found');
  return out;
}

const wordsCache = new Map();

// const t = words('accounts');
// t('check_text', { minutes: 15 })      -> the text with {minutes} filled in
// t.parts('check_text', vars, each)     -> the pieces, each passed through each(piece, isValue);
//                                          the pages use it to escape text and values for HTML
// Both throw when the key is missing or a {placeholder} gets no value.
export function words(area) {
  if (!wordsCache.has(area)) {
    const file = `${area}.md`;
    if (!(file in PAGE_FILES)) throw new PageWordsError(`pages/${file}`, 'no such words file');
    const map = parsePageWords(PAGE_FILES[file], file);
    const parts = (key, vars = {}, each = (v) => String(v)) => {
      if (!map.has(key)) throw new PageWordsError(`pages/${file}`, `missing key ${key}`);
      return map.get(key).split(/(\{[a-z_]+\})/).filter((p) => p !== '').map((p) => {
        const m = p.match(/^\{([a-z_]+)\}$/);
        if (!m) return each(p, false);
        if (!(m[1] in vars)) throw new PageWordsError(`pages/${file}`, `${key} needs a value for {${m[1]}}`);
        return each(vars[m[1]], true);
      });
    };
    const t = (key, vars) => parts(key, vars).join('');
    t.parts = parts;
    t.area = area;
    wordsCache.set(area, t);
  }
  return wordsCache.get(area);
}

// ---------- the alpha warning, the terms and the homepage texts ----------

let textsCache;
function texts() {
  if (!textsCache) {
    textsCache = { alpha: parseAlphaWarning(alphaWarningMd), drawers: parseDrawers() };
  }
  return textsCache;
}

// The file is a heading, a note about where it is shown, the short form, then the list.
// The short form is the first paragraph after the note.
export function parseAlphaWarning(md) {
  const paragraphs = md.replace(/\r\n/g, '\n').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const heading = paragraphs.find((p) => p.startsWith('# '));
  const plain = paragraphs.filter((p) => !p.startsWith('#') && !LIST_ITEM.test(p));
  const list = paragraphs.filter((p) => LIST_ITEM.test(p));
  if (!heading || plain.length < 2 || list.length === 0) {
    throw new PageWordsError('alpha-warning.md', 'expected a heading, a note, the short form and a list');
  }
  return { heading: heading.slice(2).trim(), short: plain[1], list: list.join('\n') };
}

function parseDrawers() {
  return Object.entries(DRAWER_FILES).map(([file, md]) => {
    const body = [];
    let title = null;
    let shows = [];
    for (const raw of lines(md)) {
      if (!title && raw.startsWith('# ')) { title = raw.slice(2).trim(); continue; }
      if (raw.startsWith('Shows:')) {
        shows = raw.slice('Shows:'.length).split(',').map((s) => s.trim()).filter(Boolean);
        continue;
      }
      body.push(raw);
    }
    if (!title) throw new PageWordsError(`docs/${file}`, 'no # heading');
    for (const s of shows) {
      const name = s.replace(/^rules\//, '');
      if (!s.startsWith('rules/') || !(name in RULE_FILES)) {
        throw new PageWordsError(`docs/${file}`, `Shows: names ${s}, which is not a rules file`);
      }
    }
    return {
      file, title, text: body.join('\n').trim(),
      shows: shows.map((s) => ({ file: s, name: s.replace(/^rules\//, ''), md: RULE_FILES[s.replace(/^rules\//, '')] })),
    };
  });
}

export const alphaWarning = () => texts().alpha;
export const termsOfService = () => termsOfServiceMd;
export const homepageIntro = () => introMd;
export const networkIntro = () => networkMd;

// commons/homepage/steps.md: a # heading, the steps as a numbered list, and a closing line.
// Returns { title, steps: [text], note }. A file with no heading or no steps throws.
export function homepageSteps() {
  let title = null;
  const steps = [];
  const note = [];
  for (const raw of lines(stepsMd)) {
    const line = raw.trim();
    if (!line) continue;
    if (!title && line.startsWith('# ')) { title = line.slice(2).trim(); continue; }
    const m = line.match(/^\d+\. (.+)$/);
    if (m) steps.push(m[1]); else note.push(line);
  }
  if (!title) throw new PageWordsError('homepage/steps.md', 'no # heading');
  if (steps.length === 0) throw new PageWordsError('homepage/steps.md', 'no numbered steps');
  return { title, steps, note: note.join(' ') };
}
export const drawers = () => texts().drawers;

// ---------- what running it costs ----------

// commons/costs.md: one line per cost, "- what it is (who is paid): R$ 12.34". Returns
// { lines: [{ label, amount }], total, estimated } in integer cents (estimated: the part of the
// total from lines whose name says "estimated"). A line it can't read throws.
let costsCache;
export function costs() {
  if (!costsCache) {
    const list = lines(costsMd).filter((l) => l.startsWith('- ')).map((l, i) => {
      const m = l.match(/^- (.+): (?:[A-Z]{1,3}\$? ?)(\d{1,3}(?:,\d{3})*|\d+)\.(\d{2})$/);
      if (!m) throw new PageWordsError('costs.md', `cost line ${i + 1} is not "- what it is: R$ 0.00"`);
      return { label: m[1], amount: Number(m[2].replace(/,/g, '')) * 100 + Number(m[3]) };
    });
    if (list.length === 0) throw new PageWordsError('costs.md', 'no cost lines found');
    // A line whose name says "estimated" is not a bill: the bar says how much of the total it is.
    const sum = (ls) => ls.reduce((t, l) => t + l.amount, 0);
    costsCache = { lines: list, total: sum(list), estimated: sum(list.filter((l) => /\bestimated\b/i.test(l.label))) };
  }
  return costsCache;
}
