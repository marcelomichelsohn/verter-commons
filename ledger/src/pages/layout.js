// The frame every page shares: the alpha warning's short line on top, the bar with the
// links, what running it costs, the page's own head and content. The look is the signed
// pack in ../../../style/ (served by ./style.js); the parts come from ./parts.js.
import { alphaWarning, words } from '../commons.js';
import { html, say, raw } from './html.js';
import { formatMoney } from './format.js';
import { STYLESHEET_PATH, FONTS_HREF } from './style.js';
import { linkButton } from './parts.js';
import { avatar } from './avatar.js';
import { assertMadeUpNotice } from '../guards/index.js';

const common = words('common');
const KNOT = raw('<span class="kn" aria-hidden="true"></span>');
// A title longer than this many letters would wrap in the band on a computer (site.css).
const LONG_TITLE = 24;

// A link on the bar: one of the pack's tabs. The page you are on is marked as current.
function tab(ctx, href, words) {
  const here = ctx.url?.pathname ?? '';
  const current = href === '/' ? here === '/' : here === href || here.startsWith(`${href}/`);
  return html`<a class="k tab" href="${href}"${current ? raw(' aria-current="page"') : ''}>${KNOT}${words}</a>`;
}

// The menu: the places of the site. Home is the name on the left; the documentation and
// your settings sit in the corner on the right (Marcelo, 28/11: fewer things on the menu).
function nav(ctx) {
  const { person, unread = 0 } = ctx;
  if (!person) {
    return html`${tab(ctx, '/providers', say(common, 'nav_providers'))}
      ${tab(ctx, '/sign-up', say(common, 'nav_sign_up'))}`;
  }
  return html`${tab(ctx, '/me', say(common, 'nav_me'))}
    ${person.is_provider === 1 || person.is_client === 1 ? tab(ctx, '/agreements', say(common, 'nav_agreements')) : ''}
    ${tab(ctx, '/marketplace', say(common, 'nav_marketplace'))}
    ${tab(ctx, '/messages', html`${say(common, 'nav_messages')}${unread > 0 ? html`<span class="unread-dot" title="${common('nav_unread', { count: unread })}"></span><span class="unread-words"> ${say(common, 'nav_unread', { count: unread })}</span>` : ''}`)}
    ${tab(ctx, '/providers', say(common, 'nav_providers'))}`;
}

// The corner, top right, outside the menu: the documentation, then your circle (your
// picture or initials, opening your settings), or Sign in when nobody is signed in.
function corner(ctx) {
  const here = ctx.url?.pathname ?? '';
  const docs = linkButton('/docs', say(common, 'nav_docs'), { look: 'bark', small: true });
  if (!ctx.person) {
    return html`${docs}${linkButton('/sign-in', say(common, 'nav_sign_in'), { small: true })}`;
  }
  const current = here === '/settings';
  const label = common('nav_settings', { name: ctx.person.first_name });
  return html`${docs}<a class="vc-me" href="/settings" aria-label="${label}" title="${label}"${current ? raw(' aria-current="page"') : ''}>${avatar(ctx.person, { now: current })}</a>`;
}

// The <head> every page shares.
const head = (title) => html`<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title === common('site_name') ? title : `${title} · ${common('site_name')}`}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS_HREF}">
<link rel="stylesheet" href="${STYLESHEET_PATH}">`;

//   page(ctx, { title, body, status = 200, headers = {}, wide = false, bare = false, slip, above })
//   wide  the content runs the full width (the homepage's network, a list of listings)
//   bare  the page draws its own head instead of the teal band with the title (the homepage)
//   slip  the paper tag on the band's right, with the page's context: { caps, text } (pack blocks)
//   above what sits over the band: the breadcrumb of a page under another
export function page(ctx, {
  title, body, status = 200, headers = {}, wide = false, bare = false, slip = null, above = '',
}) {
  const doc = html`<!doctype html>
<html lang="en">
<head>
${head(title)}
</head>
<body>
<p class="vc-alpha" role="note">${alphaWarning().short}</p>
<header class="vc-top">
<a class="vc-brand" href="/">${say(common, 'site_name')}</a>
<nav class="vc-nav" aria-label="${common('site_name')}">${nav(ctx)}</nav>
<div class="vc-corner">${corner(ctx)}</div>
</header>
<div class="vc">
${ctx.commons ? html`<p class="vc-costs commons-bar"><span class="cost">${say(common, 'bar_cost_label')} <b>${say(common, 'bar_cost_value', { cost: formatMoney(ctx.commons.cost, ctx.env) })}</b>${ctx.commons.estimated ? html` <small>${say(common, 'bar_cost_estimate', { amount: formatMoney(ctx.commons.estimated, ctx.env) })}</small>` : ''}</span>
  <span class="cost">${say(common, 'bar_given_label')} <b>${formatMoney(ctx.commons.contributed, ctx.env)}</b> <small>${say(common, 'bar_test_money')}</small></span>
  ${ctx.url?.pathname === '/contribute' ? '' : html`<a href="/contribute">${say(common, 'bar_link')}</a>`}</p>` : ''}
<main>
${bare ? body : html`<header class="vc-head${String(title).length > LONG_TITLE ? ' long' : ''}">${above}<div class="pk-band"><h1 class="pk-h1">${title}</h1>${slip ? html`<span class="slip vc-slip"><span class="caps">${slip.caps}</span>${slip.text ?? ''}</span>` : ''}</div></header>
<div class="vc-body${wide ? ' wide' : ''}">
${body}
</div>`}
</main>
</div>
</body>
</html>`;
  assertMadeUpNotice(String(doc));
  return new Response(String(doc), {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', ...headers },
  });
}

export const redirect = (to, headers = {}) => new Response(null, { status: 303, headers: { Location: to, ...headers } });

// The two pages for when something goes wrong: the pack's 404 block (the way back home,
// the short text, one button) and its 500 block (the error state, its thread broken).
import { crumbs, broke } from './parts.js';

const LOST = raw('<svg class="vc-lost" viewBox="0 0 420 80" aria-hidden="true" focusable="false"><path class="s-ink f-no" d="M10 46C80 30 160 60 230 44" stroke-width="2.4"/><circle class="f-ink" cx="10" cy="46" r="6"/><circle class="f-paper s-ink" cx="236" cy="44" r="8" stroke-width="3"/><path class="s-ink f-no" d="M250 44C280 40 300 50 330 44M350 44h10M380 44h10" stroke-width="1.4" stroke-dasharray="3 5"/><path class="s-ink f-no" d="M60 40l-4-10M120 46l3 9M180 46l-3-9" stroke-width=".5"/></svg>');

export const notFound = (ctx) => page(ctx, {
  title: common('not_found_title'),
  above: crumbs([['/', say(common, 'nav_home')], [null, say(common, 'not_found_title')]], common('not_found_crumbs')),
  body: html`<div class="vc-404" data-page="not-found">${LOST}<p>${say(common, 'not_found_text')}</p><div class="actions">${linkButton('/', say(common, 'nav_home'))}</div></div>`,
  status: 404,
});

export const errorPage = (ctx, status = 500) => page(ctx, {
  title: common('error_title'),
  body: html`<div class="vc-500" data-page="error">${broke(String(status), say(common, 'error_broke'), say(common, 'error_text'), linkButton('/', say(common, 'nav_home')))}</div>`,
  status,
});
