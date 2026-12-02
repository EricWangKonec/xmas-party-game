<script setup>
// 雪橇关：驯鹿雪橇竞速，自动加速，只管转向（按住画面左/右半边，或手指拖着雪橇左右走；电脑上可用方向键）
// 吃礼物加速、撞雪堆减速、冲出赛道进深雪会变慢；前三名冲线就算过关，否则可以马上再来
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { SleighRace } from './sleigh/engine.js';
import { sfx } from '../lib/audio.js';

const props = defineProps({ level: Number, info: Object, submit: Function });
const { t } = useI18n();
const ANSWER = 'first-place';
const PASS_PLACE = 3; // 前三名过关

const canvas = ref(null);
const hud = ref({ state: 'loading', countdown: 3, rank: 6, total: 6, progress: 0, boost: false, finished: null });
const flash = ref(null);
const failed = ref(false);
let race = null, flashTimer, lastCount = null;

function onState(s) {
  hud.value = s;
  if (s.state === 'countdown' && s.countdown !== lastCount) { lastCount = s.countdown; sfx('tap'); }
  if (s.state === 'racing' && lastCount !== 0) { lastCount = 0; sfx('open'); }
  if (s.event) {
    flash.value = s.event; clearTimeout(flashTimer); flashTimer = setTimeout(() => (flash.value = null), 500);
    sfx(s.event === 'boost' ? 'open' : 'wrong');
  }
  if (s.state === 'finished' && s.event === null && !s._handled) {
    s._handled = true;
    if (s.finished.place <= PASS_PLACE) { sfx('success'); finish(1300); }
    else sfx('wrong');
  }
}
// celebrateMs：过关时马上提交，庆祝动画播完再弹通关窗口（重试按钮调用时为 0）
async function finish(celebrateMs = 0) {
  failed.value = false;
  if (!(await props.submit(ANSWER, { celebrateMs }))) failed.value = true;
}
function retry() { sfx('tap'); lastCount = null; race?.reset(); }

// ---------- 转向 ----------
// 两种手势都支持：
//   按住画面左 / 右半边不动 → 往那边持续转
//   手指按下后左右拖动（超过 8px）→ 雪橇直接跟着手指走（手指移动多少，雪橇移动多少）
const DRAG_START = 8;
const UNITS_PER_WIDTH = 2.6; // 手指划过整个画面宽度 ≈ 雪橇横移 2.6 个路宽单位（赛道两边是 -1~1）
const touches = new Map(); // pointerId → { x, x0, drag, anchorX, anchorPlayer }
let lastId = null;
function updateSteer() {
  if (!race) return;
  const t = lastId != null ? touches.get(lastId) : null;
  if (!t) { race.steer = 0; race.targetX = null; return; }
  const r = canvas.value.getBoundingClientRect();
  if (t.drag) {
    race.steer = 0;
    race.targetX = Math.max(-2.2, Math.min(2.2, t.anchorPlayer + ((t.x - t.anchorX) / r.width) * UNITS_PER_WIDTH));
  } else {
    race.targetX = null;
    race.steer = t.x < r.left + r.width / 2 ? -1 : 1;
  }
}
function onDown(e) {
  canvas.value.setPointerCapture?.(e.pointerId);
  touches.set(e.pointerId, { x: e.clientX, x0: e.clientX, drag: false });
  lastId = e.pointerId; updateSteer();
}
function onMove(e) {
  const t = touches.get(e.pointerId); if (!t) return;
  t.x = e.clientX;
  if (!t.drag && Math.abs(t.x - t.x0) > DRAG_START) { t.drag = true; t.anchorX = t.x; t.anchorPlayer = race?.playerX ?? 0; }
  if (e.pointerId === lastId) updateSteer();
}
function onUp(e) {
  touches.delete(e.pointerId);
  if (e.pointerId === lastId) lastId = touches.size ? [...touches.keys()].pop() : null;
  const t = lastId != null ? touches.get(lastId) : null;
  if (t?.drag) { t.anchorX = t.x; t.anchorPlayer = race?.playerX ?? 0; } // 换手指时不跳
  updateSteer();
}
function onKey(e) {
  if (!race) return;
  race.targetX = null;
  if (e.key === 'ArrowLeft') race.steer = e.type === 'keydown' ? -1 : (race.steer === -1 ? 0 : race.steer);
  if (e.key === 'ArrowRight') race.steer = e.type === 'keydown' ? 1 : (race.steer === 1 ? 0 : race.steer);
}

