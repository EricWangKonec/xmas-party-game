// 游戏核心逻辑：玩家、队伍、关卡计时、答案校验、排行榜
import { randomBytes, randomInt } from 'node:crypto';
import { db, kvGet, kvSet } from './db.js';
import { config } from './config.js';

export const LEVEL_IDS = [1, 2, 3, 4, 5, 6, 7];
export const FINAL_LEVEL = 7;

export class GameError extends Error {
  constructor(code, status = 400, extra = {}) { super(code); this.code = code; this.status = status; this.extra = extra; }
}

const now = () => Date.now();
const CODE_CHARS = '0123456789'; // 队伍码：4 位纯数字，方便口头报和输入

// ---------- 答案 ----------
export function normalizeAnswer(s) {
  return String(s ?? '').normalize('NFKC').toLowerCase().replace(/[\s\-_.,，。'’"]/g, '');
}
function digitFor(level) {
  return config.lockCode[config.levelSlots[level - 1] - 1];
}
function checkAnswer(level, answer) {
  const expected = config.answers[String(level)];
  const list = Array.isArray(expected) ? expected : [expected];
  const got = normalizeAnswer(answer);
  return list.some((e) => normalizeAnswer(e) === got);
}

// ---------- 游戏状态 ----------
export function gameState() {
  return { started: kvGet('started', false), startedAt: kvGet('startedAt', null), ended: kvGet('ended', false) };
}
export function setStarted(started) {
  kvSet('started', !!started);
  if (started) kvSet('ended', false);
  if (started && !kvGet('startedAt')) kvSet('startedAt', now());
}

// 结束游戏：停止答题，排行榜进入颁奖状态（前三名显示奖牌）
export function setEnded() {
  kvSet('started', false);
  kvSet('ended', true);
}

// ---------- 玩家 ----------
const cleanName = (s, max) => String(s ?? '').normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);

export function playerByToken(token) {
  if (!token) return null;
  return db.prepare('SELECT * FROM players WHERE token = ?').get(String(token)) ?? null;
}

export function upsertPlayer(token, name) {
  name = cleanName(name, 16);
  if (!name) throw new GameError('name_empty');
  const existing = playerByToken(token);
  if (existing) {
    db.prepare('UPDATE players SET name = ? WHERE id = ?').run(name, existing.id);
    return playerByToken(token);
  }
  const newToken = randomBytes(18).toString('base64url');
  db.prepare('INSERT INTO players(token, name, created_at) VALUES (?, ?, ?)').run(newToken, name, now());
  return playerByToken(newToken);
}

// ---------- 队伍 ----------
// 每队随机一个 1~6 关的排列：同队所有人看到的顺序一样，不同队不一样，
// 避免靠选关页上的位置猜出第 7 关的密码顺序
function randomLevelOrder() {
  const a = [1, 2, 3, 4, 5, 6];
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function levelOrder(team) {
  try { const o = JSON.parse(team.level_order); if (Array.isArray(o) && o.length === 6) return o; } catch {}
  const o = randomLevelOrder();
  db.prepare('UPDATE teams SET level_order = ? WHERE id = ?').run(JSON.stringify(o), team.id);
  return o;
}
function newTeamCode() {
  for (;;) {
    let c = '';
    for (let i = 0; i < 4; i++) c += CODE_CHARS[randomInt(CODE_CHARS.length)];
    if (!db.prepare('SELECT 1 FROM teams WHERE code = ?').get(c)) return c;
  }
}

export function createTeam(player, name) {
  if (player.team_id) throw new GameError('already_in_team');
  name = cleanName(name, 20);
  if (!name) throw new GameError('team_name_empty');
  if (db.prepare('SELECT 1 FROM teams WHERE name = ?').get(name)) throw new GameError('team_name_taken');
  const code = newTeamCode();
  const { lastInsertRowid } = db.prepare('INSERT INTO teams(code, name, created_at, level_order) VALUES (?, ?, ?, ?)').run(code, name, now(), JSON.stringify(randomLevelOrder()));
  db.prepare('UPDATE players SET team_id = ? WHERE id = ?').run(Number(lastInsertRowid), player.id);
  return Number(lastInsertRowid);
}

export function teamExists(code) {
  return !!db.prepare('SELECT 1 FROM teams WHERE code = ?').get(String(code ?? '').trim().toUpperCase());
}

export function joinTeam(player, code) {
  const team = db.prepare('SELECT * FROM teams WHERE code = ?').get(String(code ?? '').trim().toUpperCase());
  if (!team) throw new GameError('team_not_found', 404);
  if (player.team_id && player.team_id !== team.id) throw new GameError('already_in_team');
  db.prepare('UPDATE players SET team_id = ? WHERE id = ?').run(team.id, player.id);
  return team.id;
}

export function teamState(teamId) {
  const team = db.prepare('SELECT * FROM teams WHERE id = ?').get(teamId);
  if (!team) return null;
  const members = db.prepare('SELECT id, name FROM players WHERE team_id = ? ORDER BY created_at').all(teamId);
  const names = Object.fromEntries(db.prepare('SELECT id, name FROM players').all().map((p) => [p.id, p.name]));
  const rows = db.prepare('SELECT * FROM team_levels WHERE team_id = ?').all(teamId);
  const levels = {};
  for (const id of LEVEL_IDS) {
    const r = rows.find((x) => x.level === id);
    levels[id] = {
      opened: !!r,
      solved: !!r?.solved_at,
      ms: r?.solved_at ? r.solved_at - r.opened_at : null,
      solvedBy: r?.solved_by ? { id: r.solved_by, name: names[r.solved_by] ?? '?' } : null,
      digit: r?.solved_at && id !== FINAL_LEVEL ? digitFor(id) : null,
    };
  }
  const solvedCount = LEVEL_IDS.filter((id) => levels[id].solved).length;
  const unlockedFinal = LEVEL_IDS.filter((id) => id !== FINAL_LEVEL).every((id) => levels[id].solved);
  return {
    id: team.id, code: team.code, name: team.name, members, levels, solvedCount, unlockedFinal,
    order: levelOrder(team),
    totalMs: LEVEL_IDS.reduce((s, id) => s + (levels[id].ms ?? 0), 0),
    finished: levels[FINAL_LEVEL].solved,
    // 通关后才下发门锁密码（结尾提示页用）
    lockCode: levels[FINAL_LEVEL].solved ? config.lockCode : null,
  };
}

// ---------- 关卡 ----------
function requirePlayable(player, level) {
  if (!LEVEL_IDS.includes(level)) throw new GameError('level_not_found', 404);
  if (!player.team_id) throw new GameError('no_team', 403);
  const g = gameState();
  if (g.ended) throw new GameError('game_ended', 403);
  if (!g.started) throw new GameError('not_started', 403);
  if (level === FINAL_LEVEL && !teamState(player.team_id).unlockedFinal) throw new GameError('final_locked', 403);
}

export function openLevel(player, level) {
  requirePlayable(player, level);
  const t = now();
  db.prepare('INSERT OR IGNORE INTO team_levels(team_id, level, opened_at, opened_by) VALUES (?, ?, ?, ?)').run(player.team_id, level, t, player.id);
  db.prepare('INSERT OR IGNORE INTO player_levels(player_id, level, opened_at) VALUES (?, ?, ?)').run(player.id, level, t);
  const mine = db.prepare('SELECT * FROM player_levels WHERE player_id = ? AND level = ?').get(player.id, level);
  const team = teamState(player.team_id);
  const payload = {
    level,
    serverNow: now(),
    myOpenedAt: mine.opened_at,
    mySolvedAt: mine.solved_at,
    teamSolved: team.levels[level].solved,
  };
  if (level === FINAL_LEVEL) {
    // 第 7 关：每队看到的分组顺序不同（复用本队的袜子随机顺序），避免队伍之间互传「选 X 组」
    payload.groupOrder = team.order;
    payload.teamLockMs = teamLockLeft(player.team_id, level);
  }
  if (config.devHints) {
    payload.devAnswer = config.answers[String(level)];
  }
  return payload;
}

// 连续答错的冷却（内存里即可，重启清零无所谓）
const fails = new Map();

// 选择题（第 7 关只有 6 个选项）答错要全队一起等，否则队员各猜一次就试遍了
// 每次答错等待时间翻倍：30 秒、1 分钟、2 分钟……最多 5 分钟
const TEAM_LOCK_LEVELS = new Set([FINAL_LEVEL]);
const teamFails = new Map();
export function teamLockLeft(teamId, level) {
  const f = teamFails.get(`${teamId}:${level}`);
  return f && f.until > now() ? f.until - now() : 0;
}
function cooldownLeft(key) {
  const f = fails.get(key);
  return f && f.until > now() ? f.until - now() : 0;
}

export function submitAnswer(player, level, answer) {
  requirePlayable(player, level);
  const key = `${player.id}:${level}`;
  // 本队还没解开时才全队连坐；已经解开后重玩只按个人冷却
  const teamLock = TEAM_LOCK_LEVELS.has(level) && !teamState(player.team_id).levels[level].solved;
  const teamWait = teamLock ? teamLockLeft(player.team_id, level) : 0;
  if (teamWait) throw new GameError('team_locked', 429, { cooldownMs: teamWait });
  const wait = cooldownLeft(key);
  if (wait) throw new GameError('cooldown', 429, { cooldownMs: wait });

  if (!checkAnswer(level, answer) && teamLock) {
    const tk = `${player.team_id}:${level}`;
    const f = teamFails.get(tk) ?? { count: 0, until: 0 };
    f.count += 1;
    f.until = now() + Math.min(300, 30 * 2 ** (f.count - 1)) * 1000;
    teamFails.set(tk, f);
    return { correct: false, teamLockMs: teamLockLeft(player.team_id, level) };
  }
  if (!checkAnswer(level, answer)) {
    const f = fails.get(key) ?? { count: 0, until: 0 };
    f.count += 1;
    if (f.count >= 3) f.until = now() + Math.min(30, 5 * (f.count - 2)) * 1000;
    fails.set(key, f);
    return { correct: false, cooldownMs: cooldownLeft(key) };
  }
  fails.delete(key);

  const t = now();
  db.prepare('INSERT OR IGNORE INTO team_levels(team_id, level, opened_at, opened_by) VALUES (?, ?, ?, ?)').run(player.team_id, level, t, player.id);
  db.prepare('INSERT OR IGNORE INTO player_levels(player_id, level, opened_at) VALUES (?, ?, ?)').run(player.id, level, t);
  const teamFirst = db.prepare('UPDATE team_levels SET solved_at = ?, solved_by = ? WHERE team_id = ? AND level = ? AND solved_at IS NULL')
    .run(t, player.id, player.team_id, level).changes > 0;
  db.prepare('UPDATE player_levels SET solved_at = ? WHERE player_id = ? AND level = ? AND solved_at IS NULL').run(t, player.id, level);

  const mine = db.prepare('SELECT * FROM player_levels WHERE player_id = ? AND level = ?').get(player.id, level);
  const team = teamState(player.team_id);
  return {
    correct: true,
    teamFirst,
    myMs: mine.solved_at - mine.opened_at,
    teamMs: team.levels[level].ms,
    solvedBy: team.levels[level].solvedBy,
    digit: team.levels[level].digit,
    lockCode: level === FINAL_LEVEL ? config.lockCode : undefined,
    team,
  };
}

// ---------- 排行榜 ----------
export function leaderboard() {
  const teams = db.prepare('SELECT id FROM teams').all().map((t) => teamState(t.id));
  const rows = teams.map((t) => ({
    id: t.id, name: t.name, memberCount: t.members.length, solvedCount: t.solvedCount, totalMs: t.totalMs, finished: t.finished,
    levels: Object.fromEntries(LEVEL_IDS.map((id) => [id, { solved: t.levels[id].solved, ms: t.levels[id].ms, by: t.levels[id].solvedBy?.name ?? null }])),
  }));
  rows.sort((a, b) => b.solvedCount - a.solvedCount || a.totalMs - b.totalMs || a.id - b.id);
  return rows;
}

// ---------- 主持人 ----------
export function adminTeams() {
  return db.prepare('SELECT id FROM teams ORDER BY created_at').all().map((t) => teamState(t.id));
}
export function deleteTeam(id) {
  db.prepare('UPDATE players SET team_id = NULL WHERE team_id = ?').run(id);
  db.prepare('DELETE FROM teams WHERE id = ?').run(id);
}
export function resetAll() {
  db.exec('DELETE FROM player_levels; DELETE FROM team_levels; DELETE FROM players; DELETE FROM teams; DELETE FROM kv;');
  fails.clear();
  teamFails.clear();
}
