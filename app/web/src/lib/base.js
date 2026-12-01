// 页面地址形如 /s/<key>/…  或  /s/<key>/j/<队伍码>/…
// 密钥和队伍码一直留在地址里：iOS 内置浏览器跳 Safari、刷新、分享都不会丢
const m = location.pathname.match(/^\/s\/([^/]+)\/(?:j\/([A-Za-z0-9]{4})\/)?/);
export const KEY_PREFIX = m ? `/s/${m[1]}/` : '/';
export const BASE = m ? m[0] : '/';
export const URL_TEAM = m?.[2]?.toUpperCase() ?? null;

// 入队/建队后把队伍码写进地址（整页跳一次），以后从任何页面跳 Safari 都能自动回到这支队伍
export function teamBase(code) { return `${KEY_PREFIX}j/${code}/`; }
export function ensureTeamInUrl(code, path = 'levels') {
  if (URL_TEAM === code) return false;
  location.replace(teamBase(code) + path);
  return true;
}

// 从扫到的二维码内容里取出队伍码
export function parseTeamCode(text) {
  const s = String(text ?? '').trim();
  const fromPath = s.match(/\/j\/([A-Za-z0-9]{4})(?:\/|$)/);
  if (fromPath) return fromPath[1].toUpperCase();
  const fromQuery = s.match(/[?&]team=([A-Za-z0-9]{4})/);
  if (fromQuery) return fromQuery[1].toUpperCase();
  if (/^[A-Za-z0-9]{4}$/.test(s)) return s.toUpperCase();
  return null;
}
