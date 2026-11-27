-- Paying for a listing. A hold keeps units for one buyer from the moment the payment
-- page opens until the payment is confirmed, given up or runs out of time, so two buyers
-- can't both pay for the last unit. Held units stay in the listing's count; what a buyer
-- can still take is the listing's units minus the holds that are still open.
CREATE TABLE hold (
  id              INTEGER PRIMARY KEY,
  listing_id      INTEGER NOT NULL REFERENCES listing(id),
  buyer_id        INTEGER NOT NULL REFERENCES person(id),
  units           INTEGER NOT NULL CHECK (units >= 1),
  price           INTEGER NOT NULL CHECK (price >= 0),      -- the whole price of these units
  add_five_percent INTEGER NOT NULL DEFAULT 0 CHECK (add_five_percent IN (0, 1)),
  payment_session TEXT UNIQUE,                               -- the payment page's id at the payment service
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at      TEXT NOT NULL,
  released_at     TEXT,                                      -- given up or run out, before any payment
  sale_id         INTEGER REFERENCES sale(id)                -- set once the payment is confirmed
);

-- One sale per payment, one contribution per payment: a confirmation that arrives
-- twice can't be written twice.
CREATE UNIQUE INDEX sale_payment_reference ON sale(payment_reference) WHERE payment_reference IS NOT NULL;
CREATE UNIQUE INDEX contribution_payment_reference ON contribution(payment_reference) WHERE payment_reference IS NOT NULL;

-- A sale remembers whether its buyer chose to add the 5% for the commons.
ALTER TABLE sale ADD COLUMN add_five_percent INTEGER NOT NULL DEFAULT 0 CHECK (add_five_percent IN (0, 1));
