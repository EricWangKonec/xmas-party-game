<script setup>
// 驯鹿关：在热闹的圣诞小镇里找出本队走丢的 3~4 头驯鹿
// 交互：单指拖动地图、双指缩放（电脑上可用滚轮）；开门、拉窗帘、敲铃铛、左右拖开汽车、拖开木箱、扒开树林、打开礼物、推倒雪人
// 每队的驯鹿数量和躲藏位置由队伍码决定（同队一样，方便互相喊话）；找到的记在本机
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Art from '../components/Art.vue';
import { buildScene, W, H } from './reindeer/scene.js';
import * as A from './reindeer/art.js';
import { store, showToast } from '../lib/store.js';
import { sfx } from '../lib/audio.js';
import { load, save } from '../lib/storage.js';

const props = defineProps({ level: Number, info: Object, submit: Function });
const { t } = useI18n();
const ANSWER = 'find-the-reindeer';

const scene = buildScene(store.team?.code ?? 'x');
const total = scene.reindeer.length;
const replay = !!props.info?.mySolvedAt;
const KEY = `xs_reindeer_${store.team?.code}_${store.player?.id}`;
const found = ref(new Set(replay ? [] : load(KEY, [])));
const st = reactive({ open: {}, rung: {}, ringing: {}, crate: {}, car: {}, fall: {}, wiggle: {} });
const failed = ref(false);

// 门/窗里的东西
const DEER_DOOR = A.reindeer;
const occHtml = {
  cat: A.cat(),
  elf: `<g transform="scale(.9)">${A.elf()}</g>`,
  gift: `<rect x="-16" y="-26" width="32" height="26" fill="#d8343f" /><rect x="-3" y="-26" width="6" height="26" fill="#f4c04e" /><path d="M0 -26 Q-10 -36 -12 -30 Q-10 -26 0 -26Z M0 -26 Q10 -36 12 -30 Q10 -26 0 -26Z" fill="#f4c04e" />`,
  empty: '',
  candle: `<rect x="-5" y="-22" width="10" height="22" rx="2" fill="#fffaf0" /><path d="M0 -32 Q5 -26 0 -22 Q-5 -26 0 -32Z" fill="#ffb347" />`,
  plant: `<path d="M-10 0 L-8 -12 H8 L10 0Z" fill="#b5473a" /><g fill="#d8343f"><ellipse cx="-7" cy="-18" rx="7" ry="4" transform="rotate(-30 -7 -18)" /><ellipse cx="7" cy="-18" rx="7" ry="4" transform="rotate(30 7 -18)" /><ellipse cx="0" cy="-24" rx="4" ry="7" /></g><circle cx="0" cy="-17" r="2.4" fill="#f4c04e" />`,
};

// ---------- 地图平移缩放 ----------
const viewport = ref(null);
const view = reactive({ s: 0.5, tx: 0, ty: 0, vw: 1, vh: 1 });
const minScale = () => Math.max(view.vw / W, view.vh / H);
function clamp() {
  view.s = Math.min(1.8, Math.max(minScale(), view.s));
  const sw = W * view.s, sh = H * view.s;
  view.tx = sw <= view.vw ? (view.vw - sw) / 2 : Math.min(0, Math.max(view.vw - sw, view.tx));
  view.ty = sh <= view.vh ? (view.vh - sh) / 2 : Math.min(0, Math.max(view.vh - sh, view.ty));
}
function zoomAt(factor, cx, cy) {
  const s0 = view.s;
  view.s = Math.min(1.8, Math.max(minScale(), s0 * factor));
  const k = view.s / s0;
  view.tx = cx - (cx - view.tx) * k;
  view.ty = cy - (cy - view.ty) * k;
  clamp();
}
function measure() {
  const r = viewport.value.getBoundingClientRect();
  view.vw = r.width; view.vh = r.height;
  clamp();
}
let ro;
onMounted(() => {
  measure();
  view.s = Math.max(minScale(), 0.5);
  view.tx = view.vw / 2 - 900 * view.s; view.ty = view.vh / 2 - 560 * view.s; // 从小镇中间开始
  clamp();
  ro = new ResizeObserver(measure); ro.observe(viewport.value);
  if (props.info?.devAnswer) window.__reindeerScene = { scene, st, found, view }; // 仅测试模式
});
onBeforeUnmount(() => ro?.disconnect());

