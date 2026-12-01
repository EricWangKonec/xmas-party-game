<script setup>
// 圣诞树关：东西一个个抛上来，划中适合挂在树上的（+10），别碰不该挂的（-15），错过不算
// 结束后把选中的所有东西挂到大圣诞树上（选错的鞋子、咸鱼也挂上去，图个乐），达到及格线过关
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Art from '../components/Art.vue';
import { TreeCatch, buildSchedule } from './tree/engine.js';
import { ITEMS } from './tree/items.js';
import { sfx } from '../lib/audio.js';

const props = defineProps({ level: Number, info: Object, submit: Function });
const { t } = useI18n();
const ANSWER = 'tree-decorated';
const PASS = 150;
const MAX = buildSchedule().maxScore;

const canvas = ref(null);
const phase = ref('countdown'); // countdown | play | result
const count = ref(3);
const score = ref(0);
const bump = ref(null);
const result = ref(null);
const failed = ref(false);
let game = null, timers = [];

function countdown() {
  phase.value = 'countdown'; count.value = 3; score.value = 0; result.value = null;
  timers.forEach(clearTimeout); timers = [];
  [3, 2, 1].forEach((n, i) => timers.push(setTimeout(() => { count.value = n; sfx('tap'); }, i * 800)));
  timers.push(setTimeout(() => { phase.value = 'play'; sfx('open'); game.start(); }, 2400));
}
function onPick({ good, score: s }) {
  score.value = s;
  sfx(good ? 'tap' : 'wrong');
  bump.value = good ? 'up' : 'down';
  timers.push(setTimeout(() => (bump.value = null), 300));
}
function onEnd(r) {
  result.value = { ...r, pass: r.score >= PASS, slots: layout(r.picked) };
  phase.value = 'result';
  sfx(r.score >= PASS ? 'success' : 'wrong');
  if (r.score >= PASS) timers.push(setTimeout(finish, 3200));
}
async function finish() {
  failed.value = false;
  if (!(await props.submit(ANSWER))) failed.value = true;
}

// 把选中的东西排到树上：从上往下一层层，每层左右交错
function layout(picked) {
  const slots = [];
  for (let row = 0; row < 9; row++) {
    const y = 84 + row * 30;
    const half = 22 + row * 15;
    const n = Math.max(1, Math.floor((half * 2) / 30));
    for (let k = 0; k < n; k++) slots.push({ x: 150 - half + (k + 0.5) * (half * 2 / n) + (row % 2 ? 8 : -8), y });
  }
  // 洗一下顺序（固定的），看起来更随意
  const order = slots.map((_, i) => i).sort((a, b) => ((a * 37) % 53) - ((b * 37) % 53));
  return picked.slice(0, slots.length).map((id, i) => ({ id, ...slots[order[i]], rot: ((i * 47) % 30) - 15, bad: !ITEMS[id].good }));
}

onMounted(async () => {
  game = new TreeCatch(canvas.value, { onPick, onEnd });
  if (props.info?.devAnswer) window.__treeCatch = game; // 仅测试模式
  await game.ready;
  countdown();
});
onBeforeUnmount(() => { game?.dispose(); timers.forEach(clearTimeout); });
const passPct = computed(() => (PASS / MAX) * 100);
</script>

