// 驯鹿关的场景插画（SVG 字符串）。所有图形以「底部中心」为原点 (0,0) 向上画，方便按地面坐标摆放
// 注意：只放我们自己画的原创图形

const SKIN = ['#f6c9a8', '#e8b48c', '#c98d62', '#8d5a3b', '#f2d2b6'];
const COAT = ['#d8343f', '#2f8f5b', '#3f6fb5', '#e0a630', '#7b4fa0', '#e8733a', '#5d7ea8', '#b23a6b'];
const HAT = ['#d8343f', '#2f8f5b', '#f4c04e', '#fffaf0', '#3f6fb5'];

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
export const at = (x, y, s = 1, flip = false, inner = '') =>
  `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${flip ? -s : s} ${s})">${inner}</g>`;

// ---------- 驯鹿（侧面，头朝右；约 60×58）----------
export function reindeer(rudolph = false) {
  return `
  <g stroke="#5e3313" stroke-width="4" stroke-linecap="round">
    <path d="M-15 -14 L-17 0 M-9 -14 L-8 0 M10 -14 L12 0 M16 -14 L18 0" />
  </g>
  <circle cx="-21" cy="-25" r="3.4" fill="#fffaf0" />
  <ellipse cx="0" cy="-21" rx="21" ry="10.5" fill="#a86b3c" />
  <ellipse cx="2" cy="-16" rx="12" ry="5" fill="#d9a77a" />
  <path d="M11 -27 L19 -40 L27 -36 L19 -22Z" fill="#a86b3c" />
  <path d="M12 -27 Q19 -24 22 -30" stroke="#d8343f" stroke-width="3.4" fill="none" stroke-linecap="round" />
  <ellipse cx="21" cy="-45" rx="4" ry="1.8" fill="#8a5528" transform="rotate(-30 21 -45)" />
  <ellipse cx="26" cy="-41" rx="7.5" ry="6" fill="#b87a45" />
  <ellipse cx="32" cy="-39" rx="4.5" ry="3.8" fill="#d9a77a" />
  <circle cx="26.5" cy="-43" r="1.4" fill="#222" />
  ${rudolph
    ? '<circle cx="36" cy="-39.5" r="5" fill="#ff5a5a" opacity=".35" /><circle cx="36" cy="-39.5" r="3" fill="#e23b3b" /><circle cx="35.2" cy="-40.3" r=".9" fill="#ffb3b3" />'
    : '<circle cx="36" cy="-39.5" r="2.2" fill="#3b2414" />'}
  <g stroke="#7a4a22" stroke-width="2.4" stroke-linecap="round" fill="none">
    <path d="M23 -46 Q21 -55 15 -60 M19.5 -53 Q15 -53 12.5 -50.5" />
    <path d="M28 -46 Q31 -56 37 -60 M32 -53 Q36 -54 39 -51.5" />
  </g>`;
}
// 只露出头（窗户里用）
export function reindeerHead(rudolph = false) {
  return `
  <ellipse cx="0" cy="-6" rx="11" ry="9" fill="#b87a45" />
  <ellipse cx="0" cy="-1" rx="6.5" ry="5" fill="#d9a77a" />
  <ellipse cx="-11" cy="-12" rx="5" ry="2.2" fill="#8a5528" transform="rotate(-25 -11 -12)" />
  <ellipse cx="11" cy="-12" rx="5" ry="2.2" fill="#8a5528" transform="rotate(25 11 -12)" />
  <circle cx="-4" cy="-8" r="1.6" fill="#222" /><circle cx="4" cy="-8" r="1.6" fill="#222" />
  <circle cx="0" cy="-2" r="${rudolph ? 3.2 : 2.4}" fill="${rudolph ? '#e23b3b' : '#3b2414'}" />
  <g stroke="#7a4a22" stroke-width="2.4" stroke-linecap="round" fill="none">
    <path d="M-5 -14 Q-8 -24 -14 -28 M-8 -21 Q-13 -21 -16 -19" />
    <path d="M5 -14 Q8 -24 14 -28 M8 -21 Q13 -21 16 -19" />
  </g>`;
}

