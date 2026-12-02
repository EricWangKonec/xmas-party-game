// 门锁：一把涂鸦门锁，每队一个临时密码
//  - 建队时把本队的 6 位密码下发到锁上（在线临时密码，涂鸦 API）
//  - 名次按通关先后（game.js），门锁只负责「密码能开门」
//  - 开门日志可在后台手动从涂鸦拉取，开门值（密码在锁上的编号 sn）自动对上队伍，作为现场证据
import { db, kvGet, kvSet } from './db.js';
import { tuyaFileConfig } from './config.js';
import * as game from './game.js';
import { REGIONS, TuyaClient, normalizeLog } from './tuya.js';

// 凭证（Access ID / Secret / 数据中心 / 自定义地址）放在 config.json 的 tuya 里；
// 其余（设备 ID、推送开关、轮询间隔…）在后台填，存数据库
const DEFAULTS = {
  deviceId: '',
  validHours: 24 * 30,
  poolTarget: 15,   // 预置密码池默认建多少个
  poolWarn: 3,      // 池里可用密码 ≤ 这个数时后台报警
  matchCodes: ['unlock_temporary'],
};
const SETTINGS_KEY = 'tuya_settings';

const pickKnown = (o) => Object.fromEntries(Object.keys(DEFAULTS).filter((k) => o?.[k] !== undefined).map((k) => [k, o[k]]));
let settings = { ...DEFAULTS, ...pickKnown(kvGet(SETTINGS_KEY, {})) };
let creds = tuyaFileConfig();
let client = null;
const state = { lastPollAt: null, lastPollError: null, lastPollCount: 0, lastSyncError: null };
const hooks = { change() {}, door() {} };
export const onLock = (h) => Object.assign(hooks, h);

const hasCreds = () => !!(creds.accessId && creds.accessSecret);
const configured = () => hasCreds() && !!settings.deviceId;
const apiBase = () => creds.endpoint || REGIONS[creds.region]?.api || REGIONS.us.api;
function api() {
  if (!hasCreds()) throw new game.GameError('config.json 里还没填涂鸦 accessId / accessSecret');
  if (!settings.deviceId) throw new game.GameError('还没填门锁设备 ID');
  if (!client) client = new TuyaClient({ accessId: creds.accessId, accessSecret: creds.accessSecret, endpoint: apiBase() });
  return client;
}

// 换了门锁（设备 ID 变了）：旧锁上的密码对新锁没用，各队的下发状态和密码池都清掉，等重新预置/下发
function checkDeviceChange() {
  const bound = kvGet('tuya_bound_device', null);
  if (bound === settings.deviceId) return;
  if (bound !== null || settings.deviceId) {
    // 手动录入的密码池不动（只能主持人手动改）；程序自动下发的临时密码属于旧锁，清掉
    db.exec("UPDATE teams SET lock_pwd_id = NULL, lock_sn = NULL, lock_status = 'none', lock_error = NULL, lock_synced_at = NULL; DELETE FROM lock_pool WHERE kind != 'manual';");
    console.log(`[门锁] 设备 ID 变了（${bound ?? '无'} → ${settings.deviceId || '无'}），已清掉旧锁的临时密码状态（手动密码池保留）`);
  }
  kvSet('tuya_bound_device', settings.deviceId);
}
checkDeviceChange();