// ---------- 手势：拖动 / 双指缩放 / 点按 / 拖箱子 / 扒树林 ----------
const pointers = new Map();
let mode = null, moved = 0, downTarget = null, pinch = null;
function targetOf(e) {
  const el = e.target.closest?.('[data-kind]');
  return el ? { kind: el.dataset.kind, si: el.dataset.si != null ? Number(el.dataset.si) : null, id: el.dataset.id ?? null } : null;
}
function onDown(e) {
  viewport.value.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) };
    mode = 'pinch';
    return;
  }
  moved = 0;
  downTarget = targetOf(e);
  const k = downTarget?.kind;
  mode = k === 'crate' ? 'crate' : k === 'car' ? 'car' : (k === 'forest' || k === 'snowman') && !st.open[downTarget.si] ? 'push' : 'pan';
}
function onMove(e) {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (mode === 'pinch' && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    const r = viewport.value.getBoundingClientRect();
    zoomAt(d / pinch.d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
    pinch.d = d;
    return;
  }
  moved += Math.abs(dx) + Math.abs(dy);
  if (mode === 'pan') { view.tx += dx; view.ty += dy; clamp(); }
  else if (mode === 'crate') {
    const c = st.crate[downTarget.si] ?? { dx: 0, dy: 0 };
    st.crate[downTarget.si] = { dx: Math.max(-160, Math.min(160, c.dx + dx / view.s)), dy: Math.max(-90, Math.min(70, c.dy + dy / view.s)) };
  } else if (mode === 'car') {
    // 汽车只能左右拖
    st.car[downTarget.si] = Math.max(-280, Math.min(280, (st.car[downTarget.si] ?? 0) + dx / view.s));
  } else if (mode === 'push' && moved > 18) {
    // 扒开树林 / 推倒雪人：往哪边推就往哪边倒
    if (downTarget.kind === 'snowman') st.fall[downTarget.si] = dx < 0 ? -1 : 1;
    openSpot(downTarget.kind, downTarget.si); mode = 'pan';
  }
}
function onUp(e) {
  pointers.delete(e.pointerId);
  if (mode === 'pinch') { if (pointers.size === 0) mode = null; return; }
  if (moved < 9 && downTarget) tap(downTarget);
  mode = null; downTarget = null;
}
function onWheel(e) {
  const r = viewport.value.getBoundingClientRect();
  zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top);
}

// ---------- 交互 ----------
function openSpot(kind, si) {
  if (st.open[si]) return;
  st.open[si] = true;
  sfx('tap');
}
function tap(tg) {
  if (tg.kind === 'deer') return findDeer(tg.id);
  if (tg.kind === 'bell') {
    st.ringing[tg.si] = true; setTimeout(() => (st.ringing[tg.si] = false), 900);
    sfx('open');
    st.rung[tg.si] = true;
    return;
  }
  if (tg.kind === 'crate' || tg.kind === 'car') { st.wiggle[`${tg.kind}${tg.si}`] = true; setTimeout(() => (st.wiggle[`${tg.kind}${tg.si}`] = false), 400); return; }
  if (['door', 'window', 'gift', 'forest', 'snowman'].includes(tg.kind)) openSpot(tg.kind, tg.si);
}
function findDeer(id) {
  if (found.value.has(id)) return;
  found.value = new Set([...found.value, id]);
  if (!replay) save(KEY, [...found.value]);
  sfx('open');
  showToast(t('reindeer.found', { n: found.value.size, total }), 1600);
  if (found.value.size === total) setTimeout(finish, 1400);
}
async function finish() {
  failed.value = false;
  if (!(await props.submit(ANSWER))) failed.value = true;
}
onMounted(() => { if (found.value.size === total) finish(); });

