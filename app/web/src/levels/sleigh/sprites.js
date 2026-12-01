// 雪橇赛的精灵图（全部原创 SVG，运行时转成图片画到 canvas 上）
// w/h：精灵在赛道世界里的相对大小（玩家雪橇 w=80 为基准，和 javascript-racer 的约定一致）

const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

// 从后面看的「两头驯鹿 + 雪橇」：color = 雪橇车身颜色
function sleigh(color, trim = '#f4c04e', sack = true) {
  const deer = (x) => `
    <g transform="translate(${x} 0)">
      <g stroke="#5e3313" stroke-width="3.4" stroke-linecap="round"><path d="M-8 38 L-9 50 M8 38 L9 50" /></g>
      <ellipse cx="0" cy="30" rx="11" ry="12" fill="#a86b3c" />
      <ellipse cx="0" cy="34" rx="5" ry="6" fill="#d9a77a" />
      <circle cx="0" cy="22" r="3" fill="#fffaf0" />
      <ellipse cx="0" cy="12" rx="7" ry="6" fill="#8a5528" />
      <ellipse cx="-7" cy="10" rx="4" ry="2" fill="#8a5528" transform="rotate(-25 -7 10)" />
      <ellipse cx="7" cy="10" rx="4" ry="2" fill="#8a5528" transform="rotate(25 7 10)" />
      <g stroke="#7a4a22" stroke-width="2.2" stroke-linecap="round" fill="none">
        <path d="M-3 7 Q-6 -2 -12 -5 M-6 1 Q-10 1 -12 3" /><path d="M3 7 Q6 -2 12 -5 M6 1 Q10 1 12 3" />
      </g>
    </g>`;
  return svg(120, 110, `
    ${deer(40)}${deer(80)}
    <path d="M40 36 L52 66 M80 36 L68 66" stroke="#5e3313" stroke-width="2" />
    <path d="M36 24 H84" stroke="#d8343f" stroke-width="3" />
    ${sack ? '<path d="M44 62 Q46 44 60 44 Q74 44 76 62Z" fill="#a0682f" /><rect x="52" y="48" width="9" height="8" fill="#2f8f5b" /><rect x="62" y="50" width="8" height="7" fill="#5ab6ff" />' : ''}
    <path d="M18 64 Q18 58 26 58 H94 Q102 58 102 64 V90 Q102 98 94 98 H26 Q18 98 18 90Z" fill="${color}" />
    <path d="M18 70 H102" stroke="${trim}" stroke-width="4" />
    <path d="M26 98 V104 M94 98 V104" stroke="${trim}" stroke-width="4" />
    <path d="M10 104 H110" stroke="${trim}" stroke-width="5" stroke-linecap="round" />
    <path d="M10 104 Q4 104 4 98" stroke="${trim}" stroke-width="5" fill="none" stroke-linecap="round" />
    <path d="M110 104 Q116 104 116 98" stroke="${trim}" stroke-width="5" fill="none" stroke-linecap="round" />
  `);
}

const pine = (g) => svg(100, 150, `
  <rect x="44" y="128" width="12" height="22" fill="#5c2f15" />
  <path d="M50 0 L80 50 H20Z M50 30 L90 92 H10Z M50 66 L100 132 H0Z" fill="${g}" />
  <path d="M50 0 L60 18 H40Z M0 132 Q20 122 34 130 Q50 120 66 130 Q82 122 100 132Z M10 92 Q30 84 50 92 Q70 84 90 92Z" fill="#fffaf0" opacity=".92" />`);

