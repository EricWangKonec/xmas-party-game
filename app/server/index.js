// 两个服务：
//   publicPort（6688）玩家端，所有请求都要先过访问密钥这道门，之后会接 Cloudflare Tunnel
//   adminPort （6689）主持人后台 + 大屏 + 故事视频，HTTP Basic 认证，只在本地/局域网用
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { extname, join, resolve, sep } from 'node:path';
import { networkInterfaces } from 'node:os';
import { WebSocketServer } from 'ws';
import { APP_DIR, config } from './config.js';
import * as game from './game.js';
import * as lock from './lock.js';
import { TuyaError } from './tuya.js';

const DIST = resolve(APP_DIR, 'web/dist');
const MEDIA = resolve(APP_DIR, 'media');
const STORY = resolve(MEDIA, 'story.mp4');
const ADMIN_PAGES = new Set(['/admin.html', '/screen.html']);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.mp4': 'video/mp4', '.webm': 'video/webm', '.glb': 'model/gltf-binary',
};

// ---------- 小工具 ----------
function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}
async function readJson(req) {
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > 64 * 1024) throw new game.GameError('too_large', 413); chunks.push(c); }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new game.GameError('bad_json'); }
}
function parseCookies(req) {
  return Object.fromEntries((req.headers.cookie ?? '').split(';').map((c) => c.trim().split('=')).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
}
function safeEq(a, b) {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}
function lanIp() {
  for (const list of Object.values(networkInterfaces())) for (const n of list ?? []) {
    if (n.family === 'IPv4' && !n.internal && n.address.startsWith('192.168.')) return n.address;
  }
  return 'localhost';
}
function publicBase(req) {
  if (config.publicUrl) return config.publicUrl.replace(/\/$/, '');
  if (req) {
    const proto = req.headers['x-forwarded-proto'] ?? 'http';
    return `${proto}://${req.headers['x-forwarded-host'] ?? req.headers.host}`;
  }
  return `http://${lanIp()}:${config.publicPort}`;
}
const joinUrl = (req, code) => `${publicBase(req)}/s/${encodeURIComponent(config.gateKey)}/${code ? `j/${code}/` : ''}`;

// 静态文件（支持 Range，iOS 播放视频必须）
function serveFile(req, res, file, extraHeaders = {}) {
  let st;
  try { st = statSync(file); if (!st.isFile()) throw 0; } catch { return false; }
  const type = MIME[extname(file).toLowerCase()] ?? 'application/octet-stream';
  const cache = file.includes(`${sep}assets${sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache';
  const headers = { 'Content-Type': type, 'Cache-Control': cache, 'Accept-Ranges': 'bytes', ...extraHeaders };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (range) {
    let start = range[1] ? Number(range[1]) : st.size - Number(range[2]);
    let end = range[1] && range[2] ? Number(range[2]) : st.size - 1;
    if (start >= st.size || start > end) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); res.end(); return true; }
    end = Math.min(end, st.size - 1);
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
    createReadStream(file, { start, end }).pipe(res);
    return true;
  }
  res.writeHead(200, { ...headers, 'Content-Length': st.size });
  if (req.method === 'HEAD') res.end(); else createReadStream(file).pipe(res);
  return true;
}
function serveDist(req, res, pathname, { spaFallback, blockAdmin }) {
  if (blockAdmin && ADMIN_PAGES.has(pathname)) return false;
  const file = resolve(DIST, '.' + pathname);
  if (file !== DIST && !file.startsWith(DIST + sep)) return false;
  if (pathname !== '/' && serveFile(req, res, file)) return true;
  if (spaFallback && !extname(pathname)) return serveFile(req, res, join(DIST, 'index.html'));
  return false;
}

// ---------- 访问密钥门 ----------
const GATE_COOKIE = 'xs_gate';
const gateToken = () => createHmac('sha256', config.gateKey).update('missing-santa-gate').digest('base64url');
function gateOk(req) { return safeEq(parseCookies(req)[GATE_COOKIE] ?? '', gateToken()); }

const DENIED_HTML = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>The Missing Santa</title><link rel="icon" type="image/png" href="/favicon-32.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 0,#1d3b5c,#0b1626 70%);color:#fff8ec;font:16px/1.7 system-ui,sans-serif;text-align:center}
.c{padding:28px 22px;margin:16px;border-radius:24px;background:#a8652d;box-shadow:inset 0 0 0 5px #a8652d,inset 0 0 0 8px #fff3dd,0 10px 0 #6b3a14}svg{display:block;margin:0 auto 8px}p{margin:4px 0}</style></head>
<body><div class="c"><svg width="110" height="110" viewBox="0 0 64 64"><path d="M8 46 Q14 10 38 10 Q54 12 58 30 Q50 24 44 26 Q50 34 52 46Z" fill="#d8343f"/><rect x="4" y="42" width="52" height="14" rx="7" fill="#fffaf0"/><circle cx="57" cy="30" r="6" fill="#fffaf0"/></svg><p>请扫描现场的二维码进入游戏</p><p>請掃描現場的 QR Code 進入遊戲</p><p>Please scan the QR code at the venue to join.</p></div></body></html>`;

const PUBLIC_FILES = new Set(['/favicon.ico', '/favicon.svg', '/favicon-32.png', '/apple-touch-icon.png', '/icon-192.png']);
// 访问密钥放在路径里：/s/<key>/…（团队码：/s/<key>/j/<CODE>/…）
// 这样 iOS 扫码打开的内置浏览器点「在 Safari 中打开」时，地址里依然带着密钥和队伍码
const appPrefix = () => `/s/${encodeURIComponent(config.gateKey)}/`;
function gateCookie(req) {
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return `${GATE_COOKIE}=${gateToken()}; Path=/; Max-Age=${3 * 86400}; HttpOnly; SameSite=Lax${secure}`;
}
function deny(req, res, url) {
  const isApi = url.pathname.startsWith('/api/');
  res.writeHead(403, { 'Content-Type': isApi ? 'application/json' : 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(isApi ? JSON.stringify({ error: 'gate' }) : DENIED_HTML);
  return false;
}
function redirect(res, location, extra = {}) {
  res.writeHead(302, { Location: location, 'Cache-Control': 'no-store', ...extra });
  res.end();
  return false;
}
// 返回 true = 放行给后续处理；false = 已经响应
function handleGate(req, res, url) {
  if (PUBLIC_FILES.has(url.pathname)) return true;
  // 旧格式 /?k=KEY&team=CODE → 新格式
  const k = url.searchParams.get('k');
  if (k !== null) {
    if (!safeEq(k, config.gateKey)) return deny(req, res, url);
    const team = (url.searchParams.get('team') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    return redirect(res, appPrefix() + (team.length === 4 ? `j/${team}/` : ''), { 'Set-Cookie': gateCookie(req) });
  }
  // 应用页面：/s/<key>/…  → 种 cookie，返回单页应用
  const m = /^\/s\/([^/]+)(\/.*)?$/.exec(url.pathname);
  if (m) {
    let key; try { key = decodeURIComponent(m[1]); } catch { return deny(req, res, url); }
    if (!safeEq(key, config.gateKey)) return deny(req, res, url);
    if (!m[2]) return redirect(res, url.pathname + '/' + url.search);
    serveFile(req, res, join(DIST, 'index.html'), { 'Set-Cookie': gateCookie(req), 'Cache-Control': 'no-store' });
    return false;
  }
  if (!gateOk(req)) return deny(req, res, url);
  // 有 cookie 但访问的是旧地址（比如 /）→ 回到带密钥的地址
  if (!url.pathname.startsWith('/api/') && !extname(url.pathname) && url.pathname !== '/ws') return redirect(res, appPrefix());
  return true;
}

// ---------- 实时推送 ----------
const playerSockets = new Set(); // { ws, playerId, teamId }
const adminSockets = new Set();
function wsSend(ws, msg) { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); }

function pushTeam(teamId) {
  const team = game.teamState(teamId);
  for (const s of playerSockets) {
    if (s.teamId === teamId) wsSend(s.ws, { type: 'team', team });
  }
}
let lbTimer = null;
function pushLeaderboard() {
  clearTimeout(lbTimer);
  lbTimer = setTimeout(() => {
    const rows = game.leaderboard();
    for (const s of playerSockets) wsSend(s.ws, { type: 'leaderboard', rows });
    const msg = adminPayload(rows);
    for (const ws of adminSockets) wsSend(ws, msg);
  }, 150);
}
function adminPayload(rows = game.leaderboard()) {
  return { type: 'admin', teams: game.adminTeams(), rows, game: game.gameState(), players: playerSockets.size, screens: screenSockets.size, lock: lock.status(), events: lock.events(150) };
}
// 门锁：状态变化 → 刷新后台（开锁记录只作证据，不影响名次）
lock.onLock({
  change: () => pushLeaderboard(),
  door: (d) => { console.log(`[门锁] ${d.name} 开门`); pushTeam(d.teamId); pushLeaderboard(); },
});
// 大屏显示什么，由后台遥控（大屏自己按键/视频放完也会同步回来）
const SCREEN_MODES = new Set(['video', 'qr', 'board']);
let screenState = { mode: 'board', seq: 0, from: 'admin' };
const screenSockets = new Set();
function setScreen(mode, from = 'admin') { screenState = { mode, seq: screenState.seq + 1, from }; pushScreen(); }
function pushScreen() { for (const ws of adminSockets) wsSend(ws, { type: 'screen', screen: screenState }); }
function pushGame() {
  const g = game.gameState();
  for (const s of playerSockets) wsSend(s.ws, { type: 'game', game: g });
  pushLeaderboard();
}
function refreshSocketTeams() {
  for (const s of playerSockets) {
    const p = game.playerByToken(s.token);
    s.playerId = p?.id ?? null; s.teamId = p?.team_id ?? null;
    // 只通知「原本有玩家身份、现在被清掉」的页面；还没输入名字的访客不要打扰
    if (s.token && !p) wsSend(s.ws, { type: 'reset' });
  }
}

// ---------- 玩家 API ----------
function mePayload(req, player) {
  const team = player.team_id ? game.teamState(player.team_id) : null;
  return {
    player: { id: player.id, name: player.name },
    team,
    joinUrl: team ? joinUrl(req, team.code) : null,
    game: game.gameState(),
  };
}

// 有密码回到池子：先分给还没有密码的队伍（池子用完后建的）
function rebindWaiting() {
  if (lock.bindAllMissing()) for (const t of game.adminTeams()) pushTeam(t.id);
}

async function handlePlayerApi(req, res, url) {
  const token = req.headers['x-player-token'];
  const p = url.pathname;
  const need = () => { const pl = game.playerByToken(token); if (!pl) throw new game.GameError('no_player', 401); return pl; };

  if (p === '/api/me' && req.method === 'GET') {
    const pl = game.playerByToken(token);
    return sendJson(res, 200, pl ? mePayload(req, pl) : { player: null, game: game.gameState(), storyAvailable: existsSync(STORY) });
  }
  if (p === '/api/story' && req.method === 'GET') return sendJson(res, 200, { available: existsSync(STORY) });
  if (p === '/api/team/exists' && req.method === 'GET') return sendJson(res, 200, { exists: game.teamExists(url.searchParams.get('code')) });
  if (p === '/api/leaderboard' && req.method === 'GET') return sendJson(res, 200, { rows: game.leaderboard() });
  if (req.method !== 'POST') throw new game.GameError('not_found', 404);

  const body = await readJson(req);
  if (p === '/api/player') {
    const pl = game.upsertPlayer(token, body.name);
    if (pl.team_id) pushTeam(pl.team_id);
    return sendJson(res, 200, { token: pl.token, ...mePayload(req, pl) });
  }
  if (p === '/api/team/create') {
    const pl = need();
    const newId = game.createTeam(pl, body.name);
    // 门锁密码：从密码池里分一个（已经在锁上录入/生效的）。池空了就先空着，后台会报警，补了密码会自动分上
    lock.bindTeam(newId);
    refreshSocketTeams(); pushTeam(game.playerByToken(token).team_id); pushLeaderboard();
    return sendJson(res, 200, mePayload(req, game.playerByToken(token)));
  }
  if (p === '/api/team/join') {
    const pl = need();
    const teamId = game.joinTeam(pl, body.code);
    refreshSocketTeams(); pushTeam(teamId); pushLeaderboard();
    return sendJson(res, 200, mePayload(req, game.playerByToken(token)));
  }
  if (p === '/api/team/leave') {
    const pl = need();
    const r = game.leaveTeam(pl);
    refreshSocketTeams();
    if (r.deleted) { console.log(`[队伍] ${r.row.name} 没人了，已删除，门锁密码回到池子`); lock.removePasswords([r.row]).catch(() => {}); rebindWaiting(); }
    else pushTeam(r.teamId);
    pushLeaderboard();
    return sendJson(res, 200, mePayload(req, game.playerByToken(token)));
  }
  const m = /^\/api\/level\/(\d+)\/(open|submit)$/.exec(p);
  if (m) {
    const pl = need(); const level = Number(m[1]);
    if (m[2] === 'open') {
      const r = game.openLevel(pl, level);
      pushLeaderboard(); // 后台能看到谁开始了哪关
      return sendJson(res, 200, r);
    }
    const r = game.submitAnswer(pl, level, body.answer);
    if (r.correct && r.teamFirst) {
      pushTeam(pl.team_id); pushLeaderboard();
      // 通关第 7 关：只通知后台（主持人确认真的开了门再颁奖牌）
      if (level === game.FINAL_LEVEL && r.team.finish) console.log(`[通关] ${r.team.name} 第 ${r.team.finish.place} 个通关第 7 关`);
    }
    // 全队锁定：通知同队所有人的手机一起倒计时
    if (r.teamLockMs) {
      for (const s of playerSockets) if (s.teamId === pl.team_id) wsSend(s.ws, { type: 'lockout', level, ms: r.teamLockMs, by: pl.name });
    }
    return sendJson(res, 200, r);
  }
  throw new game.GameError('not_found', 404);
}

function errorHandler(res, e) {
  if (e instanceof game.GameError) return sendJson(res, e.status, { error: e.code, ...e.extra });
  if (e instanceof TuyaError || e?.name === 'TimeoutError' || e?.cause?.code) return sendJson(res, 502, { error: `涂鸦：${e.message}` });
  console.error(e);
  sendJson(res, 500, { error: 'server' });
}

const publicServer = createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, 'http://local'); } catch { res.writeHead(400); return res.end(); }
  try {
    if (!handleGate(req, res, url)) return;
    if (url.pathname.startsWith('/api/')) return await handlePlayerApi(req, res, url);
    if (url.pathname === '/media/story.mp4') { if (!serveFile(req, res, STORY)) { res.writeHead(404); res.end(); } return; }
    if (serveDist(req, res, url.pathname, { spaFallback: false, blockAdmin: true })) return;
    res.writeHead(404); res.end('404');
  } catch (e) { errorHandler(res, e); }
});

const playerWss = new WebSocketServer({ noServer: true });
publicServer.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://local');
  if (url.pathname !== '/ws' || !gateOk(req)) { socket.destroy(); return; }
  playerWss.handleUpgrade(req, socket, head, (ws) => {
    const token = url.searchParams.get('token') ?? '';
    const p = game.playerByToken(token);
    const entry = { ws, token, playerId: p?.id ?? null, teamId: p?.team_id ?? null };
    playerSockets.add(entry);
    wsSend(ws, { type: 'hello', game: game.gameState(), team: entry.teamId ? game.teamState(entry.teamId) : null, rows: game.leaderboard() });
    if (token && !p) wsSend(ws, { type: 'reset' });
    ws.on('close', () => playerSockets.delete(entry));
    ws.on('message', () => {}); // 心跳
  });
});

