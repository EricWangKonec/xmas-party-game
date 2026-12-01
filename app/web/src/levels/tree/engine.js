// 圣诞树关：类似「水果忍者」—— 东西从下面抛上来，手指划过（或点中）就选中
// 适合挂在树上的 +10，不适合的 -15，错过的不算；一共 42 个，所有人顺序一样
import { ITEMS, GOOD_IDS, BAD_IDS, loadItemImages } from './items.js';

export const GOOD_PTS = 10, BAD_PTS = -15;

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// 固定的出场表：[出场时间(秒), 道具, 横向位置0~1, 抛高0~1]
export function buildSchedule() {
  const rng = mulberry32(1225);
  const list = [];
  let t = 1.2, wave = 0, good = 0, bad = 0;
  const TOTAL_GOOD = 26, TOTAL_BAD = 16;
  while (good + bad < TOTAL_GOOD + TOTAL_BAD) {
    const n = wave < 3 ? 1 : wave < 8 ? 2 : 2 + Math.floor(rng() * 2);
    for (let k = 0; k < n && good + bad < TOTAL_GOOD + TOTAL_BAD; k++) {
      // 前几波只出好东西，让人先上手
      const wantBad = wave >= 2 && bad < TOTAL_BAD && (good >= TOTAL_GOOD || rng() < TOTAL_BAD / (TOTAL_GOOD + TOTAL_BAD) * 1.15);
      const id = wantBad ? BAD_IDS[Math.floor(rng() * BAD_IDS.length)] : GOOD_IDS[Math.floor(rng() * GOOD_IDS.length)];
      wantBad ? bad++ : good++;
      list.push({ t: t + k * 0.18, id, x: 0.15 + rng() * 0.7, h: 0.5 + rng() * 0.28 });
    }
    wave++;
    t += Math.max(0.9, 1.5 - wave * 0.04);
  }
  return { list, maxScore: TOTAL_GOOD * GOOD_PTS };
}

export class TreeCatch {
  constructor(canvas, { onPick, onEnd } = {}) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.onPick = onPick; this.onEnd = onEnd;
    this.raf = 0; this.items = []; this.pops = []; this.trail = [];
    this.ready = loadItemImages().then(() => { this.resize(); });
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas);
    this.bindInput();
    this.loop();
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.dpr = dpr;
    this.W = this.canvas.clientWidth; this.H = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.W * dpr); this.canvas.height = Math.round(this.H * dpr);
    this.r = Math.max(26, Math.min(this.W, this.H) / 9); // 道具半径（像素）
    this.g = this.H * 1.5;                               // 重力
  }

  start() {
    this.schedule = buildSchedule().list.map((s) => ({ ...s }));
    this.next = 0; this.items = []; this.pops = []; this.picked = []; this.score = 0;
    this.t = 0; this.running = true; this.done = false;
  }

  bindInput() {
    let down = false;
    this.onDown = (e) => { down = true; this.canvas.setPointerCapture?.(e.pointerId); this.addPoint(e, true); };
    this.onMove = (e) => { if (down) this.addPoint(e, false); };
    this.onUp = () => { down = false; };
    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointermove', this.onMove);
    this.canvas.addEventListener('pointerup', this.onUp);
    this.canvas.addEventListener('pointercancel', this.onUp);
  }
  addPoint(e, first) {
    const r = this.canvas.getBoundingClientRect();
    const p = { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() };
    const prev = first ? null : this.trail[this.trail.length - 1];
    this.trail.push(p);
    if (!this.running) return;
    // 这一小段划痕碰到了哪些道具
    for (const it of this.items) {
      if (it.picked) continue;
      const d = prev ? distToSeg(it.x, it.y, prev.x, prev.y, p.x, p.y) : Math.hypot(it.x - p.x, it.y - p.y);
      if (d < this.r * 0.95) this.pick(it);
    }
  }
  pick(it) {
    it.picked = true;
    const good = ITEMS[it.id].good;
    const pts = good ? GOOD_PTS : BAD_PTS;
    this.score += pts;
    this.picked.push(it.id);
    this.pops.push({ x: it.x, y: it.y, text: (pts > 0 ? '+' : '') + pts, good, t: 0 });
    it.fly = { t: 0, x0: it.x, y0: it.y };
    this.onPick?.({ id: it.id, good, score: this.score });
  }

  loop() {
    let last = performance.now();
    const frame = (now) => {
      this.raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (this.running) this.update(dt);
      this.render(now);
    };
    this.raf = requestAnimationFrame(frame);
  }

  update(dt) {
    this.t += dt;
    while (this.next < this.schedule.length && this.schedule[this.next].t <= this.t) {
      const s = this.schedule[this.next++];
      const h = s.h * this.H;
      const x = s.x * this.W;
      this.items.push({ id: s.id, x, y: this.H + this.r, vx: (this.W / 2 - x) * (0.25 + Math.random() * 0.25), vy: -Math.sqrt(2 * this.g * h), rot: Math.random() * 6, vr: (Math.random() - 0.5) * 4 });
    }
    for (const it of this.items) {
      if (it.fly) { it.fly.t += dt; continue; }
      it.vy += this.g * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.vr * dt;
    }
    // 选中的飞到右下角的小树里；错过的掉出画面
    this.items = this.items.filter((it) => (it.fly ? it.fly.t < 0.45 : !(it.vy > 0 && it.y > this.H + this.r * 1.5)));
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter((p) => p.t < 0.8);
    if (this.next >= this.schedule.length && this.items.length === 0 && !this.done) {
      this.done = true; this.running = false;
      setTimeout(() => this.onEnd?.({ score: this.score, picked: this.picked }), 400);
    }
  }

  render(now) {
    const { ctx, dpr } = this;
    if (!this.W) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    // 道具
    for (const it of this.items) {
      const img = ITEMS[it.id].img; if (!img) continue;
      let x = it.x, y = it.y, s = 1;
      if (it.fly) { const k = Math.min(1, it.fly.t / 0.45); x = it.fly.x0 + (this.W - 36 - it.fly.x0) * k; y = it.fly.y0 + (this.H - 40 - it.fly.y0) * k; s = 1 - 0.7 * k; }
      ctx.save(); ctx.translate(x, y); ctx.rotate(it.fly ? 0 : it.rot * 0.3); ctx.scale(s, s);
      ctx.drawImage(img, -this.r, -this.r, this.r * 2, this.r * 2);
      ctx.restore();
    }
    // 划痕（金色光带）
    this.trail = this.trail.filter((p) => now - p.t < 140);
    if (this.trail.length > 1) {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let i = 1; i < this.trail.length; i++) {
        const a = this.trail[i - 1], b = this.trail[i];
        const k = 1 - (now - b.t) / 140;
        ctx.strokeStyle = `rgba(255, 236, 160, ${0.85 * k})`; ctx.lineWidth = 3 + 9 * k;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    // +10 / -15 飘字
    for (const p of this.pops) {
      ctx.globalAlpha = 1 - p.t / 0.8;
      ctx.font = `900 ${Math.round(this.r * 0.9)}px Nunito, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.45)';
      ctx.strokeText(p.text, p.x, p.y - p.t * 60);
      ctx.fillStyle = p.good ? '#7dff9b' : '#ff6b6b';
      ctx.fillText(p.text, p.x, p.y - p.t * 60);
      ctx.globalAlpha = 1;
    }
  }

  dispose() {
    cancelAnimationFrame(this.raf); this.ro.disconnect();
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointercancel', this.onUp);
  }
}

function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
