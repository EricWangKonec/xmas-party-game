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
function digitFor(level, code) {
  return code[config.levelSlots[level - 1] - 1];
}

// ---------- 每队的开门密码 ----------
// 6 位数字，各队不同；避免 000000、123456 这种太简单（有些锁会拒收）的
// 太好猜的不要：同一个数字出现 3 次以上、相邻两位相同（11）、连续 3 位顺子（123 / 987）、
// AABBCC、ABCABC、ABABAB、回文（123321）、像年份的 19xx / 20xx 开头
export function weakCode(c) {
  if (!/^\d{6}$/.test(c)) return true;
  const d = [...c].map(Number);
  const counts = {}; for (const x of d) counts[x] = (counts[x] ?? 0) + 1;
  if (Math.max(...Object.values(counts)) >= 3) return true;
  if (/(\d)\1/.test(c)) return true;
  for (let i = 0; i + 2 < 6; i++) {
    const a = d[i + 1] - d[i], b = d[i + 2] - d[i + 1];
    if (a === b && Math.abs(a) <= 1) return true; // 123、321、555
  }
  if (d[0] === d[1] && d[2] === d[3] && d[4] === d[5]) return true;
  if (c.slice(0, 3) === c.slice(3)) return true;
  if (c.slice(0, 2) === c.slice(2, 4) && c.slice(2, 4) === c.slice(4)) return true;
  if (c === [...c].reverse().join('')) return true;
  if (/^(19|20)/.test(c)) return true;
  return false;
}
export function newLockCode() {
  for (;;) {
    const c = String(randomInt(1000000)).padStart(6, '0');
    if (weakCode(c)) continue;
    if (!db.prepare('SELECT 1 FROM teams WHERE lock_code = ?').get(c) && !db.prepare('SELECT 1 FROM lock_pool WHERE code = ?').get(c)) return c;
  }
}
// 旧数据（加门锁功能之前建的队伍）补一个
for (const t of db.prepare('SELECT id FROM teams WHERE lock_code IS NULL').all()) {
  db.prepare('UPDATE teams SET lock_code = ? WHERE id = ?').run(newLockCode(), t.id);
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
  if (started) { kvSet('ended', false); kvSet('endedAt', null); }
  if (started && !kvGet('startedAt')) kvSet('startedAt', now());
}

// 结束游戏：停止答题，排行榜进入颁奖状态（前三名显示奖牌）
export function setEnded() {
  kvSet('started', false);
  kvSet('ended', true);
  kvSet('endedAt', now());
}
// 这个时间点的开门算不算名次：开始之后、结束之前
export function inPlayWindow(t) {
  const startedAt = kvGet('startedAt', null), endedAt = kvGet('endedAt', null);
  if (!startedAt || t < startedAt - 60000) return false;
  return !endedAt || t <= endedAt + 60000 || kvGet('started', false);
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
  const { lastInsertRowid } = db.prepare('INSERT INTO teams(code, name, created_at, level_order, lock_code, lock_status) VALUES (?, ?, ?, ?, ?, ?)')
    .run(code, name, now(), JSON.stringify(randomLevelOrder()), newLockCode(), 'none');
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

// 退出队伍（比如一队人不小心建了两支队）：
// 个人计时清掉，换队后重新算；队伍走空了就整队删除，门锁密码回到池子里
export function leaveTeam(player) {
  if (!player.team_id) throw new GameError('no_team');
  const row = teamRow(player.team_id);
  if (row && teamState(row.id).finished) throw new GameError('team_finished', 403);
  db.prepare('UPDATE players SET team_id = NULL WHERE id = ?').run(player.id);
  db.prepare('DELETE FROM player_levels WHERE player_id = ?').run(player.id);
  for (const k of fails.keys()) if (k.startsWith(`${player.id}:`)) fails.delete(k);
  const left = db.prepare('SELECT COUNT(*) AS n FROM players WHERE team_id = ?').get(player.team_id).n;
  if (row && left === 0) {
    deleteTeam(row.id);
    for (const k of teamFails.keys()) if (k.startsWith(`${row.id}:`)) teamFails.delete(k);
    db.prepare('DELETE FROM team_levels WHERE team_id = ?').run(row.id);
    return { teamId: row.id, deleted: true, row };
  }
  return { teamId: player.team_id, deleted: false, row };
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
      digit: r?.solved_at && id !== FINAL_LEVEL ? digitFor(id, team.lock_code) : null,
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
    lockCode: levels[FINAL_LEVEL].solved ? team.lock_code : null,
    // 这个密码是否已经在锁上（池子用完后新建的队伍可能还没分到）
    lockReady: team.lock_status === 'ok',
    // 第几个通关全部 7 关的（只给主持人参考；奖牌由主持人在后台颁）
    finish: levels[FINAL_LEVEL].solved ? { at: finishedAt(team.id), place: finishPlace(team.id) } : null,
    award: team.award ?? null,
    // 门锁开锁记录（只作现场证据，不影响名次）
    door: team.door_at ? { at: team.door_at } : null,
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
    // 第 7 关：每队看到的分组顺序不同，避免队伍之间互传「选 X 组」
    payload.groupOrder = finalOrder(player.team_id);
    payload.teamLockMs = teamLockLeft(player.team_id, level);
  }
  return payload;
}