onMounted(() => {
  race = new SleighRace(canvas.value, { onState });
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
});
onBeforeUnmount(() => {
  race?.dispose(); clearTimeout(flashTimer);
  window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey);
});
</script>

<template>
  <div class="sl">
    <p class="q-text">{{ t('sleigh.question') }}</p>
    <div class="stage" :class="{ boost: flash === 'boost', bump: flash === 'bump' }">
      <canvas ref="canvas" class="scene" @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp" @contextmenu.prevent />

      <div v-if="hud.state === 'racing' || hud.state === 'finished'" class="hud">
        <div class="rank"><b>{{ hud.rank }}</b><small>/{{ hud.total }}</small></div>
        <div class="bar"><i :style="{ width: hud.progress * 100 + '%' }" /><span class="flag" /></div>
      </div>

      <Transition name="pop" mode="out-in">
        <div v-if="hud.state === 'countdown'" :key="hud.countdown" class="count">{{ hud.countdown > 0 ? hud.countdown : '' }}</div>
        <div v-else-if="hud.state === 'racing' && hud.progress < 0.03" key="go" class="count go">{{ t('sleigh.go') }}</div>
      </Transition>

      <div v-if="hud.state === 'racing'" class="arrows" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg>
        <svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" /></svg>
      </div>

      <Transition name="pop">
        <div v-if="hud.state === 'finished'" class="result ginger-panel">
          <p class="place">{{ t('sleigh.place', { n: hud.finished.place }) }}</p>
          <p v-if="hud.finished.place <= PASS_PLACE" class="pass">{{ t('sleigh.win') }}</p>
          <button v-if="hud.finished.place > PASS_PLACE" class="ginger-btn red wide" @click="retry">{{ t('sleigh.retry') }}</button>
          <button v-else-if="failed" class="ginger-btn red wide" @click="finish()">{{ t('level.submit') }}</button>
        </div>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.sl { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; }
.stage {
  position: relative; flex: 1; min-height: 260px; border-radius: 22px; overflow: hidden; margin: 4px 2px 6px;
  background: #0d1b2e;
  box-shadow: 0 0 0 5px var(--ginger), 0 0 0 8px var(--icing), 0 9px 0 8px var(--ginger-edge), 0 14px 24px rgba(0,0,0,.4);
  transition: box-shadow .2s;
}
.stage.boost { box-shadow: 0 0 0 5px var(--gold), 0 0 0 8px var(--icing), 0 9px 0 8px var(--ginger-edge), 0 0 30px 6px rgba(244,192,78,.6); }
.stage.bump { animation: shake .4s; }
.scene { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.hud { position: absolute; left: 10px; right: 10px; top: 10px; display: flex; align-items: center; gap: 10px; pointer-events: none; }
.rank { min-width: 64px; padding: 2px 12px; border-radius: 14px; background: rgba(11,22,38,.7); font-weight: 900; text-align: center; }
.rank b { font-size: 26px; color: var(--gold); }
.rank small { font-size: 14px; opacity: .8; }
.bar { position: relative; flex: 1; height: 10px; border-radius: 5px; background: rgba(255,255,255,.25); overflow: visible; }
.bar i { position: absolute; inset: 0 auto 0 0; border-radius: 5px; background: repeating-linear-gradient(-45deg, #fff 0 6px, var(--red) 6px 12px); }
.flag { position: absolute; right: -4px; top: -6px; width: 10px; height: 22px; background: repeating-linear-gradient(0deg, #222 0 5px, #fff 5px 10px); border-radius: 2px; }
.count { position: absolute; left: 50%; top: 38%; translate: -50% -50%; font-size: 96px; font-weight: 900; color: #fff; text-shadow: 0 6px 0 var(--red-dark), 0 10px 30px rgba(0,0,0,.5); pointer-events: none; }
.count.go { font-size: 64px; color: var(--gold); }
.arrows { position: absolute; left: 0; right: 0; bottom: 12px; display: flex; justify-content: space-between; padding: 0 16px; pointer-events: none; }
.arrows svg { width: 40px; height: 40px; fill: none; stroke: rgba(255,255,255,.45); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
.result { position: absolute; left: 50%; top: 50%; translate: -50% -50%; width: min(300px, 86%); display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; padding: 22px 18px; }
.result > * { position: relative; }
.place { margin: 0; font-size: 26px; font-weight: 900; }
.pass { margin: -6px 0 0; font-size: 18px; font-weight: 900; color: var(--gold); }
.need { margin: -6px 0 0; font-size: 14px; color: var(--muted); }
</style>
