-- The agreement as a flow (commons/rules/each-agreement-decides.md, 26 November 2026).
-- The total not paid in money is kept as the two agreed it (the percentage added is
-- worked out from it and kept next to it, for the page). Who sends the monthly report:
-- the client, or the provider who keeps the client's books.
ALTER TABLE agreement_version ADD COLUMN not_in_money_total INTEGER CHECK (not_in_money_total >= 0);
ALTER TABLE agreement_version ADD COLUMN report_by TEXT CHECK (report_by IN ('the client', 'the provider'));

-- Corrections keep the history: a correction is a new entry that points at the one it
-- replaces, and the old one stays. A removal is a correction with removed = 1.
ALTER TABLE entry ADD COLUMN corrects_id INTEGER REFERENCES entry(id);
ALTER TABLE entry ADD COLUMN removed INTEGER NOT NULL DEFAULT 0 CHECK (removed IN (0, 1));

-- A month's report sent again: the earlier figures are kept here before the new ones
-- replace them in report, so the page can show what changed.
CREATE TABLE report_earlier (
  id          INTEGER PRIMARY KEY,
  report_id   INTEGER NOT NULL REFERENCES report(id),
  revenue     INTEGER NOT NULL,
  costs       INTEGER NOT NULL,
  taxes       INTEGER NOT NULL,
  net_profit  INTEGER NOT NULL,
  uploaded_by INTEGER NOT NULL REFERENCES person(id),
  uploaded_at TEXT NOT NULL,
  replaced_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
