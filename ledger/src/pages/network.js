// The network on the homepage: who is in it (first names only), who is joined to whom,
// and the totals. Read from the records, checked by must-never 2 (assertPublicSafe) as
// one payload, and only then drawn: the page shows nothing the check didn't see.
//
// The drawing is the pack's mycelium ledger (style/: "people are knots, agreements are
// threads"), worked out here on the server, so it needs no script and every visitor
// sees the same picture.
import { html, raw } from './html.js';
import { assertPublicSafe, versionInForce } from '../guards/index.js';
import { liveEntries } from '../agreements/read.js';
import { totals } from '../money/totals.js';
import { today } from './format.js';

const pair = (a, b) => (a < b ? `${a}:${b}` : `${b}:${a}`);

// Everyone in the pairs, in the order a walk through the network meets them (each group of
// connected people together, the lowest id first), so people joined by a thread are drawn
// near each other.
function walkOrder(pairList) {
  const next = new Map();
  for (const [a, b] of pairList) {
    (next.get(a) ?? next.set(a, []).get(a)).push(b);
    (next.get(b) ?? next.set(b, []).get(b)).push(a);
  }
  const seen = new Set();
  const order = [];
  for (const start of [...next.keys()].sort((x, y) => x - y)) {
    if (seen.has(start)) continue;
    const queue = [start];
    seen.add(start);
    while (queue.length) {
      const id = queue.shift();
      order.push(id);
      for (const o of next.get(id).sort((x, y) => x - y)) if (!seen.has(o)) { seen.add(o); queue.push(o); }
    }
  }
  return order;
}

// Everything the homepage shows about the network, as one object:
//   { people: [{ first_name, made_up, role }], links: [[i, j]], totals: { ... } }
// People are numbered by their place in the list, never by their id in the ledger.
// Totals sit under `totals`, apart from the rest, so the check reads them as totals and
// never as one agreement's amount (public-page.js says why). With env, the entries' days are
// counted on the ledger's own calendar (LEDGER_TIMEZONE).
export async function networkPayload(db, now = new Date(), env = null) {
  const { results: signed } = await db.prepare(
    'SELECT id, provider_id, client_id, signed_on FROM agreement WHERE signed_on IS NOT NULL ORDER BY id',
  ).all();
  // Each agreement's version in force through the same guard as always (must-never 4), all
  // asked at once: one after another, from a site far from its database, took seconds
  // (Marcelo, 28/11, "2a"). Promise.all keeps the agreements' order.
  const inForce = await Promise.all(signed.map((a) => versionInForce(db, a.id)));
  const agreements = signed.map((a, k) => ({ ...a, goods_unit_price: inForce[k]?.goods_unit_price ?? null }));
  const ids = new Set(signed.map((a) => a.id));
  const { results: allEntries } = await db.prepare('SELECT * FROM entry ORDER BY id').all();
  const entries = liveEntries(allEntries).filter((e) => ids.has(e.agreement_id));
  const { results: sales } = await db.prepare(
    `SELECT s.price, s.sold_at, s.buyer_id, l.seller_id
       FROM sale s JOIN listing l ON l.id = s.listing_id ORDER BY s.id`,
  ).all();

  const pairs = new Map();
  for (const a of signed) pairs.set(pair(a.provider_id, a.client_id), [a.provider_id, a.client_id]);
  for (const s of sales) if (s.seller_id !== s.buyer_id) pairs.set(pair(s.seller_id, s.buyer_id), [s.seller_id, s.buyer_id]);
  const personIds = walkOrder([...pairs.values()]);

  const people = [];
  if (personIds.length) {
    const { results } = await db.prepare(
      `SELECT id, first_name, made_up, is_provider, is_client FROM person WHERE id IN (${personIds.map(() => '?').join(',')}) ORDER BY id`,
    ).bind(...personIds).all();
    const byId = new Map(results.map((p) => [p.id, p]));
    personIds.forEach((id) => {
      const p = byId.get(id);
      // Each knot's shape says what the person is (Marcelo, 28/11): a provider, a client, or
      // someone a provider invited to the marketplace.
      const role = p.is_provider === 1 ? 'provider' : p.is_client === 1 ? 'client' : 'invited';
      people.push({ id: p.id, first_name: p.first_name, made_up: p.made_up, role });
    });
  }
  const place = new Map(people.map((p, i) => [p.id, i]));
  const links = [...pairs.values()].map(([a, b]) => [place.get(a), place.get(b)]).sort((x, y) => x[0] - y[0] || x[1] - y[1]);

  const payload = {
    people: people.map((p) => ({ first_name: p.first_name, made_up: p.made_up === 1, role: p.role })),
    totals: totals({ agreements, entries, sales, now, today: env ? today(env, now) : undefined }),
  };
  // The links are pairs of places in the people list: structure, not amounts, so they
  // join the payload after the check (a place number is not compared with money).
  await assertPublicSafe(payload, db);
  return { ...payload, links };
}

