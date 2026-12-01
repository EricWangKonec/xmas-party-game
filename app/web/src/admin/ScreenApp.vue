<script setup>
// 现场大屏（横屏）：三种模式
//   1 故事视频（放完自动切到二维码）  2 入场二维码  3 实时排行榜
// 键盘 1/2/3 切换，F 全屏；鼠标移到底部出现控制条
import { computed, onMounted, ref } from 'vue';
import QRCode from 'qrcode';
import Snow from '../components/Snow.vue';
import Scenery from '../components/Scenery.vue';
import { live, loadInfo, connect } from './live.js';
import { fmtMs } from '../lib/format.js';
import { LEVEL_ART } from '../levels/index.js';
import Art from '../components/Art.vue';
import Podium from '../components/Podium.vue';

const STORY_URL = '/media/story.mp4';
const mode = ref('board');
// 排行榜模式下，主持人还没宣布开始时自动显示入场二维码
const showQr = computed(() => mode.value === 'qr' || (mode.value === 'board' && !live.game.started && !live.game.ended));
// 只有已经解开过关卡的队伍才上领奖台柱状图，其余（包括 0 分的）都在列表里
const top = computed(() => live.rows.filter((r) => r.solvedCount > 0).slice(0, 3));
const rest = computed(() => live.rows.slice(top.value.length));
const qr = ref('');
const video = ref(null);

onMounted(async () => {
  await loadInfo(); connect();
  qr.value = await QRCode.toDataURL(live.info.joinUrl, { margin: 1, width: 800, color: { dark: '#4a2810', light: '#fffaf0' } });
  window.addEventListener('keydown', (e) => {
    if (e.key === '1') play();
    if (e.key === '2') mode.value = 'qr';
    if (e.key === '3') mode.value = 'board';
    if (e.key.toLowerCase() === 'f') document.documentElement.requestFullscreen?.();
  });
});
function play() {
  mode.value = 'video';
  setTimeout(() => { if (video.value) { video.value.currentTime = 0; video.value.play().catch(() => {}); } }, 50);
}

</script>

<template>
  <Scenery v-if="mode !== 'video'" variant="night" />
  <Snow v-if="mode !== 'video'" />
  <div class="screen">
    <div v-if="mode === 'video'" class="video">
      <video v-if="live.info?.storyAvailable" ref="video" :src="STORY_URL" playsinline @ended="mode = 'qr'" />
      <div v-else class="novideo"><Art name="tv" class="tvart" />No story video yet — put it at <code>app/media/story.mp4</code></div>
    </div>

    <div v-else-if="showQr" class="qr-mode">
      <div class="left">
        <h1 class="title-font">The Missing Santa</h1>
        <p>Scan to join</p>
        <p v-if="live.rows.length" class="joined">{{ live.rows.length }} {{ live.rows.length === 1 ? 'team' : 'teams' }} joined</p>
      </div>
      <img v-if="qr" :src="qr" class="qr" />
    </div>

    <div v-else class="board">
      <h1 class="title-font"><Art name="tree" class="h1art" />{{ live.game.ended ? 'Final Ranking' : 'Leaderboard' }}<Art name="tree" class="h1art" /></h1>
      <p v-if="!live.rows.length" class="empty">Waiting for teams…</p>
      <div v-else class="board-body" :class="{ solo: !rest.length, listonly: !top.length }">
        <Podium v-if="top.length" class="podium" :rows="top" :ended="live.game.ended" big />
        <TransitionGroup v-if="rest.length" name="rank" tag="div" class="rows">
          <div v-for="(r, i) in rest" :key="r.id" class="ginger-bar row">
            <span class="pos">{{ top.length + i + 1 }}</span>
            <span class="name">{{ r.name }}</span>
            <span class="socks"><Art v-for="id in 7" :key="id" :name="LEVEL_ART[id]" class="mini" :class="{ on: r.levels[id].solved }" /></span>
            <span class="solved">{{ r.solvedCount }}<small>/7</small></span>
            <span class="time">{{ fmtMs(r.totalMs) }}</span>
          </div>
        </TransitionGroup>
      </div>
    </div>
  </div>
  <div class="controls">
    <button @click="play">1 Story video</button>
    <button @click="mode = 'qr'">2 QR code</button>
    <button @click="mode = 'board'">3 Leaderboard</button>
  </div>
</template>

<style scoped>
.screen { position: relative; z-index: 2; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 3vh 4vw; }
.video { position: fixed; inset: 0; background: #000; display: flex; align-items: center; justify-content: center; z-index: 5; }
.video video { width: 100%; height: 100%; object-fit: contain; }
.novideo { color: #fff; font-size: 2.4vw; text-align: center; }
.qr-mode { display: flex; align-items: center; gap: 6vw; }
.qr-mode h1 { font-size: 6vw; margin: 0; line-height: 1.1; text-shadow: 0 .5vw 0 var(--red-dark); }
.qr-mode h2 { font-size: 3.4vw; margin: 0 0 2vw; color: var(--gold); }
.qr-mode p { font-size: 2.2vw; font-weight: 900; }
.qr { width: min(38vw, 70vh); border-radius: 2vw; box-shadow: 0 0 0 1vw var(--icing), 0 1.6vw 0 1vw var(--ginger-edge); animation: pop-in .6s var(--bounce) both; }
.board { width: 100%; max-width: 1500px; align-self: flex-start; }
.board h1 { text-align: center; font-size: 4vw; margin: 0 0 3vh; text-shadow: 0 .4vw 0 var(--red-dark); }
.empty { text-align: center; font-size: 2vw; }
.board-body { display: grid; grid-template-columns: 1.2fr 1fr; gap: 4vw; align-items: end; }
.board-body.solo, .board-body.listonly { grid-template-columns: 1fr; max-width: 70vw; margin: 0 auto; }
.joined { color: var(--gold); font-size: 1.8vw !important; }
.rows { display: flex; flex-direction: column; gap: 1.8vh; align-self: center; }
.row { display: flex; align-items: center; gap: 1.4vw; padding: 1.2vh 1.6vw; font-size: 1.6vw; font-weight: 900; }
.row > * { position: relative; }
.pos { width: 2.6vw; height: 2.6vw; flex: none; border-radius: 50%; background: var(--icing); color: var(--red-dark); display: flex; align-items: center; justify-content: center; font-size: 1.3vw; }
.name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.socks { display: flex; gap: .3vw; }
.mini { width: 1.7vw; height: 1.7vw; filter: grayscale(1) opacity(.3); transition: filter .6s; }
.mini.on { filter: none; animation: pop-in .6s var(--bounce); }
.h1art { display: inline-block; width: 4vw; height: 4vw; vertical-align: -.6vw; margin: 0 1.2vw; }
.tvart { width: 6vw; height: 6vw; margin: 0 auto 1vw; }
.solved { width: 5vw; text-align: right; }
.solved small { font-size: 1.2vw; opacity: .8; }
.time { width: 7vw; text-align: right; font-variant-numeric: tabular-nums; color: var(--gold); }
.rank-move { transition: transform .8s var(--bounce); }
.controls { position: fixed; left: 0; right: 0; bottom: 0; z-index: 10; display: flex; gap: 8px; justify-content: center; padding: 10px; opacity: 0; transition: opacity .3s; }
.controls:hover { opacity: 1; }
.controls button { background: rgba(0,0,0,.6); color: #fff; border: 0; border-radius: 8px; padding: 8px 14px; cursor: pointer; }
</style>
