CREATE TABLE IF NOT EXISTS studio_guest (sid TEXT PRIMARY KEY, expires INTEGER NOT NULL, busy INTEGER NOT NULL, data TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS studio_expiry ON studio_guest(expires);