// ---------- the drawing ----------

const GROUND = 40;
const ROW = 112;

// Where each knot sits: rows across the width, every other knot a little lower, every
// other row shifted half a step, so threads between neighbours don't lie on one line.
//   most  the most knots on one row: 7 on a wide screen, 3 on a phone
function placeKnots(n, W, most) {
  const perRow = n <= most ? Math.max(n, 1) : n <= most * 2 ? Math.ceil(n / 2) : most;
  const rows = Math.ceil(n / perRow);
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const inRow = row === rows - 1 ? n - row * perRow : perRow;
    const step = (W - 80) / inRow;
    const shift = row % 2 ? step * 0.25 : -step * 0.1;
    out.push({
      x: 40 + step * (col + 0.5) + shift,
      y: GROUND + 64 + row * ROW + (col % 2 ? 30 : 0),
    });
  }
  return { knots: out, height: GROUND + 64 + (rows - 1) * ROW + 30 + 64 };
}

const f = (v) => v.toFixed(1);

// A point on the quadratic curve from a through c to b, and the curve's direction there.
function along(a, c, b, t) {
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
    dx: 2 * u * (c.x - a.x) + 2 * t * (b.x - c.x),
    dy: 2 * u * (c.y - a.y) + 2 * t * (b.y - c.y),
  };
}

// Drawn twice, wide and narrow, so the names keep their size on a phone; the page shows
// the one that fits (site.css).
//   networkSvg(payload, { label, press })  label: the drawing's name for a screen reader;
//   press(name): what pressing a knot does, said to a screen reader
export function networkSvg(payload, { label, press = () => '' }) {
  return raw(`${drawing(payload, { label, press, W: 900, most: 7, cls: 'wide' })}${drawing(payload, { label, press, W: 360, most: 3, cls: 'narrow' })}`);
}

// A provider's knot is filled with ink, a client's is open, and someone invited to the
// marketplace has a small open knot. Every knot carries the ring the pack lights when the
// person is chosen; the homepage's script chooses one when its name is pressed.
const KNOT = { provider: { cls: 'f-ink', r: 7 }, client: { cls: 'f-paper', r: 7 }, invited: { cls: 'f-paper', r: 4.5 } };

function drawing({ people, links }, { label, press, W, most, cls }) {
  const { knots, height } = placeKnots(people.length, W, most);
  const threads = [];
  let hairs = '';
  links.forEach(([i, j], k) => {
    const a = knots[i];
    const b = knots[j];
    const bend = (k % 2 ? 1 : -1) * 0.18;
    const c = { x: (a.x + b.x) / 2 - (b.y - a.y) * bend, y: (a.y + b.y) / 2 + (b.x - a.x) * bend };
    threads.push(`<path class="th" data-a="${i}" data-b="${j}" d="M${f(a.x)} ${f(a.y)}Q${f(c.x)} ${f(c.y)} ${f(b.x)} ${f(b.y)}"/>`);
    // the rootlets: fine hairs off the thread, alternating sides, as the pack draws them
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    for (let d = 14, s = 0; d < len - 10; d += 17 + ((k * 7 + d) % 9), s += 1) {
      const p = along(a, c, b, d / len);
      const m = Math.hypot(p.dx, p.dy) || 1;
      const side = (s + k) % 2 ? 1 : -1;
      const l = 4 + ((d + k * 3) % 5);
      hairs += `M${f(p.x)} ${f(p.y)}l${f((-p.dy / m) * l * side + (p.dx / m) * 2)} ${f((p.dx / m) * l * side + (p.dy / m) * 2)}`;
    }
  });
  const nodes = people.map((p, i) => {
    const { x, y } = knots[i];
    const k = KNOT[p.role] ?? KNOT.client;
    return `<g class="pn" data-i="${i}" data-press="${String(html`${press(p.first_name)}`)}">`
      + `<circle class="ringn" cx="${f(x)}" cy="${f(y)}" r="13"/>`
      + `<circle class="kc ${k.cls} s-ink" cx="${f(x)}" cy="${f(y)}" r="${k.r}" stroke-width="3"/>`
      + `<text class="t-lab halo" x="${f(x)}" y="${f(y + 32)}" text-anchor="middle">${String(html`${p.first_name}`)}</text>`
      + '</g>';
  });
  return (`<svg class="myc ${cls}" viewBox="0 0 ${W} ${f(height)}" role="group" aria-label="${String(html`${label}`)}">`
    + `<path class="s-ink f-no" d="M0 ${GROUND + 4}C${W * 0.25} ${GROUND - 4} ${W * 0.62} ${GROUND + 10} ${W} ${GROUND}" stroke-width="2.4"/>`
    + threads.join('')
    + `<path class="s-ink f-no" stroke-width=".5" d="${hairs}"/>`
    + nodes.join('')
    + '</svg>');
}