// ---------- 设置 ----------
export function publicSettings() {
  return {
    ...settings,
    creds: {
      file: 'app/config.json → tuya', region: creds.region, regionLabel: REGIONS[creds.region]?.label ?? creds.region,
      accessId: creds.accessId ? creds.accessId.slice(0, 4) + '…' + creds.accessId.slice(-3) : '',
      hasSecret: !!creds.accessSecret, endpoint: apiBase(),
    },
  };
}
export function saveSettings(patch) {
  const next = { ...settings };
  for (const k of Object.keys(DEFAULTS)) if (patch[k] !== undefined) next[k] = patch[k];
  next.validHours = Math.max(24, Math.min(24 * 90, Number(next.validHours) || 24 * 30));
  next.matchCodes = (Array.isArray(next.matchCodes) ? next.matchCodes : String(next.matchCodes).split(/[\s,，]+/)).map((s) => String(s).trim()).filter(Boolean);
  next.deviceId = String(next.deviceId ?? '').trim();
  next.poolTarget = Math.max(1, Math.min(30, Number(next.poolTarget) || 15));
  next.poolWarn = Number.isFinite(Number(next.poolWarn)) ? Math.max(0, Math.min(10, Number(next.poolWarn))) : 3;
  settings = next;
  kvSet(SETTINGS_KEY, settings);
  checkDeviceChange();
  client = null;
  restart();
}
export function status() {
  return {
    configured: configured(), hasCreds: hasCreds(), settings: publicSettings(),
    lastPollAt: state.lastPollAt, lastPollError: state.lastPollError, lastPollCount: state.lastPollCount,
    lastSyncError: state.lastSyncError, cleanup: state.cleanup ?? null, pool: poolStatus(),
  };
}

export async function testConnection() {
  const c = api();
  await c.getToken(true);
  const d = await c.device(settings.deviceId);
  let pwds = null, pwdError = null;
  try { pwds = (await c.tempPasswords(settings.deviceId)).length; } catch (e) { pwdError = e.message; }
  return { name: d.name, online: d.online, category: d.category, product: d.product_name, model: d.model, tempPasswords: pwds, tempPasswordError: pwdError };
}

// ---------- 临时密码 ----------
const setTeamLock = (id, patch) => {
  const cols = Object.keys(patch);
  db.prepare(`UPDATE teams SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`).run(...cols.map((c) => patch[c]), id);
};
const busy = new Map();
const DUP = '2322';              // 涂鸦：device lock password can not be repeated

// 临时密码在锁上的状态（实测这把锁）：
//   phase 1 待下发 · 2 生效中 · 3 已冻结 · 4 删除中（等锁确认）· 5 已删除 / 锁上没生效
//   delivery_status 1 下发中 · 2 已到锁上 · 5 失败/已删
const PHASE_TEXT = { 1: '待下发到锁上（锁需联网）', 3: '已冻结', 4: '锁上正在删除', 5: '锁上没生效（已删除或下发失败）', 0: '锁上已删除' };

// 等一条密码真正到锁上（或确认失败）。这把锁一次只能处理一条指令，批量下发时就一条条来
async function waitDelivered(pwdId) {
  const c = api();
  let last = null;
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const d = await c.tempPassword(settings.deviceId, pwdId).catch(() => null);
    if (!d) continue;
    last = d;
    if (d.phase === 2 && d.delivery_status === 2) return { ok: true, sn: d.sn };
    if ([0, 4, 5].includes(d.phase)) return { ok: false, sn: d.sn, text: PHASE_TEXT[d.phase] };
  }
  return { ok: false, sn: last?.sn, text: '等了 90 秒还没到锁上' };
}

