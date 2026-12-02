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

// 迁移：旧版测试功能留下的列（已不再使用，保留以兼容旧数据库）
if (!db.prepare("SELECT 1 FROM pragma_table_info('teams') WHERE name = 'final_forced'").get()) {
  db.exec('ALTER TABLE teams ADD COLUMN final_forced INTEGER NOT NULL DEFAULT 0');
}

// 迁移：门锁（涂鸦）每队一个开门密码；奖牌由主持人颁；雪关选项顺序
const teamCols = {
  lock_code: 'TEXT',          // 本队的 6 位开门密码（1~6 关各给一位）
  lock_pwd_id: 'TEXT',        // 涂鸦云端的临时密码 ID
  lock_sn: 'TEXT',            // 密码在锁上的编号（开门上报的值一般就是它）
  lock_status: 'TEXT',        // none | pending | ok | error
  lock_error: 'TEXT',
  lock_synced_at: 'INTEGER',
  door_at: 'INTEGER',         // 用本队密码开门的时间（第一次）
  door_event_id: 'INTEGER',   // 对应的开锁记录
  award: 'INTEGER',           // 主持人在后台颁的奖牌：1 金 2 银 3 铜
  final_order: 'TEXT',        // 雪关（第 7 关）本队的选项顺序
};
for (const [col, type] of Object.entries(teamCols)) {
  if (!db.prepare("SELECT 1 FROM pragma_table_info('teams') WHERE name = ?").get(col)) db.exec(`ALTER TABLE teams ADD COLUMN ${col} ${type}`);
}
// 开锁记录：推送（push）、轮询日志（poll）、主持人手动判定（manual）都记在这里，作为名次的内部证据
db.exec(`
CREATE TABLE IF NOT EXISTS lock_events (
  id INTEGER PRIMARY KEY,
  at INTEGER NOT NULL,          -- 开门时间（锁上报的时间，毫秒）
  received_at INTEGER NOT NULL, -- 服务器收到的时间
  source TEXT NOT NULL,         -- push | poll | manual
  code TEXT NOT NULL,           -- unlock_temporary / unlock_password / unlock_fingerprint …
  value TEXT,                   -- 密码 / 指纹 / 卡的编号
  team_id INTEGER,              -- 对上的队伍（没对上为空）
  match TEXT,                   -- auto | manual
  raw TEXT
);
CREATE INDEX IF NOT EXISTS lock_events_at ON lock_events(at);
`);

// 门锁密码池：活动前（有人在锁旁边唤醒锁时）先把一批密码下发到锁上并确认生效，
// 建队时直接分一个给新队伍，不用临场下发（Zigbee 锁平时休眠，临场下发常失败）
db.exec(`
CREATE TABLE IF NOT EXISTS lock_pool (
  id INTEGER PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  pwd_id TEXT,
  sn TEXT,
  status TEXT NOT NULL,      -- pending | ok | error
  error TEXT,
  team_id INTEGER,           -- 分给了哪队（空 = 还没分）
  created_at INTEGER NOT NULL
);
`);

// 迁移：密码池分两种 —— temp：程序自动下发的临时密码（这把锁最多 5 个）；
// manual：主持人在锁上手动录入的用户密码（名称如 PWD_1），程序只记录、分配，不会删
for (const [col, type] of Object.entries({ kind: "TEXT NOT NULL DEFAULT 'temp'", label: 'TEXT' })) {
  if (!db.prepare("SELECT 1 FROM pragma_table_info('lock_pool') WHERE name = ?").get(col)) db.exec(`ALTER TABLE lock_pool ADD COLUMN ${col} ${type}`);
}

export function kvGet(key, fallback = null) {
  const row = db.prepare('SELECT value FROM kv WHERE key = ?').get(key);
  return row ? JSON.parse(row.value) : fallback;
}
export function kvSet(key, value) {
  db.prepare('INSERT INTO kv(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, JSON.stringify(value));
}
