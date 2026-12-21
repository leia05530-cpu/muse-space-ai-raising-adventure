import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Single-row JSON document holding the whole companion world state
// (profile, stats, timeline logs, adventure progress, game records).
export const appState = sqliteTable("app_state", {
  id: integer("id").primaryKey(),
  data: text("data").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
