// 生成 6×6、每行/列/色块各 1 颗星的星星战役题目，保证唯一解
// 用法：node tools/gen-star-battle.mjs [题目数量]  → 输出 JSON，贴到 web/src/levels/stars/puzzles.js
const N = 6, COUNT = Number(process.argv[2] ?? 8);

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rng = mulberry32(20261201);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// 1) 一个合法的星星摆放：每行一颗、每列一颗、上下相邻两行的列号差 > 1
function randomStars() {
  for (;;) {
    const cols = shuffle([...Array(N).keys()]);
    if (cols.every((c, r) => r === 0 || Math.abs(c - cols[r - 1]) > 1)) return cols;
  }
}
// 2) 从每颗星出发随机生长成色块，铺满整个格子
function growRegions(stars) {
  const reg = Array.from({ length: N }, () => Array(N).fill(-1));
  const frontier = [];
  stars.forEach((c, r) => { reg[r][c] = r; frontier.push([r, c]); });
  while (frontier.length) {
    const i = Math.floor(rng() * frontier.length);
    const [r, c] = frontier[i];
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dr, dc]) => [r + dr, c + dc]).filter(([y, x]) => y >= 0 && y < N && x >= 0 && x < N && reg[y][x] === -1);
    if (!nb.length) { frontier.splice(i, 1); continue; }
    const [y, x] = nb[Math.floor(rng() * nb.length)];
    reg[y][x] = reg[r][c];
    frontier.push([y, x]);
  }
  return reg;
}
// 3) 数解（最多数到 2）
function countSolutions(reg) {
  let count = 0;
  const cols = Array(N).fill(false), regs = Array(N).fill(false), pos = [];
  (function place(r) {
    if (count > 1) return;
    if (r === N) { count++; return; }
    for (let c = 0; c < N; c++) {
      if (cols[c] || regs[reg[r][c]]) continue;
      if (r > 0 && Math.abs(pos[r - 1] - c) <= 1) continue;
      cols[c] = regs[reg[r][c]] = true; pos[r] = c;
      place(r + 1);
      cols[c] = regs[reg[r][c]] = false;
    }
  })(0);
  return count;
}
// 色块都不能太小（至少 3 格），不然一眼就看穿
const okSizes = (reg) => { const s = Array(N).fill(0); reg.flat().forEach((v) => s[v]++); return s.every((x) => x >= 3); };

const out = [];
let tries = 0;
while (out.length < COUNT) {
  tries++;
  const stars = randomStars();
  const reg = growRegions(stars);
  if (okSizes(reg) && countSolutions(reg) === 1) out.push({ regions: reg.map((row) => row.join('')), solution: stars });
}
console.error(`generated ${out.length} unique puzzles in ${tries} tries`);
console.log(JSON.stringify(out, null, 1));
