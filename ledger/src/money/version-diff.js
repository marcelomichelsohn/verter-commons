import { versionFields } from '../commons.js';

// Installments come out of the database as JSON text; compare them as values.
function normal(field, value) {
  if (value === undefined || value === '') return null;
  if (field.kind === 'installments' && typeof value === 'string') return JSON.parse(value);
  return value;
}

// Sorted keys, so two equal objects always print the same.
export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

// What changed between two versions, field by field: { key: { from, to } }.
// An empty object means nothing changed.
export function versionDiff(previous, next, fields = versionFields()) {
  if (!previous || !next) throw new TypeError('versionDiff needs two versions');
  const diff = {};
  for (const f of fields) {
    const from = normal(f, previous[f.key]);
    const to = normal(f, next[f.key]);
    if (canonical(from) !== canonical(to)) diff[f.key] = { from, to };
  }
  return diff;
}
