"""Writes the made-up cast: cast/cast.json (what the loader reads), one file per person in
cast/people/, one file per agreement in cast/agreements/, and cast/list.md (the whole cast
on one page, for the admin to approve).

Nobody here exists. Ten providers, their clients, the people they invite to the
marketplace, three made-up months of records, listings and sales. The one real person is
Marcelo, the commons' admin: his own account is a provider here, with four made-up clients.
No agreement or amount of any real client is in this cast.

Seeded, so every run writes the same files.
Run from anywhere: python3 cast/tools/generate.py
"""

import json
import random
import re
import shutil
import unicodedata
from datetime import date, timedelta
from pathlib import Path

CAST = Path(__file__).resolve().parent.parent
rnd = random.Random(1115)

# The made-up months end the day before this day. The homepage counts payments and goods
# from the 30 days before it is opened, so the cast is loaded within a few days of this.
ANCHOR = date(2026, 11, 28)
LAST_DAY = ANCHOR - timedelta(days=1)
REPORT_MONTHS = ["2026-08", "2026-09", "2026-10"]


def cents(reais):
    return int(round(reais * 100))


def brl(c):
    s = f"{abs(c) / 100:,.2f}"
    s = s[:-3] if s.endswith(".00") else s
    return ("−" if c < 0 else "") + "R$ " + s


def slug(name):
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def day(month_text, d):
    y, m = map(int, month_text.split("-"))
    return date(y, m, d)


def next_month(month_text):
    y, m = map(int, month_text.split("-"))
    return f"{y + 1}-01" if m == 12 else f"{y}-{m + 1:02d}"


