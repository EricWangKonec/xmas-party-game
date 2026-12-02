<script setup>
// 铃铛关：铃铛记忆（类似经典的 Simon Says）
// 5 个铃铛各一个音（C D E F G）。系统依次亮起并敲响一串，玩家照着敲回去；
// 第 1 轮 3 个音，每轮多 1 个，敲对 7 个音的那轮就过关，最后用铃铛奏一段 Jingle Bells
// 敲错只重来这一轮；可以随时「再听一遍」。每队的序列由队伍码决定（同队一样）
// 音色用 Web Audio 现场合成；静音时不出声，但铃铛照样会亮、会摇
import { computed, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { store, showToast } from '../lib/store.js';
import { audioState, sfx } from '../lib/audio.js';

const props = defineProps({ level: Number, info: Object, submit: Function });
const { t } = useI18n();
const ANSWER = 'jingle-memory';

const BELLS = [
  { note: 'C', freq: 523.25, color: '#d8343f', dark: '#9e1d2a' },
  { note: 'D', freq: 587.33, color: '#e8733a', dark: '#a8501f' },
  { note: 'E', freq: 659.25, color: '#f4c04e', dark: '#c98d1a' },
  { note: 'F', freq: 698.46, color: '#2f8f5b', dark: '#1d5e3b' },
  { note: 'G', freq: 783.99, color: '#3f6fb5', dark: '#294c80' },
];
const ROUNDS = [3, 4, 5, 6, 7];

// 本队的序列（同一个音不连续出现 3 次）
function makeSeq(seed) {
  let a = [...seed].reduce((s, ch) => (s * 33 + ch.charCodeAt(0)) >>> 0, 5381);
  const rnd = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const seq = [];
  while (seq.length < 7) {
    const n = Math.floor(rnd() * 5);
    if (seq.length >= 2 && seq[seq.length - 1] === n && seq[seq.length - 2] === n) continue;
    seq.push(n);
  }
  return seq;
}
const seq = makeSeq(`${store.team?.code ?? 'x'}-bells`);

// ---------- 铃铛音色 ----------
let ac = null;
function ensureAudio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; } }
  if (ac?.state === 'suspended') ac.resume();
}
function ring(i, dur = 1.4) {
  if (!audioState.on || !ac) return;
  const f = BELLS[i].freq, now = ac.currentTime;
  const out = ac.createGain(); out.gain.value = 0.32; out.connect(ac.destination);
  // 铃铛的泛音：基音 + 几个不和谐泛音，各自衰减
  [[1, 1, 1], [2, 0.5, 0.7], [2.76, 0.35, 0.5], [5.4, 0.18, 0.25], [8.93, 0.08, 0.15]].forEach(([ratio, amp, d]) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = f * ratio;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur * d);
    o.connect(g); g.connect(out); o.start(now); o.stop(now + dur * d + 0.05);
  });
}

// ---------- 游戏流程 ----------
const phase = ref('ready'); // ready | listen | input | won
const round = ref(0);
const pos = ref(0);
const lit = ref(-1);
const shake = ref(false);
const failed = ref(false);
let timers = [];
const later = (ms, fn) => timers.push(setTimeout(fn, ms));
const need = computed(() => ROUNDS[round.value]);

function flash(i, ms) {
  lit.value = i; ring(i);
  later(ms, () => { if (lit.value === i) lit.value = -1; });
}
function playRound() {
  timers.forEach(clearTimeout); timers = [];
  phase.value = 'listen'; pos.value = 0; lit.value = -1;
  const step = Math.max(480, 700 - round.value * 50);
  for (let k = 0; k < need.value; k++) later(500 + k * step, () => flash(seq[k], step * 0.7));
  later(500 + need.value * step, () => { phase.value = 'input'; });
}
function start() { ensureAudio(); sfx('tap'); round.value = 0; playRound(); }
function replay() { if (phase.value !== 'input') return; ensureAudio(); playRound(); }

function press(i) {
  ensureAudio();
  if (phase.value !== 'input') return;
  flash(i, 300);
  if (i !== seq[pos.value]) {
    phase.value = 'listen';
    shake.value = true; later(450, () => (shake.value = false));
    sfx('wrong');
    showToast(t('bells.wrong'), 1600);
    later(1300, playRound);
    return;
  }
  pos.value++;
  if (pos.value === need.value) {
    phase.value = 'listen';
    if (round.value === ROUNDS.length - 1) return later(600, win);
    later(700, () => { round.value++; playRound(); });
  }
}

// 过关：铃铛奏一段 Jingle Bells（E E E, E E E, E G C D E）
function win() {
  phase.value = 'won';
  const tune = [[2, 1], [2, 1], [2, 2], [2, 1], [2, 1], [2, 2], [2, 1], [4, 1], [0, 1.5], [1, 0.5], [2, 4]];
  let tt = 200;
  for (const [n, beats] of tune) { later(tt, () => flash(n, 220 * beats)); tt += 260 * beats; }
  finish(tt + 300); // 马上提交，奏完曲子再弹通关窗口
}
// celebrateMs：过关时马上提交，庆祝动画播完再弹通关窗口（重试按钮调用时为 0）
async function finish(celebrateMs = 0) {
  failed.value = false;
  if (!(await props.submit(ANSWER, { celebrateMs }))) failed.value = true;
}
onBeforeUnmount(() => { timers.forEach(clearTimeout); ac?.close?.(); });