// ---------- 主持人后台 ----------
// 浏览器不一定会在 WebSocket 握手里带 Basic 认证（Safari 等），所以登录后再种一个 cookie，WS 认 cookie 也行
const ADMIN_COOKIE = 'xs_admin';
const adminCookieValue = () => createHmac('sha256', config.adminPassword).update('admin-session').digest('hex').slice(0, 32);
function adminCookieOk(req) { return safeEq(parseCookies(req)[ADMIN_COOKIE] ?? '', adminCookieValue()); }
function adminAuthOk(req) {
  const h = req.headers.authorization ?? '';
  if (!h.startsWith('Basic ')) return false;
  const [u, ...rest] = Buffer.from(h.slice(6), 'base64').toString().split(':');
  return safeEq(u, config.adminUser) && safeEq(rest.join(':'), config.adminPassword);
}

const adminServer = createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, 'http://local'); } catch { res.writeHead(400); return res.end(); }
  if (!adminAuthOk(req)) {
    res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Missing Santa Admin", charset="UTF-8"' });
    return res.end('need login');
  }
  try {
    const p = url.pathname;
    if (!adminCookieOk(req)) res.setHeader('Set-Cookie', `${ADMIN_COOKIE}=${adminCookieValue()}; Path=/; HttpOnly; SameSite=Strict`);
    if (p === '/') { res.writeHead(302, { Location: '/admin.html' }); return res.end(); }
    if (p === '/api/admin/state') {
      return sendJson(res, 200, {
        game: game.gameState(), teams: game.adminTeams(), rows: game.leaderboard(), players: playerSockets.size,
        screen: screenState, screens: screenSockets.size,
        joinUrl: joinUrl(null), levelSlots: config.levelSlots, storyAvailable: existsSync(STORY),
        lock: lock.status(), events: lock.events(150),
      });
    }
    if (p.startsWith('/api/admin/lock/')) return sendJson(res, 200, await handleLockApi(req, p));
    if (req.method === 'POST' && p.startsWith('/api/admin/')) {
      const body = await readJson(req);
      if (p === '/api/admin/start') { game.setStarted(true); pushGame(); }
      else if (p === '/api/admin/stop') { game.setStarted(false); pushGame(); }
      else if (p === '/api/admin/end') { game.setEnded(); pushGame(); setScreen('board'); } // 颁奖：大屏自动切到排行榜（挂奖牌）
      else if (p === '/api/admin/award') {
        // 主持人颁奖牌：大屏弹恭喜 + 排行榜挂牌（收回时不弹）
        const id = Number(body.teamId); const row = game.teamRow(id);
        if (!row) throw new game.GameError('team_not_found', 404);
        const place = game.setAward(id, body.place);
        if (place) for (const ws of adminSockets) wsSend(ws, { type: 'award', award: { teamId: id, name: row.name, place, at: Date.now() } });
        pushLeaderboard();
      }
      else if (p === '/api/admin/delete-team') {
        const row = game.teamRow(Number(body.id));
        game.deleteTeam(Number(body.id)); refreshSocketTeams(); for (const s of playerSockets) wsSend(s.ws, { type: 'refresh' }); pushLeaderboard();
        if (row) { lock.removePasswords([row]); rebindWaiting(); } // 锁上的临时密码也删掉；空出来的池密码分给正缺密码的队
      }
      else if (p === '/api/admin/screen') {
        if (!SCREEN_MODES.has(body.mode)) throw new game.GameError('bad_mode');
        setScreen(body.mode, body.from === 'screen' ? 'screen' : 'admin');
      }
      else if (p === '/api/admin/reset') {
        if (body.confirm !== 'RESET') throw new game.GameError('confirm_required');
        game.resetAll(); refreshSocketTeams(); pushGame();
        lock.purgeAll(); // 锁上本游戏建的临时密码全部删掉（后台一条条删）
      } else throw new game.GameError('not_found', 404);
      return sendJson(res, 200, { ok: true });
    }
    if (p === '/media/story.mp4') { if (!serveFile(req, res, STORY)) { res.writeHead(404); res.end(); } return; }
    if (serveDist(req, res, p, { spaFallback: false, blockAdmin: false })) return;
    res.writeHead(404); res.end('404');
  } catch (e) { errorHandler(res, e); }
});