// ---------- 干扰物：棕色小狗 / 木马 ----------
export function dog(rng) {
  const c = pick(rng, ['#a86b3c', '#8a5528', '#c99a6b', '#6b4423']);
  return `
  <g stroke="${c}" stroke-width="4" stroke-linecap="round"><path d="M-11 -10 L-12 0 M-5 -10 L-5 0 M6 -10 L6 0 M11 -10 L12 0" /></g>
  <path d="M-15 -17 Q-22 -26 -18 -28" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round" />
  <ellipse cx="0" cy="-14" rx="15" ry="7" fill="${c}" />
  <circle cx="16" cy="-22" r="7" fill="${c}" />
  <ellipse cx="21" cy="-20" rx="4" ry="3" fill="#e2c3a0" />
  <circle cx="24" cy="-21" r="1.6" fill="#222" />
  <ellipse cx="12" cy="-20" rx="3" ry="6" fill="#5e3313" transform="rotate(20 12 -20)" />
  <circle cx="17" cy="-24" r="1.2" fill="#222" />
  <rect x="8" y="-17" width="7" height="3" rx="1.5" fill="${pick(rng, ['#d8343f', '#3f6fb5', '#2f8f5b'])}" />`;
}
export function rockingHorse(rng) {
  const c = pick(rng, ['#a86b3c', '#c99a6b', '#fffaf0']);
  return `
  <path d="M-24 -2 Q0 8 24 -2" stroke="#7a3f1d" stroke-width="4" fill="none" stroke-linecap="round" />
  <g stroke="#7a3f1d" stroke-width="3"><path d="M-12 -2 L-10 -14 M12 -2 L10 -14" /></g>
  <ellipse cx="0" cy="-18" rx="16" ry="7" fill="${c}" />
  <path d="M10 -22 L17 -36 L25 -32 L17 -18Z" fill="${c}" />
  <ellipse cx="24" cy="-34" rx="6" ry="4.5" fill="${c}" />
  <path d="M14 -34 Q12 -26 10 -22" stroke="#5e3313" stroke-width="4" fill="none" />
  <circle cx="23" cy="-36" r="1.3" fill="#222" />
  <rect x="-6" y="-26" width="12" height="5" rx="2" fill="#d8343f" />`;
}

// ---------- 人 ----------
export function person(rng) {
  const coat = pick(rng, COAT), skin = pick(rng, SKIN), hat = pick(rng, HAT);
  const tall = 0.9 + rng() * 0.25;
  return `<g transform="scale(${tall.toFixed(2)})">
  <rect x="-7" y="-20" width="5" height="20" rx="2" fill="#2b2b3a" /><rect x="2" y="-20" width="5" height="20" rx="2" fill="#2b2b3a" />
  <rect x="-11" y="-48" width="22" height="31" rx="8" fill="${coat}" />
  <rect x="-11" y="-30" width="22" height="3" fill="rgba(0,0,0,.18)" />
  <circle cx="0" cy="-56" r="9" fill="${skin}" />
  <path d="M-9 -58 Q-9 -70 0 -70 Q9 -70 9 -58Z" fill="${hat}" />
  <circle cx="0" cy="-71" r="3" fill="#fffaf0" />
  <rect x="-10" y="-50" width="20" height="5" rx="2.5" fill="${pick(rng, HAT)}" />
  </g>`;
}
export function elf() {
  return `
  <rect x="-6" y="-16" width="4" height="16" fill="#1f7046" /><rect x="2" y="-16" width="4" height="16" fill="#d8343f" />
  <rect x="-9" y="-38" width="18" height="24" rx="6" fill="#2f8f5b" />
  <circle cx="0" cy="-45" r="8" fill="#f6c9a8" />
  <path d="M-10 -47 L-15 -44 L-8 -43Z M10 -47 L15 -44 L8 -43Z" fill="#f6c9a8" />
  <path d="M-8 -49 Q0 -70 14 -64 Q4 -58 8 -49Z" fill="#d8343f" /><circle cx="14" cy="-64" r="2.5" fill="#fffaf0" />`;
}
export function cat() {
  return `
  <path d="M-8 0 Q-12 -14 -2 -16 Q10 -16 9 0Z" fill="#555" />
  <circle cx="0" cy="-20" r="7" fill="#555" />
  <path d="M-6 -24 L-6 -31 L-1 -26Z M6 -24 L6 -31 L1 -26Z" fill="#555" />
  <circle cx="-2.5" cy="-21" r="1.2" fill="#f4c04e" /><circle cx="2.5" cy="-21" r="1.2" fill="#f4c04e" />
  <path d="M8 -3 Q16 -6 14 -14" stroke="#555" stroke-width="3" fill="none" stroke-linecap="round" />`;
}

