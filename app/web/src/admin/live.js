// 主持人端 / 大屏的实时连接（admin 端口）
// - WS 推送：队伍进度、游戏状态、大屏模式
// - 服务器每 15 秒发一次 ping；超过 40 秒没收到任何消息就当断线，自动重连
// - 断线期间每 3 秒用 HTTP 拉一次状态兜底，大屏不会卡在旧数据上
import { reactive } from 'vue';

export const live = reactive({
  teams: [], rows: [], game: { started: false }, players: 0, screens: 0,
  screen: { mode: 'board', seq: 0 }, connected: false, info: null,
  lock: null, events: [],
});
const listeners = new Set();
export const onScreen = (fn) => listeners.add(fn);
// 有队伍通关全部 7 关（大屏弹恭喜，前三名金银铜）
const finishListeners = new Set();
export const onFinish = (fn) => finishListeners.add(fn);
const pick = (m) => ({ teams: m.teams, rows: m.rows, game: m.game, players: m.players, screens: m.screens ?? 0, lock: m.lock ?? null, events: m.events ?? [] });

export async function adminApi(path, body) {
  const res = await fetch(path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? res.status);
  return data;
}

function setScreen(s) {
  if (!s || s.seq === live.screen.seq) return;
  live.screen = s;
  listeners.forEach((fn) => fn(s));
}

export async function loadInfo() {
  live.info = await adminApi('/api/admin/state');
  Object.assign(live, pick(live.info));
  setScreen(live.info.screen);
}

let ws = null, watchdog = 0, poll = 0, role = '';
export function connect(r = role) {
  role = r;
  if (ws) { ws.onclose = null; try { ws.close(); } catch {} }
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws-admin${role ? `?role=${role}` : ''}`);
  const alive = () => { clearTimeout(watchdog); const me = ws; watchdog = setTimeout(() => me.close(), 40000); };
  ws.onopen = () => { live.connected = true; clearInterval(poll); poll = 0; alive(); };
  ws.onmessage = (ev) => {
    alive();
    const m = JSON.parse(ev.data);
    if (m.type === 'admin') Object.assign(live, pick(m));
    if (m.type === 'finish') finishListeners.forEach((fn) => fn(m.finish));
    if (m.type === 'screen') setScreen(m.screen);
  };
  ws.onclose = () => {
    live.connected = false; clearTimeout(watchdog);
    // 断线兜底：HTTP 拉状态（顺便刷新登录 cookie），然后重连
    if (!poll) poll = setInterval(() => loadInfo().catch(() => {}), 3000);
    setTimeout(async () => { await loadInfo().catch(() => {}); connect(); }, 2000);
  };
}
