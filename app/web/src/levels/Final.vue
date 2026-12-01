<script setup>
// 第 7 关：雪的线索 —— 从六组多语言词语里选出「雪」相关线索最多的一组
// 每组一屏，左右滑动（或点两侧箭头 / 下方字母）切换；点词语复制，方便查词
// 选错会全队锁定（服务器判定 + 推送到每位队员手机一起倒计时）
import { computed, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Art from '../components/Art.vue';
import Icon from '../components/Icon.vue';
import Modal from '../components/Modal.vue';
import { FINAL_GROUPS } from './final-puzzle.js';
import { store, showToast } from '../lib/store.js';
import { sfx } from '../lib/audio.js';
import { fmtMs } from '../lib/format.js';
import { copyText } from '../lib/copy.js';

const props = defineProps({ level: Number, info: Object, submit: Function });
const { t } = useI18n();
const LETTERS = 'ABCDEF';

// 本队的分组顺序（服务器下发的 1~6 排列），界面字母按位置重新编
const groups = computed(() => {
  const order = props.info?.groupOrder ?? [1, 2, 3, 4, 5, 6];
  return order.map((n, i) => ({ ...FINAL_GROUPS[n - 1], label: LETTERS[i] }));
});
const devLabel = computed(() => groups.value.find((g) => g.id === props.info?.devAnswer)?.label);

// ---- 轮播 ----
const track = ref(null);
const cur = ref(0);
function onScroll() {
  const el = track.value;
  if (el) cur.value = Math.max(0, Math.min(groups.value.length - 1, Math.round(el.scrollLeft / el.clientWidth)));
}
function go(i) {
  const el = track.value;
  if (!el || i < 0 || i >= groups.value.length) return;
  sfx('tap');
  el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
}
const current = computed(() => groups.value[cur.value]);

// ---- 复制词语 ----
const flash = ref('');
async function copyWord(w, key) {
  const ok = await copyText(w);
  if (ok) {
    sfx('tap');
    flash.value = key; setTimeout(() => flash.value === key && (flash.value = ''), 700);
    showToast(t('final.copied', { w }), 1600);
  } else {
    showToast(t('final.copyFail'));
  }
}

// ---- 全队锁定倒计时 ----
if (props.info?.teamLockMs) store.lockouts = { ...store.lockouts, [props.level]: { until: Date.now() + props.info.teamLockMs, by: null } };
const now = ref(Date.now());
const tick = setInterval(() => (now.value = Date.now()), 250);
onBeforeUnmount(() => clearInterval(tick));
const lock = computed(() => store.lockouts[props.level]);
const lockLeft = computed(() => Math.max(0, (lock.value?.until ?? 0) - now.value));

// ---- 提交 ----
const confirming = ref(false);
const busy = ref(false);
function ask() {
  if (lockLeft.value) return;
  sfx('tap');
  confirming.value = true;
}
async function send() {
  confirming.value = false;
  busy.value = true;
  await props.submit(current.value.id);
  busy.value = false;
}
</script>

<template>
  <div class="final">
    <p class="q-text">{{ t('final.question') }}</p>
    <p v-if="devLabel" class="dev">{{ t('level.devAnswer', { answer: devLabel }) }}</p>

    <div class="board">
      <div class="carousel">
        <div ref="track" class="track" @scroll.passive="onScroll">
          <section v-for="(g, i) in groups" :key="g.id" class="slide">
            <div class="card" :class="i % 2 ? 'green' : 'red'">
              <div class="head">{{ t('final.group', { g: g.label }) }}</div>
              <ul>
                <li v-for="(w, j) in g.words" :key="j">
                  <span v-if="typeof w === 'object'" class="word art"><Art :name="w.art" class="w-art" /></span>
                  <span v-else class="word" :class="{ flash: flash === `${g.id}-${j}` }" role="button" @click="copyWord(w, `${g.id}-${j}`)">
                    <span class="txt">{{ w }}</span>
                    <svg class="copy" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M5 15V6a2 2 0 012-2h8" /></svg>
                  </span>
                </li>
              </ul>
            </div>
          </section>
        </div>
        <button class="nav prev cookie-btn" :class="{ hidden: cur === 0 }" aria-label="prev" @click="go(cur - 1)"><Icon name="back" /></button>
        <button class="nav next cookie-btn" :class="{ hidden: cur === groups.length - 1 }" aria-label="next" @click="go(cur + 1)"><Icon name="back" /></button>
      </div>

      <div class="dots">
        <button v-for="(g, i) in groups" :key="g.id" class="dot" :class="{ on: cur === i }" @click="go(i)">{{ g.label }}</button>
      </div>
    </div>

    <!-- 答错后全队等待：题目照常能看、能滑、能复制词语，只是不能提交 -->
    <div class="submit-bar">
      <Transition name="pop">
        <div v-if="lockLeft > 0" class="lock-note">
          <Art name="hourglass" class="hg" />
          <span>{{ lock?.by ? t('final.lockedBy', { name: lock.by }) : t('final.locked') }}</span>
        </div>
      </Transition>
      <button class="ginger-btn red wide" :disabled="busy || lockLeft > 0" @click="ask">
        <template v-if="lockLeft > 0">{{ t('final.waitSubmit', { t: fmtMs(lockLeft + 999) }) }}</template>
        <template v-else>{{ t('final.submitGroup', { g: current?.label }) }}</template>
      </button>
    </div>

    <Modal :open="confirming" @close="confirming = false">
      <div class="confirm">
        <p>{{ t('final.confirm', { g: current?.label }) }}</p>
        <button class="ginger-btn red wide" @click="send">{{ t('final.submitGroup', { g: current?.label }) }}</button>
      </div>
    </Modal>
  </div>
</template>

<style scoped>
.final { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; }
.dev { margin: -4px 0 0; text-align: center; font-weight: 900; color: var(--gold); }

.board { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; }

/* ---- 轮播：横向滚动 + 吸附，每组一屏 ---- */
.carousel { position: relative; flex: 1; min-height: 0; margin: 0 -16px; }
.track { height: 100%; display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
.track::-webkit-scrollbar { display: none; }
.slide { flex: 0 0 100%; height: 100%; scroll-snap-align: center; scroll-snap-stop: always; padding: 6px 44px 14px; }
.card {
  height: 100%; display: flex; flex-direction: column;
  background: var(--icing); color: var(--text-dark); border-radius: 22px; overflow: hidden;
  box-shadow: inset 0 -4px 0 var(--icing-shadow), 0 6px 0 var(--ginger-edge), 0 10px 18px rgba(0,0,0,.3);
}
.head {
  padding: 8px 4px; font-weight: 900; font-size: 19px; color: #fff; text-align: center;
  background: repeating-linear-gradient(-45deg, rgba(255,255,255,.14) 0 7px, transparent 7px 14px), var(--red);
}
.green .head { background: repeating-linear-gradient(-45deg, rgba(255,255,255,.14) 0 7px, transparent 7px 14px), var(--green); }
/* 词语按卡片高度平均分配：屏幕高就松一点，屏幕矮就紧一点 */
ul { flex: 1; min-height: 0; overflow-y: auto; list-style: none; margin: 0; padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 7px; }
li { flex: 1 0 auto; display: flex; }
li > .word { flex: 1; }
.word {
  position: relative; display: flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 44px; padding: 6px 36px; border-radius: 12px; cursor: pointer;
  background: rgba(184,115,58,.12); font-size: 20px; font-weight: 800; line-height: 1.2; text-align: center;
  -webkit-user-select: text; user-select: text; word-break: break-word;
  transition: background .2s, transform .15s var(--bounce);
}
.word:active { transform: scale(.97); }
.word.flash { background: rgba(47,143,91,.28); }
.word.art { cursor: default; }
.copy { position: absolute; right: 10px; width: 18px; height: 18px; opacity: .45; }
.w-art { width: 30px; height: 30px; }

.nav { position: absolute; top: 50%; translate: 0 -50%; width: 38px; height: 38px; z-index: 2; transition: opacity .2s; }
.nav :deep(svg) { width: 20px; height: 20px; }
.prev { left: 4px; }
.next { right: 4px; }
.next :deep(svg) { transform: scaleX(-1); }
.nav.hidden { opacity: 0; pointer-events: none; }
/* 箭头按钮不要糖霜虚线，箭头更清楚 */
.nav::before { display: none; }
.nav :deep(svg) { width: 22px; height: 22px; stroke-width: 3.4; }

.dots { display: flex; justify-content: center; gap: 8px; }
.dot {
  width: 34px; height: 34px; border: 0; border-radius: 50%; cursor: pointer;
  background: rgba(255,255,255,.16); color: var(--text); font-weight: 900; font-size: 15px;
  transition: transform .2s var(--bounce), background .2s;
}
.dot.on { background: var(--gold); color: var(--text-dark); transform: scale(1.15); box-shadow: 0 3px 0 #a3700f; }

.lock-note {
  display: flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: 12px;
  background: rgba(11,22,38,.75); font-size: 13px; font-weight: 800; color: var(--gold);
}
.hg { width: 20px; height: 20px; animation: flip 2.4s ease-in-out infinite; }
@keyframes flip { 0%, 40% { rotate: 0deg; } 50%, 90% { rotate: 180deg; } 100% { rotate: 360deg; } }
.submit-bar .ginger-btn:disabled { font-variant-numeric: tabular-nums; }

.submit-bar { flex: none; display: flex; flex-direction: column; align-items: center; gap: 8px; }
.submit-bar .ginger-btn { max-width: 420px; }
.confirm { position: relative; display: flex; flex-direction: column; gap: 16px; text-align: center; font-weight: 900; font-size: 17px; padding: 30px 6px 0; }
.confirm p { margin: 0; }
</style>