// ---------- 建筑与布景 ----------
// 6 种房子样式（墙面尺寸统一 210×160，门窗位置一致，方便门/窗帘做交互）
export const HOUSE = { w: 210, h: 160, door: { x: -26, w: 52, h: 82 }, windows: [{ x: -86, y: -132, w: 46, h: 46 }, { x: 40, y: -132, w: 46, h: 46 }] };
export const HOUSE_STYLES = [
  { wall: '#b5473a', tex: 'bricks', texOp: 0.2, roof: '#7a2a2b', pitch: 96, chimney: 'right', extra: 'lights', door: '#2f8f5b' },
  { wall: '#efe0c2', tex: 'planks', texOp: 0.25, roof: '#4a5d7a', pitch: 80, chimney: 'left', extra: 'icicles', door: '#d8343f' },
  { wall: '#f3ead8', tex: 'timber', texOp: 1, roof: '#6b3a1f', pitch: 120, chimney: 'none', extra: 'flowers', door: '#3f6fb5' },
  { wall: '#5d7ea8', tex: 'planks', texOp: 0.2, roof: '#1d5e3b', pitch: 130, chimney: 'right', extra: 'dormer', door: '#f4c04e' },
  { wall: '#e08a4a', tex: 'none', texOp: 0, roof: '#9e2a2b', pitch: 64, chimney: 'left', extra: 'porch', door: '#7a3f1d' },
  { wall: '#8e7ea8', tex: 'stones', texOp: 0.3, roof: '#2f6b4f', pitch: 96, chimney: 'left', extra: 'star', door: '#b23a6b' },
];
export function house(style) {
  const { w, h } = HOUSE, S = style, top = -h, peak = -h - S.pitch;
  const bulbs = (y0, amp) => [...Array(9)].map((_, i) => `<circle cx="${-w / 2 + 14 + i * 23}" cy="${y0 + Math.sin(i / 8 * Math.PI) * amp}" r="3" fill="${['#ff5a5a', '#ffd34d', '#5fd38d', '#5ab6ff'][i % 4]}" />`).join('');
  let tex = '';
  if (S.tex === 'timber') {
    tex = `<g stroke="#5e3313" stroke-width="7"><path d="M${-w / 2} ${top + 4} H${w / 2} M${-w / 2} ${-h / 2} H${w / 2} M${-w / 2 + 4} ${top} V0 M${w / 2 - 4} ${top} V0 M0 ${top} V${-h / 2} M${-w / 2} ${top} L${-w / 4} ${-h / 2} M${w / 2} ${top} L${w / 4} ${-h / 2}" /></g>`;
  } else if (S.tex !== 'none') {
    tex = `<rect x="${-w / 2}" y="${top}" width="${w}" height="${h}" fill="url(#${S.tex})" opacity="${S.texOp}" />`;
  }
  const chimneyX = S.chimney === 'right' ? w / 2 - 50 : -w / 2 + 26;
  const chimney = S.chimney === 'none' ? '' : `<rect x="${chimneyX}" y="${top - S.pitch * 0.85}" width="24" height="${S.pitch * 0.6}" fill="#5c2f15" />
    <rect x="${chimneyX - 4}" y="${top - S.pitch * 0.85 - 6}" width="32" height="10" rx="4" fill="#fffaf0" />`;
  let extra = '';
  if (S.extra === 'lights') extra = `<g stroke="#f4c04e" stroke-width="2" fill="none"><path d="M${-w / 2 + 6} ${top + 18} Q0 ${top + 34} ${w / 2 - 6} ${top + 18}" /></g>${bulbs(top + 22, 8)}`;
  if (S.extra === 'icicles') extra = [...Array(14)].map((_, i) => `<path d="M${-w / 2 - 10 + i * 17} ${top + 6} l5 ${10 + (i % 3) * 6} l5 ${-10 - (i % 3) * 6}Z" fill="#dff1ff" />`).join('');
  if (S.extra === 'flowers') extra = HOUSE.windows.map((wd) => `<rect x="${wd.x - 4}" y="${wd.y + wd.h + 4}" width="${wd.w + 8}" height="10" fill="#7a3f1d" /><circle cx="${wd.x + 8}" cy="${wd.y + wd.h + 2}" r="5" fill="#d8343f" /><circle cx="${wd.x + 23}" cy="${wd.y + wd.h + 1}" r="5" fill="#d8343f" /><circle cx="${wd.x + 38}" cy="${wd.y + wd.h + 2}" r="5" fill="#d8343f" />`).join('');
  if (S.extra === 'dormer') extra = `<circle cx="0" cy="${top - S.pitch * 0.45}" r="20" fill="#fffaf0" /><circle cx="0" cy="${top - S.pitch * 0.45}" r="15" fill="#ffd36b" /><path d="M0 ${top - S.pitch * 0.45 - 15} V${top - S.pitch * 0.45 + 15} M-15 ${top - S.pitch * 0.45} H15" stroke="#fffaf0" stroke-width="3" />`;
  if (S.extra === 'porch') extra = `<path d="M${HOUSE.door.x - 22} ${-HOUSE.door.h - 14} L${HOUSE.door.x + HOUSE.door.w + 22} ${-HOUSE.door.h - 14} L${HOUSE.door.x + HOUSE.door.w + 8} ${-HOUSE.door.h - 34} L${HOUSE.door.x - 8} ${-HOUSE.door.h - 34}Z" fill="${S.roof}" />
    <path d="M${HOUSE.door.x - 22} ${-HOUSE.door.h - 14} H${HOUSE.door.x + HOUSE.door.w + 22}" stroke="#fffaf0" stroke-width="5" stroke-linecap="round" />
    <rect x="${HOUSE.door.x - 18}" y="${-HOUSE.door.h - 14}" width="6" height="${HOUSE.door.h + 14}" fill="#fffaf0" /><rect x="${HOUSE.door.x + HOUSE.door.w + 12}" y="${-HOUSE.door.h - 14}" width="6" height="${HOUSE.door.h + 14}" fill="#fffaf0" />${bulbs(top + 14, 4)}`;
  if (S.extra === 'star') extra = `<path d="M0 ${peak - 22} l6 12 13 2-10 9 3 13-12-7-12 7 3-13-10-9 13-2z" fill="#f4c04e" stroke="#c98d1a" stroke-width="1.5" />${bulbs(top + 22, 8)}`;
  return `
  <rect x="${-w / 2}" y="${top}" width="${w}" height="${h}" fill="${S.wall}" />
  ${tex}
  ${chimney}
  <path d="M${-w / 2 - 18} ${top + 6} L0 ${peak} L${w / 2 + 18} ${top + 6}Z" fill="${S.roof}" />
  <path d="M${-w / 2 - 18} ${top + 6} L0 ${peak} L${w / 2 + 18} ${top + 6}" stroke="#fffaf0" stroke-width="9" fill="none" stroke-linejoin="round" />
  <path d="M${-w / 2 - 16} ${top + 4} Q${-w / 4} ${top + 16} 0 ${top + 4} Q${w / 4} ${top + 16} ${w / 2 + 16} ${top + 4}" stroke="#fffaf0" stroke-width="6" fill="none" />
  <rect x="${HOUSE.door.x - 6}" y="${-HOUSE.door.h - 6}" width="${HOUSE.door.w + 12}" height="${HOUSE.door.h + 6}" rx="6" fill="#3f200b" />
  ${HOUSE.windows.map((wd) => `<rect x="${wd.x - 4}" y="${wd.y - 4}" width="${wd.w + 8}" height="${wd.h + 8}" rx="4" fill="#fffaf0" />`).join('')}
  ${extra}`;
}
export function pine(rng, s = 1) {
  const g = pick(rng, ['#1f7046', '#1d5e3b', '#2f8f5b', '#174a35']);
  return `<g transform="scale(${s})">
  <rect x="-5" y="-14" width="10" height="14" fill="#5c2f15" />
  <path d="M0 -96 L28 -46 L-28 -46Z M0 -76 L36 -14 L-36 -14Z" fill="${g}" />
  <path d="M0 -96 L10 -78 L-10 -78Z M-36 -14 Q-20 -22 -8 -16 Q4 -24 18 -16 Q28 -22 36 -14Z" fill="#fffaf0" opacity=".9" /></g>`;
}
export function bigTree() {
  const lights = [...Array(28)].map((_, i) => {
    const row = Math.floor(i / 7), col = i % 7;
    const y = -60 - row * 70, half = 40 + (3 - row) * 34;
    const x = -half + (col + 0.5) * (2 * half / 7);
    return `<circle cx="${x.toFixed(0)}" cy="${(y + Math.sin(col) * 8).toFixed(0)}" r="5" fill="${['#ff5a5a', '#ffd34d', '#5ab6ff', '#ff8ad8'][i % 4]}" />`;
  }).join('');
  return `
  <rect x="-14" y="-30" width="28" height="30" fill="#5c2f15" />
  <path d="M0 -300 L70 -200 L-70 -200Z M0 -250 L100 -130 L-100 -130Z M0 -190 L140 -30 L-140 -30Z" fill="#1f7046" />
  <path d="M-130 -40 Q0 -80 130 -60 M-90 -130 Q0 -160 95 -140 M-60 -205 Q0 -225 62 -210" stroke="#f4c04e" stroke-width="5" fill="none" />
  ${lights}
  <path d="M0 -332 l9 18 20 2.5-15 13.5 4 20-18-10-18 10 4-20-15-13.5 20-2.5z" fill="#f4c04e" stroke="#c98d1a" stroke-width="2" />`;
}
export function stall(rng) {
  const c = pick(rng, ['#d8343f', '#2f8f5b', '#3f6fb5']);
  const goods = [...Array(8)].map((_, i) => `<circle cx="${-60 + i * 17}" cy="-64" r="7" fill="${pick(rng, ['#f4c04e', '#d8343f', '#fffaf0', '#7a4320', '#5fd38d', '#ff8ad8'])}" />`).join('');
  return `
  <rect x="-80" y="-130" width="8" height="130" fill="#5c2f15" /><rect x="72" y="-130" width="8" height="130" fill="#5c2f15" />
  <path d="M-92 -150 L92 -150 L80 -118 L-80 -118Z" fill="${c}" />
  ${[...Array(6)].map((_, i) => `<path d="M${-92 + i * 30.7 + 15} -150 L${-80 + i * 26.7 + 13} -118 L${-80 + i * 26.7 + 26} -118 L${-92 + i * 30.7 + 30} -150Z" fill="#fffaf0" />`).join('')}
  <path d="M-80 -118 ${[...Array(8)].map((_, i) => `Q${-70 + i * 20} -104 ${-60 + i * 20} -118`).join(' ')}" fill="${c}" />
  <rect x="-80" y="-56" width="160" height="56" fill="#8a4f22" />
  <rect x="-80" y="-56" width="160" height="8" fill="#5e3313" />
  ${goods}`;
}
export function snowman(rng) {
  return `
  <circle cx="0" cy="-22" r="22" fill="#fffaf0" /><circle cx="0" cy="-58" r="16" fill="#fffaf0" /><circle cx="0" cy="-84" r="12" fill="#fffaf0" />
  <circle cx="-4" cy="-87" r="1.8" fill="#222" /><circle cx="4" cy="-87" r="1.8" fill="#222" />
  <path d="M0 -83 L12 -81 L0 -79Z" fill="#e8733a" />
  <rect x="-12" y="-100" width="24" height="5" fill="#222" /><rect x="-8" y="-114" width="16" height="15" fill="#222" />
  <path d="M-14 -72 Q0 -66 14 -72 L12 -64 Q0 -60 -12 -64Z" fill="${pick(rng, ['#d8343f', '#2f8f5b', '#3f6fb5'])}" />
  <circle cx="0" cy="-60" r="2" fill="#222" /><circle cx="0" cy="-52" r="2" fill="#222" />
  <path d="M-15 -60 L-32 -72 M15 -60 L32 -74" stroke="#5c2f15" stroke-width="3" stroke-linecap="round" />`;
}
export function lamp() {
  return `
  <rect x="-3" y="-130" width="6" height="130" fill="#2b2b3a" />
  <rect x="-10" y="-150" width="20" height="22" rx="3" fill="#2b2b3a" />
  <rect x="-7" y="-147" width="14" height="16" rx="2" fill="#ffe08a" />
  <circle cx="0" cy="-139" r="24" fill="#ffe08a" opacity=".18" />
  <path d="M-3 -110 Q-24 -100 -14 -84 M3 -110 Q24 -100 14 -84" stroke="#2f8f5b" stroke-width="5" fill="none" />
  <circle cx="0" cy="-108" r="5" fill="#d8343f" />`;
}
export function fence(len = 120) {
  const n = Math.round(len / 20);
  return `<rect x="0" y="-26" width="${len}" height="5" fill="#8a4f22" /><rect x="0" y="-12" width="${len}" height="5" fill="#8a4f22" />
  ${[...Array(n + 1)].map((_, i) => `<rect x="${i * 20 - 3}" y="-36" width="6" height="36" rx="2" fill="#a0682f" /><rect x="${i * 20 - 4}" y="-38" width="8" height="5" rx="2.5" fill="#fffaf0" />`).join('')}`;
}
export function giftPile(rng) {
  return [[-26, 0, 30, 26], [6, 0, 28, 34], [-10, -26, 24, 20]].map(([x, y, w, h]) => {
    const c = pick(rng, ['#d8343f', '#2f8f5b', '#3f6fb5', '#f4c04e', '#7b4fa0']);
    return `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" fill="${c}" /><rect x="${x + w / 2 - 3}" y="${y - h}" width="6" height="${h}" fill="#fffaf0" />`;
  }).join('');
}
export function bench() {
  return `<rect x="-40" y="-30" width="80" height="7" rx="2" fill="#8a4f22" /><rect x="-40" y="-46" width="80" height="6" rx="2" fill="#8a4f22" />
  <rect x="-36" y="-30" width="5" height="30" fill="#2b2b3a" /><rect x="31" y="-30" width="5" height="30" fill="#2b2b3a" />
  <rect x="-40" y="-33" width="80" height="4" rx="2" fill="#fffaf0" />`;
}

