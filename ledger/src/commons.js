// Reads the rules from ../commons/rules/*.md. The files are the source of truth:
// when a line can't be read, this throws instead of guessing, so a broken file
// stops the Worker and the tests rather than silently changing what the system does.
import eachAgreementDecidesMd from '../../commons/rules/each-agreement-decides.md';
import defaultsMd from '../../commons/rules/defaults.md';
import neverHappensMd from '../../commons/rules/never-happens.md';
import hardLinesMd from '../../commons/rules/hard-lines.md';
import principlesMd from '../../commons/rules/principles.md';
import notDecidedMd from '../../commons/rules/not-decided.md';

// A Worker can't list a folder, so every rules file is imported by name.
// A test compares this list with the folder, so a new file can't be missed.
export const RULE_FILES = {
  'each-agreement-decides.md': eachAgreementDecidesMd,
  'defaults.md': defaultsMd,
  'never-happens.md': neverHappensMd,
  'hard-lines.md': hardLinesMd,
  'principles.md': principlesMd,
  'not-decided.md': notDecidedMd,
};

// In these files every list item sets a rule, so an item without a date is a mistake.
// principles.md and not-decided.md also hold explanations and open questions as list
// items; from those, only the dated lines are rules.
const EVERY_ITEM_IS_A_RULE = new Set([
  'each-agreement-decides.md', 'defaults.md', 'never-happens.md', 'hard-lines.md',
]);

export const FIELD_KINDS = new Set([
  'text', 'money', 'installments', 'percent', 'choice', 'number', 'day of the month', 'date',
]);

const DATE_TAIL = /\s*in force since: (\d{2})\/(\d{2})\/(\d{4})$/;
const LIST_ITEM = /^\s*(?:- |\d+\. )/;

export class CommonsParseError extends Error {
  constructor(file, lineNo, why) {
    super(`commons/rules/${file} line ${lineNo}: ${why}`);
    this.name = 'CommonsParseError';
  }
}

function isoDate(dd, mm, yyyy, file, lineNo) {
  const d = new Date(Date.UTC(+yyyy, +mm - 1, +dd));
  if (d.getUTCFullYear() !== +yyyy || d.getUTCMonth() !== +mm - 1 || d.getUTCDate() !== +dd) {
    throw new CommonsParseError(file, lineNo, `not a real date: ${dd}/${mm}/${yyyy}`);
  }
  return `${yyyy}-${mm}-${dd}`;
}

// Splits "text in force since: dd/mm/yyyy" into the text and an ISO date, or null.
function splitDate(line, file, lineNo) {
  if (line.includes('in force since') && !DATE_TAIL.test(line)) {
    throw new CommonsParseError(file, lineNo, '"in force since" must end the line as dd/mm/yyyy');
  }
  const m = line.match(DATE_TAIL);
  if (!m) return null;
  return { text: line.slice(0, m.index).trim(), date: isoDate(m[1], m[2], m[3], file, lineNo) };
}

const lines = (md) => md.replace(/\r\n/g, '\n').split('\n');

// ---------- fields ----------

const FIELD_LINE = /^- \*\*(.+?)\*\* \(`([a-z_]+)`, ([^)]+)\):\s*(.*)$/;

export function parseFields(md, file = 'each-agreement-decides.md') {
  const out = [];
  const seen = new Set();
  lines(md).forEach((raw, i) => {
    const lineNo = i + 1;
    if (!LIST_ITEM.test(raw)) return;
    const dated = splitDate(raw, file, lineNo);
    if (!dated) throw new CommonsParseError(file, lineNo, 'a field line has no "in force since" date');
    const m = dated.text.match(FIELD_LINE);
    if (!m) throw new CommonsParseError(file, lineNo, 'not a field line: expected - **Label** (`key`, kind): ...');
    const [, label, key, kindPart, rest] = m;
    const parts = kindPart.split(',').map((s) => s.trim());
    const optional = parts.includes('optional');
    let kind = parts[0];
    let choices;
    if (kind.startsWith('choice:')) {
      choices = kind.slice('choice:'.length).split('|').map((s) => s.trim()).filter(Boolean);
      kind = 'choice';
      if (choices.length < 2) throw new CommonsParseError(file, lineNo, 'a choice needs at least two options');
    }
    if (!FIELD_KINDS.has(kind)) throw new CommonsParseError(file, lineNo, `unknown kind "${kind}"`);
    if (parts.slice(1).some((p) => p !== 'optional')) {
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
    const field = { label, key, kind, optional, help, example, inForceSince: dated.date };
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

export function parseRules(file, md) {
  const strict = EVERY_ITEM_IS_A_RULE.has(file);
  const out = [];
  lines(md).forEach((raw, i) => {
    const lineNo = i + 1;
    const dated = splitDate(raw, file, lineNo);
    if (dated) {
      out.push({ file, text: dated.text.replace(LIST_ITEM, '').trim(), date: dated.date });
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

// Fields that live on the agreement itself rather than on each version.
export const AGREEMENT_LEVEL_FIELDS = new Set(['signed_outside_on']);
export const versionFields = () => fields().filter((f) => !AGREEMENT_LEVEL_FIELDS.has(f.key));
