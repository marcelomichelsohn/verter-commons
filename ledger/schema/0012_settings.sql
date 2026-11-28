-- Settings (28/11): a person's own picture, and changing the email they sign in with.
-- The picture lives in the file storage (R2), like a listing's; only the key and its type
-- are here. A new email counts only after its owner opens the link sent to it.
ALTER TABLE person ADD COLUMN picture_key TEXT;
ALTER TABLE person ADD COLUMN picture_type TEXT;

CREATE TABLE email_change (
  token_hash TEXT PRIMARY KEY,
  person_id  INTEGER NOT NULL REFERENCES person(id),
  new_email  TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at    TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
