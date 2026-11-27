-- A monthly contribution, so the person who started it can stop it from their page.
CREATE TABLE monthly_contribution (
  id           INTEGER PRIMARY KEY,
  person_id    INTEGER NOT NULL REFERENCES person(id),
  amount       INTEGER NOT NULL CHECK (amount >= 1),
  subscription TEXT NOT NULL UNIQUE,     -- its id at the payment service
  started_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  stopped_at   TEXT
);

-- The providers page: each provider writes their own entry, and appears on the public
-- page only once they have. The name is the one they choose to show.
CREATE TABLE provider_entry (
  person_id  INTEGER PRIMARY KEY REFERENCES person(id),
  shown_name TEXT NOT NULL,
  offers     TEXT NOT NULL,
  contact    TEXT NOT NULL,
  links      TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
