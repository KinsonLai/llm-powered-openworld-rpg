import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const saves = sqliteTable("saves", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().default("舊存檔"),
  origin: text("origin").notNull().default("legacy"),
  stateJson: text("state_json").notNull(),
  settingsJson: text("settings_json").notNull().default("{}"),
  deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(new Date(0)),
  lastPlayedAt: integer("last_played_at", { mode: "timestamp_ms" }).notNull().default(new Date(0)),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const turns = sqliteTable("turns", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  saveId: integer("save_id"),
  turnNo: integer("turn_no").notNull(),
  playerText: text("player_text").notNull(),
  narration: text("narration").notNull(),
  factsJson: text("facts_json").notNull(),
  blocksJson: text("blocks_json"),
  snapshotJson: text("snapshot_json").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const privateMessages = sqliteTable("private_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  saveId: integer("save_id"),
  role: text("role", { enum: ["user", "yanghai"] }).notNull(),
  text: text("text").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const appMeta = sqliteTable("app_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// 舊存檔遷移唯讀備份：遷移當刻的 state/歷史/私聊原文快照，永不隨存檔刪除。
export const migrationBackups = sqliteTable("migration_backups", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  saveId: integer("save_id").notNull(),
  stateJson: text("state_json").notNull(),
  turnsJson: text("turns_json").notNull(),
  privateJson: text("private_json").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(new Date(0)),
});