// 雪关选项顺序：每队单独打乱，正确的那组放在「目前用得最少」的字母位置，
// 这样相邻几队的正确答案字母尽量不同（6~8 队时每个字母最多两队）
function finalOrder(teamId) {
  const team = db.prepare('SELECT final_order FROM teams WHERE id = ?').get(teamId);
  try { const o = JSON.parse(team?.final_order); if (Array.isArray(o) && o.length === 6) return o; } catch {}
  const correct = 'ABCDEF'.indexOf(String(config.answers[String(FINAL_LEVEL)]).toUpperCase()) + 1;
  const used = [0, 0, 0, 0, 0, 0];
  for (const r of db.prepare('SELECT final_order FROM teams WHERE final_order IS NOT NULL').all()) {
    try { const i = JSON.parse(r.final_order).indexOf(correct); if (i >= 0) used[i]++; } catch {}
  }
  const least = Math.min(...used);
  const spots = used.map((n, i) => (n === least ? i : -1)).filter((i) => i >= 0);
  const at = spots[randomInt(spots.length)];
  const others = [1, 2, 3, 4, 5, 6].filter((n) => n !== correct);
  for (let i = others.length - 1; i > 0; i--) { const j = randomInt(i + 1); [others[i], others[j]] = [others[j], others[i]]; }
  others.splice(at, 0, correct);
  db.prepare('UPDATE teams SET final_order = ? WHERE id = ?').run(JSON.stringify(others), teamId);
  return others;
}

// 连续答错的冷却（内存里即可，重启清零无所谓）
const fails = new Map();

// 选择题（第 7 关只有 6 个选项）答错要全队一起等，否则队员各猜一次就试遍了
// 每次答错全队等 10 秒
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
    f.until = now() + 10 * 1000;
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
    lockCode: level === FINAL_LEVEL ? team.lockCode : undefined,
    team,
  };
}

// ---------- 排行榜 ----------
export function leaderboard() {
  const teams = db.prepare('SELECT id FROM teams').all().map((t) => teamState(t.id));
  const rows = teams.map((t) => ({
    id: t.id, name: t.name, memberCount: t.members.length, solvedCount: t.solvedCount, totalMs: t.totalMs, finished: t.finished,
    finishPlace: t.finish?.place ?? null, finishedAt: t.finish?.at ?? null, award: t.award,
    levels: Object.fromEntries(LEVEL_IDS.map((id) => [id, { solved: t.levels[id].solved, ms: t.levels[id].ms, by: t.levels[id].solvedBy?.name ?? null }])),
  }));
  // 主持人颁了奖牌的排最前（金银铜），再按通关先后，其余按解开关数、用时
  rows.sort((a, b) => (a.award ?? 9) - (b.award ?? 9) || (a.finishPlace ?? 1e9) - (b.finishPlace ?? 1e9) || b.solvedCount - a.solvedCount || a.totalMs - b.totalMs || a.id - b.id);
  return rows;
}

