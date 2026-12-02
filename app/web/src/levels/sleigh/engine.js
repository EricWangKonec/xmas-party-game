// 雪橇赛：伪 3D 赛道（1 圈），和 5 架对手雪橇比赛，第一个冲线才算赢
//
// 渲染与物理改编自 javascript-racer（https://github.com/jakesgordon/javascript-racer，
// MIT，© 2012-2016 Jake Gordon and contributors，见同目录 LICENSE-javascript-racer.txt）。
// 我们的改动：圣诞夜雪地配色与原创精灵、竖屏适配（横竖同一缩放 + 地平线上移）、
// 只需要转向（自动加速）、赛道上的礼物加速 / 雪堆减速、一圈定胜负 + 名次判定、倒计时起跑。
import { SPRITES, loadSprites } from './sprites.js';

const STEP = 1 / 60;
const SEG = 200;                 // 每段长度
const RUMBLE = 3;                // 几段换一次红白边
const ROAD_W = 2000;             // 半个路宽
const FOV = 100, CAM_H = 1000, DRAW = 220, FOG = 4;
const MAX = SEG / STEP;          // 最高速度（每帧最多走一段）
const ACCEL = MAX / 4.5;
const DECEL = -MAX / 5;
const OFFROAD_DECEL = -MAX / 1.6, OFFROAD_LIMIT = MAX / 3.2;
const CENTRIFUGAL = 0.22;
const SCALE = 0.3 * (1 / 80);    // 精灵缩放（玩家雪橇宽 80 为基准）
const BOOST = 1.35, BOOST_TIME = 1.8;

const COLORS = {
  LIGHT: { road: '#dde5ef', grass: '#f6f9fd', rumble: '#ffffff', lane: '#c8d2df' },
  DARK: { road: '#d2dbe7', grass: '#e9f0f8', rumble: '#d8343f' },
  START: { road: '#ffffff', grass: '#f6f9fd', rumble: '#ffffff' },
  FINISH: { road: '#2b2b3a', grass: '#e9f0f8', rumble: '#2b2b3a' },
};
const FOG_COLOR = '#2a4466';

