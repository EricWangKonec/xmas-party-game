// 主持人端的实时连接（admin 端口，浏览器会自动带上 Basic 认证）
import { reactive } from 'vue';

export const live = reactive({ teams: [], rows: [], game: { started: false }, players: 0, connected: false, info: null });

export async function adminApi(path, body) {
  const res = await fetch(path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? res.status);
  return data;
}

export async function loadInfo() {
  live.info = await adminApi('/api/admin/state');
  Object.assign(live, { teams: live.info.teams, rows: live.info.rows, game: live.info.game, players: live.info.players });
}

export function connect() {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws-admin`);
  ws.onopen = () => (live.connected = true);
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.type === 'admin') Object.assign(live, { teams: m.teams, rows: m.rows, game: m.game, players: m.players });
  };
  ws.onclose = () => { live.connected = false; setTimeout(connect, 2000); };
}