export function syncTeam(teamId, { replace = false } = {}) {
  if (busy.has(teamId)) return busy.get(teamId);
  const job = (async () => {
    const team = game.teamRow(teamId);
    if (!team || !configured()) return;
    // 已经好好在锁上的不重复建；出错的、没有的才建
    if (team.lock_pwd_id && team.lock_status !== 'error' && !replace) return;
    setTeamLock(teamId, { lock_status: 'pending', lock_error: null });
    hooks.change();
    try {
      const c = api();
      if (team.lock_pwd_id) {
        try { await c.deleteTempPassword(settings.deviceId, team.lock_pwd_id); } catch {}
        setTeamLock(teamId, { lock_pwd_id: null, lock_sn: null });
      }
      // 有效期放宽：生效时间往前推 1 天（防锁/云端时钟、时区差），失效默认 30 天后；可多次使用（type 0）
      const t = Date.now();
      const opts = { password: team.lock_code, effective: t - 24 * 3600000, invalid: t + settings.validHours * 3600000 };
      // 名称带上队伍码和队名，在涂鸦 App 里一眼能对上是哪队；万一不接受中文名就退回只用队伍码
      const create = async () => {
        try { return await c.createTempPassword(settings.deviceId, { ...opts, name: `Santa ${team.code} ${team.name}`.slice(0, 30) }); }
        catch (e) { if (String(e.tuyaCode) === DUP) throw e; return c.createTempPassword(settings.deviceId, { ...opts, name: `Santa ${team.code}` }); }
      };
      const id = await create();
      setTeamLock(teamId, { lock_pwd_id: String(id), lock_sn: null, lock_status: 'ok', lock_error: '下发中…', lock_synced_at: Date.now() });
      hooks.change();
      const w = await waitDelivered(id);
      if (w.sn != null) setTeamLock(teamId, { lock_sn: String(w.sn) });
      if (w.ok) setTeamLock(teamId, { lock_status: 'ok', lock_error: null });
      else setTeamLock(teamId, { lock_status: 'error', lock_error: `${w.text}。锁可能在休眠：碰一下门锁键盘唤醒后点「重发密码」，或换成预置密码` });
    } catch (e) {
      state.lastSyncError = e.message;
      // 不自动重试（锁休眠时只会多出失败记录）；后台可「换成预置密码」
      const dup = String(e.tuyaCode) === DUP ? '锁上已有同样的密码' : String(e.message).slice(0, 200);
      setTeamLock(teamId, { lock_status: 'error', lock_error: `${dup}。可点「换成预置密码」` });
    }
    hooks.change();
  })().finally(() => busy.delete(teamId));
  busy.set(teamId, job);
  return job;
}
export async function syncAll({ replace = false } = {}) {
  const ids = db.prepare('SELECT id FROM teams ORDER BY created_at').all().map((r) => r.id);
  for (const id of ids) await syncTeam(id, { replace });
}
export async function refreshTeam(teamId) {
  const team = game.teamRow(teamId);
  if (!team?.lock_pwd_id || !configured()) return;
  const d = await api().tempPassword(settings.deviceId, team.lock_pwd_id);
  const sn = d?.sn ?? d?.password_sn ?? d?.serial_number;
  const patch = {};
  if (sn !== undefined && sn !== null && String(sn) !== String(team.lock_sn)) patch.lock_sn = String(sn);
  if (d?.phase === 2 && d?.delivery_status === 2) { patch.lock_status = 'ok'; patch.lock_error = null; }
  else if (d?.phase === 2) patch.lock_error = '下发中…（锁需联网）';
  else if ([0, 4, 5].includes(d?.phase)) {
    // 不自动重建（这把锁处理慢，反复删建会更乱），后台显示出来，主持人手动「重发密码」
    patch.lock_status = 'error'; patch.lock_error = PHASE_TEXT[d.phase] + '，可点「重发密码」';
  } else if (PHASE_TEXT[d?.phase]) patch.lock_error = PHASE_TEXT[d.phase];
  if (Object.keys(patch).length) setTeamLock(teamId, patch);
  hooks.change();
}
export async function refreshAll() {
  const ids = db.prepare('SELECT id FROM teams WHERE lock_pwd_id IS NOT NULL').all().map((r) => r.id);
  for (const id of ids) { try { await refreshTeam(id); } catch (e) { state.lastSyncError = e.message; } }
}
// 每 2 分钟核对一次各队密码在锁上的状态（只更新显示，不自动重建）
setInterval(() => { if (configured()) refreshAll().catch(() => {}); }, 120000);
// 删一条临时密码，并等锁确认（这把锁一次只处理一条指令，连着删会失败）
async function deleteAndWait(pwdId) {
  const c = api();
  await c.deleteTempPassword(settings.deviceId, pwdId);
  for (let i = 0; i < 15; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const d = await c.tempPassword(settings.deviceId, pwdId).catch(() => null);
    if (!d || [0, 5].includes(d.phase)) return true;
  }
  return false; // 还在「删除中」，锁联网后会自己完成
}
// 删除队伍：把这队在锁上的密码删掉（失败不影响删队）
export async function removePasswords(rows) {
  // 池里的密码收回来，分给下一个建队的（锁上的密码不删）
  db.prepare('UPDATE lock_pool SET team_id = NULL WHERE team_id IS NOT NULL AND team_id NOT IN (SELECT id FROM teams)').run();
  hooks.change();
  if (!configured()) return;
  // 不是池里的（临场单独下发的）才从锁上删掉
  for (const r of rows) {
    if (r.lock_pwd_id && !db.prepare('SELECT 1 FROM lock_pool WHERE pwd_id = ?').get(r.lock_pwd_id)) { try { await deleteAndWait(r.lock_pwd_id); } catch {} }
  }
}
// ---------- 密码池 ----------
const pool = { running: false, msg: '' };
export function poolStatus() {
  const rows = db.prepare('SELECT p.*, t.name AS team_name FROM lock_pool p LEFT JOIN teams t ON t.id = p.team_id ORDER BY p.id').all();
  return {
    running: pool.running, msg: pool.msg,
    free: rows.filter((r) => r.status === 'ok' && !r.team_id).length,
    used: rows.filter((r) => r.team_id).length,
    target: settings.poolTarget, warn: settings.poolWarn,
    lastFillAt: pool.lastFillAt ?? null,
    pending: rows.filter((r) => r.status === 'pending' && r.kind === 'manual').length,
    rows: rows.map((r) => ({ id: r.id, kind: r.kind, label: r.label, code: r.code, pwdId: r.pwd_id, sn: r.sn, status: r.status, error: r.error, teamId: r.team_id, teamName: r.team_name })),
  };
}
// 预置：一条条下发，直到「还没分出去且已在锁上生效」的密码够 target 个
export async function fillPool(target) {
  if (pool.running) return;
  pool.running = true; pool.msg = '开始预置…';
  hooks.change();
  let fails = 0;
  try {
    const c = api();
    const free = () => db.prepare("SELECT COUNT(*) AS n FROM lock_pool WHERE status = 'ok' AND team_id IS NULL").get().n;
    while (free() < target) {
      const code = game.newLockCode();
      const { lastInsertRowid } = db.prepare("INSERT INTO lock_pool(code, status, created_at) VALUES (?, 'pending', ?)").run(code, Date.now());
      const rowId = Number(lastInsertRowid);
      pool.msg = `正在下发第 ${free() + 1}/${target} 个（等锁确认）…`; hooks.change();
      try {
        const t = Date.now();
        const id = await c.createTempPassword(settings.deviceId, { name: `Santa P${rowId}`, password: code, effective: t - 24 * 3600000, invalid: t + settings.validHours * 3600000 });
        db.prepare('UPDATE lock_pool SET pwd_id = ? WHERE id = ?').run(String(id), rowId);
        const w = await waitDelivered(id);
        db.prepare('UPDATE lock_pool SET sn = ?, status = ?, error = ? WHERE id = ?').run(w.sn != null ? String(w.sn) : null, w.ok ? 'ok' : 'error', w.ok ? null : w.text, rowId);
        if (w.ok) fails = 0; else fails++;
      } catch (e) {
        db.prepare("UPDATE lock_pool SET status = 'error', error = ? WHERE id = ?").run(String(e.message).slice(0, 200), rowId);
        fails++;
      }
      hooks.change();
      if (fails >= 2) { pool.msg = `连续失败，已有 ${free()} 个可用。锁可能在休眠：碰一下门锁键盘唤醒后再点继续；如果一直失败，可能是锁上的密码位满了`; break; }
    }
    if (fails < 2) pool.msg = `完成：有 ${free()} 个可用密码`;
  } catch (e) { pool.msg = `失败：${e.message}`; }
  // 失败的记录清掉（锁上那条已经是失败/删除状态）
  db.prepare("DELETE FROM lock_pool WHERE status = 'error'").run();
  pool.running = false; pool.lastFillAt = Date.now();
  hooks.change();
}
// 把池里一个已生效的密码分给某队（建队时自动调用；也可在后台给下发失败的队伍换上）
// 返回 true = 分到了。队伍原来自己的那条密码在后台删掉
export function bindTeam(teamId) {
  const row = db.prepare("SELECT * FROM lock_pool WHERE status = 'ok' AND team_id IS NULL ORDER BY kind = 'manual' DESC, id LIMIT 1").get();
  const team = game.teamRow(teamId);
  if (!row || !team) return false;
  const oldPwd = team.lock_pwd_id && !db.prepare('SELECT 1 FROM lock_pool WHERE pwd_id = ?').get(team.lock_pwd_id) ? team.lock_pwd_id : null;
  db.prepare('UPDATE lock_pool SET team_id = ? WHERE id = ?').run(teamId, row.id);
  db.prepare('UPDATE lock_pool SET team_id = NULL WHERE team_id = ? AND id != ?').run(teamId, row.id);
  db.prepare('UPDATE teams SET lock_code = ?, lock_pwd_id = ?, lock_sn = ?, lock_status = ?, lock_error = NULL, lock_synced_at = ? WHERE id = ?')
    .run(row.code, row.pwd_id, row.sn, 'ok', Date.now(), teamId);
  if (oldPwd && configured()) deleteAndWait(oldPwd).catch(() => {});
  hooks.change();
  return true;
}