// 门锁相关（后台「门锁」面板）
async function handleLockApi(req, p) {
  const body = req.method === 'POST' ? await readJson(req) : {};
  const id = Number(body.teamId ?? body.id);
  switch (p) {
    case '/api/admin/lock/settings': lock.saveSettings(body); return lock.status();
    case '/api/admin/lock/test': return lock.testConnection();
    case '/api/admin/lock/reconnect': lock.restart(); return lock.status();
    case '/api/admin/lock/sync':
      if (id) await lock.syncTeam(id, { replace: !!body.replace }); else await lock.syncAll({ replace: !!body.replace });
      return { ok: true };
    case '/api/admin/lock/pool': lock.fillPool(Math.max(1, Math.min(30, Number(body.target) || 15))); return { ok: true };
    case '/api/admin/lock/bind': if (!lock.bindTeam(id)) throw new game.GameError('密码池里没有可用的密码'); pushTeam(id); return { ok: true };
    case '/api/admin/lock/bind-all': { const n = lock.bindAllMissing(); for (const t of game.adminTeams()) pushTeam(t.id); return { bound: n }; }
    case '/api/admin/lock/manual-generate': return { list: lock.generateManual(Math.max(1, Math.min(30, Number(body.n) || 15))) };
    case '/api/admin/lock/manual-mark': lock.markManual((body.ids ?? []).map(Number), body.ok !== false); for (const t of game.adminTeams()) pushTeam(t.id); return { ok: true };
    case '/api/admin/lock/manual-remove': lock.removeManual(Number(body.id)); return { ok: true };
    case '/api/admin/lock/purge': lock.purgeAll(); return { ok: true };
    case '/api/admin/lock/refresh': await lock.refreshAll(); return { ok: true };
    case '/api/admin/lock/passwords': return { list: await lock.lockPasswords() };
    case '/api/admin/lock/logs': {
      const end = Number(body.end) || Date.now() + 60000;
      const start = Number(body.start) || end - 24 * 3600000;
      return { logs: await lock.pullLogs(start, end) };
    }
    case '/api/admin/lock/assign': lock.assignEvent(Number(body.eventId), Number(body.teamId) || null); return { ok: true };
    case '/api/admin/lock/manual': lock.manualDoor(id); return { ok: true };
    case '/api/admin/lock/undo': lock.undoDoor(id); pushTeam(id); return { ok: true };
    case '/api/admin/lock/raw': return { raw: lock.eventRaw(Number(body.eventId)) };
    default: throw new game.GameError('not_found', 404);
  }
}

