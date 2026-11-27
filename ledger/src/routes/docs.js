// The Docs page: how an agreement works, the marketplace, the providers and the rules,
// each closed under its heading (the first law of style/CONTEXT.md). Its sections are the
// files in ../../../commons/docs/; a line starting with `Shows:` prints those rules files.
import { drawers, words } from '../commons.js';
import { html, say } from '../pages/html.js';
import { markdown } from '../pages/markdown.js';
import { page } from '../pages/layout.js';
import { ruleFile } from '../pages/rules.js';
import { drawer } from '../pages/parts.js';

const t = words('docs');

const section = (d) => drawer(d.title, html`${markdown(d.text)}
  ${d.shows.map((s) => html`<section>${ruleFile(s.name, { shift: 2 })}</section>`)}`);

function docs(ctx) {
  return page(ctx, {
    title: t('docs_title'),
    body: html`<p>${say(t, 'docs_intro')}</p>
      <div class="drawers">${drawers().map(section)}</div>`,
  });
}

export const routes = [
  { method: 'GET', path: '/docs', handler: docs },
];
