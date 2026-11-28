// The Worker. Every request goes through the same steps, in this order:
//   1. refuse live keys (assertTestMode), before anything else; then serve the stylesheet,
//      which reads no record;
//   2. read the commons files (parsed once per isolate, then cached);
//   3. refuse a POST sent from another site;
//   4. find the signed-in person, if any;
//   5. send a signed-in person who has not accepted the current version of the terms to
//      /terms (requireTerms), on every path the guard doesn't leave open: no route can
//      skip this;
//   6. send someone who is not signed in away from a signed-in route;
//   7. run the route, or show the not-found page.
// Routes live in src/routes/, one module per area, registered in src/routes/index.js.
import { assertTestMode, requireTerms, TermsRequired, GuardError } from './guards/index.js';
import { closeListingsOfEndedAgreements } from './marketplace/listings.js';
import { today } from './pages/format.js';
import { fields, rules, neverHappens, defaults, alphaWarning, drawers, words, costs, homepageSteps } from './commons.js';
import { createRouter } from './router.js';
import { ROUTES } from './routes/index.js';
import { sessionPerson } from './accounts/sessions.js';
import { termsVersion } from './accounts/terms-version.js';
import { html, say } from './pages/html.js';
import { page, redirect, notFound, errorPage } from './pages/layout.js';
import { WEBHOOK_PATH } from './stripe.js';
import { STYLESHEET, STYLESHEET_PATH } from './pages/style.js';

const router = createRouter(ROUTES);

function readCommons() {
  fields(); defaults(); rules(); neverHappens(); alphaWarning(); drawers(); costs(); homepageSteps();
  words('common'); words('accounts'); words('agreements'); words('results'); words('admin'); words('download'); words('marketplace'); words('contribute'); words('providers'); words('home'); words('look-inside'); words('docs');
}

// A browser always sends Origin on a form POST; a POST without it, or from another
// origin, is refused, so no other site can make a signed-in browser post here.
// The one exception is what the payment service sends: it carries a signature instead,
// checked by its route.
const sameOrigin = (request, url) => request.headers.get('Origin') === url.origin || url.pathname === WEBHOOK_PATH;

function crossSitePage(ctx) {
  const common = words('common');
  return page(ctx, {
    title: common('cross_site_title'), body: html`<p>${say(common, 'cross_site_text')}</p>`, status: 403,
  });
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

async function handle(request, env) {
  assertTestMode(env);
  readCommons();
  const url = new URL(request.url);
  // Plain http goes to https, so a form is never sent over a connection that isn't secure.
  // The Mac's own copy (localhost, 127.0.0.1) stays on http.
  if (url.protocol === 'http:' && !LOCAL_HOSTS.has(url.hostname)) {
    url.protocol = 'https:';
    return new Response(null, { status: 301, headers: { Location: url.toString() } });
  }
  // The look: one stylesheet, the same for everyone, read before any record or session.
  if (request.method === 'GET' && url.pathname === STYLESHEET_PATH) {
    return new Response(STYLESHEET, {
      headers: { 'content-type': 'text/css; charset=utf-8', 'cache-control': 'public, max-age=31536000, immutable' },
    });
  }
  const ctx = { request, env, url, params: {}, person: null, db: env.DB };

  if (request.method === 'POST' && !sameOrigin(request, url)) return crossSitePage(ctx);

  try {
    // The top of every page: what running it costs and how much was contributed.
    const row = await env.DB.prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM contribution').first();
    ctx.commons = { cost: costs().total, estimated: costs().estimated, contributed: row.total };
    ctx.person = await sessionPerson(env.DB, request);
    // Listings of an agreement that has ended close on their own, before any page of a
    // signed-in person reads a listing or the count of units.
    if (ctx.person) await closeListingsOfEndedAgreements(env.DB, today(env));
    // The mark next to "Messages" in the menu: how many this person hasn't opened yet.
    if (ctx.person) {
      ctx.unread = (await env.DB.prepare('SELECT COUNT(*) AS n FROM message WHERE to_id = ? AND read_at IS NULL').bind(ctx.person.id).first()).n;
    }
    requireTerms(ctx.person, url.pathname, await termsVersion());
    const found = router.match(request.method, url.pathname);
    if (!found) return notFound(ctx);
    if (found.route.signedIn && !ctx.person) return redirect('/sign-in');
    ctx.params = found.params;
    return await found.route.handler(ctx);
  } catch (e) {
    if (e instanceof TermsRequired) return redirect(e.redirectTo);
    // Only the kind of error and the path: a message could carry a person's data.
    console.error(e instanceof GuardError ? `${e.name} ${e.rule}` : e?.name, request.method, url.pathname);
    return errorPage(ctx);
  }
}

// Only the default export: the Workers runtime reads named exports as entry points.
export default {
  fetch: handle,
};
