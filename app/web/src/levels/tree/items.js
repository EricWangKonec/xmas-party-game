// 圣诞树关的道具（全部原创 SVG，viewBox 64×64，中心在 32,32）
// good = 适合挂在圣诞树上；不适合的那些选中会扣分，最后也会被挂到树上（搞笑）

const bauble = (c, band) => `
  <rect x="27" y="6" width="10" height="8" rx="2" fill="#c98d1a" /><path d="M32 6 Q32 1 36 2" stroke="#c98d1a" stroke-width="2" fill="none" />
  <circle cx="32" cy="36" r="22" fill="${c}" />
  <path d="M10.5 34 Q32 44 53.5 34" stroke="${band}" stroke-width="5" fill="none" />
  <circle cx="24" cy="27" r="6" fill="#fff" opacity=".45" />`;

export const ITEMS = {
  // ---------- 适合 ----------
  redBall: { good: true, svg: bauble('#d8343f', '#f4c04e') },
  goldBall: { good: true, svg: bauble('#f4c04e', '#d8343f') },
  blueBall: { good: true, svg: bauble('#3f6fb5', '#fffaf0') },
  star: { good: true, svg: `<polygon points="32,4 39.5,23.6 60,24.8 44,38 49.4,58 32,46.6 14.6,58 20,38 4,24.8 24.5,23.6" fill="#f4c04e" stroke="#c98d1a" stroke-width="2.4" stroke-linejoin="round" /><path d="M27 24 L31 14" stroke="#fff6d6" stroke-width="3" stroke-linecap="round" opacity=".8" />` },
  bell: { good: true, svg: `<circle cx="32" cy="52" r="5" fill="#c98d1a" /><path d="M32 13 C22 13 18 21 18 31 V40 L12 48 H52 L46 40 V31 C46 21 42 13 32 13Z" fill="#f4c04e" stroke="#c98d1a" stroke-width="2" /><path d="M32 11 Q22 2 19 9 Q20 14 32 12Z M32 11 Q42 2 45 9 Q44 14 32 12Z" fill="#d8343f" /><circle cx="32" cy="11.5" r="3" fill="#9e1d2a" />` },
  cane: { good: true, svg: `<path d="M40 58 V24 a9.5 9.5 0 0 0 -19 0" stroke="#fffaf0" stroke-width="9" fill="none" stroke-linecap="round" /><path d="M40 58 V24 a9.5 9.5 0 0 0 -19 0" stroke="#d8343f" stroke-width="9" fill="none" stroke-dasharray="4.5 5" />` },
  ginger: { good: true, svg: `<circle cx="32" cy="14" r="10" fill="#b8733a" /><path d="M23 24 H41 Q53 24 55 30 Q56 36 49 36 H43 V41 L50 54 Q52 60 46 61 Q42 61 40 57 L32 47 L24 57 Q22 61 18 61 Q12 60 14 54 L21 41 V36 H15 Q8 36 9 30 Q11 24 23 24Z" fill="#b8733a" /><circle cx="28.5" cy="12" r="1.8" fill="#3b2414" /><circle cx="35.5" cy="12" r="1.8" fill="#3b2414" /><path d="M28 18 Q32 21 36 18" stroke="#fffaf0" stroke-width="1.8" fill="none" /><circle cx="32" cy="30" r="2.2" fill="#d8343f" /><circle cx="32" cy="37" r="2.2" fill="#2f8f5b" />` },
  snowflake: { good: true, svg: `<g stroke="#7cc4ff" stroke-width="4" stroke-linecap="round" fill="none">${[0, 60, 120].map((a) => `<g transform="rotate(${a} 32 32)"><path d="M32 6 V58 M32 14 L25 8 M32 14 L39 8 M32 50 L25 56 M32 50 L39 56" /></g>`).join('')}</g><circle cx="32" cy="32" r="4" fill="#dff1ff" />` },
  bow: { good: true, svg: `<path d="M32 30 Q12 10 8 24 Q6 36 32 32Z M32 30 Q52 10 56 24 Q58 36 32 32Z" fill="#d8343f" stroke="#9e1d2a" stroke-width="2" /><path d="M30 33 L22 56 L28 52 L31 58 M34 33 L42 56 L36 52 L33 58" fill="#d8343f" stroke="#9e1d2a" stroke-width="2" stroke-linejoin="round" /><circle cx="32" cy="31" r="5" fill="#9e1d2a" />` },
  pinecone: { good: true, svg: `<ellipse cx="32" cy="36" rx="15" ry="22" fill="#8a5528" />${[0, 1, 2, 3, 4].map((r) => `<path d="M${19 + r} ${22 + r * 7} Q32 ${28 + r * 7} ${45 - r} ${22 + r * 7}" stroke="#5e3313" stroke-width="2.4" fill="none" />`).join('')}<path d="M26 12 Q32 4 38 12 Q32 16 26 12Z" fill="#2f8f5b" />` },

  // ---------- 不适合 ----------
  shoe: { good: false, svg: `<path d="M6 40 Q6 28 16 26 L28 24 Q34 30 42 32 L54 36 Q60 38 60 46 V50 H6Z" fill="#3f6fb5" /><path d="M6 50 H60 V54 Q60 56 58 56 H8 Q6 56 6 54Z" fill="#fffaf0" /><path d="M24 28 L30 34 M28 26 L34 32" stroke="#fffaf0" stroke-width="2.4" stroke-linecap="round" />` },
  fish: { good: false, svg: `<path d="M8 32 Q24 14 44 26 L58 16 L54 32 L58 48 L44 38 Q24 50 8 32Z" fill="#9fb4c8" stroke="#6b8299" stroke-width="2" /><circle cx="18" cy="29" r="3" fill="#222" /><path d="M28 24 Q30 32 28 40 M34 25 Q36 32 34 39" stroke="#6b8299" stroke-width="1.6" fill="none" />` },
  banana: { good: false, svg: `<path d="M10 20 Q12 50 40 54 Q54 54 58 46 Q40 48 28 38 Q18 28 16 18Z" fill="#ffd23f" stroke="#c9a215" stroke-width="2" /><path d="M10 20 L14 14 L17 18" fill="#5e3313" /><path d="M54 48 L60 46" stroke="#5e3313" stroke-width="3" stroke-linecap="round" />` },
  toilet: { good: false, svg: `<rect x="10" y="16" width="36" height="36" rx="4" fill="#fffaf0" stroke="#d6dbe2" stroke-width="2" /><ellipse cx="46" cy="34" rx="8" ry="18" fill="#e9eef4" /><ellipse cx="46" cy="34" rx="3" ry="7" fill="#c9d0d9" /><path d="M10 50 H40 V58 H10Z" fill="#fffaf0" stroke="#d6dbe2" stroke-width="2" />` },
  broccoli: { good: false, svg: `<path d="M28 34 L26 58 H38 L36 34Z" fill="#8fc46a" /><circle cx="20" cy="26" r="12" fill="#3f8a3a" /><circle cx="34" cy="18" r="13" fill="#2f7a2f" /><circle cx="46" cy="28" r="11" fill="#3f8a3a" /><circle cx="32" cy="30" r="10" fill="#4a9a44" />` },
  clock: { good: false, svg: `<circle cx="18" cy="12" r="7" fill="#d8343f" /><circle cx="46" cy="12" r="7" fill="#d8343f" /><circle cx="32" cy="36" r="22" fill="#d8343f" /><circle cx="32" cy="36" r="17" fill="#fffaf0" /><path d="M32 36 V24 M32 36 L41 41" stroke="#222" stroke-width="3" stroke-linecap="round" /><path d="M16 56 L20 50 M48 56 L44 50" stroke="#222" stroke-width="3" stroke-linecap="round" />` },
  wrench: { good: false, svg: `<path d="M20 8 Q8 10 8 22 Q8 28 12 30 L18 24 L24 28 L22 36 Q30 40 36 32 L54 54 Q58 58 54 60 Q50 62 48 58 L30 38 Q20 40 14 34" fill="#9aa7b4" stroke="#6b7686" stroke-width="2" stroke-linejoin="round" />` },
  umbrella: { good: false, svg: `<path d="M6 32 Q8 8 32 8 Q56 8 58 32 Q50 26 45 32 Q39 26 32 32 Q25 26 19 32 Q14 26 6 32Z" fill="#7b4fa0" /><path d="M32 32 V52 Q32 58 26 58 Q22 58 22 54" stroke="#2b2b3a" stroke-width="3.4" fill="none" stroke-linecap="round" />` },
};

export const ITEM_IDS = Object.keys(ITEMS);
export const GOOD_IDS = ITEM_IDS.filter((k) => ITEMS[k].good);
export const BAD_IDS = ITEM_IDS.filter((k) => !ITEMS[k].good);
export const svgDoc = (id) => `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64">${ITEMS[id].svg}</svg>`;

export function loadItemImages() {
  return Promise.all(ITEM_IDS.map((id) => new Promise((resolve) => {
    const it = ITEMS[id];
    if (it.img) return resolve();
    const img = new Image();
    img.onload = () => { it.img = img; resolve(); };
    img.onerror = () => resolve();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgDoc(id))}`;
  })));
}