export const SPRITES = {
  PLAYER: { w: 80, h: 73, svg: sleigh('#d8343f') },
  CARS: [
    { w: 80, h: 73, svg: sleigh('#2f8f5b') },
    { w: 80, h: 73, svg: sleigh('#3f6fb5', '#fffaf0') },
    { w: 80, h: 73, svg: sleigh('#7b4fa0') },
    { w: 80, h: 73, svg: sleigh('#e0a630', '#d8343f') },
    { w: 80, h: 73, svg: sleigh('#b23a6b', '#fffaf0') },
  ],
  PINE: { w: 230, h: 345, svg: pine('#1f7046') },
  PINE2: { w: 200, h: 300, svg: pine('#174a35') },
  SNOWMAN: { w: 150, h: 220, svg: svg(100, 150, `
    <circle cx="50" cy="118" r="32" fill="#fffaf0" /><circle cx="50" cy="66" r="24" fill="#fffaf0" /><circle cx="50" cy="28" r="18" fill="#fffaf0" />
    <circle cx="44" cy="25" r="2.5" fill="#222" /><circle cx="56" cy="25" r="2.5" fill="#222" /><path d="M50 30 L66 33 L50 35Z" fill="#e8733a" />
    <rect x="34" y="6" width="32" height="6" fill="#222" /><rect x="39" y="-14" width="22" height="22" fill="#222" />
    <path d="M30 46 Q50 54 70 46 L68 56 Q50 62 32 56Z" fill="#d8343f" />
    <path d="M28 66 L4 50 M72 66 L96 48" stroke="#5c2f15" stroke-width="4" stroke-linecap="round" />`) },
  LAMP: { w: 70, h: 330, svg: svg(40, 190, `
    <rect x="17" y="30" width="6" height="160" fill="#2b2b3a" /><rect x="8" y="4" width="24" height="28" rx="4" fill="#2b2b3a" />
    <rect x="12" y="8" width="16" height="20" rx="3" fill="#ffe08a" /><circle cx="20" cy="18" r="18" fill="#ffe08a" opacity=".25" />
    <path d="M17 60 Q2 70 8 84 M23 60 Q38 70 32 84" stroke="#2f8f5b" stroke-width="5" fill="none" /><circle cx="20" cy="58" r="5" fill="#d8343f" />`) },
  CANE: { w: 70, h: 240, svg: svg(50, 170, `
    <path d="M36 170 V32 a14 14 0 0 0 -28 0" stroke="#fffaf0" stroke-width="12" fill="none" stroke-linecap="round" />
    <path d="M36 170 V32 a14 14 0 0 0 -28 0" stroke="#d8343f" stroke-width="12" fill="none" stroke-dasharray="10 10" />`) },
  HOUSE: { w: 420, h: 360, svg: svg(210, 180, `
    <rect x="20" y="70" width="170" height="110" fill="#b5473a" />
    <path d="M6 76 L105 6 L204 76Z" fill="#7a2a2b" /><path d="M6 76 L105 6 L204 76" stroke="#fffaf0" stroke-width="8" fill="none" stroke-linejoin="round" />
    <rect x="40" y="92" width="36" height="34" fill="#ffd36b" /><rect x="134" y="92" width="36" height="34" fill="#ffd36b" />
    <rect x="88" y="118" width="34" height="62" fill="#2f8f5b" /><circle cx="105" cy="100" r="9" fill="none" stroke="#1f7046" stroke-width="5" />`) },
  // 赛道上的东西
  GIFT: { w: 90, h: 90, svg: svg(60, 60, `
    <circle cx="30" cy="34" r="28" fill="#ffe08a" opacity=".35" />
    <rect x="10" y="22" width="40" height="34" fill="#d8343f" /><rect x="6" y="16" width="48" height="10" fill="#e8545e" />
    <rect x="26" y="16" width="8" height="40" fill="#f4c04e" />
    <path d="M30 16 Q18 2 14 10 Q16 16 30 16Z M30 16 Q42 2 46 10 Q44 16 30 16Z" fill="#f4c04e" />`) },
  SNOWPILE: { w: 140, h: 70, svg: svg(100, 50, `
    <ellipse cx="50" cy="40" rx="48" ry="12" fill="#c9d8ea" />
    <circle cx="30" cy="30" r="16" fill="#fffaf0" /><circle cx="56" cy="24" r="20" fill="#ffffff" /><circle cx="76" cy="32" r="13" fill="#f2f7fc" />
    <circle cx="58" cy="20" r="5" fill="#dfe9f5" />`) },
  FINISH: { w: 1400, h: 560, svg: svg(500, 200, `
    <rect x="6" y="40" width="22" height="160" fill="#fffaf0" /><rect x="472" y="40" width="22" height="160" fill="#fffaf0" />
    <g fill="#d8343f"><rect x="6" y="60" width="22" height="16" /><rect x="6" y="100" width="22" height="16" /><rect x="6" y="140" width="22" height="16" />
    <rect x="472" y="60" width="22" height="16" /><rect x="472" y="100" width="22" height="16" /><rect x="472" y="140" width="22" height="16" /></g>
    <rect x="0" y="10" width="500" height="44" rx="8" fill="#1f7046" />
    ${[...Array(20)].map((_, i) => `<rect x="${10 + i * 24}" y="16" width="12" height="12" fill="${i % 2 ? '#fffaf0' : '#222'}" /><rect x="${22 + i * 24}" y="28" width="12" height="12" fill="${i % 2 ? '#fffaf0' : '#222'}" />`).join('')}
    ${[...Array(12)].map((_, i) => `<circle cx="${20 + i * 42}" cy="50" r="5" fill="${['#ff5a5a', '#ffd34d', '#5ab6ff'][i % 3]}" />`).join('')}`) },
};

// 把 SVG 字符串转成 <img>，全部加载完再开跑
export function loadSprites() {
  const all = [SPRITES.PLAYER, ...SPRITES.CARS, SPRITES.PINE, SPRITES.PINE2, SPRITES.SNOWMAN, SPRITES.LAMP, SPRITES.CANE, SPRITES.HOUSE, SPRITES.GIFT, SPRITES.SNOWPILE, SPRITES.FINISH];
  return Promise.all(all.map((s) => new Promise((resolve) => {
    if (s.img) return resolve();
    const img = new Image();
    img.onload = () => { s.img = img; resolve(); };
    img.onerror = () => resolve();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.svg)}`;
  })));
}