// ---------- 手动录入的密码（锁上的用户密码，名称 PWD_1 …）----------
// 生成 n 个新的强密码，作为「待录入」放进池里；主持人在锁上录入后再标记为已录入，才会分配
export function generateManual(n = 15) {
  const max = db.prepare("SELECT label FROM lock_pool WHERE kind = 'manual'").all()
    .map((r) => Number(/^PWD_(\d+)$/.exec(r.label ?? '')?.[1] ?? 0)).reduce((a, b) => Math.max(a, b), 0);
  const out = [];
  for (let i = 1; i <= n; i++) {
    const code = game.newLockCode();
    const label = `PWD_${max + i}`;
    db.prepare("INSERT INTO lock_pool(code, status, kind, label, created_at) VALUES (?, 'pending', 'manual', ?, ?)").run(code, label, Date.now());
    out.push({ label, code });
  }
  hooks.change();
  return out;
}
// 标记已在锁上录入（ids 为空 = 全部待录入的）；也可以撤回成待录入
export function markManual(ids, ok = true) {
  const list = ids?.length ? ids : db.prepare("SELECT id FROM lock_pool WHERE kind = 'manual' AND status = 'pending'").all().map((r) => r.id);
  for (const id of list) db.prepare("UPDATE lock_pool SET status = ? WHERE id = ? AND kind = 'manual' AND team_id IS NULL").run(ok ? 'ok' : 'pending', id);
  hooks.change();
  if (ok) bindAllMissing(); // 有队伍正缺密码的话顺便分上
}
// 从池里去掉一个手动密码（还没分配的才能去掉；锁上的那条请在锁上自己删）
export function removeManual(id) {
  db.prepare("DELETE FROM lock_pool WHERE id = ? AND kind = 'manual' AND team_id IS NULL").run(id);
  hooks.change();
}

