CREATE TABLE app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE migration_backups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  save_id INTEGER NOT NULL,
  state_json TEXT NOT NULL,
  turns_json TEXT NOT NULL,
  private_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
ALTER TABLE saves ADD COLUMN name TEXT NOT NULL DEFAULT '舊存檔';
--> statement-breakpoint
ALTER TABLE saves ADD COLUMN origin TEXT NOT NULL DEFAULT 'legacy';
--> statement-breakpoint
ALTER TABLE saves ADD COLUMN settings_json TEXT NOT NULL DEFAULT '{}';
--> statement-breakpoint
ALTER TABLE saves ADD COLUMN deleted_at INTEGER;
--> statement-breakpoint
ALTER TABLE saves ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE saves ADD COLUMN last_played_at INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE turns ADD COLUMN save_id INTEGER;
--> statement-breakpoint
ALTER TABLE turns ADD COLUMN blocks_json TEXT;
--> statement-breakpoint
ALTER TABLE private_messages ADD COLUMN save_id INTEGER;
--> statement-breakpoint
UPDATE saves SET created_at = updated_at, last_played_at = updated_at WHERE created_at = 0;
--> statement-breakpoint
UPDATE turns SET save_id = (SELECT MIN(id) FROM saves) WHERE save_id IS NULL;
--> statement-breakpoint
UPDATE private_messages SET save_id = (SELECT MIN(id) FROM saves) WHERE save_id IS NULL;
--> statement-breakpoint
INSERT INTO migration_backups (save_id, state_json, turns_json, private_json, created_at)
SELECT id, state_json,
  COALESCE((SELECT json_group_array(json_object('id', id, 'turn_no', turn_no, 'player_text', player_text, 'narration', narration, 'facts_json', facts_json, 'snapshot_json', snapshot_json, 'created_at', created_at)) FROM (SELECT * FROM turns ORDER BY turn_no, id)), '[]'),
  COALESCE((SELECT json_group_array(json_object('id', id, 'role', role, 'text', text, 'created_at', created_at)) FROM (SELECT * FROM private_messages ORDER BY id)), '[]'),
  updated_at
FROM saves;
--> statement-breakpoint
INSERT OR IGNORE INTO app_meta (key, value)
SELECT 'current_save_id', CAST(MIN(id) AS TEXT) FROM saves HAVING MIN(id) IS NOT NULL;