// ---------- 小工具（来自 javascript-racer 的 Util） ----------
const increase = (start, inc, max) => { let r = start + inc; while (r >= max) r -= max; while (r < 0) r += max; return r; };
const accelerate = (v, a, dt) => v + a * dt;
const limit = (v, mn, mx) => Math.max(mn, Math.min(v, mx));
const interpolate = (a, b, p) => a + (b - a) * p;
const easeIn = (a, b, p) => a + (b - a) * Math.pow(p, 2);
const easeInOut = (a, b, p) => a + (b - a) * ((-Math.cos(p * Math.PI) / 2) + 0.5);
const percentRemaining = (n, total) => (n % total) / total;
const expFog = (d, density) => 1 / Math.pow(Math.E, d * d * density);
const overlap = (x1, w1, x2, w2, pct = 1) => { const h = pct / 2; return !((x1 + w1 * h) < (x2 - w2 * h) || (x1 - w1 * h) > (x2 + w2 * h)); };
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class SleighRace {
  /** @param {HTMLCanvasElement} canvas  @param {{ onState?: Function }} opts */
  constructor(canvas, { onState } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onState = onState;
    this.cameraDepth = 1 / Math.tan((FOV / 2) * Math.PI / 180);
    this.playerZ = CAM_H * this.cameraDepth;
    this.steer = 0;        // 按住左/右：-1 / 0 / 1
    this.targetX = null;   // 手指拖动：雪橇跟着手指去的横向位置（null = 不在拖）
    this.tilt = 0;         // 画面上雪橇的倾斜（转向的视觉反馈）
    this.raf = 0;
    this.ready = loadSprites().then(() => { this.buildTrack(); this.reset(); this.resize(); this.loop(); });
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.onVis = () => { this.last = performance.now(); };
    document.addEventListener('visibilitychange', this.onVis);
  }

  // ---------- 赛道 ----------
  addSegment(curve, y) {
    const n = this.segments.length;
    const lastY = n ? this.segments[n - 1].p2.world.y : 0;
    this.segments.push({
      index: n,
      p1: { world: { y: lastY, z: n * SEG }, camera: {}, screen: {} },
      p2: { world: { y, z: (n + 1) * SEG }, camera: {}, screen: {} },
      curve, sprites: [], cars: [],
      color: Math.floor(n / RUMBLE) % 2 ? COLORS.DARK : COLORS.LIGHT,
    });
  }
  addRoad(enter, hold, leave, curve, hills) {
    const n0 = this.segments.length;
    const startY = n0 ? this.segments[n0 - 1].p2.world.y : 0;
    const endY = startY + hills * SEG, total = enter + hold + leave;
    for (let n = 0; n < enter; n++) this.addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) this.addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) this.addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
  buildTrack() {
    this.segments = [];
    const L = { S: 25, M: 50, L: 100 }, C = { E: 2, M: 4, H: 6 }, Hh = { L: 20, M: 40, H: 60 };
    const r = (e, h, l, c, y) => this.addRoad(e, h, l, c, y);
    r(L.M, L.M, L.M, 0, 0);
    r(L.S, L.S, L.S, 0, Hh.L / 2); r(L.S, L.S, L.S, 0, -Hh.L / 2);
    r(L.M, L.M, L.M, C.M, Hh.L);
    r(L.S, L.M, L.S, -C.E, 0);
    r(L.M, L.M, L.M, -C.M, Hh.M);
    r(L.L, L.L, L.L, 0, 0);
    r(L.M, L.M, L.M, C.H, -Hh.M);
    r(L.S, L.S, L.S, -C.M, 0); r(L.S, L.S, L.S, C.M, 0); r(L.S, L.S, L.S, -C.E, 0);
    r(L.M, L.M, L.M, 0, Hh.H);
    r(L.M, L.L, L.M, -C.H, -Hh.H);
    r(L.M, L.M, L.M, C.M, 0);
    r(L.S, L.S, L.S, 0, Hh.L / 2); r(L.S, L.S, L.S, 0, -Hh.L / 2);
    r(L.L, L.M, L.L, -C.M, 0);
    r(L.M, L.M, L.M, 0, 0); // 终点直道
    this.trackLength = this.segments.length * SEG;
    // 起点 / 终点
    const seg = (i) => this.segments[(i + this.segments.length) % this.segments.length];
    seg(Math.floor(this.playerZ / SEG) + 2).color = COLORS.START;
    seg(Math.floor(this.playerZ / SEG) + 3).color = COLORS.START;
    this.finishSeg = this.segments.length - 30;
    for (let k = 0; k < RUMBLE; k++) seg(this.finishSeg + k).color = COLORS.FINISH;
    this.raceLength = this.finishSeg * SEG; // 玩家走到这里就冲线

    // 路边布景（所有人一样）
    const rng = mulberry32(20261225);
    const add = (n, sprite, offset, extra = {}) => seg(n).sprites.push({ source: sprite, offset, ...extra });
    add(this.finishSeg, SPRITES.FINISH, -1.15);
    for (let n = 10; n < this.segments.length; n += 3 + Math.floor(rng() * 3)) {
      const side = rng() < 0.5 ? -1 : 1;
      add(n, rng() < 0.5 ? SPRITES.PINE : SPRITES.PINE2, side * (1.7 + rng() * 2.4));
    }
    for (let n = 20; n < this.segments.length; n += 20) { add(n, SPRITES.LAMP, -1.55); add(n, SPRITES.LAMP, 1.55); }
    for (let n = 60; n < this.segments.length; n += 90 + Math.floor(rng() * 60)) add(n, SPRITES.HOUSE, (rng() < 0.5 ? -1 : 1) * (2.2 + rng()));
    for (let n = 40; n < this.segments.length; n += 50 + Math.floor(rng() * 40)) add(n, rng() < 0.5 ? SPRITES.SNOWMAN : SPRITES.CANE, (rng() < 0.5 ? -1 : 1) * (1.8 + rng() * 0.6));
    // 赛道上：雪堆（撞到减速）和礼物（吃到加速）
    for (let n = 140; n < this.finishSeg - 40; n += 55 + Math.floor(rng() * 50)) {
      const lane = [-0.62, 0, 0.62][Math.floor(rng() * 3)];
      add(n, SPRITES.SNOWPILE, lane, { kind: 'pile' });
      if (rng() < 0.75) add(n + 18 + Math.floor(rng() * 12), SPRITES.GIFT, [-0.62, 0, 0.62][Math.floor(rng() * 3)], { kind: 'gift' });
    }
  }

  reset() {
    for (const s of this.segments) { s.cars = []; for (const sp of s.sprites) sp.taken = false; }
    this.position = 0; this.progress = 0; this.speed = 0; this.playerX = 0; this.boost = 0; this.targetX = null; this.tilt = 0;
    this.hillOffset = 0; this.hill2Offset = 0;
    this.state = 'countdown'; this.countT = 3.2; this.finished = null; this.raceTime = 0; this.bumpT = 0;
    this.stats = { piles: 0, gifts: 0, carBumps: 0, offroad: 0, crashes: 0 }; // 调难度用的统计
    // 对手：起跑时都在玩家前面，越快的越靠后
    const grid = [[24, 0.95, 0.5], [20, 0.93, -0.5], [15, 0.91, 0.5], [10, 0.89, -0.5], [5, 0.87, 0.5]];
    this.cars = grid.map(([ahead, sp, off], i) => ({ i, offset: off, z: this.playerZ + ahead * SEG, progress: ahead * SEG, speed: 0, target: sp * MAX, sprite: SPRITES.CARS[i], percent: 0, phase: i * 1.7 }));
    for (const c of this.cars) this.findSegment(c.z).cars.push(c);
    this.emit(true);
  }

  findSegment(z) { return this.segments[Math.floor(z / SEG) % this.segments.length]; }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = Math.round(this.canvas.clientWidth * dpr);
    this.height = Math.round(this.canvas.clientHeight * dpr);
    this.canvas.width = this.width; this.canvas.height = this.height;
    // 地平线在上方约 38%；路面纵向单独缩放，让玩家雪橇落在画面下方约 88% 处（高屏手机不会下面空一大截）
    // 横向和精灵大小仍按宽度缩放，景物不变形
    this.horizon = this.height * 0.38;
    this.unit = this.width / 2;
    this.unitY = Math.max(this.unit, this.height * 0.88 - this.horizon);
  }

  project(p, camX, camY, camZ) {
    p.camera.x = (p.world.x || 0) - camX;
    p.camera.y = (p.world.y || 0) - camY;
    p.camera.z = (p.world.z || 0) - camZ;
    p.screen.scale = this.cameraDepth / p.camera.z;
    p.screen.x = Math.round(this.width / 2 + p.screen.scale * p.camera.x * this.unit);
    p.screen.y = Math.round(this.horizon - p.screen.scale * p.camera.y * this.unitY);
    p.screen.w = Math.round(p.screen.scale * ROAD_W * this.unit);
  }

  // ---------- 主循环 ----------
  loop() {
    this.last = performance.now();
    let acc = 0;
    const frame = (now) => {
      this.raf = requestAnimationFrame(frame);
      acc = Math.min(1, acc + (now - this.last) / 1000);
      this.last = now;
      while (acc > STEP) { this.update(STEP); acc -= STEP; }
      this.render();
    };
    this.raf = requestAnimationFrame(frame);
  }

  update(dt) {
    if (this.state === 'countdown') {
      this.countT -= dt;
      if (this.countT <= 0) { this.state = 'racing'; this.emit(true); }
      else this.emit();
      return;
    }
    const racing = this.state === 'racing';
    this.updateCars(dt);
    if (!racing) { // 冲线后自动滑行减速
      this.speed = Math.max(0, accelerate(this.speed, DECEL, dt));
      this.position = increase(this.position, dt * this.speed, this.trackLength);
      return;
    }
    this.raceTime += dt;
    const seg = this.findSegment(this.position + this.playerZ);
    const playerW = SPRITES.PLAYER.w * SCALE;
    const pct = this.speed / MAX;
    const dx = dt * 2 * pct;

    this.position = increase(this.position, dt * this.speed, this.trackLength);
    this.progress += dt * this.speed;

    if (this.targetX != null) {
      // 拖动：直接追着手指走（很快但不瞬移），不受弯道离心力影响，松手前一直跟手
      const before = this.playerX;
      this.playerX += (this.targetX - this.playerX) * Math.min(1, dt * 16);
      this.tilt = limit((this.playerX - before) / Math.max(dt, 0.001) * 0.35, -1, 1);
    } else {
      // 按住左右：横移速度比以前快，低速时也能躲
      this.playerX += this.steer * dt * (1.1 + 1.7 * pct);
      this.playerX -= dx * pct * seg.curve * CENTRIFUGAL;
      this.tilt += (this.steer - this.tilt) * Math.min(1, dt * 10);
    }

    // 自动加速；有礼物加速时速度上限更高
    this.boost = Math.max(0, this.boost - dt);
    const top = this.boost > 0 ? MAX * BOOST : MAX;
    this.speed = this.speed < top ? accelerate(this.speed, ACCEL * (this.boost > 0 ? 2 : 1), dt) : accelerate(this.speed, DECEL, dt);

    // 冲出赛道（深雪）减速；撞到路边东西更慢
    if (this.playerX < -1 || this.playerX > 1) {
      this.stats.offroad += dt;
      if (this.speed > OFFROAD_LIMIT) this.speed = accelerate(this.speed, OFFROAD_DECEL, dt);
      for (const sp of seg.sprites) {
        if (sp.kind) continue;
        const sw = sp.source.w * SCALE;
        if (overlap(this.playerX, playerW, sp.offset + (sw / 2) * (sp.offset > 0 ? 1 : -1), sw)) { this.speed = Math.min(this.speed, MAX / 3); this.bumpT = 0.4; this.stats.crashes++; break; }
      }
    }
    // 赛道上的雪堆 / 礼物
    for (const sp of seg.sprites) {
      if (!sp.kind || sp.taken) continue;
      if (overlap(this.playerX, playerW, sp.offset, sp.source.w * SCALE, 0.8)) {
        sp.taken = true;
        if (sp.kind === 'gift') { this.stats.gifts++; this.boost = BOOST_TIME; this.emit(true, 'boost'); }
        else { this.stats.piles++; this.speed = Math.min(this.speed, MAX * 0.3); this.bumpT = 0.5; this.emit(true, 'bump'); }
      }
    }
    // 从后面撞上对手：被挡住减速
    for (const car of seg.cars) {
      if (this.speed > car.speed && overlap(this.playerX, playerW, car.offset, car.sprite.w * SCALE, 0.8)) {
        this.speed = car.speed * (car.speed / this.speed);
        this.position = increase(car.z, -this.playerZ, this.trackLength);
        this.progress = car.progress - 1;
        this.bumpT = 0.25;
        this.stats.carBumps++;
        break;
      }
    }
    this.playerX = limit(this.playerX, -2.6, 2.6);
    this.speed = limit(this.speed, 0, MAX * BOOST);
    this.bumpT = Math.max(0, this.bumpT - dt);

    const dz = this.speed * dt / SEG;
    this.hillOffset = increase(this.hillOffset, 0.002 * seg.curve * dz, 1);
    this.hill2Offset = increase(this.hill2Offset, 0.004 * seg.curve * dz, 1);

    if (this.progress >= this.raceLength) {
      const place = 1 + this.cars.filter((c) => c.progress >= this.raceLength).length;
      this.state = 'finished';
      this.finished = { place, time: this.raceTime };
      this.emit(true);
      return;
    }
    this.emit();
  }

  updateCars(dt) {
    const t = performance.now() / 1000;
    for (const car of this.cars) {
      const old = this.findSegment(car.z);
      car.speed = Math.min(car.target, car.speed + ACCEL * 0.95 * dt);
      // 在自己的车道上轻轻左右摆动，看起来像在跑
      car.offset = limit(car.offset + Math.sin(t * 0.8 + car.phase) * 0.0035, -0.8, 0.8);
      car.z = increase(car.z, dt * car.speed, this.trackLength);
      car.progress += dt * car.speed;
      car.percent = percentRemaining(car.z, SEG);
      const nu = this.findSegment(car.z);
      if (old !== nu) { old.cars.splice(old.cars.indexOf(car), 1); nu.cars.push(car); }
    }
  }

  rank() { return 1 + this.cars.filter((c) => c.progress > this.progress).length; }

  emit(force = false, event = null) {
    const now = performance.now();
    if (!force && now - (this.lastEmit ?? 0) < 120) return;
    this.lastEmit = now;
    this.onState?.({
      state: this.state, countdown: Math.ceil(this.countT), rank: this.rank(), total: this.cars.length + 1,
      progress: Math.min(1, this.progress / this.raceLength), boost: this.boost > 0, finished: this.finished, event,
    });
  }

  // ---------- 绘制 ----------
  drawSky() {
    const { ctx, width: w, height: h } = this;
    const g = ctx.createLinearGradient(0, 0, 0, this.horizon);
    g.addColorStop(0, '#0d1b2e'); g.addColorStop(1, '#2c5786');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 40; i++) { const x = ((i * 97.3) % 100) / 100 * w, y = ((i * 41.7) % 100) / 100 * this.horizon * 0.8; ctx.globalAlpha = 0.3 + (i % 5) / 8; ctx.fillRect(x, y, 2, 2); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(w * 0.78, this.horizon * 0.32, w * 0.07, 0, Math.PI * 2); ctx.fill();
    // 两层视差山丘（转弯时左右平移）
    const hills = (offset, color, amp, base, freq) => {
      ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 6) ctx.lineTo(x, base - amp * (0.6 + 0.4 * Math.sin((x / w + offset) * Math.PI * 2 * freq)) - amp * 0.3 * Math.sin((x / w + offset * 1.7) * Math.PI * 6));
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    };
    hills(this.hillOffset, '#23476b', this.height * 0.08, this.horizon + 2, 2);
    hills(this.hill2Offset, '#dce9f5', this.height * 0.04, this.horizon + 4, 3);
  }

  polygon(x1, y1, x2, y2, x3, y3, x4, y4, color) {
    const c = this.ctx; c.fillStyle = color; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.lineTo(x4, y4); c.closePath(); c.fill();
  }
  drawSegment(x1, y1, w1, x2, y2, w2, fog, color) {
    const r1 = w1 / 6, r2 = w2 / 6;
    this.ctx.fillStyle = color.grass; this.ctx.fillRect(0, y2, this.width, y1 - y2);
    this.polygon(x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, color.rumble);
    this.polygon(x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, color.rumble);
    this.polygon(x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, color.road);
    if (color.lane) {
      const l1 = w1 / 40, l2 = w2 / 40;
      for (const k of [-1 / 3, 1 / 3]) this.polygon(x1 + w1 * 2 * k - l1, y1, x1 + w1 * 2 * k + l1, y1, x2 + w2 * 2 * k + l2, y2, x2 + w2 * 2 * k - l2, y2, color.lane);
    }
    if (fog < 1) { this.ctx.globalAlpha = 1 - fog; this.ctx.fillStyle = FOG_COLOR; this.ctx.fillRect(0, y2, this.width, y1 - y2); this.ctx.globalAlpha = 1; }
  }
  drawSprite(sprite, scale, x, y, offX, offY, clipY) {
    if (!sprite.img) return;
    const dw = sprite.w * scale * this.unit * SCALE * ROAD_W;
    const dh = sprite.h * scale * this.unit * SCALE * ROAD_W;
    x += dw * offX; y += dh * offY;
    const clipH = clipY ? Math.max(0, y + dh - clipY) : 0;
    if (clipH < dh) {
      const sh = sprite.img.naturalHeight;
      this.ctx.drawImage(sprite.img, 0, 0, sprite.img.naturalWidth, sh - sh * clipH / dh, x, y, dw, dh - clipH);
    }
  }

  render() {
    if (!this.segments || !this.width) return;
    const { ctx } = this;
    const base = this.findSegment(this.position);
    const basePct = percentRemaining(this.position, SEG);
    const pSeg = this.findSegment(this.position + this.playerZ);
    const pPct = percentRemaining(this.position + this.playerZ, SEG);
    const playerY = interpolate(pSeg.p1.world.y, pSeg.p2.world.y, pPct);
    let maxy = this.height, x = 0, dx = -(base.curve * basePct);

    this.drawSky();
    for (let n = 0; n < DRAW; n++) {
      const s = this.segments[(base.index + n) % this.segments.length];
      s.looped = s.index < base.index;
      s.fog = expFog(n / DRAW, FOG);
      s.clip = maxy;
      const camZ = this.position - (s.looped ? this.trackLength : 0);
      this.project(s.p1, this.playerX * ROAD_W - x, playerY + CAM_H, camZ);
      this.project(s.p2, this.playerX * ROAD_W - x - dx, playerY + CAM_H, camZ);
      x += dx; dx += s.curve;
      if (s.p1.camera.z <= this.cameraDepth || s.p2.screen.y >= s.p1.screen.y || s.p2.screen.y >= maxy) continue;
      this.drawSegment(s.p1.screen.x, s.p1.screen.y, s.p1.screen.w, s.p2.screen.x, s.p2.screen.y, s.p2.screen.w, s.fog, s.color);
      maxy = s.p1.screen.y;
    }
    for (let n = DRAW - 1; n > 0; n--) {
      const s = this.segments[(base.index + n) % this.segments.length];
      for (const car of s.cars) {
        const sc = interpolate(s.p1.screen.scale, s.p2.screen.scale, car.percent);
        const sx = interpolate(s.p1.screen.x, s.p2.screen.x, car.percent) + sc * car.offset * ROAD_W * this.unit;
        const sy = interpolate(s.p1.screen.y, s.p2.screen.y, car.percent);
        this.drawSprite(car.sprite, sc, sx, sy, -0.5, -1, s.clip);
      }
      for (const sp of s.sprites) {
        if (sp.taken && sp.kind === 'gift') continue;
        const sc = s.p1.screen.scale;
        const sx = s.p1.screen.x + sc * sp.offset * ROAD_W * this.unit;
        this.drawSprite(sp.source, sc, sx, s.p1.screen.y, sp.kind ? -0.5 : (sp.offset < 0 ? -1 : 0), -1, s.clip);
      }
      if (s === pSeg) this.drawPlayer(pSeg, pPct);
    }
  }
  drawPlayer(pSeg, pPct) {
    const { ctx } = this;
    const scale = this.cameraDepth / this.playerZ;
    const camY = interpolate(pSeg.p1.camera.y, pSeg.p2.camera.y, pPct);
    const y = this.horizon - scale * camY * this.unitY;
    const pct = this.speed / MAX;
    const bounce = (this.state === 'racing' ? 1.2 * Math.sin(performance.now() / 45) * pct : 0) * (this.width / 360) + (this.bumpT > 0 ? Math.sin(performance.now() / 20) * 4 : 0);
    ctx.save();
    ctx.translate(this.width / 2, y + bounce);
    ctx.rotate(this.tilt * 0.08 * Math.max(pct, 0.3));
    if (this.boost > 0) { // 加速时身后拖着金色星光
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#ffe08a';
      for (let i = 0; i < 6; i++) { const r = 4 + Math.random() * 6; ctx.beginPath(); ctx.arc((Math.random() - 0.5) * this.width * 0.18, 4 + Math.random() * 18, r * (this.width / 360), 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    this.drawSprite(SPRITES.PLAYER, scale, 0, 0, -0.5, -1);
    ctx.restore();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    document.removeEventListener('visibilitychange', this.onVis);
  }
}
