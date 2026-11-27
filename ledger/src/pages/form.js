// A small form helper. Forms post to the same site (the Worker checks Origin on every POST).
// The fields and the button are the pack's parts (./parts.js).
import { html, raw } from './html.js';
import { box, pick, button } from './parts.js';

let autoId = 0;
const nextId = (name) => { autoId = (autoId + 1) % 1e6; return `f-${name}-${autoId}`; };

//   field({ name, label, type = 'text', value, help, required = true, options, id, error, inputmode })
// options (for type 'radio'): [{ value, label }]; type 'textarea' gives a text box.
// id: the anchor a list of errors links to; error: the refusal shown next to the field.
export function field({
  name, label, type = 'text', value = '', help = null, required = true, options = null, id = null, error = null, inputmode = null,
}) {
  const req = required ? raw(' required') : '';
  const invalid = error ? raw(' aria-invalid="true"') : '';
  if (type === 'radio') {
    const idAttr = id ? html` id="${id}"` : '';
    return html`<fieldset class="picks"${idAttr} tabindex="-1"${invalid}><legend>${label}</legend>${options.map((o) => pick(
      html`<input type="radio" class="k rd" name="${name}" value="${o.value}"${o.value === value ? raw(' checked') : ''}${req}>`, o.label,
    ))}
      ${help ? html`<small>${help}</small>` : ''}${error ? html`<strong class="error">${error}</strong>` : ''}</fieldset>`;
  }
  const fid = id ?? nextId(name);
  const control = type === 'textarea'
    ? html`<textarea id="${fid}" name="${name}" rows="3"${req}${invalid}>${value}</textarea>`
    : html`<input id="${fid}" type="${type}" name="${name}" value="${value}"${inputmode ? html` inputmode="${inputmode}"` : ''}${req}${invalid}>`;
  return box({ id: fid, label, control, help, error });
}

export const hidden = (name, value) => html`<input type="hidden" name="${name}" value="${value}">`;

//   form({ action, button, fields: [field(...), ...], error, look })
// A form with no fields but hidden ones is a button on its own line.
export function form({
  action, button: words, fields = [], error = null, look = 'teal',
}) {
  const onlyButton = !error && fields.every((f) => /^<input type="hidden"/.test(String(f)));
  if (onlyButton) {
    return html`<form method="post" class="only-button" action="${action}">${fields}${button(words, { look, small: look !== 'teal' })}</form>`;
  }
  return html`<form method="post" action="${action}">
    ${error ? html`<p class="error" role="alert">${error}</p>` : ''}
    ${fields}
    <div class="actions">${button(words, { look })}</div>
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
