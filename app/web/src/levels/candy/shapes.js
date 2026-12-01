// 5 种糖果的平面图（画在 200×200 的透明画布上），用来生成「特定角度才能拼出的」方块图案
// 颜色对比要强、形状要胖：采样成 20~26 格的网格后依然认得出来
export const CANDIES = [
  { id: 'lollipop', art: 'lollipop' },
  { id: 'chocolate', art: 'chocolate' },
  { id: 'candycane', art: 'candy' },
  { id: 'gummy', art: 'gummy' },
  { id: 'hardcandy', art: 'hardcandy' },
];

const DRAW = {
  // 棒棒糖：红白风车纹圆盘 + 白色小棍
  lollipop(c) {
    c.fillStyle = '#f2e6d0'; c.fillRect(92, 112, 16, 82);
    const cx = 100, cy = 70, r = 64;
    for (let i = 0; i < 10; i++) {
      c.beginPath(); c.moveTo(cx, cy);
      c.arc(cx, cy, r, (i / 10) * Math.PI * 2, ((i + 1) / 10) * Math.PI * 2);
      c.closePath(); c.fillStyle = i % 2 ? '#ffffff' : '#e8344a'; c.fill();
    }
    c.beginPath(); c.arc(cx, cy, 14, 0, Math.PI * 2); c.fillStyle = '#ffd23f'; c.fill();
  },
  // 巧克力：深棕色格子巧克力，下半截包着红色锡纸 + 金色腰封
  chocolate(c) {
    c.fillStyle = '#4a2410'; c.fillRect(48, 10, 104, 110);
    c.fillStyle = '#7a4320';
    for (let y = 0; y < 3; y++) for (let x = 0; x < 2; x++) c.fillRect(56 + x * 50, 18 + y * 34, 40, 26);
    c.fillStyle = '#d8343f'; c.fillRect(44, 116, 112, 78);
    c.fillStyle = '#f4c04e'; c.fillRect(44, 132, 112, 22);
  },
  // 拐杖糖：粗粗的 J 字，红白斜条纹
  candycane(c) {
    c.lineCap = 'round'; c.lineWidth = 36;
    const path = () => { c.beginPath(); c.moveTo(128, 186); c.lineTo(128, 70); c.arc(92, 70, 36, 0, Math.PI, true); c.lineTo(56, 92); };
    c.strokeStyle = '#ffffff'; path(); c.stroke();
    // 条纹用平头（圆头会把间隙盖满）
    c.lineCap = 'butt'; c.setLineDash([22, 22]); c.strokeStyle = '#e8344a'; path(); c.stroke(); c.setLineDash([]);
  },
  // 软糖：绿色小熊
  gummy(c) {
    c.fillStyle = '#2fbf5f';
    const circ = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
    circ(70, 26, 16); circ(130, 26, 16);
    circ(100, 58, 38);
    c.beginPath(); c.ellipse(100, 132, 52, 56, 0, 0, Math.PI * 2); c.fill();
    circ(50, 112, 18); circ(150, 112, 18);
    circ(70, 180, 20); circ(130, 180, 20);
    c.fillStyle = '#9be8b2'; c.beginPath(); c.ellipse(100, 138, 26, 30, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#0f5a2a'; circ(86, 54, 6); circ(114, 54, 6); circ(100, 70, 5);
  },
  // 果味硬糖：橙色糖块 + 两端黄色扭结包装纸
  hardcandy(c) {
    c.fillStyle = '#ffd23f';
    c.beginPath(); c.moveTo(8, 60); c.lineTo(8, 140); c.lineTo(62, 100); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(192, 60); c.lineTo(192, 140); c.lineTo(138, 100); c.closePath(); c.fill();
    c.fillStyle = '#f39a10';
    c.beginPath(); c.moveTo(8, 82); c.lineTo(8, 118); c.lineTo(36, 100); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(192, 82); c.lineTo(192, 118); c.lineTo(164, 100); c.closePath(); c.fill();
    c.fillStyle = '#ff7a1a'; c.beginPath(); c.ellipse(100, 100, 56, 46, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffe1b8'; c.beginPath(); c.ellipse(82, 82, 16, 10, -0.5, 0, Math.PI * 2); c.fill();
  },
};

// 把一张糖果图采样成网格点（参考 Vantage 的 sampleSilhouette，MIT）
// 返回 { pts: [{wx, wy, r, g, b}], pitch }，wx/wy 是以图片中心为原点的世界坐标
export function sampleCandy(id, { world = 13, maxBlocks = 240, minBlocks = 90 } = {}) {
  const BIG = 200;
  const cv = document.createElement('canvas');
  cv.width = BIG; cv.height = BIG;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  DRAW[id](ctx);
  const img = ctx.getImageData(0, 0, BIG, BIG).data;

  let x0 = BIG, x1 = 0, y0 = BIG, y1 = 0;
  for (let y = 0; y < BIG; y++) for (let x = 0; x < BIG; x++) {
    if (img[(y * BIG + x) * 4 + 3] > 80) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;

  for (let G = 26; G >= 12; G--) {
    const gw = bw >= bh ? G : Math.max(2, Math.round(G * bw / bh));
    const gh = bh > bw ? G : Math.max(2, Math.round(G * bh / bw));
    const pts = [];
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
      const sx0 = x0 + Math.floor(gx * bw / gw), sx1 = x0 + Math.floor((gx + 1) * bw / gw);
      const sy0 = y0 + Math.floor(gy * bh / gh), sy1 = y0 + Math.floor((gy + 1) * bh / gh);
      let n = 0, hit = 0, r = 0, g = 0, b = 0;
      for (let sy = sy0; sy < Math.max(sy1, sy0 + 1); sy++) for (let sx = sx0; sx < Math.max(sx1, sx0 + 1); sx++) {
        const i = (sy * BIG + sx) * 4;
        n++;
        if (img[i + 3] > 80) { hit++; r += img[i]; g += img[i + 1]; b += img[i + 2]; }
      }
      if (n > 0 && hit / n > 0.4) {
        // 颜色取格子中心像素（不取平均），红白条纹之类的边界才不会糊成粉色
        const ci = (Math.floor((sy0 + Math.max(sy1, sy0 + 1)) / 2) * BIG + Math.floor((sx0 + Math.max(sx1, sx0 + 1)) / 2)) * 4;
        const solid = img[ci + 3] > 80;
        pts.push({ x: gx, y: gy, r: (solid ? img[ci] : r / hit) / 255, g: (solid ? img[ci + 1] : g / hit) / 255, b: (solid ? img[ci + 2] : b / hit) / 255 });
      }
    }
    if (pts.length <= maxBlocks && pts.length >= minBlocks) {
      const scale = world / Math.max(gw, gh);
      const cx = (gw - 1) / 2, cy = (gh - 1) / 2;
      return { pts: pts.map((p) => ({ wx: (p.x - cx) * scale, wy: (cy - p.y) * scale, r: p.r, g: p.g, b: p.b })), pitch: scale };
    }
  }
  return null;
}
