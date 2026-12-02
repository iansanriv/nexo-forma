CREATE TABLE waitlist_entries (
  id text PRIMARY KEY NOT NULL,
  email text NOT NULL COLLATE NOCASE,
  name text NOT NULL DEFAULT '',
  interests_json text NOT NULL DEFAULT '[]',
  source text NOT NULL DEFAULT 'website',
  campaign text NOT NULL DEFAULT '',
  consent_version text NOT NULL,
  consented_at integer NOT NULL,
  created_at integer NOT NULL,
  removal_token text NOT NULL
);
CREATE UNIQUE INDEX waitlist_entries_email_unique ON waitlist_entries(email);
CREATE UNIQUE INDEX waitlist_entries_removal_unique ON waitlist_entries(removal_token);
CREATE INDEX waitlist_entries_created_idx ON waitlist_entries(created_at, id);
CREATE TABLE waitlist_rate_limits (
  key text PRIMARY KEY NOT NULL,
  attempts integer NOT NULL DEFAULT 1,
  expires_at integer NOT NULL
);
CREATE INDEX waitlist_rate_expiry_idx ON waitlist_rate_limits(expires_at);