// 所有「锁上没有可用密码」的队伍，一次性从池里各分一个
export function bindAllMissing() {
  let n = 0;
  for (const t of db.prepare("SELECT id FROM teams WHERE lock_status IS NULL OR lock_status != 'ok' ORDER BY created_at").all()) {
    if (!bindTeam(t.id)) break;
    n++;
  }
  return n;
}

// 全部重置：删掉锁上所有本游戏建的临时密码（名称以「Santa 」开头的），别人的密码不动
const GAME_PREFIX = 'Santa ';
export async function purgeAll() {
  if (!configured() || state.cleanup?.running) return state.cleanup;
  state.cleanup = { running: true, total: 0, done: 0, pending: 0, failed: 0, at: Date.now() };
  hooks.change();
  try {
    const list = (await api().tempPasswords(settings.deviceId)).filter((p) => String(p.name ?? '').startsWith(GAME_PREFIX) && ![0, 4, 5].includes(p.phase));
    state.cleanup.total = list.length;
    for (const p of list) {
      try { (await deleteAndWait(p.id)) ? state.cleanup.done++ : state.cleanup.pending++; }
      catch (e) { state.cleanup.failed++; state.cleanup.error = e.message; }
      hooks.change();
    }
  } catch (e) { state.cleanup.error = e.message; }
  // 锁上的游戏密码都删了：各队的下发状态和密码池也清掉（之后重新预置、分配）
  db.exec("UPDATE teams SET lock_pwd_id = NULL, lock_sn = NULL, lock_status = 'none', lock_error = NULL, lock_synced_at = NULL; DELETE FROM lock_pool WHERE kind != 'manual'; UPDATE lock_pool SET team_id = NULL;");
  state.lastSyncError = null;
  state.cleanup.running = false; state.cleanup.at = Date.now();
  hooks.change();
  return state.cleanup;
}
export async function lockPasswords() {
  return api().tempPasswords(settings.deviceId);
}

