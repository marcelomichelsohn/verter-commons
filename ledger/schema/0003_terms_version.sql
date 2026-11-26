-- Which version of the terms a person accepted: a short hash of the exact text the terms
-- page shows. When the terms change, the hash changes, and the person is asked to accept
-- them again. Empty for anyone who accepted before this column existed, so they are asked too.
ALTER TABLE person ADD COLUMN terms_version TEXT;

-- An invitation link works only until expires_at. Invitations sent before this column
-- existed get the same seven days from the day they were sent.
ALTER TABLE invitation ADD COLUMN expires_at TEXT;
UPDATE invitation SET expires_at = strftime('%Y-%m-%dT%H:%M:%fZ', created_at, '+7 days') WHERE expires_at IS NULL;
