// The frame every page shares: the alpha warning's short line on top, the links, the
// page's own content. The look is plain on purpose; it comes later from ../style/.
import { alphaWarning, words } from '../commons.js';
import { html, say } from './html.js';
import { formatMoney } from './format.js';

const common = words('common');

const CSS = `
body { font-family: system-ui, sans-serif; max-width: 42rem; margin: 0 auto; padding: 1rem; line-height: 1.5; }
.alpha { background: #fff3c4; padding: .5rem .75rem; }
nav a, nav form { margin-right: 1rem; display: inline; }
.error { color: #a00000; }
.made-up-label { font-size: .8em; border: 1px solid; padding: 0 .3em; }
label small, p small { display: block; color: #555; }
.muted { color: #555; font-size: .9em; }
.unread-dot { display: inline-block; width: .6em; height: .6em; border-radius: 50%; background: #c00000; margin-left: .3em; vertical-align: middle; }
.unread-words { position: absolute; left: -9999px; }
`;

function nav(person, unread = 0) {
  if (!person) {
    return html`<a href="/">${say(common, 'nav_home')}</a>
      <a href="/providers">${say(common, 'nav_providers')}</a>
      <a href="/sign-up">${say(common, 'nav_sign_up')}</a>
      <a href="/sign-in">${say(common, 'nav_sign_in')}</a>`;
  }
  return html`<a href="/">${say(common, 'nav_home')}</a>
    <a href="/me">${say(common, 'nav_me')}</a>
    ${person.is_provider === 1 || person.is_client === 1 ? html`<a href="/agreements">${say(common, 'nav_agreements')}</a>` : ''}
    <a href="/marketplace">${say(common, 'nav_marketplace')}</a>
    <a href="/messages">${say(common, 'nav_messages')}${unread > 0 ? html`<span class="unread-dot" title="${common('nav_unread', { count: unread })}"></span><span class="unread-words"> ${say(common, 'nav_unread', { count: unread })}</span>` : ''}</a>
    <a href="/providers">${say(common, 'nav_providers')}</a>
    ${person.is_provider === 1 ? html`<a href="/invite">${say(common, 'nav_invite')}</a>` : ''}
    <form method="post" action="/sign-out"><button type="submit">${say(common, 'nav_sign_out')}</button></form>`;
}

//   page(ctx, { title, body, status = 200, headers = {} }) -> Response
export function page(ctx, { title, body, status = 200, headers = {} }) {
  const doc = html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title === common('site_name') ? title : `${title} · ${common('site_name')}`}</title>
<style>${CSS}</style>
</head>
<body>
<p class="alpha" role="note">${alphaWarning().short}</p>
${ctx.commons ? html`<p class="commons-bar">${say(common, 'bar_costs', { cost: formatMoney(ctx.commons.cost, ctx.env), total: formatMoney(ctx.commons.contributed, ctx.env) })}
  <a href="/contribute">${say(common, 'bar_link')}</a></p>` : ''}
<nav>${nav(ctx.person, ctx.unread)}</nav>
<main>
<h1>${title}</h1>
${body}
</main>
</body>
</html>`;
  return new Response(String(doc), {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', ...headers },
  });
}

export const redirect = (to, headers = {}) => new Response(null, { status: 303, headers: { Location: to, ...headers } });

export const notFound = (ctx) => page(ctx, {
  title: common('not_found_title'), body: html`<p>${say(common, 'not_found_text')}</p>`, status: 404,
});

export const errorPage = (ctx, status = 500) => page(ctx, {
  title: common('error_title'), body: html`<p>${say(common, 'error_text')}</p>`, status,
});
