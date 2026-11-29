// The homepage, a landing page: the big name with the two sentences beside it and one main
// button; the network drawn from the records, with its totals; the steps of an agreement
// as the pack's row of knots; where to go next; and the closing ask. What it shows of the
// records comes only from networkPayload, which must-never 2 has checked. The longer
// explanations and the rules live on the Docs page (routes/docs.js).
import { homepageIntro, homepageSteps, words, networkIntro } from '../commons.js';
import { html, raw, say } from '../pages/html.js';
import { markdown } from '../pages/markdown.js';
import { page } from '../pages/layout.js';
import { linkButton, empty } from '../pages/parts.js';
import { networkPayload, networkSvg } from '../pages/network.js';
import { formatMoney } from '../pages/format.js';
import { LAST_MONTH_DAYS } from '../money/totals.js';

const common = words('common');
const t = words('home');

// A file's # heading is its title; the rest is its text.
function splitHeading(md) {
  const m = md.match(/^# (.*)\n/);
  return m ? { title: m[1].trim(), rest: md.slice(m[0].length) } : { title: common('site_name'), rest: md };
}

// The pack's cover art: the red sun, the fall pouring down it, the floor with its caps.
const ART = raw(`<svg viewBox="90 0 550 420" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">
  <circle class="f-verm s-ink" cx="400" cy="170" r="138" stroke-width="1"/>
  <path class="f-teal" d="M372 0H428V286H372Z"/>
  <path class="s-paper f-no" d="M380 0C378 80 383 160 380 286M392 0C394 90 389 170 392 286M404 0C402 70 406 180 403 286M416 0C418 100 414 190 417 286" stroke-width="1.6"/>
  <path class="f-teal s-ink" d="M230 300C300 282 500 282 580 300C500 318 300 318 230 300Z" stroke-width="1.2"/>
  <path class="s-paper f-no" d="M270 300C340 292 460 292 540 300M300 306C360 302 440 302 510 306" stroke-width="1.4"/>
  <g class="s-paper f-teal" stroke-width="1"><circle cx="352" cy="288" r="7"/><circle cx="368" cy="282" r="9"/><circle cx="386" cy="280" r="8"/><circle cx="404" cy="281" r="10"/><circle cx="424" cy="284" r="7"/><circle cx="440" cy="289" r="6"/></g>
  <path class="s-ink f-no" d="M0 360C120 330 230 372 330 350S520 330 640 352" stroke-width="2.4"/>
  <path class="s-ink f-no" d="M90 352C140 390 200 396 250 410M330 350C350 380 380 396 420 404M520 344C540 370 570 386 610 392" stroke-width="1.4"/>
  <path class="s-ink f-no" d="M120 345q-6-14-2-26M300 352q8-12 20-14M470 342q4-14-4-24M560 346q10-8 20-6" stroke-width=".5"/>
  <g class="s-ink" stroke-width="1"><path class="f-paper" d="M150 352V300H156V352Z"/><path class="f-verm" d="M132 302C134 278 172 278 174 302Q153 308 132 302Z" stroke-width="1.4"/>
  <path class="f-paper" d="M186 356V318H191V356Z"/><path class="f-verm" d="M173 320C175 302 202 302 204 320Q188 325 173 320Z" stroke-width="1.4"/>
  <path class="f-paper" d="M500 346V296H506V346Z"/><path class="f-verm" d="M482 298C484 274 522 274 524 298Q503 304 482 298Z" stroke-width="1.4"/></g>
  <g class="f-ink"><circle cx="153" cy="353" r="5"/><circle cx="330" cy="350" r="5"/><circle cx="503" cy="346" r="5"/><circle cx="250" cy="410" r="4"/><circle cx="420" cy="404" r="4"/><circle cx="610" cy="392" r="4"/></g>
</svg>`);

// The name in the pack's thin big letters: the first word on one line across the page, the
// rest under it, each letter spread so it spans the same width. A screen reader reads the
// name once, as it is written.
function bigName(name) {
  const [first, ...rest] = name.split(' ');
  const letters = (word) => [...word.toUpperCase()].map((c) => html`<span>${c}</span>`);
  return html`<h1 class="name" aria-label="${name}"><span aria-hidden="true">${first.toUpperCase()}</span></h1>
    ${rest.length ? html`<p class="commons" aria-hidden="true">${letters(rest.join(' '))}</p>` : ''}`;
}

// One main button: sign up for someone not signed in, their own page for someone signed
// in; a bark block on the teal band, where a teal one would vanish. Look inside, for
// everyone, as a small bark block.
const mainButton = (ctx, look = 'teal') => (ctx.person
  ? linkButton('/me', say(common, 'nav_me'), { look })
  : linkButton('/sign-up', say(common, 'nav_sign_up'), { look }));

function cover(ctx, title, rest) {
  return html`<header class="vc-land-cover">
    <div class="nm">${bigName(title)}</div>
    <div class="say">${markdown(rest)}
      <div class="pk-cta">${mainButton(ctx)}${linkButton('/look-inside', say(t, 'look_inside_button'), { look: 'bark', small: true })}</div>
    </div>
    <div class="art">${ART}</div>
  </header>`;
}

const sectionHead = (number, title) => html`<div class="pk-h2"><span class="no">${String(number).padStart(2, '0')}</span><h2>${title}</h2></div>`;

function joinNames(names) {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} ${t('network_and')} ${names.at(-1)}`;
}

// The totals sit under the drawing: they are the network's numbers, each in its box.
function totals(net, env) {
  const m = (c) => formatMoney(c, env);
  const days = LAST_MONTH_DAYS;
  const figure = (label, value) => html`<div class="pk-num"><span class="caps">${label}</span><span class="fig">${value}</span></div>`;
  return html`<div class="vc-land-totals"><h3>${t('totals_title')}</h3>
    <div class="vc-totals">
      ${figure(t('total_direct', { days }), m(net.totals.directPaymentsLastMonth))}
      ${figure(t('total_share'), m(net.totals.revenueSharePayments))}
      ${figure(t('total_goods', { days }), m(net.totals.goodsLastMonth))}
      ${figure(t('total_connections'), String(net.people.length))}
    </div>
    <p>${say(t, 'totals_note')}</p>
    <p>${say(t, 'cast_line')}</p></div>`;
}

function networkSection(net, env) {
  const { title, rest } = splitHeading(networkIntro());
  let drawing;
  if (net.people.length === 0) {
    drawing = empty(t('network_none_title'), t('network_none_text'));
  } else {
    const names = joinNames(net.people.map((p) => p.first_name));
    const label = net.links.length === 1
      ? t('network_label_one', { names })
      : t('network_label', { names, count: net.links.length });
    const press = (name) => t('network_press', { name });
    drawing = html`<figure class="vc-net">${networkSvg(net, { label, press })}<figcaption>${say(t, 'network_key')}</figcaption></figure>`;
  }
  return html`<section class="vc-sec vc-land-net" id="network">${sectionHead(1, title)}${markdown(rest)}
    ${drawing}${totals(net, env)}</section>`;
}

// The steps as the pack's row of knots ("steps" in pack.css): every knot is tied in the
// page as sent, so the steps read the same with no script. The script below only unties
// them while the row is off screen and ties them again one by one when it comes on
// screen; with reduced motion it does nothing.
function stepsSection() {
  const { title, steps, note } = homepageSteps();
  return html`<section class="vc-sec vc-land-steps" id="steps">${sectionHead(2, title)}
    <ol class="steps" style="--n:${steps.length}">
      ${steps.map((s, i) => html`<li class="step done" style="--i:${i}"><span class="n">${i + 1}</span><span class="fill" aria-hidden="true"></span><span class="lab">${s}</span></li>`)}
    </ol>
    <p class="note">${note}</p>
  </section>`;
}

const TIE_STEPS = raw(`<script>
(() => {
  const row = document.querySelector('.vc-land-steps .steps');
  if (!row || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (row.getBoundingClientRect().top < innerHeight) return;
  const knots = [...row.children];
  knots.forEach((k) => k.classList.remove('done'));
  row.classList.add('tying');
  const seen = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    seen.disconnect();
    requestAnimationFrame(() => knots.forEach((k) => k.classList.add('done')));
  }, { threshold: 0.4 });
  seen.observe(row);
})();
</script>`);

// Pressing a name (or its knot) lights that person's threads, with the pack's "sel" and
// "lit" classes; pressing it again, or anywhere else on the drawing, puts it back. The
// drawing reads the same with no script: the script only adds the pressing.
const LIGHT_THREADS = raw(`<script>
(() => {
  document.querySelectorAll('svg.myc').forEach((svg) => {
    const knots = svg.querySelectorAll('.pn');
    knots.forEach((n) => {
      n.setAttribute('tabindex', '0');
      n.setAttribute('role', 'button');
      n.setAttribute('aria-pressed', 'false');
      n.setAttribute('aria-label', n.dataset.press);
    });
    const choose = (i) => {
      const again = i !== null && svg.dataset.pick === i;
      svg.querySelectorAll('.lit').forEach((e) => e.classList.remove('lit'));
      knots.forEach((n) => n.setAttribute('aria-pressed', 'false'));
      if (i === null || again) { svg.classList.remove('sel'); delete svg.dataset.pick; return; }
      svg.dataset.pick = i;
      svg.classList.add('sel');
      const n = svg.querySelector('.pn[data-i="' + i + '"]');
      n.classList.add('lit');
      n.setAttribute('aria-pressed', 'true');
      svg.querySelectorAll('.th[data-a="' + i + '"], .th[data-b="' + i + '"]').forEach((th) => th.classList.add('lit'));
    };
    svg.addEventListener('click', (e) => { const n = e.target.closest('.pn'); choose(n ? n.dataset.i : null); });
    svg.addEventListener('keydown', (e) => {
      const n = e.target.closest('.pn');
      if (!n || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      choose(n.dataset.i);
    });
  });
})();
</script>`);

function nextSection() {
  const block = (href, titleKey, textKey) => html`<a class="pk-card" href="${href}"><span class="nm">${t(titleKey)}</span><span class="ds">${t(textKey)}</span></a>`;
  return html`<section class="vc-sec vc-land-next" id="next">${sectionHead(3, t('blocks_title'))}
    <div class="pk-cards">
      ${block('/marketplace', 'block_marketplace_title', 'block_marketplace_text')}
      ${block('/providers', 'block_providers_title', 'block_providers_text')}
      ${block('/docs', 'block_docs_title', 'block_docs_text')}
    </div>
  </section>`;
}

function ask(ctx) {
  return html`<section class="vc-land-ask" id="ask">
    <p class="who">${say(t, 'admin_line')} ${say(t, 'costs_line')}</p>
    <div class="band"><p>${say(t, ctx.person ? 'ask_line_signed_in' : 'ask_line')}</p>${mainButton(ctx, 'bark')}</div>
  </section>`;
}

async function homepage(ctx) {
  const { title, rest } = splitHeading(homepageIntro());
  const net = await networkPayload(ctx.db, new Date(), ctx.env);
  return page(ctx, {
    title,
    bare: true,
    body: html`<div class="vc-land">${cover(ctx, title, rest)}</div>
      <div class="vc-body wide vc-land">
        ${networkSection(net, ctx.env)}
        ${stepsSection()}
        ${nextSection()}
        ${ask(ctx)}
      </div>${TIE_STEPS}${LIGHT_THREADS}`,
  });
}

export const routes = [
  { method: 'GET', path: '/', handler: homepage },
];