def add_months(d, n):
    m = d.month - 1 + n
    return date(d.year + m // 12, m % 12 + 1, min(d.day, 28))


# ---------------- providers ----------------
# key, first name, what they do, what the work in an agreement is (their own words),
# whether what they build has running costs (only then a monthly fee, as agreements
# signed before 23 November 2026 could have)
PROVIDERS = [
    ("marcelo", "Marcelo", "Builds systems for people who work on their own and for small businesses",
     "A system that takes the orders and keeps the books, and three months of help putting it to work.",
     "The system's software and its AI plan."),
    ("beatriz", "Beatriz", "Bookkeeper for small businesses",
     "The monthly books and taxes, and a one-page report at the end of each month.",
     "The bookkeeping software."),
    ("rafael", "Rafael", "Web designer",
     "A website that takes bookings or orders, and three months of changes as the business learns what works.",
     "The website's hosting and domain."),
    ("juliana", "Juliana", "Brand and packaging designer",
     "A new brand and the packaging for the main products.", None),
    ("thiago", "Thiago", "Photographer for small brands",
     "Photos of the products and the place, for the website, social media and print, every three months.", None),
    ("camila", "Camila", "Nutritionist who plans menus for restaurants and cafés",
     "A new menu, with the cost of each dish worked out, and two days of training for the kitchen.", None),
    ("lucas", "Lucas", "Lawyer who writes contracts for small businesses",
     "The contracts the business uses with its customers and suppliers, and a year of answers to questions about them.", None),
    ("fernanda", "Fernanda", "Social media manager",
     "Three posts a week and the replies to messages, with a plan made together every month.",
     "The scheduling tool."),
    ("andre", "André", "Sales coach",
     "Six months of weekly sessions on selling, and the scripts for the calls.", None),
    ("renata", "Renata", "Architect for small shops",
     "A new layout for the shop, the drawings, and visits while the work is done.", None),
]
PROV = {p[0]: p for p in PROVIDERS}

# A provider who is also another provider's client: what their own work looks like as a unit.
# client key -> (provider key, unit, unit price, what counts as revenue, baseline)
PROVIDER_AS_CLIENT = {
    "rafael": ("beatriz", "web design hour", 160, "web design projects", 9000),
    "camila": ("fernanda", "menu consultation", 240, "nutrition consulting", 11000),
    "thiago": ("lucas", "photo shoot", 400, "photo shoots", 10000),
}

# owner, what the business is, what counts as revenue, baseline a month, unit, unit price
BUSINESSES = {
    "Paulo": ("Bike repair shop", "bike repairs and parts", 14000, "bike tune-up", 120),
    "Lia": ("Ceramics studio", "ceramic pieces and classes", 9000, "ceramics class", 160),
    "Joana": ("Corner café", "food and drinks sold at the café", 28000, "breakfast for two", 80),
    "Marta": ("Florist", "flowers and arrangements", 16000, "flower arrangement", 120),
    "Diego": ("Barbershop", "haircuts and shaves", 18000, "haircut", 60),
    "Sônia": ("Seamstress", "tailoring and repairs", 6000, "hour of tailoring", 80),
    "Bruno": ("Yoga teacher", "classes and private sessions", 8000, "private yoga class", 160),
    "Elisa": ("Home bakery", "bread and cakes made to order", 7000, "bread basket", 60),
    "Hugo": ("Carpenter", "furniture made to order", 20000, "hour of carpentry", 120),
    "Nina": ("Language teacher", "English and Spanish lessons", 7000, "private lesson", 120),
    "Otávio": ("Organic produce stand", "produce sold at the street market", 15000, "produce box", 80),
    "Priscila": ("Hair salon", "hair services", 22000, "cut and color", 240),
    "Raul": ("Physiotherapist", "physiotherapy sessions", 12000, "physio session", 160),
    "Tânia": ("Sweets maker", "sweets for parties and events", 9000, "box of sweets", 80),
    "Vítor": ("Bike courier", "deliveries", 11000, "delivery", 20),
    "Alice": ("Psychologist", "therapy sessions", 10000, "therapy session", 200),
    "Caio": ("Craft brewery", "beer sold", 35000, "case of beer", 240),
    "Heloísa": ("Small guesthouse", "room nights", 30000, "room night", 320),
    "Igor": ("Pizza delivery", "pizzas sold", 25000, "large pizza", 60),
    "Kátia": ("Pilates studio", "classes", 19000, "pilates class", 80),
    "Leandro": ("Tattoo artist", "tattoos", 14000, "hour of tattooing", 400),
    "Mirela": ("Jewelry maker", "jewelry sold", 8000, "pair of earrings", 160),
    "Nelson": ("Mechanic", "car repairs", 24000, "hour of car repair", 160),
    "Olga": ("Plant nursery", "plants sold", 10000, "potted plant", 40),
    "Rosa": ("Event caterer", "catering", 26000, "dinner for ten", 800),
    "Sérgio": ("Music teacher", "lessons", 6000, "guitar lesson", 120),
    "Vera": ("Leather goods maker", "bags and wallets", 9000, "wallet", 160),
    "Wagner": ("Dog groomer", "grooming", 12000, "bath and grooming", 80),
    "Yara": ("Doula", "birth support", 7000, "prenatal session", 200),
    "Zeca": ("Neighborhood bar", "food and drinks", 30000, "dinner for two", 120),
    "Clara": ("Natural cosmetics maker", "products sold", 11000, "skin care kit", 120),
    "Fábio": ("Personal trainer", "training sessions", 9000, "training session", 120),
    "Gabriela": ("Small bookstore", "books sold", 17000, "bookstore gift card", 80),
    "Henrique": ("Urban farm", "vegetables sold", 8000, "vegetable box", 80),
    "Isabel": ("Acupuncturist", "sessions", 9000, "acupuncture session", 160),
    "Jorge": ("House painter", "painting jobs", 13000, "day of painting", 400),
    "Larissa": ("Cake shop", "cakes sold", 15000, "birthday cake", 160),
    "Mateus": ("Surf school", "lessons and board rental", 12000, "surf lesson", 120),
    "Renan": ("Coffee roaster", "coffee sold", 20000, "kilo of coffee", 80),
    "Sabrina": ("Secondhand clothing store", "clothes sold", 10000, "store gift card", 100),
    "Teresa": ("Savory snacks maker", "snacks for events", 8000, "tray of snacks", 120),
    "Ulisses": ("Small theater company", "tickets and workshops", 9000, "pair of tickets", 80),
    "Valéria": ("Dance school", "classes", 16000, "dance class", 40),
    # Marcelo's four made-up clients, of ordinary shapes
    "Gilberto": ("Family restaurant", "meals sold", 32000, "lunch for two", 100),
    "Daniela": ("Driving school", "driving lessons", 18000, "driving lesson", 120),
    "Roberta": ("Pet shop", "products and baths sold", 21000, "bag of dog food", 150),
    "Wesley": ("Print shop", "printing jobs", 16000, "box of business cards", 90),
}

# Who each provider works for, chosen by what fits (a nutritionist works for places that
# serve food). A provider listed here as a client comes first.
CLIENTS_OF = {
    "marcelo": ["Gilberto", "Daniela", "Roberta", "Wesley"],
    "beatriz": ["rafael", "Paulo", "Raul", "Alice", "Jorge", "Vítor", "Sônia", "Isabel"],
    "rafael": ["Mateus", "Nina", "Ulisses", "Wagner"],
    "juliana": ["Lia", "Mirela", "Vera", "Clara", "Renan", "Tânia"],
    "thiago": ["Heloísa", "Caio", "Larissa"],
    "camila": ["Joana", "Igor", "Zeca", "Rosa", "Teresa"],
    "lucas": ["thiago", "Hugo"],
    "fernanda": ["camila", "Bruno", "Elisa", "Otávio", "Olga", "Sérgio", "Yara", "Fábio", "Henrique", "Valéria"],
    "andre": ["Nelson"],
    "renata": ["Diego", "Priscila", "Gabriela", "Marta", "Kátia", "Sabrina", "Leandro"],
}

# People a provider invites to the marketplace only: friends, neighbours, other customers.
GUESTS = ["Ana", "Bia", "Carlos", "Duda", "Edu", "Flávia", "Gui", "Helena", "Ivo", "Jéssica",
          "Kiko", "Luana", "Mário", "Nanda", "Pedro", "Rita", "Sara", "Tomás", "Vivi", "Zé",
          "Breno", "Cíntia", "Davi", "Lorena", "Saulo", "Taís", "Ícaro", "Noemi"]

# Last names are never shown on a public page, and none may be anyone's first name (the
# homepage's check would read it as a last name and refuse the page).
LAST_NAMES = ["Almeida", "Barros", "Cardoso", "Duarte", "Esteves", "Freitas", "Gomes", "Macedo",
              "Moreira", "Nogueira", "Pacheco", "Queiroz", "Rocha", "Siqueira", "Teixeira",
              "Vasconcelos", "Xavier", "Brandão", "Coelho", "Fonseca", "Lacerda", "Mendes",
              "Peixoto", "Rezende"]

DEFAULT_LATE_MONEY = "1% a month from the due date, or the installment moves into revenue share."
DEFAULT_IF_CLOSES = ("The money part stays owed, including installments not yet due. The revenue share stops. "
                     "Units not yet sold are no longer owed. Units already sold are delivered where possible; "
                     "if not, the provider refunds the buyer.")
GOAL_HOW = ["on average, over two months", "on average, over three months", "for three months in a row"]

# ---------------- people ----------------
people = {}  # key -> person


def add_person(key, first, roles, about, let_in_by=None, real=False):
    p = people.setdefault(key, {"key": key, "first_name": first, "last_name": None, "roles": [],
                                "about": about, "let_in_by": let_in_by, "real": real})
    for r in roles:
        if r not in p["roles"]:
            p["roles"].append(r)
    if let_in_by and not p["let_in_by"]:
        p["let_in_by"] = let_in_by
    return p


for key, first, about, _, _ in PROVIDERS:
    add_person(key, first, ["provider"], about, real=(key == "marcelo"))

# ---------------- agreements ----------------
PICTURES = {f.stem for f in (CAST.parent / "style" / "public" / "free-pictures").glob("*.jpg")}
agreements = []
signing_days = list(range(3, 29))


def make_agreement(prov, client_key, client_first, desc, counts, baseline, unit, uprice, provider_client=False):
    _, _, _, work, fee_covers = PROV[prov]
    # signed in July, so the first full month after signing, when the revenue share starts counting, is August
    signed = date(2026, 7, rnd.choice(signing_days))
    price = max(2000, min(20000, round(baseline * rnd.uniform(0.35, 0.8) / 500) * 500))
    money = round(price * rnd.choice([0.2, 0.2, 0.3, 0.4, 0.5]) / 100) * 100
    left = price - money
    added = rnd.choice([1 / 3, 1 / 3, 1 / 4, 1 / 5])
    mix = rnd.choice(["share", "share+goods", "share+goods", "share+goods", "goods"])
    if prov == "marcelo":
        mix = "share+goods"  # he can't sell during the alpha, so he holds only what he can use or give
    total = left * (1 + added)
    units = 0
    if mix == "goods":
        # goods only: the two agree on the total, a whole number of units
        units = int(total // uprice)
        total = units * uprice
        added = total / left - 1
    elif mix == "share+goods":
        units = int(total * (rnd.uniform(0.1, 0.2) if prov == "marcelo" else rnd.uniform(0.3, 0.6)) // uprice)
    share_cap = cents(total) - cents(units * uprice) if mix != "goods" else None
    has_share = bool(share_cap)
    months_long = rnd.choice([6, 6, 12])
    end = add_months(signed, months_long)
    instal = rnd.random() < 0.5
    if instal:
        parts = [round(money / 3, 2), round(money / 3, 2)]
        parts.append(round(money - sum(parts), 2))
        dues = [day(m, 5) for m in ("2026-09", "2026-10", "2026-11")]
    else:
        parts, dues = [money], [signed]
    fee = None  # today's rules: no monthly fee; the client pays the running costs directly
    a = {
        "nn": None, "provider": prov, "client": client_key,
        "signed_on": signed.isoformat(),
        "what_provider_does": work,
        "price": cents(price),
        "client_business": f"Everything the business brings in from {counts}.",
        "money_part": cents(money),
        "money_installments": [{"amount": cents(x), "due": d.isoformat()} for x, d in zip(parts, dues)],
        "late_money_rule": DEFAULT_LATE_MONEY,
        "added_percent": round(added * 100, 2),
        "not_in_money_total": cents(total),
        "goods_unit": unit if units else None,
        "goods_unit_price": cents(uprice) if units else None,
        "goods_units": units or None,
        "share_cap": share_cap,
        "share_percent": rnd.choice([20, 20, 20, 25, 30]) if has_share else None,
        "share_counted_on": "revenue" if has_share else None,
        "baseline": cents(baseline) if has_share else None,
        "share_pay_day": 15 if has_share else None,
        # a bookkeeper keeps the client's books, so she sends the report
        "report_by": ("the provider" if prov == "beatriz" else "the client") if has_share else None,
        "report_day": 10 if has_share else None,
        "monthly_fee": cents(fee) if fee else None,
        "fee_covers": fee_covers if fee else None,
        "fee_from": signed.isoformat() if fee else None,
        "fee_until": end.isoformat() if fee else None,
        "end_date": end.isoformat(),
        "goal": f"{brl(cents(round(baseline * 1.4 / 500) * 500))} a month, {rnd.choice(GOAL_HOW)}.",
        "ends_earlier_if": None,
        "if_business_closes": DEFAULT_IF_CLOSES,
        "other_terms": None,
        # what the client sells, for the cast's own pages (not a field of the agreement)
        "client_does": desc,
        "client_is_provider": provider_client,
        "records": {"installments": [], "reports": [], "share_payments": [], "fees": [], "units": []},
    }
    rec = a["records"]
    for x, d in zip(a["money_installments"], dues):
        rec["installments"].append({"on": d.isoformat(), "amount": x["amount"]})
    paid_share = 0
    for m in REPORT_MONTHS:
        after = next_month(m)
        if has_share:
            rev = round(baseline * rnd.uniform(0.85, 1.55) / 100) * 100
            rec["reports"].append({"period": m, "revenue": cents(rev), "sent_on": day(after, 10).isoformat()})
            due = max(0, cents((rev - baseline) * a["share_percent"] / 100))
            due = min(due, share_cap - paid_share)
            if due > 0:
                paid_share += due
                rec["share_payments"].append({"on": day(after, 15).isoformat(), "amount": due, "for": m})
        if fee and m >= signed.isoformat()[:7]:
            rec["fees"].append({"on": day(after, 5).isoformat(), "amount": cents(fee), "for": m})
    agreements.append(a)
    return a


for prov, clients in CLIENTS_OF.items():
    for c in clients:
        if c in PROVIDER_AS_CLIENT:
            p2, unit, uprice, counts, base = PROVIDER_AS_CLIENT[c]
            assert p2 == prov
            add_person(c, PROV[c][1], ["client"], people[c]["about"])
            make_agreement(prov, c, PROV[c][1], PROV[c][2], counts, base, unit, uprice, provider_client=True)
        else:
            desc, counts, base, unit, uprice = BUSINESSES[c]
            key = slug(c)
            add_person(key, c, ["client"], desc, let_in_by=prov)
            make_agreement(prov, key, c, desc, counts, base, unit, uprice)

agreements.sort(key=lambda a: (a["signed_on"], a["provider"], a["client"]))
for i, a in enumerate(agreements, 1):
    a["nn"] = f"{i:02d}"

# ---------------- units used or given, three months ----------------
for a in agreements:
    left = a["goods_units"] or 0
    for m in ("2026-09", "2026-10", "2026-11"):
        if not left:
            break
        k = min(left, rnd.choice([0, 1, 1, 2]))
        if k:
            kind = rnd.choice(["unit used", "unit given"])
            last = LAST_DAY.day if m == "2026-11" else 28
            a["records"]["units"].append({"on": day(m, rnd.randint(1, last)).isoformat(), "kind": kind, "units": k})
            left -= k
    a["units_free"] = left  # what the provider can still list

# ---------------- the marketplace ----------------
# Every provider and client is in the marketplace from the first day; anyone else comes in
# when a provider invites them.
guests = GUESTS[:]
rnd.shuffle(guests)
for key, first, *_ in PROVIDERS:
    for _ in range(rnd.randint(2, 3)):
        if not guests:
            break
        g = guests.pop()
        add_person(slug(g), g, ["marketplace"], f"Invited by {first}", let_in_by=key)

listings, sales = [], []
for key, first, *_ in PROVIDERS:
    if key == "marcelo":
        continue  # the admin's own account doesn't sell during the alpha
    # units with a free picture first, so most listings show one
    held = sorted([a for a in agreements if a["provider"] == key and a["units_free"] > 0],
                  key=lambda a: (slug(a["goods_unit"]) not in PICTURES, a["nn"]))[:3]
    for a in held:
        listed = max(1, min(a["units_free"], rnd.choice([2, 3, 4, 5])))
        client = people[a["client"]]
        pic = slug(a["goods_unit"])
        listings.append({
            "id": f"l{len(listings) + 1:02d}", "agreement": a["nn"], "seller": key,
            "description": f"{a['goods_unit'][0].upper() + a['goods_unit'][1:]}, from {client['first_name']} "
                           f"({a['client_does'][0].lower() + a['client_does'][1:]}).",
            "price": a["goods_unit_price"],
            "picture": f"{pic}.jpg" if pic in PICTURES else None,
            "units_listed": listed, "units_left": listed,
            "created_on": date(2026, 10, rnd.randint(5, 25)).isoformat(),
        })

in_market = [k for k, p in people.items() if k != "marcelo"]
for lst in listings:
    a = next(x for x in agreements if x["nn"] == lst["agreement"])
    # buyers who never made a deal with the seller, so the network shows strangers trading
    pool = [k for k in in_market if k not in (lst["seller"], a["client"])
            and not any({x["provider"], x["client"]} == {lst["seller"], k} for x in agreements)]
    for _ in range(rnd.choice([0, 1, 1, 2, 2, 3])):
        if lst["units_left"] == 0:
            break
        u = min(lst["units_left"], rnd.choice([1, 1, 2]))
        start = date.fromisoformat(lst["created_on"]) + timedelta(days=1)
        recent = rnd.random() < 0.75
        lo = max(start, ANCHOR - timedelta(days=29)) if recent else start
        sold = lo + timedelta(days=rnd.randint(0, (LAST_DAY - lo).days))
        price = u * lst["price"]
        five = rnd.random() < 0.25
        sales.append({
            "id": f"s{len(sales) + 1:02d}", "listing": lst["id"], "buyer": rnd.choice(pool), "units": u,
            "price": price, "five_percent": round(price * 0.05) if five else 0,
            "payment_method": "card", "sold_on": sold.isoformat(),
            "redeemed_on": (sold + timedelta(days=rnd.randint(2, 6))).isoformat()
            if sold + timedelta(days=6) < LAST_DAY and rnd.random() < 0.7 else None,
        })
        lst["units_left"] -= u
sales.sort(key=lambda s: s["sold_on"])
for i, s in enumerate(sales, 1):
    s["id"] = f"s{i:02d}"

# Written impressions: no score, text only. Buyers write about the seller, sellers about the buyer.
BUYER_SAYS = [
    "Answered the same day and told me when I could come. Easy.",
    "Took four days to reply, but everything was as described.",
    "The voucher code worked on the first try.",
]
SELLER_SAYS = [
    "Paid right away and came for it the same week.",
    "Changed the day once, with a day's notice.",
]
impressions = []
picked = [s for s in sales if s["redeemed_on"]][:5]
for i, s in enumerate(picked):
    seller = next(l["seller"] for l in listings if l["id"] == s["listing"])
    if i < len(BUYER_SAYS):
        impressions.append({"sale": s["id"], "by": s["buyer"], "about": seller, "text": BUYER_SAYS[i]})
    else:
        impressions.append({"sale": s["id"], "by": seller, "about": s["buyer"], "text": SELLER_SAYS[i - len(BUYER_SAYS)]})

# The suggested 2%: providers are asked for 2% of what they received through the ledger
# (money installments, revenue-share payments, and units sold, used or given at the
# client's price). Some made-up providers pay it, once, in November.
def received(prov, upto):
    total = 0
    for a in agreements:
        if a["provider"] != prov:
            continue
        r = a["records"]
        total += sum(x["amount"] for x in r["installments"] + r["share_payments"] if x["on"] <= upto)
        total += sum(x["units"] * a["goods_unit_price"] for x in r["units"] if x["on"] <= upto)
        for lst in [l for l in listings if l["agreement"] == a["nn"]]:
            total += sum(s["price"] for s in sales if s["listing"] == lst["id"] and s["sold_on"] <= upto)
    return total


contributions = []
for prov in sorted(rnd.sample([k for k, *_ in PROVIDERS if k != "marcelo"], 5)):
    on = date(2026, 11, rnd.randint(16, LAST_DAY.day)).isoformat()
    contributions.append({"by": prov, "kind": "suggested two percent", "on": on,
                          "amount": (received(prov, on) * 2) // 100})
for s in sales:
    if s["five_percent"]:
        contributions.append({"by": s["buyer"], "kind": "five percent", "on": s["sold_on"],
                              "amount": s["five_percent"], "sale": s["id"]})

# ---------------- names: last names, and the checks ----------------
for p in people.values():
    if not p["real"]:
        p["last_name"] = rnd.choice(LAST_NAMES)
# (the loader checks the same against the first names already in the live ledger)
firsts = {p["first_name"].lower() for p in people.values()}
assert not firsts & {n.lower() for n in LAST_NAMES}, "a last name is also a first name"
slugs = [slug(p["first_name"]) for p in people.values()]
assert len(slugs) == len(set(slugs)), "two people would share a file"
for a in agreements:
    assert a["money_part"] > 0, "some money is always paid"
    assert sum(x["amount"] for x in a["money_installments"]) == a["money_part"]
    goods = (a["goods_units"] or 0) * (a["goods_unit_price"] or 0)
    assert goods <= a["not_in_money_total"]
    assert (a["share_cap"] or 0) + goods == a["not_in_money_total"]
    assert sum(x["amount"] for x in a["records"]["share_payments"]) <= (a["share_cap"] or 0)
for lst in listings:
    a = next(x for x in agreements if x["nn"] == lst["agreement"])
    used = sum(u["units"] for u in a["records"]["units"])
    assert used + lst["units_listed"] <= a["goods_units"]

# ---------------- write ----------------
for sub in ("people", "agreements"):
    shutil.rmtree(CAST / sub, ignore_errors=True)
    (CAST / sub).mkdir()

data = {
    "about": "Made up. Written by cast/tools/generate.py; the loader reads this file.",
    "anchor": ANCHOR.isoformat(),
    "email": "each made-up person's email is the admin's address with +cast-<key> before the @",
    "people": list(people.values()),
    "agreements": agreements,
    "listings": listings,
    "sales": sales,
    "impressions": impressions,
    "contributions": contributions,
}
(CAST / "cast.json").write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n")

name = lambda k: people[k]["first_name"]
ROLE = {"provider": "provider", "client": "client", "marketplace": "invited to the marketplace"}

for p in people.values():
    if p["real"]:
        continue
    lines = ["MADE UP: this person does not exist.", "", f"# {p['first_name']} {p['last_name']}", "",
             f"- **About:** {p['about']}",
             f"- **In the ledger as:** {', '.join(ROLE[r] for r in p['roles'])}"]
    if p["let_in_by"]:
        lines.append(f"- **Invited by:** {name(p['let_in_by'])}")
    mine = [a for a in agreements if p["key"] in (a["provider"], a["client"])]
    if mine:
        lines.append("- **Agreements:** " + "; ".join(
            f"{a['nn']}, {'with ' + name(a['client']) + ' as client' if a['provider'] == p['key'] else 'with ' + name(a['provider']) + ' as provider'}"
            for a in mine))
    bought = [s for s in sales if s["buyer"] == p["key"]]
    if bought:
        lines.append("- **Bought in the marketplace:** " + "; ".join(
            f"{s['units']} × {next(l['description'] for l in listings if l['id'] == s['listing']).split(',')[0].lower()}, {s['sold_on']}"
            for s in bought))
    (CAST / "people" / f"{slug(p['first_name'])}.md").write_text("\n".join(lines) + "\n")

FIELDS = [
    ("what_provider_does", "What the provider does", "text"), ("price", "The price", "money"),
    ("client_business", "What counts as the client's business", "text"),
    ("money_part", "The part paid in money", "money"), ("money_installments", "When the money is paid", "inst"),
    ("late_money_rule", "If a money installment is late", "text"),
    ("not_in_money_total", "The total not paid in money", "money"),
    ("added_percent", "The percentage added for waiting", "pct"),
    ("goods_unit", "Goods or services: the unit", "text"),
    ("goods_unit_price", "Goods or services: the price of a unit", "money"),
    ("goods_units", "Goods or services: how many units", "num"),
    ("share_cap", "The revenue share's total", "money"), ("share_percent", "The percentage", "pct"),
    ("share_counted_on", "The share is calculated on", "text"), ("baseline", "The baseline", "money"),
    ("share_pay_day", "The day the month's share is paid", "num"),
    ("report_by", "Who sends the report", "text"), ("report_day", "The day the report is due", "num"),
    ("monthly_fee", "The monthly fee", "money"), ("fee_covers", "What the fee covers", "text"),
    ("fee_from", "The fee starts", "text"), ("fee_until", "The fee ends", "text"),
    ("end_date", "The end date", "text"), ("goal", "Reaching the goal", "text"),
    ("if_business_closes", "If the business closes", "text"),
]


def show(v, how):
    if how == "money":
        return brl(v)
    if how == "pct":
        return f"{v:g}%"
    if how == "inst":
        return "; ".join(f"{brl(x['amount'])} on {x['due']}" for x in v)
    return str(v)


for a in agreements:
    prov, cli = people[a["provider"]], people[a["client"]]
    who = ("MADE UP: this agreement and its client do not exist. Marcelo, the provider, is real."
           if prov["real"] else "MADE UP: this agreement and the two people in it do not exist.")
    lines = [who, "", f"# {a['nn']}: {prov['first_name']} (provider) and {cli['first_name']} (client)", "",
             f"Signed by both on {a['signed_on']}. {cli['first_name']}: {a['client_does'].lower()}.", "",
             "## The terms", ""]
    for key, label, how in FIELDS:
        if a[key] is not None:
            lines.append(f"- **{label}** (`{key}`): {show(a[key], how)}")
    r = a["records"]
    lines += ["", "## What happened", ""]
    for x in r["installments"]:
        lines.append(f"- {x['on']}: money installment, {brl(x['amount'])}")
    for x in r["reports"]:
        lines.append(f"- {x['sent_on']}: report for {x['period']}, revenue {brl(x['revenue'])}")
    for x in r["share_payments"]:
        lines.append(f"- {x['on']}: revenue share for {x['for']}, {brl(x['amount'])}")
    for x in r["fees"]:
        lines.append(f"- {x['on']}: monthly fee for {x['for']}, {brl(x['amount'])}")
    for x in r["units"]:
        lines.append(f"- {x['on']}: {x['kind']}, {x['units']}")
    for lst in [l for l in listings if l["agreement"] == a["nn"]]:
        lines.append(f"- {lst['created_on']}: listed {lst['units_listed']} in the marketplace at {brl(lst['price'])} each")
        for s in [s for s in sales if s["listing"] == lst["id"]]:
            lines.append(f"- {s['sold_on']}: {name(s['buyer'])} bought {s['units']} by card, {brl(s['price'])}")
    body = sorted(lines[lines.index("## What happened") + 2:])
    lines = lines[:lines.index("## What happened") + 2] + body
    (CAST / "agreements" / f"{a['nn']}-{slug(prov['first_name'])}-{slug(cli['first_name'])}.md").write_text("\n".join(lines) + "\n")

# ---------------- the list, on one page ----------------
madeup = [p for p in people.values() if not p["real"]]
share_paid = sum(x["amount"] for a in agreements for x in a["records"]["share_payments"])
L = ["MADE UP: everyone here except Marcelo.", "", "# The cast", "",
     "Written by `tools/generate.py`. The months are made up too: the agreements are signed in July 2026 "
     "and the records run until " + LAST_DAY.isoformat() + ".", "",
     f"{len(madeup)} made-up people, {len(agreements)} agreements, {len(listings)} listings, "
     f"{len(sales)} sales, {len(impressions)} impressions. Revenue share paid over the three months: {brl(share_paid)}.", "",
     "Every agreement follows the rules as they are today, though the dates come before them: no monthly fee "
     "(the client pays the running costs directly), and a revenue share that counts from the first full month "
     "after signing, August.", "",
     "## Providers and their clients", "",
     "Each line: the agreement's number, the client, the price, the part paid in money, the units of the client's own "
     "goods or services paid instead of money, and the revenue share and its total.", ""]
for key, first, about, *_ in PROVIDERS:
    mine = [a for a in agreements if a["provider"] == key]
    L.append(f"**{first}**, {about[0].lower() + about[1:]}{' (a real person: the commons admin)' if key == 'marcelo' else ''}")
    for a in mine:
        c = people[a["client"]]
        parts = [brl(a["price"]), f"{brl(a['money_part'])} in money"]
        if a["goods_units"]:
            parts.append(f"{a['goods_units']} × {a['goods_unit']} at {brl(a['goods_unit_price'])}")
        if a["share_cap"]:
            parts.append(f"{a['share_percent']}% revenue share up to {brl(a['share_cap'])}")
        if a["monthly_fee"]:
            parts.append(f"fee {brl(a['monthly_fee'])}")
        L.append(f"- {a['nn']} {c['first_name']}, {a['client_does'].lower()}: " + "; ".join(parts))
    L.append("")
L += ["## Invited to the marketplace", ""]
for key, first, *_ in PROVIDERS:
    g = [p["first_name"] for p in people.values() if p["roles"] == ["marketplace"] and p["let_in_by"] == key]
    if g:
        L.append(f"- by {first}: {', '.join(g)}")
L += ["", "## Listings and sales", ""]
for lst in listings:
    ss = [s for s in sales if s["listing"] == lst["id"]]
    L.append(f"- {lst['description']} {brl(lst['price'])} each. {name(lst['seller'])} received them as payment and listed "
             f"{lst['units_listed']}{'' if lst['picture'] else ' (no picture: the listing shows a drawing)'}"
             + ("; " + "; ".join(f"{name(s['buyer'])} bought {s['units']} on {s['sold_on']}" for s in ss) if ss else "; nothing sold yet") + ".")
L += ["", "## Impressions", ""]
for im in impressions:
    L.append(f"- {name(im['by'])} about {name(im['about'])}: \"{im['text']}\"")
L += ["", "## Contributions to the commons (test money)", ""]
for c in contributions:
    if c["kind"] == "suggested two percent":
        L.append(f"- {name(c['by'])} paid the suggested 2% on {c['on']}: {brl(c['amount'])}")
for c in contributions:
    if c["kind"] == "five percent":
        L.append(f"- {name(c['by'])} added 5% to a purchase on {c['on']}: {brl(c['amount'])}")
(CAST / "list.md").write_text("\n".join(L) + "\n")

print(f"{len(madeup)} made-up people, {len(agreements)} agreements, {len(listings)} listings, "
      f"{len(sales)} sales, {len(impressions)} impressions; revenue share paid {brl(share_paid)}")
