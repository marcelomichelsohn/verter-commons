-- The records of one ledger. Money is integer cents. Dates are 'YYYY-MM-DD',
-- moments are ISO 8601 UTC text. Percentages are the percent as typed (20 = 20%).
-- There is no table or column for disputes, rulings or scores: the system never
-- steps into a dispute, and impressions are text only.

CREATE TABLE person (
  id                INTEGER PRIMARY KEY,
  first_name        TEXT NOT NULL,
  last_name         TEXT,            -- never shown on a public page
  email             TEXT NOT NULL UNIQUE,
  is_provider       INTEGER NOT NULL DEFAULT 0 CHECK (is_provider IN (0, 1)),
  is_client         INTEGER NOT NULL DEFAULT 0 CHECK (is_client IN (0, 1)),
  is_market         INTEGER NOT NULL DEFAULT 0 CHECK (is_market IN (0, 1)),
  is_admin          INTEGER NOT NULL DEFAULT 0 CHECK (is_admin IN (0, 1)),
  let_in_by         INTEGER REFERENCES person(id),  -- empty for a provider who signed up alone
  made_up           INTEGER NOT NULL DEFAULT 0 CHECK (made_up IN (0, 1)),
  terms_accepted_at TEXT,
  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE agreement (
  id                INTEGER PRIMARY KEY,
  provider_id       INTEGER NOT NULL REFERENCES person(id),
  client_id         INTEGER NOT NULL REFERENCES person(id),
  signed_on         TEXT,            -- the day the first version had both signatures
  signed_outside_on TEXT,            -- for an agreement signed somewhere else first
  original_file     TEXT,            -- file storage key of the attached original
  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (provider_id <> client_id),
  CHECK (signed_outside_on IS NULL OR original_file IS NOT NULL)
);

-- One column per field of commons/rules/each-agreement-decides.md (except
-- signed_outside_on, which belongs to the agreement). Columns stay nullable so a
-- version can be written before it is complete; the form decides what is required.
CREATE TABLE agreement_version (
  id                 INTEGER PRIMARY KEY,
  agreement_id       INTEGER NOT NULL REFERENCES agreement(id),
  version            INTEGER NOT NULL CHECK (version >= 1),
  written_by         INTEGER NOT NULL REFERENCES person(id),
  written_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  -- what changed from the previous version, field by field: {"key": {"from": .., "to": ..}}
  diff               TEXT CHECK (diff IS NULL OR json_valid(diff)),

  what_provider_does TEXT,
  price              INTEGER CHECK (price >= 0),
  client_business    TEXT,
  money_part         INTEGER CHECK (money_part >= 0),
  -- [{"amount": cents, "due": "YYYY-MM-DD"}, ...]
  money_installments TEXT CHECK (money_installments IS NULL OR json_valid(money_installments)),
  late_money_rule    TEXT,
  added_percent      REAL CHECK (added_percent >= 0),
  share_percent      REAL CHECK (share_percent >= 0 AND share_percent <= 100),
  share_counted_on   TEXT CHECK (share_counted_on IN ('revenue', 'net profit')),
  baseline           INTEGER CHECK (baseline >= 0),
  share_cap          INTEGER CHECK (share_cap >= 0),
  share_months       INTEGER CHECK (share_months >= 1),
  share_pay_day      INTEGER CHECK (share_pay_day BETWEEN 1 AND 31),
  goods_unit         TEXT,
  goods_units        INTEGER CHECK (goods_units >= 0),
  goods_unit_price   INTEGER CHECK (goods_unit_price >= 0),
  report_day         INTEGER CHECK (report_day BETWEEN 1 AND 31),
  monthly_fee        INTEGER CHECK (monthly_fee >= 0),
  fee_covers         TEXT,
  fee_from           TEXT,
  fee_until          TEXT,
  goal               TEXT,
  end_date           TEXT,
  ends_earlier_if    TEXT,
  if_business_closes TEXT,
  other_terms        TEXT,

  UNIQUE (agreement_id, version),
  -- the revenue share runs up to an amount, or for a set time: not both
  CHECK (share_cap IS NULL OR share_months IS NULL),
  -- every version after the first says what changed
  CHECK (version = 1 OR diff IS NOT NULL)
);

CREATE TABLE signature (
  id         INTEGER PRIMARY KEY,
  version_id INTEGER NOT NULL REFERENCES agreement_version(id),
  person_id  INTEGER NOT NULL REFERENCES person(id),
  signed_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (version_id, person_id)
);

CREATE TABLE report (
  id          INTEGER PRIMARY KEY,
  agreement_id INTEGER NOT NULL REFERENCES agreement(id),
  period      TEXT NOT NULL,           -- 'YYYY-MM'
  revenue     INTEGER NOT NULL,
  costs       INTEGER NOT NULL,
  taxes       INTEGER NOT NULL,
  net_profit  INTEGER NOT NULL,        -- can be negative
  uploaded_by INTEGER NOT NULL REFERENCES person(id),
  uploaded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (agreement_id, period)
);

CREATE TABLE listing (
  id             INTEGER PRIMARY KEY,
  agreement_id   INTEGER NOT NULL REFERENCES agreement(id),
  seller_id      INTEGER NOT NULL REFERENCES person(id),  -- who let the seller in is person.let_in_by
  description    TEXT NOT NULL,
  price          INTEGER NOT NULL CHECK (price >= 0),     -- per unit
  picture_key    TEXT,
  picture_source TEXT CHECK (picture_source IN ('provider', 'client', 'free')),
  units_listed   INTEGER NOT NULL CHECK (units_listed >= 1),
  -- never below zero, so two buyers can't both take the last unit
  units_left     INTEGER NOT NULL CHECK (units_left >= 0 AND units_left <= units_listed),
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  closed_at      TEXT
);

CREATE TABLE sale (
  id                INTEGER PRIMARY KEY,
  listing_id        INTEGER NOT NULL REFERENCES listing(id),
  buyer_id          INTEGER NOT NULL REFERENCES person(id),
  units             INTEGER NOT NULL CHECK (units >= 1),
  price             INTEGER NOT NULL CHECK (price >= 0),        -- the whole price, all to the seller
  five_percent      INTEGER NOT NULL DEFAULT 0 CHECK (five_percent >= 0),  -- the buyer's optional 5%, charged apart
  payment_method    TEXT NOT NULL CHECK (payment_method IN ('card', 'crypto')),
  payment_reference TEXT,
  sold_at           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE voucher (
  id          INTEGER PRIMARY KEY,
  sale_id     INTEGER NOT NULL REFERENCES sale(id),
  code        TEXT NOT NULL UNIQUE,
  redeemed_at TEXT
);

CREATE TABLE entry (
  id           INTEGER PRIMARY KEY,
  agreement_id INTEGER NOT NULL REFERENCES agreement(id),
  kind         TEXT NOT NULL CHECK (kind IN (
                 'sale', 'money installment', 'fee',
                 'revenue-share payment', 'unit used', 'unit given')),
  amount       INTEGER CHECK (amount >= 0),
  units        INTEGER CHECK (units >= 0),
  sale_id      INTEGER REFERENCES sale(id),
  on_date      TEXT NOT NULL,          -- the day it happened
  entered_by   INTEGER NOT NULL REFERENCES person(id),
  entered_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (amount IS NOT NULL OR units IS NOT NULL)
);

CREATE TABLE message (
  id               INTEGER PRIMARY KEY,
  to_id            INTEGER NOT NULL REFERENCES person(id),
  from_id          INTEGER REFERENCES person(id),   -- empty when the system sends it
  about            TEXT NOT NULL CHECK (about IN ('sale', 'picture request')),
  about_sale_id    INTEGER REFERENCES sale(id),
  about_listing_id INTEGER REFERENCES listing(id),
  text             TEXT NOT NULL,
  sent_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  read_at          TEXT
);

-- Text only: no stars, no score.
CREATE TABLE impression (
  id              INTEGER PRIMARY KEY,
  about_person_id INTEGER NOT NULL REFERENCES person(id),
  by_person_id    INTEGER NOT NULL REFERENCES person(id),
  sale_id         INTEGER REFERENCES sale(id),
  text            TEXT NOT NULL,
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  edited_at       TEXT,
  removed_by      INTEGER REFERENCES person(id),
  removed_at      TEXT
);

-- The one reply an impression can have.
CREATE TABLE impression_reply (
  id            INTEGER PRIMARY KEY,
  impression_id INTEGER NOT NULL UNIQUE REFERENCES impression(id),
  by_person_id  INTEGER NOT NULL REFERENCES person(id),
  text          TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  edited_at     TEXT,
  removed_by    INTEGER REFERENCES person(id),
  removed_at    TEXT
);

-- Who opened an agreement they are not part of, and when. Append-only: the
-- triggers below make every UPDATE and DELETE fail, so there is no way to hide one.
CREATE TABLE opening (
  id           INTEGER PRIMARY KEY,
  agreement_id INTEGER NOT NULL REFERENCES agreement(id),
  who_id       INTEGER REFERENCES person(id),  -- empty only for a visitor who is not signed in
  who_kind     TEXT NOT NULL CHECK (who_kind IN ('admin', 'look-inside visitor')),
  opened_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (who_kind = 'look-inside visitor' OR who_id IS NOT NULL)
);

CREATE TRIGGER opening_no_update BEFORE UPDATE ON opening
BEGIN
  SELECT RAISE(ABORT, 'openings are append-only');
END;

CREATE TRIGGER opening_no_delete BEFORE DELETE ON opening
BEGIN
  SELECT RAISE(ABORT, 'openings are append-only');
END;

CREATE TABLE contribution (
  id                INTEGER PRIMARY KEY,
  person_id         INTEGER REFERENCES person(id),
  kind              TEXT NOT NULL CHECK (kind IN ('one-off', 'monthly', 'five percent', 'suggested two percent')),
  amount            INTEGER NOT NULL CHECK (amount >= 0),
  sale_id           INTEGER REFERENCES sale(id),  -- set for the 5% added to a sale
  test_mode         INTEGER NOT NULL DEFAULT 1 CHECK (test_mode = 1),  -- no real money during the alpha
  payment_reference TEXT,
  made_at           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
