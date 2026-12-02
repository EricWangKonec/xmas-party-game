<script setup>
// 现场大屏（横屏）：三种模式
//   1 故事视频（放完自动切到二维码）  2 入场二维码  3 实时排行榜
// 平时由主持人后台遥控切换（WS 推送）；右上角有「全屏」按钮（全屏后自动隐藏，Esc 退出）
// 点一下全屏按钮也顺便让浏览器允许视频带声音播放（浏览器规定要先有一次点击）
// 备用：键盘 1/2/3 切换，F 全屏（也会同步回后台）
// 主持人在后台颁奖牌（确认队伍真的开了门）：全屏弹恭喜 + 排行榜挂金银铜牌，接连颁就排队一个个弹
import { computed, onMounted, ref } from 'vue';
import QRCode from 'qrcode';
import Snow from '../components/Snow.vue';
import Scenery from '../components/Scenery.vue';
import { live, loadInfo, connect, onScreen, onAward, adminApi } from './live.js';
import { sfx } from '../lib/audio.js';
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

const isFull = ref(!!document.fullscreenElement);
document.addEventListener('fullscreenchange', () => (isFull.value = !!document.fullscreenElement));
let ready = false;

// ---------- 颁奖恭喜 ----------
const doorQueue = [];
const door = ref(null);
// 只有第一名「找到了圣诞老人」；第二、三名：圣诞老人已经被领走，但还有礼物
const PLACE_TEXT = { 1: 'Gold', 2: 'Silver', 3: 'Bronze' };
const WHAT_TEXT = { 1: 'Found Santa!', 2: 'Santa’s taken, but a gift awaits!', 3: 'Santa’s taken, but a gift awaits!' };
function nextDoor() {
  door.value = doorQueue.shift() ?? null;
  if (!door.value) return;
  sfx('success');
  setTimeout(nextDoor, 10000);
}
onAward((d) => { doorQueue.push(d); if (!door.value) nextDoor(); });

onScreen((s) => {
  if (!ready) return;
  if (s.mode === 'video') play(); else mode.value = s.mode;
});
onMounted(async () => {
  await loadInfo();
  // 刷新页面时如果正处于视频模式，不自动重播，先停在二维码
  mode.value = live.screen.mode === 'video' ? 'qr' : live.screen.mode;
  ready = true;
  connect('screen');
  qr.value = await QRCode.toDataURL(live.info.joinUrl, { margin: 1, width: 800, color: { dark: '#4a2810', light: '#fffaf0' } });
  window.addEventListener('keydown', (e) => {
    if (e.key === '1') remote('video');
    if (e.key === '2') remote('qr');
    if (e.key === '3') remote('board');
    if (e.key.toLowerCase() === 'f') document.documentElement.requestFullscreen?.().catch(() => {});
  });
});
// 大屏自己切换的也报给服务器，后台显示保持一致；服务器推回来时再真正切换
function remote(m) { adminApi('/api/admin/screen', { mode: m, from: 'screen' }).catch(() => { if (m === 'video') play(); else mode.value = m; }); }
function goFull() { document.documentElement.requestFullscreen?.().catch(() => {}); }
function play() {
  mode.value = 'video';
  setTimeout(() => {
    const v = video.value; if (!v) return;
    v.currentTime = 0; v.muted = false;
    // 还没点过屏幕时浏览器不让带声音自动播放，就先静音播
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
  }, 50);
}

</script>