<template>
  <div class="tr">
    <p class="q-text">{{ t('tree.question', { pass: PASS }) }}</p>
    <div class="stage">
      <div class="hud">
        <div class="score" :class="bump">{{ score }}</div>
        <div class="meter">
          <i :style="{ width: Math.max(0, Math.min(100, (score / MAX) * 100)) + '%' }" :class="{ ok: score >= PASS }" />
          <span class="line" :style="{ left: passPct + '%' }"><b>{{ PASS }}</b></span>
        </div>
      </div>
      <canvas ref="canvas" class="scene" />
      <Art name="tree" class="mini-tree" />

      <Transition name="pop">
        <div v-if="phase === 'countdown'" :key="count" class="count">{{ count }}</div>
      </Transition>

      <Transition name="pop">
        <div v-if="phase === 'result' && result" class="result">
          <svg class="big-tree" viewBox="0 0 300 380">
            <rect x="135" y="330" width="30" height="40" fill="#5c2f15" />
            <path d="M150 40 L225 150 H75Z M150 100 L260 250 H40Z M150 170 L290 340 H10Z" fill="#1f7046" />
            <path d="M150 40 L225 150 H75Z" fill="#2f8f5b" />
            <path d="M30 330 Q150 300 270 320 M60 240 Q150 215 240 235 M95 150 Q150 135 210 148" stroke="#f4c04e" stroke-width="4" fill="none" />
            <polygon points="150,8 158,28 180,29 163,42 169,63 150,51 131,63 137,42 120,29 142,28" fill="#f4c04e" stroke="#c98d1a" stroke-width="2" />
            <g v-for="(s, i) in result.slots" :key="i" class="hang" :style="{ animationDelay: (0.25 + i * 0.07) + 's' }">
              <g :transform="`translate(${s.x} ${s.y}) rotate(${s.rot}) scale(${s.bad ? 0.55 : 0.45}) translate(-32 -32)`" v-html="ITEMS[s.id].svg" />
            </g>
          </svg>
          <div class="ginger-panel verdict">
            <p class="sc">{{ result.score }} <small>/ {{ t('tree.passLine', { pass: PASS }) }}</small></p>
            <p class="msg">{{ result.pass ? t('tree.win') : t('tree.fail') }}</p>
            <button v-if="!result.pass" class="ginger-btn red wide" @click="sfx('tap'); countdown()">{{ t('tree.retry') }}</button>
            <button v-else-if="failed" class="ginger-btn red wide" @click="finish">{{ t('level.submit') }}</button>
          </div>
        </div>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.tr { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; }
.stage {
  position: relative; flex: 1; min-height: 280px; border-radius: 22px; overflow: hidden; margin: 4px 2px 6px;
  background: radial-gradient(circle at 50% 30%, #2c5786, #0d1b2e 75%);
  box-shadow: 0 0 0 5px var(--ginger), 0 0 0 8px var(--icing), 0 9px 0 8px var(--ginger-edge), 0 14px 24px rgba(0,0,0,.4);
}
.scene { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; -webkit-user-select: none; user-select: none; }
.hud { position: absolute; left: 12px; right: 12px; top: 10px; z-index: 2; display: flex; align-items: center; gap: 12px; pointer-events: none; }
.score { min-width: 64px; text-align: center; font-size: 28px; font-weight: 900; padding: 0 10px; border-radius: 14px; background: rgba(11,22,38,.7); transition: transform .2s var(--bounce); }
.score.up { transform: scale(1.2); color: #7dff9b; }
.score.down { transform: scale(.9); color: #ff6b6b; }
.meter { position: relative; flex: 1; height: 12px; border-radius: 6px; background: rgba(255,255,255,.2); }
.meter i { position: absolute; inset: 0 auto 0 0; border-radius: 6px; background: var(--red); transition: width .25s; }
.meter i.ok { background: var(--green); }
.line { position: absolute; top: -6px; width: 3px; height: 24px; background: var(--gold); }
.line b { position: absolute; top: 24px; left: 50%; translate: -50% 0; font-size: 11px; color: var(--gold); }
.mini-tree { position: absolute; right: 10px; bottom: 10px; width: 52px; height: 52px; opacity: .85; pointer-events: none; }
.count { position: absolute; left: 50%; top: 45%; translate: -50% -50%; font-size: 96px; font-weight: 900; text-shadow: 0 6px 0 var(--red-dark), 0 10px 30px rgba(0,0,0,.5); pointer-events: none; }
.result { position: absolute; inset: 0; z-index: 3; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 40px 12px 14px; background: radial-gradient(circle at 50% 35%, #2c5786, #0d1b2e 80%); }
.big-tree { flex: 1; min-height: 0; width: 100%; max-width: 340px; }
.hang { animation: hang .55s var(--bounce) both; transform-box: fill-box; transform-origin: 50% 0; }
@keyframes hang { from { opacity: 0; transform: translateY(-40px) scale(.4); } to { opacity: 1; transform: none; } }
.verdict { width: min(320px, 100%); display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 16px; text-align: center; }
.verdict > * { position: relative; margin: 0; }
.sc { font-size: 34px; font-weight: 900; line-height: 1; }
.sc small { font-size: 14px; color: var(--muted); }
.msg { font-weight: 900; font-size: 17px; }
</style>
