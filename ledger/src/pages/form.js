// A small form helper. Forms post to the same site (the Worker checks Origin on every POST).
import { html } from './html.js';

//   field({ name, label, type = 'text', value, help, required = true, options })
// options (for type 'radio'): [{ value, label }]; type 'textarea' gives a text box.
export function field({ name, label, type = 'text', value = '', help = null, required = true, options = null }) {
  const helpLine = help ? html`<small>${help}</small>` : '';
  if (type === 'textarea') {
    return html`<label>${label}<br><textarea name="${name}" rows="3" cols="50"${required ? html` required` : ''}>${value}</textarea></label>${helpLine}`;
  }
  if (type === 'radio') {
    return html`<fieldset><legend>${label}</legend>${options.map((o) => html`
      <label><input type="radio" name="${name}" value="${o.value}"${o.value === value ? html` checked` : ''}${required ? html` required` : ''}> ${o.label}</label>`)}
      ${helpLine}</fieldset>`;
  }
  return html`<label>${label}<br><input type="${type}" name="${name}" value="${value}"${required ? html` required` : ''}></label>${helpLine}`;
}

export const hidden = (name, value) => html`<input type="hidden" name="${name}" value="${value}">`;

//   form({ action, button, fields: [field(...), ...], error })
export function form({ action, button, fields = [], error = null }) {
  return html`<form method="post" action="${action}">
    ${error ? html`<p class="error" role="alert">${error}</p>` : ''}
    ${fields.map((f) => html`<p>${f}</p>`)}
    <p><button type="submit">${button}</button></p>
  </form>`;
}

// Reads a posted form into a plain object of trimmed strings.
export async function readForm(request) {
  return (await readFormWithFiles(request)).values;
}

// The same, plus the files: { values, files: { name: File } }. An empty file input
// (nothing chosen) is left out.
export async function readFormWithFiles(request) {
  const data = await request.formData();
  const values = {};
  const files = {};
  for (const [k, v] of data.entries()) {
    if (typeof v === 'string') values[k] = v.trim();
    else if (v && v.size > 0) files[k] = v;
  }
  return { values, files };
}