<template>
  <Scenery v-if="mode !== 'video'" variant="night" />
  <Snow v-if="mode !== 'video'" />
  <div class="screen">
    <div v-if="mode === 'video'" class="video">
      <video v-if="live.info?.storyAvailable" ref="video" :src="STORY_URL" playsinline @ended="remote('qr')" />
      <div v-else class="novideo"><Art name="tv" class="tvart" />No story video yet — put it at <code>app/media/story.mp4</code></div>
    </div>

    <div v-else-if="showQr" class="qr-mode">
      <div class="left">
        <h1 class="title-font">The Missing Santa</h1>
        <ol class="howto">
          <li>Scan the QR code with your phone</li>
          <li>Tap <b>Start</b> and enter your name</li>
          <li>One person creates the team, everyone else joins it</li>
          <li>Clear levels 1–6 together to collect the scrambled door‑code digits</li>
          <li>Solve the final level to get the code in the right order, then open the door. The first three teams win gold, silver and bronze prizes!</li>
        </ol>
        <p v-if="live.rows.length" class="joined">{{ live.rows.length }} {{ live.rows.length === 1 ? 'team' : 'teams' }} joined</p>
      </div>
      <img v-if="qr" :src="qr" class="qr" />
    </div>

    <div v-else class="board">
      <h1 class="title-font"><Art name="tree" class="h1art" />{{ live.game.ended ? 'Final Ranking' : 'Leaderboard' }}<Art name="tree" class="h1art" /></h1>
      <p v-if="!live.rows.length" class="empty">Waiting for teams…</p>
      <div v-else class="board-body" :class="{ solo: !rest.length, listonly: !top.length }">
        <Podium v-if="top.length" class="podium" :rows="top" :ended="live.game.ended" big medals />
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
  <Transition name="pop">
    <div v-if="door" :key="door.teamId + ':' + door.at" class="door-pop prize" @click="nextDoor">
      <div class="confetti"><i v-for="n in 40" :key="n" :style="{ left: (n * 37) % 100 + '%', animationDelay: (n % 10) * 0.25 + 's', background: ['#f4c04e', '#d8343f', '#2f8f5b', '#fffaf0', '#3f6fb5'][n % 5] }" /></div>
      <div class="card ginger-panel">
        <Art :name="`medal-${door.place}`" class="pop-medal" />
        <p class="congrats">Congratulations!</p>
        <p class="team">{{ door.name }}</p>
        <p class="what">{{ WHAT_TEXT[door.place] }}</p>
        <p class="ptext" :class="`p${door.place}`"><Art :name="`medal-${door.place}`" class="pt-medal" />{{ PLACE_TEXT[door.place] }}<Art :name="`medal-${door.place}`" class="pt-medal" /></p>
      </div>
    </div>
  </Transition>
  <button v-if="!isFull" class="fs-btn" @click="goFull">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
    Fullscreen
  </button>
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
.board { width: 100%; max-width: 92vw; align-self: flex-start; }
.board h1 { text-align: center; font-size: 4vw; margin: 0 0 3vh; text-shadow: 0 .4vw 0 var(--red-dark); }
.empty { text-align: center; font-size: 2vw; }
.board-body { display: grid; grid-template-columns: minmax(0, .8fr) minmax(0, 1.2fr); gap: 4vw; align-items: end; }
.board-body.solo, .board-body.listonly { grid-template-columns: 1fr; max-width: 70vw; margin: 0 auto; }
.howto { margin: 2.4vh 0 0; padding: 0; list-style: none; counter-reset: step; display: flex; flex-direction: column; gap: 1.4vh; max-width: 46vw; }
.howto li { counter-increment: step; position: relative; padding-left: 3.6vw; font-size: 1.6vw; font-weight: 800; line-height: 1.35; text-shadow: 0 .2vw 0 rgba(0,0,0,.35); }
.howto li::before { content: counter(step); position: absolute; left: 0; top: -.1vw; width: 2.5vw; height: 2.5vw; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: var(--icing); color: var(--red-dark); font-size: 1.4vw; font-weight: 900; text-shadow: none; }
.howto b { color: var(--gold); }
.joined { color: var(--gold); font-size: 1.8vw !important; }
.rows { display: flex; flex-direction: column; gap: 1.8vh; align-self: center; }
.row { display: flex; align-items: center; gap: 1.4vw; padding: 1.2vh 1.6vw; font-size: 1.6vw; font-weight: 900; }
.row > * { position: relative; }
.pos { width: 2.6vw; height: 2.6vw; flex: none; border-radius: 50%; background: var(--icing); color: var(--red-dark); display: flex; align-items: center; justify-content: center; font-size: 1.3vw; }
.name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.socks { display: flex; gap: .3vw; }
.mini { width: 1.35vw; height: 1.35vw; filter: grayscale(1) opacity(.3); transition: filter .6s; }
.mini.on { filter: none; animation: pop-in .6s var(--bounce); }
.h1art { display: inline-block; width: 4vw; height: 4vw; vertical-align: -.6vw; margin: 0 1.2vw; }
.tvart { width: 6vw; height: 6vw; margin: 0 auto 1vw; }
.solved { width: 4vw; text-align: right; }
.solved small { font-size: 1.2vw; opacity: .8; }
.time { width: 6vw; text-align: right; font-variant-numeric: tabular-nums; color: var(--gold); }
.rank-move { transition: transform .8s var(--bounce); }
.dp { flex: none; font-size: 1.1vw; padding: .3vh .8vw; border-radius: 1vw; background: var(--green); }
.door-pop { position: fixed; inset: 0; z-index: 30; display: flex; align-items: center; justify-content: center; background: rgba(5,12,24,.55); }
.door-pop.prize { background: radial-gradient(circle at 50% 45%, rgba(244,192,78,.35), rgba(5,12,24,.85) 70%); }
.door-pop .card { position: relative; min-width: 46vw; max-width: 80vw; padding: 4vh 4vw 5vh; text-align: center; animation: pop-in .7s var(--bounce) both; }
.door-pop .card > * { position: relative; margin: 0; }
.door-pop .card .pop-medal { display: block; width: 14vw; height: 14vw; margin: -12vh auto 1vh; filter: drop-shadow(0 1vw 1.5vw rgba(0,0,0,.4)); animation: medal-swing 2s ease-in-out infinite; transform-origin: 50% 0; }
@keyframes medal-swing { 50% { rotate: 6deg; } }
.congrats { font-family: var(--font-title); font-size: 3.4vw; color: var(--gold); text-shadow: 0 .3vw 0 var(--red-dark); }
.team { font-size: 5.2vw; font-weight: 900; line-height: 1.15; margin: 1vh 0 !important; word-break: break-word; text-shadow: 0 .4vw 0 rgba(0,0,0,.35); }
.what { max-width: 52vw; margin-left: auto !important; margin-right: auto !important; font-size: 2vw; font-weight: 800; line-height: 1.35; }
.ptext { margin-top: 2vh !important; display: flex; align-items: center; justify-content: center; gap: 1.2vw; font-size: 3.4vw; font-weight: 900; color: var(--gold); text-transform: uppercase; letter-spacing: .1em; }
.ptext.p2 { color: #e8eef5; }
.ptext.p3 { color: #f0a868; }
.pt-medal { width: 4.4vw; height: 4.4vw; }
.door-pop:not(.prize) .card { min-width: 36vw; }
.door-pop:not(.prize) .team { font-size: 3.6vw; }
.confetti { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.confetti i { position: absolute; top: -3vh; width: .9vw; height: 1.8vw; border-radius: .2vw; animation: confetti 3s linear infinite; }
@keyframes confetti { to { transform: translateY(110vh) rotate(720deg); } }
.fs-btn { position: fixed; top: 16px; right: 16px; z-index: 20; display: flex; align-items: center; gap: 8px; padding: 10px 16px; border: 0; border-radius: 12px; background: rgba(0,0,0,.55); color: #fff; font: 800 16px/1 var(--font-body, system-ui); cursor: pointer; }
.fs-btn:hover { background: rgba(0,0,0,.75); }
.fs-btn svg { width: 20px; height: 20px; }
</style>
