// The Docs page: how an agreement works, the marketplace, the providers and the rules,
// each closed under its heading (the first law of style/CONTEXT.md). Its sections are the
// files in ../../../commons/docs/; a line starting with `Shows:` prints those rules files.
import { drawers, words } from '../commons.js';
import { html, raw, say } from '../pages/html.js';
import { markdown } from '../pages/markdown.js';
import { page } from '../pages/layout.js';
import { ruleFile } from '../pages/rules.js';
import { drawer } from '../pages/parts.js';

const t = words('docs');

// A rules file under its own closed heading: its title from the file's # heading, then the
// file itself without that heading (each file opens with a line saying what it holds).
function rulesSection(show) {
  const title = show.md.match(/^# (.*)$/m)[1].trim();
  const body = String(html`${ruleFile(show.name, { shift: 2 })}`).replace(/^\s*<h3>[^<]*<\/h3>/, '');
  return drawer(title, raw(body), { level: 3 });
}

// A section that shows one rules file prints it whole; a section that shows several (the
// rules of the commons) puts each under its own closed heading.
const section = (d) => drawer(d.title, html`${markdown(d.text, { shift: 1 })}
  ${d.shows.length > 1
    ? html`<div class="drawers">${d.shows.map(rulesSection)}</div>`
    : d.shows.map((s) => html`<section>${ruleFile(s.name, { shift: 2 })}</section>`)}`);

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
