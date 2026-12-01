import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { APP_DIR } from './config.js';

mkdirSync(resolve(APP_DIR, 'data'), { recursive: true });
export const db = new DatabaseSync(resolve(APP_DIR, 'data/game.db'));

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY,
  token TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL
);
-- 队伍计时：本关第一个队员打开 → 本队第一个人解开
CREATE TABLE IF NOT EXISTS team_levels (
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  level INTEGER NOT NULL,
  opened_at INTEGER NOT NULL,
  opened_by INTEGER,
  solved_at INTEGER,
  solved_by INTEGER,
  PRIMARY KEY (team_id, level)
);
-- 个人计时（只用于通关弹窗展示，不计入排名）
CREATE TABLE IF NOT EXISTS player_levels (
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  level INTEGER NOT NULL,
  opened_at INTEGER NOT NULL,
  solved_at INTEGER,
  PRIMARY KEY (player_id, level)
);
CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT);
`);

// 迁移：每队自己的关卡排列顺序（JSON 数组，如 [3,1,6,2,5,4]）
if (!db.prepare("SELECT 1 FROM pragma_table_info('teams') WHERE name = 'level_order'").get()) {
  db.exec('ALTER TABLE teams ADD COLUMN level_order TEXT');
}

export function kvGet(key, fallback = null) {
  const row = db.prepare('SELECT value FROM kv WHERE key = ?').get(key);
  return row ? JSON.parse(row.value) : fallback;
}
export function kvSet(key, value) {
  db.prepare('INSERT INTO kv(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, JSON.stringify(value));
}
