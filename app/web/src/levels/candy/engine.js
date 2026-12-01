// 糖果关的 3D 场景：一团漂浮的方块里藏着 5 种糖果，每种只在一个特定角度才能拼出来
//
// 做法改编自 Vantage（https://github.com/suncal/vantage，MIT，© 2026 Priyankar Chakraborty，见同目录 LICENSE-vantage.txt）：
//   从「秘密相机位置」往糖果平面图上每个格子打一条射线，把方块放在射线上的随机深度，
//   方块大小按深度缩放 —— 于是只有从这个位置看过去，所有方块才刚好投影成那张图。
// 我们的改动：同一团方块里放 5 个这样的图案（5 个秘密角度）；没有提示、没有信号条、没有无尽模式；
// 接近某个角度时那颗糖的方块会慢慢转正、变回糖果颜色，进入容差就「啪」地锁定并记为找到。
import * as THREE from 'three';
import { CANDIES, sampleCandy } from './shapes.js';

const deg = THREE.MathUtils.degToRad;
const FOV = 42;
const WORLD = 13;                 // 图案在画面平面上的宽度（世界单位）
const DEPTH_MIN = 0.55, DEPTH_MAX = 1.45;
const TOL = deg(8);               // 进入这个角度差就算找到
const WARM = deg(30);             // 从这个角度差开始，那颗糖慢慢成形
const EL_CLAMP = deg(70);         // 玩家俯仰角限制
const EL_SECRET = deg(30);        // 秘密角度的俯仰范围（不会太刁钻）
const REVEAL_MS = 2200;
const BASE_PALETTE = [0xe9dcc7, 0xc99a6b, 0xd9a1a8, 0x9fc9b0, 0xaab6c8].map((c) => new THREE.Color(c));

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = (t) => t * t * (3 - 2 * t);
const dirOf = (az, el) => new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));

