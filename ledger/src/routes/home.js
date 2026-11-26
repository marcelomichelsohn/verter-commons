// The homepage: the intro, links to sign up and sign in, and the drawers.
import { homepageIntro, drawers, words } from '../commons.js';
import { html, say } from '../pages/html.js';
import { markdown } from '../pages/markdown.js';
import { page } from '../pages/layout.js';
import { ruleFile } from '../pages/rules.js';

const common = words('common');

// The intro's # heading is the page title; the rest is its text.
function splitHeading(md) {
  const m = md.match(/^# (.*)\n/);
  return m ? { title: m[1].trim(), rest: md.slice(m[0].length) } : { title: common('site_name'), rest: md };
}

function drawer(d) {
  return html`<details>
    <summary>${d.title}</summary>
    ${markdown(d.text)}
    ${d.shows.map((s) => html`<section>${ruleFile(s.name, { shift: 2 })}</section>`)}
  </details>`;
}

async function homepage(ctx) {
  const { title, rest } = splitHeading(homepageIntro());
  const links = ctx.person ? '' : html`<p>
    <a href="/sign-up">${say(common, 'nav_sign_up')}</a> ·
    <a href="/sign-in">${say(common, 'nav_sign_in')}</a></p>`;
  return page(ctx, {
    title,
    body: html`${markdown(rest)}${links}${drawers().map(drawer)}`,
  });
}

export const routes = [
  { method: 'GET', path: '/', handler: homepage },
];