// ---------- 可交互物件 ----------
// 推车（可拖动）
export function cart(rng) {
  const c = pick(rng, ['#d8343f', '#2f8f5b', '#3f6fb5', '#e0a630']);
  return `
  <rect x="-62" y="-62" width="124" height="44" rx="6" fill="${c}" />
  <rect x="-62" y="-62" width="124" height="10" rx="5" fill="rgba(255,255,255,.25)" />
  <rect x="-56" y="-86" width="30" height="26" fill="#f4c04e" /><rect x="-20" y="-94" width="34" height="34" fill="#2f8f5b" /><rect x="20" y="-82" width="30" height="22" fill="#fffaf0" />
  <path d="M-62 -40 L-90 -52" stroke="#5e3313" stroke-width="5" stroke-linecap="round" />
  <circle cx="-38" cy="-14" r="14" fill="#2b2b3a" /><circle cx="-38" cy="-14" r="5" fill="#aaa" />
  <circle cx="38" cy="-14" r="14" fill="#2b2b3a" /><circle cx="38" cy="-14" r="5" fill="#aaa" />`;
}
// 大礼物盒（点开）
export function giftBox(rng) {
  const c = pick(rng, ['#d8343f', '#2f8f5b', '#3f6fb5', '#7b4fa0']), r = pick(rng, ['#f4c04e', '#fffaf0']);
  return { box: `<rect x="-36" y="-62" width="72" height="62" fill="${c}" /><rect x="-5" y="-62" width="10" height="62" fill="${r}" />`,
    lid: `<rect x="-40" y="-76" width="80" height="16" rx="3" fill="${c}" /><rect x="-5" y="-76" width="10" height="16" fill="${r}" />
      <path d="M0 -76 Q-18 -96 -24 -84 Q-20 -76 0 -76Z M0 -76 Q18 -96 24 -84 Q20 -76 0 -76Z" fill="${r}" />` };
}
// 灌木（点一下分开）
export function bushHalf(side) {
  const s = side === 'L' ? -1 : 1;
  return `<g transform="scale(${s} 1)">
  <circle cx="14" cy="-26" r="26" fill="#1f7046" /><circle cx="36" cy="-20" r="20" fill="#174a35" /><circle cx="8" cy="-46" r="18" fill="#2f8f5b" />
  <path d="M-4 -60 Q10 -68 24 -58" stroke="#fffaf0" stroke-width="7" fill="none" stroke-linecap="round" />
  <circle cx="24" cy="-34" r="3.5" fill="#d8343f" /><circle cx="30" cy="-30" r="3.5" fill="#d8343f" /></g>`;
}