export class CandyHunt {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ seed: string, found?: string[], onFound?: (id: string) => void }} opts
   */
  constructor(canvas, { seed, found = [], onFound }) {
    this.canvas = canvas;
    this.seed = seed;
    this.found = new Set(found);
    this.onFound = onFound;
    this.cam = { az: 0, el: 0.15, vaz: 0, vel: 0 };
    this.dragging = false;
    this.lockAnim = null;
    this.reveal = null; // { idx, t0 }
    this.raf = 0;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setClearColor(0x000000, 0);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.1));
    const key = new THREE.DirectionalLight(0xfff4e0, 1.6);
    key.position.set(4, 6, 8);
    this.camera.add(key); // 灯跟着相机走，转到哪一面都亮
    this.scene.add(this.camera);
    this.dummy = new THREE.Object3D();
    this.tmpColor = new THREE.Color();

    this.resize(true);
    this.bindInput();
    this.ro = new ResizeObserver(() => this.resize(false));
    this.ro.observe(canvas);
    this.onVis = () => { cancelAnimationFrame(this.raf); if (document.visibilityState === 'visible') this.raf = requestAnimationFrame((t) => this.tick(t)); };
    document.addEventListener('visibilitychange', this.onVis);
    this.raf = requestAnimationFrame((t) => this.tick(t));
  }

  // ---------- 生成场景 ----------
  build() {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
    const rng = mulberry32(hashStr(this.seed));
    const R = this.radius;
    const offset = rng() * Math.PI * 2;
    this.candies = CANDIES.map((c, i) => {
      // 5 个角度在水平方向上大致均匀分布（各差约 72°），再加一点随机
      const az = offset + (i / CANDIES.length) * Math.PI * 2 + (rng() - 0.5) * deg(24);
      const el = (rng() * 2 - 1) * EL_SECRET;
      const secretPos = dirOf(az, el).multiplyScalar(R);
      const m = new THREE.Matrix4().lookAt(secretPos, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
      const right = new THREE.Vector3().setFromMatrixColumn(m, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(m, 1);
      const sil = sampleCandy(c.id, { world: WORLD });
      const blocks = sil.pts.map((p) => {
        const plane = new THREE.Vector3().addScaledVector(right, p.wx).addScaledVector(up, p.wy);
        const ray = plane.clone().sub(secretPos);
        const dist = ray.length();
        ray.divideScalar(dist);
        const t = DEPTH_MIN + rng() * (DEPTH_MAX - DEPTH_MIN);
        return {
          pos: secretPos.clone().addScaledVector(ray, dist * t),
          size: sil.pitch * 1.04 * t,
          qChaos: new THREE.Quaternion().setFromEuler(new THREE.Euler((rng() - 0.5) * 1.6, (rng() - 0.5) * 1.6, (rng() - 0.5) * 1.6)),
          phase: rng() * Math.PI * 2,
          img: new THREE.Color().setRGB(p.r, p.g, p.b, THREE.SRGBColorSpace),
          base: BASE_PALETTE[Math.floor(rng() * BASE_PALETTE.length)],
        };
      });
      return { ...c, az, el, dir: dirOf(az, el), qView: new THREE.Quaternion().setFromRotationMatrix(m), blocks };
    });
    this.all = this.candies.flatMap((c, ci) => c.blocks.map((b) => ({ ...b, ci })));

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.08 });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.all.length);
    this.all.forEach((b, i) => this.mesh.setColorAt(i, b.base));
    this.scene.add(this.mesh);

    // 起始视角：离所有糖果都至少 35°
    for (let k = 0; k < 60; k++) {
      this.cam.az = offset + Math.PI / CANDIES.length + (rng() - 0.5) * 0.3;
      this.cam.el = (rng() - 0.5) * 0.5;
      if (this.candies.every((c) => this.angTo(c) > deg(35))) break;
    }
  }

  angTo(c) {
    const d = dirOf(this.cam.az, this.cam.el);
    return Math.acos(THREE.MathUtils.clamp(d.dot(c.dir), -1, 1));
  }

  resize(first) {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    // 竖屏时整体往后退，保证 13 单位宽的图案放得下
    const need = 26 * THREE.MathUtils.clamp(1.45 / this.camera.aspect, 1, 2.4);
    if (first || Math.abs(need - this.radius) / this.radius > 0.15) {
      const cam = { ...this.cam };
      this.radius = need;
      this.build();
      if (!first) Object.assign(this.cam, cam);
    }
  }

  // ---------- 拖动旋转 ----------
  bindInput() {
    let px = 0, py = 0;
    this.onDown = (e) => {
      if (this.lockAnim || this.reveal) return;
      this.dragging = true; px = e.clientX; py = e.clientY;
      this.canvas.setPointerCapture?.(e.pointerId);
    };
    this.onMove = (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - px, dy = e.clientY - py;
      px = e.clientX; py = e.clientY;
      this.cam.az -= dx * 0.006;
      this.cam.el = THREE.MathUtils.clamp(this.cam.el + dy * 0.005, -EL_CLAMP, EL_CLAMP);
      this.cam.vaz = -dx * 0.006; this.cam.vel = dy * 0.005;
    };
    this.onUp = () => { this.dragging = false; };
    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointermove', this.onMove);
    this.canvas.addEventListener('pointerup', this.onUp);
    this.canvas.addEventListener('pointercancel', this.onUp);
  }

  startReveal(idx, now) {
    const c = this.candies[idx];
    this.dragging = false;
    this.cam.vaz = this.cam.vel = 0;
    this.lockAnim = { t0: now, fromAz: this.cam.az, fromEl: this.cam.el, az: c.az, el: c.el };
    this.reveal = { idx, t0: now };
    this.found.add(c.id);
    this.onFound?.(c.id);
  }

  // ---------- 每帧 ----------
  tick(now) {
    this.raf = requestAnimationFrame((t) => this.tick(t));
    const t = now / 1000;
    const cam = this.cam;

    if (!this.dragging && !this.lockAnim) {
      cam.az += cam.vaz; cam.vaz *= 0.92;
      cam.el = THREE.MathUtils.clamp(cam.el + cam.vel, -EL_CLAMP, EL_CLAMP); cam.vel *= 0.92;
    }
    if (this.lockAnim) {
      const L = this.lockAnim;
      const raw = Math.min(1, (now - L.t0) / 600), k = smooth(raw);
      let dAz = L.az - L.fromAz; dAz = Math.atan2(Math.sin(dAz), Math.cos(dAz));
      cam.az = L.fromAz + dAz * k;
      cam.el = L.fromEl + (L.el - L.fromEl) * k;
      if (raw >= 1) this.lockAnim = null;
    }
    if (this.reveal && now - this.reveal.t0 > REVEAL_MS) this.reveal = null;

    const R = this.radius;
    this.camera.position.set(R * Math.cos(cam.el) * Math.sin(cam.az), R * Math.sin(cam.el), R * Math.cos(cam.el) * Math.cos(cam.az));
    this.camera.lookAt(0, 0, 0);

    // 每颗糖的「成形程度」
    const ang = this.candies.map((c) => this.angTo(c));
    const w = ang.map((a) => Math.pow(THREE.MathUtils.clamp(1 - a / WARM, 0, 1), 1.6));
    if (this.reveal) w[this.reveal.idx] = 1;
    let focus = 0, focusIdx = -1;
    w.forEach((v, i) => { if (v > focus) { focus = v; focusIdx = i; } });
    if (this.reveal) { focusIdx = this.reveal.idx; focus = 1; }

    // 进入容差 → 啪！
    if (!this.reveal) {
      const hit = ang.findIndex((a, i) => a < TOL && !this.found.has(this.candies[i].id));
      if (hit >= 0) this.startReveal(hit, now);
    }

    const pulse = this.reveal ? 1 + 0.06 * Math.sin(Math.min(1, (now - this.reveal.t0) / 500) * Math.PI) : 1;
    for (let i = 0; i < this.all.length; i++) {
      const b = this.all[i];
      const wc = w[b.ci];
      const mine = b.ci === focusIdx;
      const wob = (1 - wc * 0.95) * 0.32;
      this.dummy.position.set(
        b.pos.x + Math.sin(t * 0.9 + b.phase) * wob,
        b.pos.y + Math.sin(t * 1.2 + b.phase * 2.1) * wob,
        b.pos.z + Math.cos(t * 0.7 + b.phase) * wob,
      );
      this.dummy.quaternion.slerpQuaternions(b.qChaos, this.candies[b.ci].qView, smooth(wc));
      // 别的糖的方块在某颗糖快成形时缩小让位
      const shrink = mine ? pulse : 1 - 0.62 * focus;
      this.dummy.scale.setScalar(b.size * shrink);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.tmpColor.copy(b.base).lerp(b.img, Math.min(1, wc * 1.1));
      this.mesh.setColorAt(i, this.tmpColor);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    document.removeEventListener('visibilitychange', this.onVis);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointercancel', this.onUp);
    this.mesh?.geometry.dispose(); this.mesh?.material.dispose();
    this.renderer.dispose();
  }
}
