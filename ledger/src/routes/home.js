// The homepage: the intro with the ways in (sign up, sign in, look inside as a made-up
// person), the drawers, the network drawn from the records, and its totals. What it
// shows of the records comes only from networkPayload, which must-never 2 has checked.
import { homepageIntro, drawers, words, networkIntro } from '../commons.js';
import { html, raw, say } from '../pages/html.js';
import { markdown } from '../pages/markdown.js';
import { page } from '../pages/layout.js';
import { ruleFile } from '../pages/rules.js';
import { linkButton, drawer, empty } from '../pages/parts.js';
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
const ART = raw(`<svg viewBox="220 0 400 360" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">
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

// The name in the pack's thin big letters: the first word split in two lines, the rest
// spaced out under it. A screen reader reads the name once, as it is written.
function bigName(name) {
  const [first, ...rest] = name.split(' ');
  const half = Math.ceil(first.length / 2);
  return html`<h1 class="name" aria-label="${name}"><span aria-hidden="true">${first.slice(0, half).toUpperCase()}</span><span aria-hidden="true">${first.slice(half).toUpperCase()}</span></h1>
    ${rest.length ? html`<p class="commons" aria-hidden="true">${rest.join(' ').toUpperCase()}</p>` : ''}`;
}

// The ways in: sign up and sign in for someone not signed in, their own page for someone
// signed in; for everyone, look inside.
function ways(ctx) {
  return html`<div class="pk-cta">
    ${ctx.person ? linkButton('/me', say(common, 'nav_me')) : html`${linkButton('/sign-up', say(common, 'nav_sign_up'))}${linkButton('/sign-in', say(common, 'nav_sign_in'), { look: 'bark' })}`}
    ${linkButton('/look-inside', say(t, 'look_inside_button'), { look: 'bark' })}
  </div>`;
}

const sectionHead = (number, title) => html`<div class="pk-h2"><span class="no">${String(number).padStart(2, '0')}</span><h2>${title}</h2></div>`;

function joinNames(names) {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} ${t('network_and')} ${names.at(-1)}`;
}

function networkSection(net) {
  const { title, rest } = splitHeading(networkIntro());
  if (net.people.length === 0) {
    return html`<section class="vc-sec" id="network">${sectionHead(1, title)}${markdown(rest)}
      ${empty(t('network_none_title'), t('network_none_text'))}</section>`;
  }
  const names = joinNames(net.people.map((p) => p.first_name));
  const label = net.links.length === 1
    ? t('network_label_one', { names })
    : t('network_label', { names, count: net.links.length });
  return html`<section class="vc-sec" id="network">${sectionHead(1, title)}${markdown(rest)}
    <figure class="vc-net">${networkSvg(net, { label })}
      ${net.people.some((p) => p.made_up) ? html`<figcaption>${say(t, 'network_made_up_note')}</figcaption>` : ''}</figure>
  </section>`;
}

function totalsSection(net, env) {
  const m = (c) => formatMoney(c, env);
  const days = LAST_MONTH_DAYS;
  const figure = (label, value) => html`<div class="pk-num"><span class="caps">${label}</span><span class="fig">${value}</span></div>`;
  return html`<section class="vc-sec" id="totals">${sectionHead(2, t('totals_title'))}
    <div class="vc-totals">
      ${figure(t('total_direct', { days }), m(net.totals.directPaymentsLastMonth))}
      ${figure(t('total_share'), m(net.totals.revenueSharePayments))}
      ${figure(t('total_goods', { days }), m(net.totals.goodsLastMonth))}
      ${figure(t('total_connections'), String(net.people.length))}
    </div>
    <p>${say(t, 'totals_note')}</p>
  </section>`;
}

const drawerOf = (d) => drawer(d.title, html`${markdown(d.text)}
  ${d.shows.map((s) => html`<section>${ruleFile(s.name, { shift: 2 })}</section>`)}`);

async function homepage(ctx) {
  const { title, rest } = splitHeading(homepageIntro());
  const net = await networkPayload(ctx.db);
  return page(ctx, {
    title,
    bare: true,
    body: html`<div class="vc-home"><header class="pk-cover">
        <div>${bigName(title)}<div class="idea">${markdown(rest)}</div></div>
        <div class="art">${ART}</div>
        ${ways(ctx)}
      </header></div>
      <div class="vc-body wide">
        <div class="drawers">${drawers().map(drawerOf)}</div>
        ${networkSection(net)}
        ${totalsSection(net, ctx.env)}
      </div>`,
  });
}

export const routes = [
  { method: 'GET', path: '/', handler: homepage },
];
