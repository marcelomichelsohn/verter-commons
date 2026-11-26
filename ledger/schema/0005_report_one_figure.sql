-- A month's report has one figure: the one the agreement's share is calculated on,
-- revenue or net profit (commons/rules/each-agreement-decides.md, 26 November 2026).
-- The other figures become optional, so the table is rebuilt with them nullable;
-- the rows already there keep every figure they had.
PRAGMA defer_foreign_keys = true;

CREATE TABLE report_new (
  id          INTEGER PRIMARY KEY,
  agreement_id INTEGER NOT NULL REFERENCES agreement(id),
  period      TEXT NOT NULL,           -- 'YYYY-MM'
  revenue     INTEGER,
  costs       INTEGER,
  taxes       INTEGER,
  net_profit  INTEGER,                 -- can be negative
  uploaded_by INTEGER NOT NULL REFERENCES person(id),
  uploaded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (agreement_id, period),
  CHECK (revenue IS NOT NULL OR net_profit IS NOT NULL)
);
INSERT INTO report_new (id, agreement_id, period, revenue, costs, taxes, net_profit, uploaded_by, uploaded_at)
  SELECT id, agreement_id, period, revenue, costs, taxes, net_profit, uploaded_by, uploaded_at FROM report;
DROP TABLE report;
ALTER TABLE report_new RENAME TO report;

CREATE TABLE report_earlier_new (
  id          INTEGER PRIMARY KEY,
  report_id   INTEGER NOT NULL REFERENCES report(id),
  revenue     INTEGER,
  costs       INTEGER,
  taxes       INTEGER,
  net_profit  INTEGER,
  uploaded_by INTEGER NOT NULL REFERENCES person(id),
  uploaded_at TEXT NOT NULL,
  replaced_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
INSERT INTO report_earlier_new SELECT * FROM report_earlier;
DROP TABLE report_earlier;
ALTER TABLE report_earlier_new RENAME TO report_earlier;
