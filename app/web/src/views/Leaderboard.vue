<script setup>
// 排行榜：前三名柱状图（领奖台），第 4 名起逐行列表；游戏结束后前三名挂金银铜牌
// 排名规则：先比解开关数，再比队伍总用时（每关 = 本队第一个人打开 → 本队第一个人解开）
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { store } from '../lib/store.js';
import { fmtMs } from '../lib/format.js';
import { LEVEL_ART } from '../levels/index.js';
import Art from '../components/Art.vue';
import Podium from '../components/Podium.vue';

const { t } = useI18n();
const selected = ref(null);
// 只有已经解开过关卡的队伍才上领奖台柱状图，还没成绩的都在列表里（不按加入先后排进前三）
const top = computed(() => store.rows.filter((r) => r.solvedCount > 0).slice(0, 3));
const rest = computed(() => store.rows.slice(top.value.length));
const detail = computed(() => store.rows.find((r) => r.id === selected.value) ?? null);
function toggle(id) { selected.value = selected.value === id ? null : id; }
</script>

<template>
  <div class="page">
    <div class="col">
      <div class="state" :class="{ ended: store.game.ended }">{{ store.game.ended ? t('board.final') : t('board.live') }}</div>
      <p v-if="!store.rows.length" class="hint empty">{{ t('board.empty') }}</p>

      <Podium v-if="top.length" :rows="top" :ended="store.game.ended" :my-team-id="store.team?.id" :me-label="t('board.you')" @select="toggle" />

      <Transition name="pop">
        <div v-if="detail" class="ginger-panel detail">
          <div class="dname">{{ detail.name }}</div>
          <div v-for="id in 7" :key="id" class="lv" :class="{ on: detail.levels[id].solved }">
            <span class="lvname"><Art :name="LEVEL_ART[id]" class="mini" />{{ t(`level.names.${id}`) }}</span>
            <span v-if="detail.levels[id].solved">{{ fmtMs(detail.levels[id].ms) }} · {{ detail.levels[id].by }}</span>
            <span v-else>—</span>
          </div>
        </div>
      </Transition>

      <TransitionGroup name="rank" tag="div" class="list">
        <button v-for="(r, i) in rest" :key="r.id" class="ginger-bar row" :class="{ mine: r.id === store.team?.id }" @click="toggle(r.id)">
          <span class="pos">{{ top.length + i + 1 }}</span>
          <span class="name">{{ r.name }}<span v-if="r.id === store.team?.id" class="me">{{ t('board.you') }}</span></span>
          <span class="socks"><Art v-for="id in 7" :key="id" :name="LEVEL_ART[id]" class="tiny" :class="{ on: r.levels[id].solved }" /></span>
          <span class="score"><b>{{ r.solvedCount }}</b>/7 · <span class="tm">{{ fmtMs(r.totalMs) }}</span></span>
        </button>
      </TransitionGroup>
    </div>
  </div>
</template>

<style scoped>
.state { align-self: center; font-size: 13px; font-weight: 900; padding: 3px 14px; border-radius: 12px; background: rgba(11,22,38,.6); color: var(--muted); }
.state.ended { background: var(--gold); color: var(--text-dark); }
.empty { margin-top: 30px; font-size: 16px; }
.detail { padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; font-size: 13px; }
.detail > * { position: relative; }
.dname { font-weight: 900; font-size: 16px; margin-bottom: 4px; text-align: center; }
.lv { display: flex; justify-content: space-between; gap: 8px; opacity: .5; }
.lv.on { opacity: 1; }
.lvname { display: flex; align-items: center; gap: 6px; }
.mini { width: 18px; height: 18px; }
.list { display: flex; flex-direction: column; gap: 14px; }
.row { width: 100%; border: 0; color: inherit; font: inherit; cursor: pointer; gap: 10px; padding: 10px 16px; }
.row > * { position: relative; }
/* 我的队：和大屏同样的姜饼色，只加一圈金边 + 「我的队」标签 */
.row.mine { box-shadow: 0 0 0 3px var(--gold), inset 0 -3px 0 rgba(0,0,0,.15), 0 4px 0 var(--ginger-edge), 0 6px 12px rgba(0,0,0,.3); }
.pos { width: 26px; height: 26px; flex: none; border-radius: 50%; background: var(--icing); color: var(--red-dark); display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 14px; }
.name { flex: 1; min-width: 0; text-align: left; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tm { color: var(--gold); font-variant-numeric: tabular-nums; }
.me { margin-left: 6px; font-size: 10px; background: var(--gold); color: var(--text-dark); padding: 1px 6px; border-radius: 8px; vertical-align: 2px; }
.socks { display: none; }
.score { font-size: 13px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.score b { font-size: 17px; }
.tiny { width: 14px; height: 14px; filter: grayscale(1) opacity(.35); }
.tiny.on { filter: none; }
@media (min-width: 380px) { .socks { display: flex; gap: 2px; } }
.rank-move { transition: transform .6s var(--bounce); }
</style>