// ---------- 开锁记录 ----------
function matchTeam(code, value) {
  if (!settings.matchCodes.includes(code) || value === '') return null;
  return db.prepare('SELECT id FROM teams WHERE lock_sn = ?').get(value)?.id
    ?? db.prepare('SELECT id FROM teams WHERE lock_pwd_id = ?').get(value)?.id ?? null;
}
const isUnlock = (code) => /unlock|open/i.test(code) && !/^(unlock_switch|unlock_method)/.test(code);

// 收到一条（推送 / 日志）开锁记录；同一次开门推送和日志都会有，按 码+值+时间 去重
export function ingest(item, source, raw) {
  if (!isUnlock(item.code)) return null;
  const at = item.at || Date.now();
  // 同一次开门：推送和日志各来一条（时间差几秒内），或者同一来源重复送达（时间完全一样）
  const dup = db.prepare("SELECT * FROM lock_events WHERE code = ? AND value = ? AND source != 'manual' AND (at = ? OR (ABS(at - ?) < 3000 AND source != ?))")
    .get(item.code, item.value, at, at, source);
  if (dup) return null;
  const teamId = matchTeam(item.code, item.value);
  const { lastInsertRowid } = db.prepare('INSERT INTO lock_events(at, received_at, source, code, value, team_id, match, raw) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(at, Date.now(), source, item.code, item.value, teamId, teamId ? 'auto' : null, raw ? JSON.stringify(raw).slice(0, 4000) : null);
  const eventId = Number(lastInsertRowid);
  if (teamId) award(teamId, at, eventId);
  hooks.change();
  return eventId;
}
// 按这队名下的开锁记录重新算开门时间（取最早一条在游戏时间内的）
function recomputeDoor(teamId) {
  if (!teamId || !game.teamRow(teamId)) return;
  const before = game.teamRow(teamId).door_at;
  const ev = db.prepare('SELECT id, at FROM lock_events WHERE team_id = ? ORDER BY at').all(teamId).find((e) => game.inPlayWindow(e.at));
  game.clearDoor(teamId);
  if (ev) {
    game.recordDoor(teamId, ev.at, ev.id);
    if (!before) hooks.door({ teamId, place: game.doorPlace(teamId), at: ev.at, name: game.teamRow(teamId)?.name });
  }
}
function award(teamId, at, eventId) {
  if (!game.inPlayWindow(at)) return null; // 游戏开始前 / 结束后的开门不算名次（记录还在，可以手动判定）
  const r = game.recordDoor(teamId, at, eventId);
  if (r?.first) hooks.door({ teamId, place: r.place, at, name: game.teamRow(teamId)?.name });
  return r;
}

export function events(limit = 200) {
  return db.prepare('SELECT e.id, e.at, e.received_at AS receivedAt, e.source, e.code, e.value, e.team_id AS teamId, e.match, t.name AS teamName FROM lock_events e LEFT JOIN teams t ON t.id = e.team_id ORDER BY e.at DESC LIMIT ?').all(limit);
}
export function eventRaw(id) {
  return db.prepare('SELECT raw FROM lock_events WHERE id = ?').get(id)?.raw ?? null;
}
// 主持人手动把某条开锁记录判给某队（编号没对上 / 锁离线等情况）
export function assignEvent(eventId, teamId) {
  const ev = db.prepare('SELECT * FROM lock_events WHERE id = ?').get(eventId);
  if (!ev) throw new game.GameError('event_not_found', 404);
  if (teamId && !game.teamRow(teamId)) throw new game.GameError('team_not_found', 404);
  db.prepare('UPDATE lock_events SET team_id = ?, match = ? WHERE id = ?').run(teamId || null, teamId ? 'manual' : null, eventId);
  // 原来那队、新判给的队，都按各自名下的记录重新算
  recomputeDoor(ev.team_id);
  if (teamId && teamId !== ev.team_id) recomputeDoor(teamId);
  hooks.change();
}
// 现场兜底：锁出问题时主持人直接判定某队「现在」开了门
export function manualDoor(teamId) {
  if (!game.teamRow(teamId)) throw new game.GameError('team_not_found', 404);
  const at = Date.now();
  const { lastInsertRowid } = db.prepare("INSERT INTO lock_events(at, received_at, source, code, value, team_id, match) VALUES (?, ?, 'manual', 'manual', '', ?, 'manual')").run(at, at, teamId);
  const r = game.recordDoor(teamId, at, Number(lastInsertRowid));
  if (r?.first) hooks.door({ teamId, place: r.place, at, name: game.teamRow(teamId)?.name });
  hooks.change();
}
// 撤销名次：这队名下的开锁记录都解除归属（记录本身留着，需要时可以再判回去）
export function undoDoor(teamId) {
  db.prepare("UPDATE lock_events SET team_id = NULL, match = NULL WHERE team_id = ? AND source != 'manual'").run(teamId);
  db.prepare("DELETE FROM lock_events WHERE team_id = ? AND source = 'manual'").run(teamId);
  game.clearDoor(teamId);
  hooks.change();
}

// 从涂鸦拉开门日志（也会入库、自动对队伍）
export async function pullLogs(startMs, endMs) {
  const c = api();
  const all = [];
  for (let page = 1; page <= 10; page++) {
    const r = await c.openLogs(settings.deviceId, startMs, endMs, page, 50);
    const logs = r?.logs ?? r?.list ?? (Array.isArray(r) ? r : []);
    all.push(...logs);
    if (logs.length < 50 || (r?.total && all.length >= r.total) || r?.has_more === false) break;
  }
  const out = all.map((l) => {
    const n = normalizeLog(l);
    ingest(n, 'poll', l);
    return { ...n, teamId: matchTeam(n.code, n.value), raw: l };
  });
  state.lastPollAt = Date.now(); state.lastPollError = null; state.lastPollCount = out.length;
  return out;
}

// 重新读 config.json 的凭证；池里有可用密码就分给还没密码的队伍（不临场下发，锁休眠时只会多出失败记录）
export function restart() {
  creds = tuyaFileConfig(); client = null;
  if (configured()) bindAllMissing();
  hooks.change();
}