// ---------- 通关名次 ----------
function finishedAt(teamId) {
  return db.prepare('SELECT solved_at FROM team_levels WHERE team_id = ? AND level = ?').get(teamId, FINAL_LEVEL)?.solved_at ?? null;
}
export function finishPlace(teamId) {
  const ids = db.prepare('SELECT team_id FROM team_levels WHERE level = ? AND solved_at IS NOT NULL ORDER BY solved_at, team_id').all(FINAL_LEVEL).map((r) => r.team_id);
  const i = ids.indexOf(teamId);
  return i < 0 ? null : i + 1;
}

// ---------- 奖牌（主持人颁） ----------
// place：1 金 2 银 3 铜，0/null 收回。一块奖牌只能给一队，给了别队就从原来那队收回
export function setAward(teamId, place) {
  place = [1, 2, 3].includes(Number(place)) ? Number(place) : null;
  if (place) db.prepare('UPDATE teams SET award = NULL WHERE award = ? AND id != ?').run(place, teamId);
  db.prepare('UPDATE teams SET award = ? WHERE id = ?').run(place, teamId);
  return place;
}

// ---------- 开门记录（证据） ----------
export function doorOrder() {
  return db.prepare('SELECT id FROM teams WHERE door_at IS NOT NULL ORDER BY door_at, id').all().map((r) => r.id);
}
export function doorPlace(teamId) {
  const i = doorOrder().indexOf(teamId);
  return i < 0 ? null : i + 1;
}
// 记一次开门；已经开过的队伍保留更早的那次。返回 { teamId, place, first }
export function recordDoor(teamId, at, eventId) {
  const team = db.prepare('SELECT door_at FROM teams WHERE id = ?').get(teamId);
  if (!team) return null;
  if (team.door_at && team.door_at <= at) return { teamId, place: doorPlace(teamId), first: false };
  db.prepare('UPDATE teams SET door_at = ?, door_event_id = ? WHERE id = ?').run(at, eventId ?? null, teamId);
  return { teamId, place: doorPlace(teamId), first: !team.door_at };
}
export function clearDoor(teamId) {
  db.prepare('UPDATE teams SET door_at = NULL, door_event_id = NULL WHERE id = ?').run(teamId);
}

// ---------- 主持人 ----------
export function teamRow(id) {
  return db.prepare('SELECT * FROM teams WHERE id = ?').get(id) ?? null;
}
export function adminTeams() {
  return db.prepare('SELECT * FROM teams ORDER BY created_at').all().map((row) => ({
    ...teamState(row.id),
    lock: {
      code: row.lock_code, pwdId: row.lock_pwd_id, sn: row.lock_sn, status: row.lock_status ?? 'none',
      error: row.lock_error, syncedAt: row.lock_synced_at,
    },
  }));
}
export function deleteTeam(id) {
  db.prepare('UPDATE players SET team_id = NULL WHERE team_id = ?').run(id);
  db.prepare('DELETE FROM teams WHERE id = ?').run(id);
}
export function resetAll() {
  db.exec('DELETE FROM player_levels; DELETE FROM team_levels; DELETE FROM players; DELETE FROM teams; DELETE FROM lock_events;');
  // 密码池：自动下发的（temp）由 lock.purgeAll 从锁上删掉；手动录入的（manual）留着，只收回分配
  db.exec("DELETE FROM lock_pool WHERE kind != 'manual'; UPDATE lock_pool SET team_id = NULL;");
  // 门锁的设置（涂鸦凭证等）保留，其余状态清空
  db.prepare("DELETE FROM kv WHERE key NOT LIKE 'tuya%'").run();
  fails.clear();
  teamFails.clear();
}
