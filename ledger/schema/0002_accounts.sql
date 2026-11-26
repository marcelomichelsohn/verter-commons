-- Signing in, sessions and invitations. There are no passwords. Tokens and session ids
-- are never stored as they are: only their SHA-256 hash, so a copy of the database
-- can't be used to sign in as anyone.

-- A sign-in link: works once (used_at), and only until expires_at.
CREATE TABLE sign_in_token (
  id         INTEGER PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  email      TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at    TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE session (
  id         INTEGER PRIMARY KEY,
  id_hash    TEXT NOT NULL UNIQUE,
  person_id  INTEGER NOT NULL REFERENCES person(id),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- A provider invites a client (kind 'client') or someone to the marketplace (kind
-- 'marketplace'). Clients and marketplace people join only this way. The link works once.
CREATE TABLE invitation (
  id          INTEGER PRIMARY KEY,
  token_hash  TEXT NOT NULL UNIQUE,
  email       TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('client', 'marketplace')),
  invited_by  INTEGER NOT NULL REFERENCES person(id),
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  accepted_at TEXT
);

CREATE INDEX invitation_by_inviter ON invitation (invited_by);