const adminWss = new WebSocketServer({ noServer: true });
adminServer.on('upgrade', (req, socket, head) => {
  if (!adminAuthOk(req) && !adminCookieOk(req)) { socket.destroy(); return; }
  const isScreen = new URL(req.url, 'http://local').searchParams.get('role') === 'screen';
  adminWss.handleUpgrade(req, socket, head, (ws) => {
    adminSockets.add(ws);
    if (isScreen) screenSockets.add(ws);
    wsSend(ws, adminPayload());
    wsSend(ws, { type: 'screen', screen: screenState });
    if (isScreen) pushLeaderboard(); // 后台看到「大屏已连接」
    ws.on('close', () => { adminSockets.delete(ws); if (screenSockets.delete(ws)) pushLeaderboard(); });
    ws.on('message', () => {});
  });
});
// 心跳：每 15 秒发一次，客户端太久收不到就自己重连；顺便清掉死连接
setInterval(() => {
  for (const ws of adminSockets) { if (ws.readyState > 1) { adminSockets.delete(ws); screenSockets.delete(ws); } else wsSend(ws, { type: 'ping' }); }
}, 15000);

// 心跳：清理死连接（手机锁屏、切网络很常见）
setInterval(() => {
  for (const s of playerSockets) if (s.ws.readyState > 1) playerSockets.delete(s);
}, 30000);

lock.restart(); // 门锁：连消息服务、开始轮询（没配置就什么都不做）

publicServer.listen(config.publicPort, '0.0.0.0', () => {
  console.log(`[玩家端]      ${joinUrl(null)}`);
});
adminServer.listen(config.adminPort, '0.0.0.0', () => {
  console.log(`[主持人后台] http://${lanIp()}:${config.adminPort}/admin.html  （账号 ${config.adminUser} / 密码见 config.json）`);
  console.log(`[大屏]     http://${lanIp()}:${config.adminPort}/screen.html`);
});
