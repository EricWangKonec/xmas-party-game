<script setup>
// 通关结尾：
//   ① 关卡里拿到的 6 个数字按袜子顺序摆出来（是乱的）→ 圣诞老人一对对调换，排成正确的开门密码（重点）
//   ② 密码一位位滚进门上的密码锁、锁弹开 → ③ 门打开，圣诞老人走出来 → ④ 礼物飞到每位队员名字上
// 名次 / 奖牌不在手机上显示（以现场真的开门为准，由主持人在大屏上颁）
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Art from '../components/Art.vue';
import { store } from '../lib/store.js';
import { sfx } from '../lib/audio.js';

const { t } = useI18n();
const code = computed(() => store.team?.lockCode ?? '------');
const members = computed(() => store.team?.members ?? []);

// ---------- 乱序数字 → 正确顺序 ----------
// 选关页上 6 只袜子的顺序（store.team.order）就是玩家看到数字的顺序；每个数字对到密码里的位置
const TILE = 46; // 每格宽度 + 间距（px）
const tiles = ref([]);    // [{ d, pos, target, lift }]
const sorterX = ref(null); // 圣诞老人在哪两格之间（px，null = 不显示）
const sorted = ref(false);
function buildTiles() {
  const c = code.value;
  const team = store.team;
  const digits = (team?.order ?? []).map((id) => team.levels[id]?.digit);
  if (digits.length !== 6 || digits.some((d) => d == null)) {
    tiles.value = [...c].map((d, i) => ({ d, pos: i, target: i, lift: false }));
    return;
  }
  const used = new Set();
  tiles.value = digits.map((d, k) => {
    let target = [...c].findIndex((x, p) => x === String(d) && !used.has(p));
    if (target < 0) target = [...Array(6).keys()].find((p) => !used.has(p));
    used.add(target);
    return { d: String(d), pos: k, target, lift: false };
  });
}
// 选择排序的每一步交换：[a 格, b 格]
function swapSteps() {
  const arr = tiles.value.map((t) => t.target); // 第 i 格上的数字该去哪
  const steps = [];
  for (let i = 0; i < 6; i++) {
    if (arr[i] === i) continue;
    const j = arr.indexOf(i);
    steps.push([i, j]);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return steps;
}
function doSwap(a, b) {
  const ta = tiles.value.find((t) => t.pos === a), tb = tiles.value.find((t) => t.pos === b);
  ta.lift = tb.lift = true;
  sorterX.value = ((a + b) / 2) * TILE + 20;
  at(350, () => { ta.pos = b; tb.pos = a; sfx('tap'); });
  at(850, () => { ta.lift = tb.lift = false; });
}

// ---------- 开门 ----------
const phase = ref(0);      // 0 门关着 1 输密码 2 锁开 3 门开 4 圣诞老人出现 5 送礼物 6 完成
const shown = ref(0);      // 已经滚进锁里的密码位数
const giftsOut = ref(0);   // 已经送出的礼物数
const santaEl = ref(null);
const chipEls = ref([]);
const offsets = ref([]);
let timers = [];
const at = (ms, fn) => timers.push(setTimeout(fn, ms));

async function measure() {
  await nextTick();
  const s = santaEl.value?.getBoundingClientRect();
  if (!s) return;
  const sx = s.left + s.width / 2, sy = s.top + s.height * 0.6;
  offsets.value = chipEls.value.map((el) => {
    const r = el.getBoundingClientRect();
    return { dx: sx - (r.left + r.width / 2), dy: sy - (r.top + r.height / 2) };
  });
}

function play() {
  timers.forEach(clearTimeout); timers = [];
  buildTiles();
  phase.value = 0; shown.value = 0; giftsOut.value = 0; sorted.value = false; sorterX.value = null;
  // ① 圣诞老人排数字
  const steps = swapSteps();
  at(500, () => (sorterX.value = 2.5 * TILE + 20));
  steps.forEach(([a, b], i) => at(1200 + i * 1000, () => doSwap(a, b)));
  const done = 1200 + Math.max(1, steps.length) * 1000;
  at(done, () => { sorted.value = true; sorterX.value = null; sfx('open'); });
  // ② 密码滚进锁 → ③ 开门 → ④ 送礼物
  const b = done + 900;
  at(b, () => (phase.value = 1));
  for (let i = 1; i <= 6; i++) at(b + i * 380, () => { shown.value = i; sfx('tap'); });
  at(b + 2600, () => { phase.value = 2; sfx('open'); });
  at(b + 3200, () => (phase.value = 3));
  at(b + 4200, () => { phase.value = 4; measure(); });
  const n = members.value.length;
  for (let i = 1; i <= n; i++) at(b + 4900 + i * 450, () => { phase.value = 5; giftsOut.value = i; sfx('tap'); });
  at(b + 5200 + n * 450 + 500, () => { phase.value = 6; sfx('success'); });
}
onMounted(play);
// 门锁密码后补上了（池子用完时建的队）：数字和密码都会变，重新排一遍
watch(code, (c, old) => { if (old !== '------' && c !== old) play(); });
const lockReady = computed(() => store.team?.lockReady !== false);
onBeforeUnmount(() => timers.forEach(clearTimeout));
</script>

<template>
  <div class="page finale">
    <div class="col">
      <h2 class="page-title">{{ t('finale.title') }}</h2>

      <!-- 圣诞老人把乱序的数字排成正确的密码 -->
      <div class="code-card ginger-panel" :class="{ done: sorted }">
        <div class="lbl">{{ sorted ? t('finale.step2') : t('finale.sorting') }}</div>
        <div class="tiles" :style="{ width: 6 * TILE - 6 + 'px' }">
          <Transition name="pop"><span v-if="sorterX !== null" class="sorter" :style="{ left: sorterX + 'px' }"><Art name="santa" /></span></Transition>
          <span v-for="(tl, k) in tiles" :key="k" class="tile" :class="{ lift: tl.lift, ok: sorted }" :style="{ left: tl.pos * TILE + 'px' }">{{ tl.d }}</span>
        </div>
      </div>
      <p v-if="!lockReady" class="not-ready ginger-panel">{{ t('finale.notReady') }}</p>
      <p class="step" :class="{ dim: phase > 0 }">{{ t('finale.step1') }}</p>

      <!-- 门 -->
      <div class="scene" :class="`p${phase}`">
        <div class="doorway">
          <div class="glow" />
          <div ref="santaEl" class="santa" :class="{ out: phase >= 4 }"><Art name="santa-full" /></div>
        </div>
        <div class="door">
          <svg viewBox="0 0 160 230" class="door-svg" aria-hidden="true">
            <rect x="0" y="0" width="160" height="230" rx="10" fill="#7a3f1d" />
            <rect x="0" y="0" width="160" height="230" rx="10" fill="url(#wood)" />
            <defs>
              <pattern id="wood" width="20" height="230" patternUnits="userSpaceOnUse">
                <rect width="20" height="230" fill="#8a4a22" /><rect x="0" width="2" height="230" fill="#6a3517" />
              </pattern>
            </defs>
            <rect x="18" y="20" width="124" height="80" rx="8" fill="none" stroke="#5e3313" stroke-width="5" />
            <rect x="18" y="120" width="124" height="90" rx="8" fill="none" stroke="#5e3313" stroke-width="5" />
            <!-- 花环 -->
            <circle cx="80" cy="60" r="26" fill="none" stroke="#1f7046" stroke-width="12" />
            <circle cx="80" cy="60" r="26" fill="none" stroke="#2f8f5b" stroke-width="6" stroke-dasharray="3 7" />
            <circle cx="62" cy="48" r="3" fill="#d8343f" /><circle cx="99" cy="52" r="3" fill="#d8343f" /><circle cx="70" cy="82" r="3" fill="#f4c04e" /><circle cx="96" cy="76" r="3" fill="#d8343f" />
            <path d="M80 88 Q66 80 64 94 Q72 96 80 90 Q88 96 96 94 Q94 80 80 88Z" fill="#d8343f" />
            <circle cx="138" cy="130" r="6" fill="#f4c04e" />
          </svg>
          <!-- 密码锁 -->
          <div class="lock" :class="{ open: phase >= 2 }">
            <div class="shackle" />
            <div class="body">
              <span v-for="(d, i) in code" :key="i" class="wheel">
                <span class="roll" :class="{ set: shown > i }">
                  <i>{{ (Number(d) + 7) % 10 }}</i><i>{{ (Number(d) + 8) % 10 }}</i><i>{{ (Number(d) + 9) % 10 }}</i><i>{{ d }}</i>
                </span>
              </span>
            </div>
          </div>
        </div>
      </div>

      <p class="step big" :class="{ show: phase >= 4 }">{{ t('finale.step3') }}</p>

      <div class="members">
        <div v-for="(m, i) in members" :key="m.id" ref="chipEls" class="chip" :class="{ got: giftsOut > i, me: m.id === store.player?.id }">
          <span class="gift-fly" v-if="giftsOut > i" :style="{ '--dx': (offsets[i]?.dx ?? 0) + 'px', '--dy': (offsets[i]?.dy ?? -200) + 'px' }"><Art name="gift" /></span>
          <span class="name">{{ m.name }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.col { gap: 12px; align-items: center; text-align: center; }
.page-title { margin: 0; }
.not-ready { margin: 0; padding: 12px 14px; font-weight: 900; color: #ffd8d0; background: #a8322a; border-radius: 14px; text-align: center; }
.step { margin: 0; font-weight: 900; transition: opacity .4s; text-shadow: 0 2px 0 rgba(0,0,0,.35); }
.step.dim { opacity: .75; }
.step.big { font-size: 17px; color: var(--gold); opacity: 0; transform: translateY(10px); transition: all .6s var(--bounce); }
.step.big.show { opacity: 1; transform: none; }

/* ---- 门 ---- */
.scene { position: relative; width: 190px; height: 262px; perspective: 900px; margin: 4px 0; }
.doorway {
  position: absolute; inset: 0; border-radius: 12px; overflow: hidden;
  background: #2a1608; box-shadow: 0 0 0 10px #5e3313, 0 0 0 14px #3f200b, 0 14px 30px rgba(0,0,0,.5);
}
.glow { position: absolute; inset: 0; background: radial-gradient(circle at 50% 55%, #ffe9a8 0%, #ffb347 45%, #a8521a 100%); opacity: 0; transition: opacity .8s; }
.p3 .glow, .p4 .glow, .p5 .glow, .p6 .glow { opacity: 1; }
.santa { position: absolute; left: 50%; bottom: 6px; width: 140px; height: 196px; translate: -50% 40%; scale: .6; opacity: 0; transition: all .9s var(--bounce); }
.santa.out { translate: -50% 0; scale: 1; opacity: 1; animation: wave 1.6s ease-in-out .9s infinite; }
@keyframes wave { 50% { rotate: -3deg; } }
.door { position: absolute; inset: 0; transform-origin: left center; transition: transform 1.1s cubic-bezier(.5, -0.1, .3, 1.2); transform-style: preserve-3d; }
.p3 .door, .p4 .door, .p5 .door, .p6 .door { transform: rotateY(-105deg); }
.door-svg { width: 100%; height: 100%; display: block; border-radius: 12px; }

/* ---- 密码锁 ---- */
.lock { position: absolute; left: 50%; top: 128px; translate: -50% 0; display: flex; flex-direction: column; align-items: center; }
.shackle { width: 44px; height: 32px; border: 7px solid #c9ced6; border-bottom: 0; border-radius: 24px 24px 0 0; margin-bottom: -4px; transition: transform .4s var(--bounce); }
.lock.open .shackle { transform: translateY(-12px) rotate(-18deg); transform-origin: left bottom; }
.body { display: flex; gap: 2px; padding: 8px 8px; background: linear-gradient(180deg, #f4c04e, #c98d1a); border-radius: 10px; box-shadow: inset 0 -3px 0 rgba(0,0,0,.2), 0 4px 0 #8a5a10; }
.wheel { width: 17px; height: 24px; overflow: hidden; background: #2b1a10; border-radius: 4px; }
.roll { display: flex; flex-direction: column; transition: transform .35s var(--bounce); }
.roll i { height: 24px; line-height: 24px; font-style: normal; font-weight: 900; color: #fffaf0; font-size: 15px; }
.roll.set { transform: translateY(-72px); }
.roll.set i:last-child { color: var(--gold); }
.lock.open .body { box-shadow: inset 0 -3px 0 rgba(0,0,0,.2), 0 4px 0 #8a5a10, 0 0 18px 4px rgba(244,192,78,.8); }

/* ---- 密码卡：乱序 → 圣诞老人排好 ---- */
.code-card { width: 100%; padding: 14px 16px 18px; animation: pop-in .5s var(--bounce) both; }
.code-card > * { position: relative; }
.lbl { font-weight: 900; margin-bottom: 8px; min-height: 1.4em; }
.tiles { position: relative; height: 98px; margin: 0 auto; }
.tile {
  position: absolute; bottom: 0; width: 40px; height: 52px; display: flex; align-items: center; justify-content: center;
  border-radius: 12px; background: var(--icing); color: var(--red-dark); font-size: 30px; font-weight: 900;
  box-shadow: 0 4px 0 var(--ginger-edge); transition: left .5s cubic-bezier(.5, -0.3, .4, 1.4), transform .3s var(--bounce), background .4s, color .4s;
}
.tile.lift { transform: translateY(-14px) rotate(-6deg); }
.tile.ok { background: var(--gold); color: var(--text-dark, #3a2410); box-shadow: 0 4px 0 #c98d1a, 0 0 14px rgba(244,192,78,.8); animation: tile-ok .5s var(--bounce); }
@keyframes tile-ok { 50% { transform: translateY(-8px) scale(1.08); } }
.sorter { position: absolute; top: 0; width: 44px; height: 44px; margin-left: -2px; transition: left .4s ease-in-out; animation: sorter-bob .6s ease-in-out infinite alternate; }
@keyframes sorter-bob { to { transform: translateY(-4px) rotate(4deg); } }

/* ---- 队员 + 礼物 ---- */
.members { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; width: 100%; min-height: 60px; }
.chip { position: relative; display: flex; align-items: center; gap: 6px; padding: 8px 14px 8px 12px; border-radius: 16px; background: rgba(11,22,38,.65); font-weight: 900; transition: all .4s var(--bounce); }
.chip.got { background: var(--red); box-shadow: 0 4px 0 var(--red-dark); transform: translateY(-2px); padding-left: 44px; }
.chip.me.got { background: var(--green); box-shadow: 0 4px 0 var(--green-dark); }
.gift-fly { position: absolute; left: 6px; top: 50%; width: 32px; height: 32px; margin-top: -18px; animation: fly-gift .8s cubic-bezier(.3, .7, .4, 1.3) both; }
@keyframes fly-gift {
  0% { transform: translate(var(--dx), var(--dy)) scale(.4) rotate(-40deg); opacity: 0; }
  20% { opacity: 1; }
  100% { transform: none; opacity: 1; }
}
</style>
