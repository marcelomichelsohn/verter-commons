"""Compares the live homepage with the cast files.

Reads the homepage (https://vertercommons.org/ unless another address is given), takes
its four totals and the names in the network, and works the same totals out from
cast/cast.json with the homepage's own rules (ledger/src/money/totals.js): money paid and
goods exchanged count only in the 30 days before the page was read; the revenue share
counts in full; the people are everyone joined by an agreement or a sale.

The same script that wrote cast.json loaded it into the live ledger, so a match shows the
load is complete and unchanged, not that anyone typed it in. Anything added on the site
after the load (a real agreement, people who sign up) makes the totals differ, so it is
run once, right after the load.

Run: python3 cast/tools/check.py [address]
"""

import html
import json
import re
import sys
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

CAST = Path(__file__).resolve().parent.parent
url = sys.argv[1] if len(sys.argv) > 1 else "https://vertercommons.org/"

req = urllib.request.Request(url, headers={"User-Agent": "verter-commons-cast-check"})
with urllib.request.urlopen(req) as res:
    page = res.read().decode("utf-8")
    served = res.headers.get("Date")
now = datetime.strptime(served, "%a, %d %b %Y %H:%M:%S GMT").replace(tzinfo=timezone.utc) if served else datetime.now(timezone.utc)

cast = json.loads((CAST / "cast.json").read_text())


def within(moment):
    return now - timedelta(days=30) < moment <= now


def day(text, hh=0):
    return datetime.fromisoformat(text).replace(hour=hh, tzinfo=timezone.utc)


direct = share = goods = 0
for a in cast["agreements"]:
    r = a["records"]
    direct += sum(x["amount"] for x in r["installments"] if within(day(x["on"])))
    share += sum(x["amount"] for x in r["share_payments"])
    goods += sum(x["units"] * a["goods_unit_price"] for x in r["units"] if within(day(x["on"])))
goods += sum(s["price"] for s in cast["sales"] if within(day(s["sold_on"], 14)))

seller = {l["id"]: l["seller"] for l in cast["listings"]}
pairs = {frozenset((a["provider"], a["client"])) for a in cast["agreements"]}
pairs |= {frozenset((seller[s["listing"]], s["buyer"])) for s in cast["sales"]}
first = {p["key"]: p["first_name"] for p in cast["people"]}
names = sorted(first[k] for k in set().union(*pairs))


def brl(c):
    return "R$ " + f"{c / 100:,.2f}"


figures = [html.unescape(m) for m in re.findall(r'<span class="fig">([^<]*)</span>', page)]
label = re.search(r'aria-label="The network: ([^"]*), joined by', page) or re.search(r'The network: ([^<"]*), joined by', page)
shown_names = sorted(html.unescape(label.group(1)).replace(" and ", ", ").split(", ")) if label else []

want = [brl(direct), brl(share), brl(goods), str(len(names))]
rows = [("Paid in money, last 30 days", want[0]), ("Paid as a share of revenue", want[1]),
        ("Goods and services, last 30 days", want[2]), ("People joined by an agreement or a sale", want[3])]
ok = True
print(f"Homepage read at {now.isoformat()} from {url}")
for i, (what, w) in enumerate(rows):
    got = figures[i] if i < len(figures) else "(missing)"
    same = got == w
    ok &= same
    print(f"{'ok  ' if same else 'DIFF'} {what}: homepage {got}, cast {w}")
same = shown_names == names
ok &= same
print(f"{'ok  ' if same else 'DIFF'} names in the network: {len(shown_names)} on the homepage, {len(names)} in the cast")
if not same:
    print("  only on the homepage:", sorted(set(shown_names) - set(names)))
    print("  only in the cast:", sorted(set(names) - set(shown_names)))
print("MATCH" if ok else "NO MATCH")
sys.exit(0 if ok else 1)
