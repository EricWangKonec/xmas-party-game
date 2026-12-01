// 驯鹿关场景生成
// - 小镇布局固定（所有队一样）
// - 24 个可交互的躲藏点：门×6（每栋房子的门都能开）、窗帘×1、铃铛×2（敲响后房子后面的驯鹿跑出来）、
//   汽车×2（左右拖开）、木箱×2（拖开）、树林×2（扒开）、礼物×4（打开）、雪人×3（推倒）、
//   天上×2（飞着的驯鹿小剪影，直接点）
// - 每队随机 3~5 头驯鹿、随机藏在其中几个点（由队伍码决定，同队一样 → 方便组内交流）
// 输出 items：按地面 y 从远到近排序的绘制列表
import * as A from './art.js';

export const W = 1800, H = 1250;

function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffle(rng, arr) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const HOUSE_Y = 430;
const HOUSE_X = [160, 456, 752, 1048, 1344, 1640];

// 24 个躲藏点（坐标是地面位置）
const SPOTS = [
  ...[0, 1, 2, 3, 4, 5].map((house) => ({ kind: 'door', house })),
  { kind: 'window', house: 5, win: 0 },
  { kind: 'bell', house: 1 },
  { kind: 'bell', house: 4 },
  { kind: 'car', x: 300, y: 940 },
  { kind: 'car', x: 1000, y: 945 },
  { kind: 'crate', x: 430, y: 812 },
  { kind: 'crate', x: 1395, y: 826 },
  { kind: 'forest', x: 470, y: 1165 },
  { kind: 'forest', x: 1270, y: 1175 },
  { kind: 'gift', x: 760, y: 818 },
  { kind: 'gift', x: 1035, y: 795 },
  { kind: 'gift', x: 210, y: 1075 },
  { kind: 'gift', x: 1460, y: 1110 },
  { kind: 'snowman', x: 1080, y: 640 },
  { kind: 'snowman', x: 1700, y: 905 },
  { kind: 'snowman', x: 560, y: 1010 },
  { kind: 'sky', x: 1532, y: 112, s: 0.62, flip: false }, // 挡在月亮前面
  { kind: 'sky', x: 470, y: 150, s: 0.5, flip: true },
];

