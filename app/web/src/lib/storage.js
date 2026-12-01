// localStorage 可能被禁用（隐私模式），全部包一层
export function load(key, fallback = null) {
  try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
}
export function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
export function remove(key) {
  try { localStorage.removeItem(key); } catch {}
}