// 关着的普通门（不能开）
export function doorStatic(rng) {
  const { x, w, h } = HOUSE.door;
  const c = pick(rng, ['#2f8f5b', '#d8343f', '#3f6fb5', '#7a3f1d']);
  return `<rect x="${x}" y="${-h}" width="${w}" height="${h}" rx="4" fill="${c}" />
  <rect x="${x + 7}" y="${-h + 8}" width="${w - 14}" height="${h / 2 - 12}" rx="3" fill="rgba(0,0,0,.15)" />
  <rect x="${x + 7}" y="${-h / 2 + 4}" width="${w - 14}" height="${h / 2 - 12}" rx="3" fill="rgba(0,0,0,.15)" />
  <circle cx="${x + w - 9}" cy="${-h / 2}" r="3" fill="#f4c04e" />`;
}
// 汽车（点一下开走）
export function car(rng) {
  const c = pick(rng, ['#d8343f', '#3f6fb5', '#2f8f5b', '#e0a630']);
  return `
  <path d="M-80 -22 L-80 -46 Q-78 -54 -66 -56 L-46 -58 L-30 -84 Q-26 -90 -16 -90 L34 -90 Q44 -90 50 -82 L66 -58 L78 -54 Q86 -50 86 -40 L86 -22Z" fill="${c}" />
  <path d="M-24 -80 L-12 -60 L14 -60 L14 -82 L-16 -82Z M22 -82 L22 -60 L56 -60 L44 -80Z" fill="#cfe6ff" />
  <rect x="-80" y="-34" width="166" height="6" fill="rgba(0,0,0,.18)" />
  <rect x="80" y="-50" width="8" height="8" rx="2" fill="#ffe08a" />
  <rect x="-20" y="-104" width="40" height="14" rx="3" fill="#1f7046" />
  <path d="M-24 -96 L28 -96" stroke="#5e3313" stroke-width="3" />
  <circle cx="-48" cy="-20" r="16" fill="#2b2b3a" /><circle cx="-48" cy="-20" r="6" fill="#bbb" />
  <circle cx="52" cy="-20" r="16" fill="#2b2b3a" /><circle cx="52" cy="-20" r="6" fill="#bbb" />`;
}
// 一摞木箱（用手拖开）
export function crates() {
  const box = (x, y, s) => `<g transform="translate(${x} ${y})"><rect x="${-s / 2}" y="${-s}" width="${s}" height="${s}" fill="#b8833f" stroke="#7a4a22" stroke-width="3" />
    <path d="M${-s / 2} ${-s} L${s / 2} 0 M${s / 2} ${-s} L${-s / 2} 0" stroke="#7a4a22" stroke-width="3" />
    <rect x="${-s / 2}" y="${-s - 3}" width="${s}" height="6" fill="#fffaf0" opacity=".85" /></g>`;
  return box(-30, 0, 56) + box(28, 0, 52) + box(-2, -54, 50);
}
// 门廊上挂的铃铛（点一下摇响）
export function bellArt() {
  return `<path d="M0 -22 L0 -8" stroke="#5e3313" stroke-width="2" />
  <path d="M0 -6 C-9 -6 -12 1 -12 9 V15 L-16 20 H16 L12 15 V9 C12 1 9 -6 0 -6Z" fill="#f4c04e" stroke="#c98d1a" stroke-width="1.6" />
  <circle cx="0" cy="22" r="3.5" fill="#c98d1a" />
  <path d="M0 -8 Q-9 -16 -11 -10 Q-9 -6 0 -7Z M0 -8 Q9 -16 11 -10 Q9 -6 0 -7Z" fill="#d8343f" />`;
}

