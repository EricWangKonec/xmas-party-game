<script setup>
// 前三名柱状图（领奖台排法：2-1-3）。柱高 = 解开关数
// 奖牌：只在大屏上显示（medals），由主持人在后台颁；玩家手机上只显示名次数字
import { computed } from 'vue';
import Art from './Art.vue';
import { fmtMs } from '../lib/format.js';

const props = defineProps({
  rows: { type: Array, default: () => [] }, // 已排好序的前三
  ended: Boolean,
  myTeamId: Number,
  meLabel: String, // 手机上给自己队伍加的「我的队」标签
  big: Boolean, // 大屏模式
  medals: Boolean, // 显示主持人颁的奖牌
});
const emit = defineEmits(['select']);

const cols = computed(() => {
  const order = [1, 0, 2]; // 第二名在左、第一名居中、第三名在右
  return order.filter((i) => props.rows[i]).map((i) => ({ rank: i + 1, row: props.rows[i] }));
});
// 柱高占「柱子区」的比例：至少 30%，保证关数和用时放得下；7 关全解开 = 100%
const height = (r) => 30 + (r.solvedCount / 7) * 70;
const medal = (c) => (props.medals && c.row.award ? c.row.award : null);
</script>

<template>
  <div class="podium" :class="{ big, ended }">
    <button v-for="c in cols" :key="c.row.id" class="col" :class="[`r${c.rank}`, { mine: c.row.id === myTeamId, won: medal(c) }]" @click="emit('select', c.row.id)">
      <div class="track">
        <!-- 名次/奖牌和队名紧贴在柱子顶上 -->
        <div class="top">
          <Transition name="pop" mode="out-in">
            <Art v-if="medal(c)" :key="'m' + medal(c)" :name="`medal-${medal(c)}`" class="medal" />
            <span v-else :key="'n' + c.rank" class="rank">{{ c.rank }}</span>
          </Transition>
          <div class="name">{{ c.row.name }}</div>
          <span v-if="meLabel && c.row.id === myTeamId" class="me">{{ meLabel }}</span>
        </div>
        <div class="bar" :style="{ height: `calc(var(--track) * ${height(c.row) / 100})` }">
          <div class="solved">{{ c.row.solvedCount }}<small>/7</small></div>
          <div class="time">{{ fmtMs(c.row.totalMs) }}</div>
        </div>
      </div>
    </button>
  </div>
</template>

<style scoped>
.podium { --track: 230px; display: flex; align-items: flex-end; justify-content: center; gap: 12px; font-size: 16px; }
.podium.big { --track: 46vh; gap: 2.4vw; font-size: 2vw; width: 100%; }
.col { flex: 1; max-width: 120px; border: 0; background: none; padding: 0; color: inherit; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 8px; }
.big .col { flex: 1 1 0; min-width: 0; max-width: 16vw; gap: 1.2vh; }
.big .name { word-break: normal; overflow-wrap: anywhere; }
.top { display: flex; flex-direction: column; align-items: center; gap: 4px; margin-bottom: 8px; }
.rank {
  width: 2.1em; height: 2.1em; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  background: var(--icing); color: var(--red-dark); font-weight: 900; font-size: 1.05em; box-shadow: 0 3px 0 var(--ginger-edge);
}
.medal { width: 3em; height: 3em; filter: drop-shadow(0 4px 6px rgba(0,0,0,.35)); }
.r1 .medal { width: 3.6em; height: 3.6em; animation: shine 1.6s ease-in-out infinite alternate; }
@keyframes shine { to { filter: drop-shadow(0 0 14px rgba(244,192,78,.9)) drop-shadow(0 4px 6px rgba(0,0,0,.35)); transform: scale(1.06); } }
.name { font-weight: 900; text-align: center; line-height: 1.2; max-width: 100%; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; word-break: break-word; text-shadow: 0 2px 0 rgba(0,0,0,.35); }
.track { width: 100%; height: calc(var(--track) + 5.5em); display: flex; flex-direction: column; align-items: center; justify-content: flex-end; }
.bar {
  position: relative; width: 100%; flex: none; max-height: var(--track); border-radius: 18px 18px 8px 8px;
  display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding-top: .6em;
  background:
    radial-gradient(circle at 25% 30%, rgba(255,255,255,.14) 0 2px, transparent 3px),
    radial-gradient(circle at 70% 60%, rgba(0,0,0,.10) 0 2px, transparent 3px),
    linear-gradient(180deg, var(--ginger-light), var(--ginger));
  box-shadow: inset 0 -5px 0 rgba(0,0,0,.14), 0 6px 0 var(--ginger-edge), 0 10px 18px rgba(0,0,0,.35);
  transition: height 1s var(--bounce);
  overflow: hidden;
}
/* 糖霜描边 + 顶部拐杖糖条纹 */
.bar::before { content: ''; position: absolute; inset: 6px; border-radius: 13px 13px 4px 4px; border: 2.5px dashed var(--icing); opacity: .9; pointer-events: none; }
.bar::after { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 10px; background: repeating-linear-gradient(-45deg, #fff 0 6px, var(--red) 6px 12px); opacity: .9; }
.me { font-size: .65em; font-weight: 900; background: var(--gold); color: var(--text-dark, #3a2410); padding: 1px 8px; border-radius: 8px; }
.mine .bar { box-shadow: 0 0 0 3px var(--gold), inset 0 -5px 0 rgba(0,0,0,.14), 0 6px 0 var(--ginger-edge), 0 10px 18px rgba(0,0,0,.35); }
.won.r1 .bar { box-shadow: inset 0 -5px 0 rgba(0,0,0,.14), 0 6px 0 var(--ginger-edge), 0 0 30px 6px rgba(244,192,78,.55); }
.solved { position: relative; font-size: 1.7em; font-weight: 900; line-height: 1.1; margin-top: .3em; text-shadow: 0 2px 0 rgba(0,0,0,.3); }
.solved small { font-size: .5em; opacity: .85; }
.time { position: relative; font-size: .85em; font-weight: 800; color: var(--gold); font-variant-numeric: tabular-nums; }
</style>