// 5 个铃铛摆成一道弧
const layout = BELLS.map((_, i) => {
  const a = Math.PI * (0.92 - (i / 4) * 0.84);
  return { left: 50 + Math.cos(a) * 40 + '%', top: 58 - Math.sin(a) * 34 + '%' };
});
</script>

<template>
  <div class="bl">
    <p class="q-text">{{ t('bells.question') }}</p>
    <div class="stage" :class="{ shake }">
      <div class="rounds">
        <i v-for="(n, k) in ROUNDS" :key="k" :class="{ done: k < round || phase === 'won', now: k === round && phase !== 'won' }">{{ n }}</i>
      </div>

      <button v-for="(b, i) in BELLS" :key="i" class="bell" :class="{ lit: lit === i }" :style="{ ...layout[i], '--c': b.color, '--d': b.dark }" :disabled="phase !== 'input'" @pointerdown.prevent="press(i)">
        <svg viewBox="0 0 64 64">
          <circle cx="32" cy="54" r="5" :fill="b.dark" />
          <path d="M32 13 C22 13 18 21 18 31 V40 L12 48 H52 L46 40 V31 C46 21 42 13 32 13Z" :fill="b.color" :stroke="b.dark" stroke-width="2" />
          <path d="M23 38 V31 C23 24 26 19 30 18" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".55" />
          <rect x="12" y="45" width="40" height="4" rx="2" :fill="b.dark" />
          <path d="M32 11 Q22 2 19 9 Q20 14 32 12Z M32 11 Q42 2 45 9 Q44 14 32 12Z" fill="#fffaf0" />
          <circle cx="32" cy="11.5" r="3" fill="#ead9bf" />
        </svg>
        <span class="note">{{ b.note }}</span>
      </button>

      <div class="status">
        <template v-if="phase === 'ready'">
          <button class="ginger-btn red" @click="start">{{ t('bells.start') }}</button>
        </template>
        <template v-else-if="phase === 'listen'"><span class="lbl">{{ t('bells.listen') }}</span></template>
        <template v-else-if="phase === 'input'">
          <span class="lbl you">{{ t('bells.yourTurn') }} {{ pos }} / {{ need }}</span>
          <button class="ginger-btn small" @click="replay">{{ t('bells.replay') }}</button>
        </template>
        <template v-else-if="phase === 'won'">
          <span class="lbl win">{{ t('bells.win') }}</span>
          <button v-if="failed" class="ginger-btn red small" @click="finish()">{{ t('level.submit') }}</button>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.bl { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; }
.stage {
  position: relative; flex: 1; min-height: 320px; border-radius: 22px; overflow: hidden; margin: 4px 2px 6px;
  background: radial-gradient(circle at 50% 40%, #3a2b52, #160f26 80%);
  box-shadow: 0 0 0 5px var(--ginger), 0 0 0 8px var(--icing), 0 9px 0 8px var(--ginger-edge), 0 14px 24px rgba(0,0,0,.4);
}
.rounds { position: absolute; top: 14px; left: 0; right: 0; display: flex; justify-content: center; gap: 8px; }
.rounds i { width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-style: normal; font-weight: 900; font-size: 14px; background: rgba(255,255,255,.12); color: rgba(255,255,255,.6); }
.rounds i.now { background: var(--gold); color: var(--text-dark); transform: scale(1.15); }
.rounds i.done { background: var(--green); color: #fff; }
.bell {
  position: absolute; translate: -50% -50%; width: min(26%, 108px); aspect-ratio: 1; border: 0; padding: 0; background: none; cursor: pointer;
  display: flex; flex-direction: column; align-items: center; transform-origin: 50% 10%;
  filter: brightness(.72) saturate(.8); transition: filter .15s;
}
.bell svg { width: 100%; height: 100%; filter: drop-shadow(0 6px 6px rgba(0,0,0,.4)); }
.bell.lit { filter: brightness(1.15) saturate(1.1); animation: ring-bell .5s ease-in-out; }
.bell.lit svg { filter: drop-shadow(0 0 18px var(--c)) drop-shadow(0 0 6px #fff); }
.bell:disabled { cursor: default; }
@keyframes ring-bell { 20% { rotate: 18deg; } 45% { rotate: -14deg; } 70% { rotate: 8deg; } }
.note { margin-top: -6px; font-weight: 900; font-size: 14px; color: rgba(255,255,255,.65); }
.status { position: absolute; left: 0; right: 0; bottom: 18px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
.lbl { font-weight: 900; font-size: 18px; text-shadow: 0 2px 0 rgba(0,0,0,.4); }
.lbl.you { color: var(--gold); }
.lbl.win { color: var(--gold); font-size: 22px; }
</style>