// 天上飞的驯鹿：只有一个小剪影（单色，飞奔姿势，头朝右）
export function reindeerSilhouette(color = '#0f2238') {
  return `<g fill="${color}" stroke="${color}">
  <ellipse cx="0" cy="-22" rx="20" ry="8" stroke="none" />
  <g stroke-width="4" stroke-linecap="round" fill="none"><path d="M-14 -18 L-28 -10 M-9 -17 L-22 -6 M12 -18 L24 -8 M16 -19 L30 -14" /></g>
  <path d="M12 -26 L22 -40 L29 -35 L18 -20Z" stroke="none" />
  <ellipse cx="29" cy="-40" rx="7" ry="5" stroke="none" />
  <g stroke-width="2.4" stroke-linecap="round" fill="none"><path d="M25 -45 Q23 -54 17 -58 M21 -52 Q16 -52 13 -49 M30 -45 Q33 -55 39 -58 M34 -52 Q38 -53 41 -50" /></g>
  <path d="M-19 -25 L-26 -30" stroke-width="3" stroke-linecap="round" />
  </g>`;
}
// 干扰：飞鸟剪影
export function birdSilhouette(color = '#0f2238') {
  return `<path d="M-14 -6 Q-7 -14 0 -6 Q7 -14 14 -6" stroke="${color}" stroke-width="3" fill="none" stroke-linecap="round" />`;
}