const deerTransform = (it) => `translate(${it.x} ${it.y + (it.dy ?? 0)}) scale(${it.flip ? -it.s : it.s} ${it.s})`;
const doorX = A.HOUSE.door.x, doorW = A.HOUSE.door.w, doorH = A.HOUSE.door.h;
const svgStyle = computed(() => ({ transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.s})` }));
</script>

<template>
  <div class="rd">
    <p class="q-text">{{ t('reindeer.question', { total }) }}</p>

    <div ref="viewport" class="viewport" @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp" @wheel.prevent="onWheel">
      <svg class="world" :width="W" :height="H" :viewBox="`0 0 ${W} ${H}`" :style="svgStyle">
        <defs>
          <linearGradient id="rd-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#18324f" /><stop offset="1" stop-color="#2c5786" /></linearGradient>
          <pattern id="bricks" width="24" height="14" patternUnits="userSpaceOnUse"><path d="M0 0 H24 M0 7 H24 M12 0 V7 M0 7 V14" stroke="#000" stroke-width="1" /></pattern>
          <pattern id="planks" width="40" height="16" patternUnits="userSpaceOnUse"><path d="M0 0 H40 M28 0 V16" stroke="#000" stroke-width="1.5" /></pattern>
          <pattern id="stones" width="30" height="22" patternUnits="userSpaceOnUse"><ellipse cx="8" cy="6" rx="7" ry="5" fill="#000" /><ellipse cx="23" cy="16" rx="8" ry="5" fill="#000" /></pattern>
        </defs>
        <rect width="1800" height="300" fill="url(#rd-sky)" />
        <circle cx="1560" cy="90" r="46" fill="#fff3c4" />
        <path d="M0 260 Q300 190 600 240 T1200 230 T1800 220 V320 H0Z" fill="#23476b" />
        <rect y="300" width="1800" height="950" fill="#eef5fc" />
        <path d="M0 300 Q450 280 900 300 T1800 300 V330 H0Z" fill="#dce9f5" />
        <ellipse cx="1510" cy="975" rx="250" ry="78" fill="#cfe9fb" stroke="#fffaf0" stroke-width="8" />

        <template v-for="(it, k) in scene.items" :key="k">
          <g v-if="it.type === 'static'" v-html="it.html" />

          <!-- 门：里面藏着东西，点一下门板打开 -->
          <g v-else-if="it.type === 'door'" :transform="`translate(${it.x} ${it.ground})`">
            <rect :x="doorX" :y="-doorH" :width="doorW" :height="doorH" fill="#3a1d0c" />
            <rect :x="doorX" :y="-doorH" :width="doorW" :height="doorH" fill="#ffb347" opacity=".35" />
            <g v-if="it.deer" :transform="`translate(-2 0) scale(.72)`" class="deer" :class="{ found: found.has(it.deer.id) }" data-kind="deer" :data-id="it.deer.id">
              <circle v-if="found.has(it.deer.id)" cx="8" cy="-30" r="44" class="halo" />
              <g v-html="DEER_DOOR(it.deer.rudolph)" />
              <rect x="-30" y="-66" width="76" height="68" fill="transparent" />
            </g>
            <g v-else v-html="occHtml[it.occ]" />
            <g class="door-panel" :class="{ open: st.open[it.si] }" data-kind="door" :data-si="it.si">
              <rect :x="doorX" :y="-doorH" :width="doorW" :height="doorH" rx="4" :fill="it.color" />
              <rect :x="doorX + 7" :y="-doorH + 8" :width="doorW - 14" :height="doorH / 2 - 12" rx="3" fill="rgba(0,0,0,.15)" />
              <rect :x="doorX + 7" :y="-doorH / 2 + 4" :width="doorW - 14" :height="doorH / 2 - 12" rx="3" fill="rgba(0,0,0,.15)" />
              <circle v-if="it.wreath" :cx="0" :cy="-doorH + 24" r="13" fill="none" stroke="#1f7046" stroke-width="6" />
              <circle :cx="doorX + doorW - 9" :cy="-doorH / 2" r="3" fill="#f4c04e" />
            </g>
          </g>

          <!-- 窗帘 -->
          <g v-else-if="it.type === 'window'" :transform="`translate(${it.x} ${it.top})`">
            <rect :width="it.w" :height="it.h" fill="#ffd36b" />
            <g :transform="`translate(${it.w / 2} ${it.h})`">
              <g v-if="it.deer" class="deer" :class="{ found: found.has(it.deer.id) }" data-kind="deer" :data-id="it.deer.id">
                <circle v-if="found.has(it.deer.id)" cx="0" cy="-10" r="22" class="halo" />
                <g v-html="A.reindeerHead(it.deer.rudolph)" />
                <rect x="-20" y="-30" width="40" height="32" fill="transparent" />
              </g>
              <g v-else :transform="it.occ === 'cat' ? 'scale(.8)' : ''" v-html="occHtml[it.occ]" />
            </g>
            <g data-kind="window" :data-si="it.si">
              <rect class="curtain l" :class="{ open: st.open[it.si] }" x="0" y="0" :width="it.w / 2" :height="it.h" fill="#b23a6b" />
              <rect class="curtain r" :class="{ open: st.open[it.si] }" :x="it.w / 2" y="0" :width="it.w / 2" :height="it.h" fill="#b23a6b" />
            </g>
            <path :d="`M${it.w / 2} 0 v${it.h} M0 ${it.h / 2} h${it.w}`" stroke="#fffaf0" stroke-width="3" opacity=".6" pointer-events="none" />
          </g>

          <!-- 铃铛：敲响后，房子后面的驯鹿跑出来 -->
          <g v-else-if="it.type === 'bell'" :transform="`translate(${it.x} ${it.top})`" data-kind="bell" :data-si="it.si">
            <g class="bell" :class="{ ring: st.ringing[it.si] }" v-html="A.bellArt()" />
            <rect x="-22" y="-26" width="44" height="54" fill="transparent" />
          </g>

          <!-- 驯鹿（藏在车/箱子/树林/礼物后面，或敲铃后跑出来） -->
          <g v-else-if="it.type === 'deer' && (!it.hidden || st.rung[it.spot])" :transform="deerTransform(it)">
            <g class="deer" :class="{ found: found.has(it.deer.id), run: it.hidden }" :style="it.hidden ? { '--from': `${it.runFrom}px` } : null" data-kind="deer" :data-id="it.deer.id">
              <circle v-if="found.has(it.deer.id)" cx="8" cy="-30" r="44" class="halo" />
              <g v-html="it.silhouette ? A.reindeerSilhouette() : A.reindeer(it.deer.rudolph)" />
              <rect :x="it.silhouette ? -40 : -30" :y="it.silhouette ? -76 : -66" :width="it.silhouette ? 96 : 76" :height="it.silhouette ? 86 : 68" fill="transparent" />
            </g>
          </g>

          <!-- 汽车：只能左右拖开 -->
          <g v-else-if="it.type === 'car'" :transform="`translate(${it.x + (st.car[it.si] ?? 0)} ${it.ground})`">
            <g class="car" :class="{ wiggle: st.wiggle[`car${it.si}`] }" data-kind="car" :data-si="it.si" v-html="it.html" />
          </g>

          <!-- 雪人：推倒 -->
          <g v-else-if="it.type === 'snowman'" :transform="`translate(${it.x} ${it.ground})`" data-kind="snowman" :data-si="it.si">
            <g class="snowman" :class="{ fallen: st.open[it.si], left: st.fall[it.si] === -1 }" v-html="it.html" />
          </g>

          <!-- 木箱：用手拖开 -->
          <g v-else-if="it.type === 'crate'" :transform="`translate(${it.x + (st.crate[it.si]?.dx ?? 0)} ${it.ground + (st.crate[it.si]?.dy ?? 0)})`">
            <g class="crate" :class="{ wiggle: st.wiggle[`crate${it.si}`] }" data-kind="crate" :data-si="it.si" v-html="it.html" />
          </g>

          <!-- 树林：扒开 -->
          <g v-else-if="it.type === 'forest'" :transform="`translate(${it.x} ${it.ground})`" data-kind="forest" :data-si="it.si">
            <!-- 树根前的雪堆：挡住躲在后面的驯鹿的腿；树扒开后雪堆还在 -->
            <ellipse cx="0" cy="2" rx="118" ry="22" fill="#f4f9ff" />
            <ellipse cx="-40" cy="-4" rx="40" ry="14" fill="#ffffff" /><ellipse cx="44" cy="-2" rx="46" ry="14" fill="#ffffff" />
            <g v-for="(tr, n) in it.trees" :key="n" class="tree" :class="[`t${n}`, { parted: st.open[it.si] }]">
              <g :transform="`translate(${tr.dx} 0) scale(${tr.s})`" v-html="tr.html" />
            </g>
          </g>

          <!-- 大礼物：打开 -->
          <g v-else-if="it.type === 'gift'" :transform="`translate(${it.x} ${it.ground})`" data-kind="gift" :data-si="it.si">
            <g class="gift-box" :class="{ open: st.open[it.si] }" v-html="it.box" />
            <g class="gift-lid" :class="{ open: st.open[it.si] }" v-html="it.lid" />
          </g>
        </template>
      </svg>

    </div>

    <div class="tray">
      <div v-for="n in total" :key="n" class="slot" :class="{ got: found.size >= n }"><Art name="reindeer" class="s-art" /></div>
    </div>
    <button v-if="failed && found.size === total" class="ginger-btn red wide" @click="finish">{{ t('level.submit') }}</button>
  </div>
</template>

<style scoped>
.rd { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; }
.viewport {
  position: relative; flex: 1; min-height: 240px; overflow: hidden; border-radius: 22px; touch-action: none;
  background: #eef5fc; margin: 4px 2px 6px;
  box-shadow: 0 0 0 5px var(--ginger), 0 0 0 8px var(--icing), 0 9px 0 8px var(--ginger-edge), 0 14px 24px rgba(0,0,0,.4);
}
.world { position: absolute; left: 0; top: 0; transform-origin: 0 0; will-change: transform; }

/* 动画（SVG 元素用 fill-box 当变换参照） */
.door-panel { transform-box: fill-box; transform-origin: left center; transition: transform .5s var(--bounce); }
.door-panel.open { transform: scaleX(.14); pointer-events: none; }
.curtain { transform-box: fill-box; transition: transform .5s ease; }
.curtain.l { transform-origin: left center; }
.curtain.r { transform-origin: right center; }
.curtain.open { transform: scaleX(.18); }
.bell { transform-box: fill-box; transform-origin: 50% 0; }
.bell.ring { animation: ring .9s ease-in-out; }
@keyframes ring { 15% { rotate: 28deg; } 35% { rotate: -24deg; } 55% { rotate: 16deg; } 75% { rotate: -8deg; } }
.car { cursor: grab; }
.car.wiggle { animation: wig .4s; }
.snowman { transform-box: fill-box; transform-origin: 70% 100%; transition: transform .8s cubic-bezier(.5, -0.2, .7, 1.3); }
.snowman.left { transform-origin: 30% 100%; }
.snowman.fallen { transform: rotate(84deg) translateX(6px); pointer-events: none; }
.snowman.fallen.left { transform: rotate(-84deg) translateX(-6px); }
.crate { cursor: grab; }
.crate.wiggle { animation: wig .4s; }
@keyframes wig { 25% { translate: -4px 0; } 75% { translate: 4px 0; } }
.tree { transform-box: fill-box; transform-origin: 50% 100%; transition: transform .7s var(--bounce); }
.tree.parted.t0 { transform: translateX(-80px) rotate(-14deg); }
.tree.parted.t1 { transform: translateX(110px) rotate(12deg); }
.tree.parted.t2 { transform: translateX(160px) rotate(18deg); }
.gift-lid { transform-box: fill-box; transform-origin: 50% 100%; transition: transform .6s var(--bounce), opacity .6s; }
.gift-lid.open { transform: translate(-60px, -70px) rotate(-40deg); opacity: 0; pointer-events: none; }
.gift-box { transition: transform .6s var(--bounce), opacity .6s; }
.gift-box.open { transform: translateX(80px); opacity: .15; pointer-events: none; }
.deer.run { animation: run-out 1.1s ease-out both; }
@keyframes run-out { 0% { translate: var(--from) 0; opacity: 0; } 35% { opacity: 1; } 100% { translate: 0 0; opacity: 1; } }
.halo { fill: rgba(244,192,78,.35); stroke: #f4c04e; stroke-width: 5; animation: halo 1.2s ease-in-out infinite alternate; }
@keyframes halo { to { fill: rgba(244,192,78,.55); } }

.tray { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; }
.slot { width: 52px; height: 52px; border-radius: 16px; background: rgba(0,0,0,.28); display: flex; align-items: center; justify-content: center; }
.s-art { width: 38px; height: 38px; filter: brightness(0) opacity(.35); transition: filter .4s; }
.slot.got { background: rgba(244,192,78,.22); box-shadow: 0 0 0 2px var(--gold); }
.slot.got .s-art { filter: none; animation: pop-in .6s var(--bounce); }
</style>
