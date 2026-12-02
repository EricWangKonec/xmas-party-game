<script setup>
// 星星关：星星战役（Star Battle）。6×6 格子分成 6 个色块，
// 每行、每列、每个色块恰好 1 颗星，任意两颗星不能相邻（含斜对角）
// 点一下放星星，再点一下收起；违反规则的星星实时标红
// 降难度：每颗星所在的行/列/色块/周围 8 格自动变暗（不能再放）
// 每队按队伍码分到题库里的一道题（同队一样，可以一起推理）
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { PUZZLES } from './stars/puzzles.js';
import { store } from '../lib/store.js';
import { sfx } from '../lib/audio.js';
import { load, save } from '../lib/storage.js';

const props = defineProps({ level: Number, info: Object, submit: Function });
const { t } = useI18n();
const ANSWER = 'star-battle';
const N = 6;

const code = store.team?.code ?? '0';
const puzzle = PUZZLES[[...code].reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7) % PUZZLES.length];
const region = puzzle.regions.map((row) => [...row].map(Number));
const REGION_COLORS = ['#f6c9c9', '#cfe9d6', '#cfe0f5', '#f7e3b0', '#e3d3ef', '#f8d6b8'];


const replay = !!props.info?.mySolvedAt;
const KEY = `xs_stars_${code}_${store.player?.id}`;
// 0 空 / 1 星星
const grid = ref((replay ? null : load(KEY, null))?.map((row) => row.map((v) => (v === 1 ? 1 : 0))) ?? Array.from({ length: N }, () => Array(N).fill(0)));
const done = ref(false);
const failed = ref(false);

const stars = computed(() => grid.value.flatMap((row, r) => row.map((v, c) => (v === 1 ? [r, c] : null)).filter(Boolean)));
// 被已有星星「挡住」的格子（同行/同列/同色块/相邻），自动变暗
const blocked = computed(() => {
  const set = new Set();
  for (const [sr, sc] of stars.value) for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (r === sr && c === sc) continue;
    if (r === sr || c === sc || region[r][c] === region[sr][sc] || (Math.abs(r - sr) <= 1 && Math.abs(c - sc) <= 1)) set.add(`${r},${c}`);
  }
  return set;
});
// 哪些星星违反了规则
const bad = computed(() => {
  const s = stars.value, set = new Set();
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
    const [r1, c1] = s[i], [r2, c2] = s[j];
    if (r1 === r2 || c1 === c2 || region[r1][c1] === region[r2][c2] || (Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1)) { set.add(`${r1},${c1}`); set.add(`${r2},${c2}`); }
  }
  return set;
});
const solved = computed(() => stars.value.length === N && bad.value.size === 0);

// 色块之间画粗边框
function borders(r, c) {
  const me = region[r][c];
  return {
    borderTopWidth: r === 0 || region[r - 1][c] !== me ? '3px' : '1px',
    borderLeftWidth: c === 0 || region[r][c - 1] !== me ? '3px' : '1px',
    borderBottomWidth: r === N - 1 || region[r + 1][c] !== me ? '3px' : '1px',
    borderRightWidth: c === N - 1 || region[r][c + 1] !== me ? '3px' : '1px',
  };
}

function tap(r, c) {
  if (done.value) return;
  const g = grid.value.map((row) => [...row]);
  g[r][c] = g[r][c] === 1 ? 0 : 1;
  grid.value = g;
  if (!replay) save(KEY, g);
  sfx('tap');
  if (solved.value) {
    done.value = true;
    sfx('success');
    finish(1400);
  }
}
function clearAll() {
  sfx('tap');
  grid.value = Array.from({ length: N }, () => Array(N).fill(0));
  if (!replay) save(KEY, grid.value);
}
// celebrateMs：过关时马上提交，庆祝动画播完再弹通关窗口（重试按钮调用时为 0）
async function finish(celebrateMs = 0) {
  failed.value = false;
  if (!(await props.submit(ANSWER, { celebrateMs }))) failed.value = true;
}
</script>

<template>
  <div class="st">
    <p class="q-text">{{ t('stars.question') }}</p>
    <div class="board-wrap">
      <div class="board" :class="{ won: done }">
        <template v-for="(row, r) in grid" :key="r">
          <button v-for="(v, c) in row" :key="c" class="cell" :class="{ blocked: blocked.has(`${r},${c}`) && v !== 1 }" :style="{ background: REGION_COLORS[region[r][c]], ...borders(r, c) }" @click="tap(r, c)">
            <svg v-if="v === 1" class="star" :class="{ bad: bad.has(`${r},${c}`) }" viewBox="0 0 64 64">
              <polygon points="32,5 39.5,23.6 59.5,24.8 44,37.6 49,57 32,46 15,57 20,37.6 4.5,24.8 24.5,23.6" />
            </svg>
          </button>
        </template>
      </div>
    </div>
    <div class="rules">
      <span>{{ t('stars.rule1') }}</span>
    </div>
    <div class="actions">
      <span class="count">★ {{ stars.length }} / {{ N }}</span>
      <button class="ginger-btn small" :disabled="done" @click="clearAll">{{ t('stars.clear') }}</button>
      <button v-if="failed" class="ginger-btn red small" @click="finish()">{{ t('level.submit') }}</button>
    </div>
  </div>
</template>

<style scoped>
.st { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; align-items: center; }
/* 棋盘：在剩余空间里取正方形的最大尺寸 */
.board-wrap { flex: 1; min-height: 0; width: 100%; display: flex; align-items: center; justify-content: center; container-type: size; }
.board {
  width: min(100cqw, 100cqh); aspect-ratio: 1; display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); grid-template-rows: repeat(6, minmax(0, 1fr));
  border-radius: 14px; overflow: hidden;
  box-shadow: 0 0 0 5px var(--ginger), 0 0 0 8px var(--icing), 0 9px 0 8px var(--ginger-edge), 0 14px 24px rgba(0,0,0,.4);
  transition: box-shadow .4s;
}
.board.won { box-shadow: 0 0 0 5px var(--gold), 0 0 0 8px var(--icing), 0 9px 0 8px var(--ginger-edge), 0 0 40px 10px rgba(244,192,78,.7); }
/* 格子大小固定：星星/叉号绝对定位，不会把格子撑变形 */
.cell { position: relative; min-width: 0; min-height: 0; overflow: hidden; border: 0 solid #5e3313; padding: 0; cursor: pointer; }
.cell > svg { position: absolute; left: 50%; top: 50%; translate: -50% -50%; }
.cell.blocked::after { content: ''; position: absolute; inset: 0; background: rgba(60, 30, 10, .32); pointer-events: none; }
.cell:active { filter: brightness(.92); }
.star { width: 72%; height: 72%; fill: #f4c04e; stroke: #c98d1a; stroke-width: 3; stroke-linejoin: round; animation: pop-in .35s var(--bounce); filter: drop-shadow(0 2px 0 rgba(0,0,0,.2)); }
.star.bad { fill: #ff6b6b; stroke: #9e1d2a; animation: pop-in .35s var(--bounce), wob .5s; }
.won .star { animation: twinkle 1s ease-in-out infinite alternate; }
@keyframes twinkle { to { filter: drop-shadow(0 0 8px #fff3b0); transform: scale(1.08); } }
@keyframes wob { 30% { rotate: -12deg; } 60% { rotate: 10deg; } }
.rules { display: flex; flex-direction: column; align-items: center; font-size: 13px; color: var(--muted); font-weight: 800; text-align: center; line-height: 1.4; }
.actions { display: flex; align-items: center; gap: 12px; }
.count { font-weight: 900; font-size: 18px; color: var(--gold); }
</style>
