// 全局状态：玩家、队伍、游戏状态、排行榜；WebSocket 实时更新
import { reactive } from 'vue';
import { api } from './api.js';
import { load, save, remove } from './storage.js';
import { BASE, KEY_PREFIX, URL_TEAM, ensureTeamInUrl } from './base.js';

export const store = reactive({
  ready: false,
  token: load('xs_token', null),
  player: null,
  team: null,
  joinUrl: null,
  game: { started: false },
  rows: [],
  // 通过队友二维码进来时带的 ?team=XXXX
  pendingTeamCode: null,
  toast: null,
  teamModal: false,
  connected: false,
  // 全队锁定：{ [关卡]: { until: 本机时间戳, by: 答错的队员 } }
  lockouts: {},
  // 关卡页顶栏的计时：{ ms, replay }
  hud: null,
  celebrating: false, // 关卡已经过关、正在播庆祝动画（这段时间不能返回，弹窗出来后才能走）
});

function applyMe(me) {
  store.player = me.player ?? null;
  store.team = me.team ?? null;
  store.joinUrl = me.joinUrl ?? null;
  if (me.game) store.game = me.game;
}

export async function refreshMe() {
  applyMe(await api('/api/me'));
}

export async function initStore() {
  try { await refreshMe(); } catch { /* 离线时先用空状态，WS 连上后会补 */ }
  if (store.token && !store.player) forgetPlayer();
  // 通过队伍二维码进来（地址里带 /j/队伍码/），还没入队 → 填完名字自动加入
  // 但队伍可能已经被后台删除/重置：先确认还在，不在就把队伍码从地址里去掉
  if (URL_TEAM && !store.team) {
    let exists = true;
    try { exists = (await api(`/api/team/exists?code=${URL_TEAM}`)).exists; } catch {}
    if (!exists) { location.replace(KEY_PREFIX + location.pathname.slice(BASE.length) + location.search); return; }
    store.pendingTeamCode = URL_TEAM;
  }
  // 已在队伍里但地址里没有自己的队伍码（比如从大屏码进来）→ 补进地址
  if (store.team && URL_TEAM !== store.team.code && ensureTeamInUrl(store.team.code, location.pathname.slice(BASE.length) + location.search)) return;
  // 建队后整页跳转过来的，打开队伍弹窗方便拉人
  try { if (sessionStorage.getItem('xs_showTeam')) { sessionStorage.removeItem('xs_showTeam'); store.teamModal = !!store.team; } } catch {}
  store.ready = true;
  connectWs();
}

export function forgetPlayer() {
  store.token = null; store.player = null; store.team = null; store.joinUrl = null;
  remove('xs_token');
}

export async function setName(name) {
  const r = await api('/api/player', { name });
  store.token = r.token; save('xs_token', r.token);
  applyMe(r);
  reconnectWs();
}
// 返回 true 表示页面正在整页跳转到带队伍码的地址
export async function createTeam(name) {
  applyMe(await api('/api/team/create', { name }));
  try { sessionStorage.setItem('xs_showTeam', '1'); } catch {}
  if (ensureTeamInUrl(store.team.code)) return true;
  try { sessionStorage.removeItem('xs_showTeam'); } catch {}
  reconnectWs();
  return false;
}
export async function joinTeam(code) {
  applyMe(await api('/api/team/join', { code }));
  store.pendingTeamCode = null;
  if (ensureTeamInUrl(store.team.code)) return true;
  reconnectWs();
  return false;
}

// 退出当前队伍，回到选队页（地址里去掉旧的队伍码，免得又被自动加回去）
export async function leaveTeam() {
  await api('/api/team/leave', {});
  store.team = null; store.joinUrl = null; store.teamModal = false; store.pendingTeamCode = null;
  location.replace(KEY_PREFIX + 'team');
}

let toastTimer;
export function showToast(text, ms = 2600) {
  store.toast = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (store.toast = null), ms);
}

// ---------- WebSocket（断线自动重连） ----------
let ws = null;
let retry = 0;
let pingTimer = null;
function connectWs() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/ws?token=${encodeURIComponent(store.token ?? '')}`);
  const me = ws;
  ws.onopen = () => {
    retry = 0; store.connected = true;
    clearInterval(pingTimer);
    pingTimer = setInterval(() => me.readyState === 1 && me.send('ping'), 25000);
  };
  ws.onmessage = (ev) => {
    let msg; try { msg = JSON.parse(ev.data); } catch { return; }
    if (msg.type === 'hello') { store.game = msg.game; if (msg.team) store.team = msg.team; store.rows = msg.rows; }
    if (msg.type === 'team') store.team = msg.team;
    if (msg.type === 'leaderboard') store.rows = msg.rows;
    if (msg.type === 'game') store.game = msg.game;
    if (msg.type === 'refresh') refreshMe().catch(() => {});
    if (msg.type === 'lockout') store.lockouts = { ...store.lockouts, [msg.level]: { until: Date.now() + msg.ms, by: msg.by } };
    if (msg.type === 'reset') { forgetPlayer(); location.href = KEY_PREFIX; }
  };
  ws.onclose = () => {
    store.connected = false;
    clearInterval(pingTimer);
    if (me !== ws) return; // 主动重连产生的旧连接
    setTimeout(() => { if (me === ws) { connectWs(); refreshMe().catch(() => {}); } }, Math.min(10000, 500 * 2 ** retry++));
  };
}
function reconnectWs() {
  const old = ws; ws = null;
  old?.close();
  connectWs();
}
// 手机从后台切回来时立刻补一次状态
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && store.ready) {
    refreshMe().catch(() => {});
    if (!ws || ws.readyState > 1) reconnectWs();
  }
});
