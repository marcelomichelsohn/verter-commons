// HTML with escaping by default: every value put into html`...` is escaped unless it is
// already HTML (made by html`...`, raw(), say() or name()).
import { personName } from '../guards/index.js';
import { escapeHtml } from '../guards/made-up-label.js';

class Html {
  constructor(text) { this.text = text; }
  toString() { return this.text; }
}

// For HTML that is already safe: rendered markdown from commons/, or another helper's output.
export const raw = (text) => new Html(String(text));

const render = (v) => {
  if (v == null || v === false) return '';
  if (v instanceof Html) return v.text;
  if (Array.isArray(v)) return v.map(render).join('');
  return escapeHtml(v);
};

export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => { out += render(v) + strings[i + 1]; });
  return new Html(out);
}

// A sentence from commons/pages/, escaped, with its {placeholders} filled. A value
// that is already HTML (a name, a link) goes in as it is; anything else is escaped.
//   say(t, 'me_let_in_by', { name: name(inviter) })
export const say = (t, key, vars) => raw(t.parts(key, vars, (piece) => render(piece)).join(''));

// The one way a page prints a person: through the made-up label helper.
export const name = (person) => raw(personName(person));
