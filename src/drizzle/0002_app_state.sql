DROP TABLE IF EXISTS entries;
--> statement-breakpoint
DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
CREATE TABLE app_state (
  id INTEGER PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