export function buildScene(seed) {
  const deco = mulberry32(hashStr('xmas-village-v2')); // 布景：所有队一样
  const rng = mulberry32(hashStr(`${seed}-reindeer`)); // 驯鹿：按队伍
  const items = [];
  const stat = (y, html) => items.push({ type: 'static', y, html });

  // ---------- 本队的驯鹿：3~5 头，随机分到躲藏点 ----------
  const count = 3 + Math.floor(rng() * 3);
  const hideAt = shuffle(rng, SPOTS.map((_, i) => i)).slice(0, count);
  const rudolph = hideAt[Math.floor(rng() * count)];
  const deerOf = (si) => (hideAt.includes(si) ? { id: `r${si}`, rudolph: si === rudolph } : null);
  const OCC = ['cat', 'elf', 'gift', 'empty'];

  // ---------- 第一排：房子 ----------
  HOUSE_X.forEach((x, h) => {
    stat(HOUSE_Y, A.at(x, HOUSE_Y, 1, false, A.house(A.HOUSE_STYLES[h])));
    A.HOUSE.windows.forEach((wd, wi) => {
      const isSpot = SPOTS.some((s) => s.kind === 'window' && s.house === h && s.win === wi);
      if (!isSpot) stat(HOUSE_Y + 0.3, `<rect x="${x + wd.x}" y="${HOUSE_Y + wd.y}" width="${wd.w}" height="${wd.h}" fill="#ffd36b" /><path d="M${x + wd.x + wd.w / 2} ${HOUSE_Y + wd.y} v${wd.h} M${x + wd.x} ${HOUSE_Y + wd.y + wd.h / 2} h${wd.w}" stroke="#fffaf0" stroke-width="4" />`);
    });
    if (h < 5) stat(HOUSE_Y + 2, A.at(x + 148, HOUSE_Y + 8, 0.9, false, A.lamp()));
  });

  // 天上的飞鸟（干扰）
  [[260, 70], [300, 92], [820, 60], [1180, 130], [1210, 110], [1700, 180]].forEach(([x, y]) => stat(1, A.at(x, y, 0.8, false, A.birdSilhouette())));

  // ---------- 第二排：集市 + 大圣诞树 ----------
  [230, 540, 1270, 1580].forEach((x) => stat(700, A.at(x, 700, 1, false, A.stall(deco))));
  stat(770, A.at(905, 770, 1, false, A.bigTree()));
  stat(745, A.at(385, 750, 0.9, false, A.bench()));
  for (let i = 0; i < 36; i++) {
    const x = 60 + deco() * 1680, y = 560 + deco() * 250;
    if (Math.abs(x - 905) < 150 && y < 790) continue;
    stat(y, A.at(x, y, 0.95, deco() < 0.5, A.person(deco)));
  }
  // 干扰物：小狗、木马（长得像四条腿的动物，但不是驯鹿）
  for (let i = 0; i < 10; i++) { const x = 80 + deco() * 1640, y = 590 + deco() * 580; stat(y, A.at(x, y, 1, deco() < 0.5, A.dog(deco))); }
  [[1240, 712], [1300, 722], [640, 1075]].forEach(([x, y]) => stat(y, A.at(x, y, 1, deco() < 0.5, A.rockingHorse(deco))));

  // ---------- 第三排：马路、溜冰的人、栅栏 ----------
  stat(870, `<rect x="0" y="880" width="1250" height="80" fill="#c9d3de" /><path d="M20 920 H1230" stroke="#fffaf0" stroke-width="5" stroke-dasharray="40 30" />`);
  for (let i = 0; i < 7; i++) { const x = 1330 + deco() * 360, y = 935 + deco() * 70; stat(y, A.at(x, y, 0.9, deco() < 0.5, A.person(deco))); }
  stat(1000, A.at(1640, 1000, 1, false, A.fence(150)));

  // ---------- 第四排：森林边 ----------
  for (let i = 0; i < 16; i++) {
    const x = 40 + i * 115 + deco() * 40, y = 1190 + deco() * 45;
    if (SPOTS.some((s) => s.kind === 'forest' && Math.abs(s.x - x) < 120)) continue; // 给可扒开的树林留位置
    stat(y, A.at(x, y, 0.9 + deco() * 0.5, false, A.pine(deco)));
  }
  for (let i = 0; i < 6; i++) { const x = 100 + deco() * 1600, y = 1010 + deco() * 60; stat(y, A.at(x, y, 0.85, deco() < 0.5, A.person(deco))); }
  [[150, 1060], [900, 1090], [1600, 1080]].forEach(([x, y]) => stat(y, A.at(x, y, 1, false, A.bushHalf('L') + A.bushHalf('R'))));

  // ---------- 12 个可交互躲藏点 ----------
  SPOTS.forEach((s, si) => {
    const deer = deerOf(si);
    if (s.kind === 'door') {
      items.push({ type: 'door', y: HOUSE_Y + 0.6, si, x: HOUSE_X[s.house], ground: HOUSE_Y, color: A.HOUSE_STYLES[s.house].door, wreath: s.house % 2 === 0, deer, occ: deer ? null : OCC[Math.floor(rng() * OCC.length)] });
    } else if (s.kind === 'window') {
      const wd = A.HOUSE.windows[s.win], x = HOUSE_X[s.house];
      items.push({ type: 'window', y: HOUSE_Y + 0.5, si, x: x + wd.x, top: HOUSE_Y + wd.y, w: wd.w, h: wd.h, deer, occ: deer ? null : ['cat', 'candle', 'plant'][Math.floor(rng() * 3)] });
    } else if (s.kind === 'bell') {
      const x = HOUSE_X[s.house];
      items.push({ type: 'bell', y: HOUSE_Y + 0.7, si, x: x + 44, top: HOUSE_Y - 116 });
      // 驯鹿躲在房子后面：敲铃后从房子侧面跑出来，停在两栋房子之间
      if (deer) items.push({ type: 'deer', y: HOUSE_Y + 12, x: x + 124, s: 0.9, flip: false, deer, hidden: true, runFrom: -70, spot: si });
    } else if (s.kind === 'car') {
      // 抬高一点、缩小一点，整只藏在车身后面（不然车底下会露出腿）
      if (deer) items.push({ type: 'deer', y: s.y - 1, dy: -22, x: s.x + 6, s: 0.85, flip: rng() < 0.5, deer, spot: si });
      items.push({ type: 'car', y: s.y, si, x: s.x, ground: s.y, html: A.car(deco) });
    } else if (s.kind === 'crate') {
      if (deer) items.push({ type: 'deer', y: s.y - 1, dy: -6, x: s.x, s: 0.9, flip: rng() < 0.5, deer, spot: si });
      items.push({ type: 'crate', y: s.y, si, x: s.x, ground: s.y, html: A.crates() });
    } else if (s.kind === 'forest') {
      if (deer) items.push({ type: 'deer', y: s.y - 1, dy: -6, x: s.x, s: 0.95, flip: rng() < 0.5, deer, spot: si });
      items.push({ type: 'forest', y: s.y, si, x: s.x, ground: s.y, trees: [-46, 0, 46].map((dx, k) => ({ dx, s: 1.25 - (k === 1 ? 0 : 0.15), html: A.pine(deco) })) });
    } else if (s.kind === 'snowman') {
      // 小驯鹿蹲在雪人最下面那个大雪球后面
      if (deer) items.push({ type: 'deer', y: s.y - 1, dy: -4, x: s.x - 4, s: 0.6, flip: rng() < 0.5, deer, spot: si });
      items.push({ type: 'snowman', y: s.y, si, x: s.x, ground: s.y, html: A.snowman(deco) });
    } else if (s.kind === 'sky') {
      if (deer) items.push({ type: 'deer', y: s.y, x: s.x, s: s.s, flip: s.flip, deer, spot: si, silhouette: true });
      else stat(s.y, A.at(s.x, s.y - 20, 0.9, false, A.birdSilhouette()) + A.at(s.x + 26, s.y - 34, 0.7, false, A.birdSilhouette()));
    } else if (s.kind === 'gift') {
      if (deer) items.push({ type: 'deer', y: s.y - 1, dy: -8, x: s.x, s: 0.8, flip: rng() < 0.5, deer, spot: si });
      items.push({ type: 'gift', y: s.y, si, x: s.x, ground: s.y, ...A.giftBox(deco) });
    }
  });

  items.sort((a, b) => a.y - b.y);
  const reindeer = hideAt.map((si) => deerOf(si));
  return { items, reindeer };
}
