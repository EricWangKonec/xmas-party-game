<script setup>
// 主持人后台：开始/暂停游戏、看各队进度、删测试队伍、全部重置、打开大屏
import { onMounted, ref } from 'vue';
import QRCode from 'qrcode';
import { live, adminApi, loadInfo, connect } from './live.js';
import { fmtMs } from '../lib/format.js';
import { LEVEL_ART } from '../levels/index.js';
import Art from '../components/Art.vue';
import Icon from '../components/Icon.vue';

const qr = ref('');
const msg = ref('');
onMounted(async () => {
  await loadInfo(); connect();
  qr.value = await QRCode.toDataURL(live.info.joinUrl, { margin: 1, width: 360 });
});
async function act(path, body, confirmText) {
  if (confirmText && !confirm(confirmText)) return;
  try { await adminApi(path, body ?? {}); msg.value = '已执行'; await loadInfo(); }
  catch (e) { msg.value = `失败：${e.message}`; }
  setTimeout(() => (msg.value = ''), 2500);
}
function reset() {
  const v = prompt('会删除所有玩家、队伍和成绩。确认请输入 RESET');
  if (v === 'RESET') act('/api/admin/reset', { confirm: 'RESET' });
}
</script>

<template>
  <div class="admin">
    <h1><Art name="santa" class="h1art" />失踪的圣诞老人 · 主持人后台</h1>
    <div class="cards">
      <section class="ginger-panel">
        <h2>游戏状态</h2>
        <p class="big"><i class="dot" :class="{ on: live.game.started, end: live.game.ended }" />{{ live.game.ended ? '已结束（颁奖中）' : live.game.started ? '进行中' : '未开始' }}</p>
        <p>在线连接：{{ live.players }} · {{ live.connected ? '实时已连接' : '连接中…' }}</p>
        <div class="row">
          <button v-if="!live.game.started" class="ginger-btn green" @click="act('/api/admin/start')"><Icon name="play" class="bi" />{{ live.game.ended ? '重新开放' : '开始游戏' }}</button>
          <button v-else class="ginger-btn" @click="act('/api/admin/stop', null, '暂停后玩家不能再打开关卡，确定？')">暂停</button>
          <button v-if="!live.game.ended" class="ginger-btn green small" @click="act('/api/admin/end', null, '结束游戏？玩家将不能再答题，排行榜前三名会挂上金银铜牌。')">结束游戏 · 颁奖</button>
          <a class="ginger-btn red small" href="/screen.html" target="_blank">打开大屏</a>
        </div>
        <p class="msg">{{ msg }}</p>
      </section>
      <section class="ginger-panel">
        <h2>入场二维码</h2>
        <img v-if="qr" :src="qr" class="qr" />
        <p class="mono">{{ live.info?.joinUrl }}</p>
        <p class="small">门锁密码：<b class="mono">{{ live.info?.lockCode }}</b> · 故事视频：{{ live.info?.storyAvailable ? '已放置' : '未放置（app/media/story.mp4）' }}</p>
      </section>
    </div>

    <section class="ginger-panel">
      <h2>队伍（{{ live.teams.length }}）</h2>
      <table>
        <thead><tr><th>#</th><th>队伍</th><th>码</th><th>成员</th><th v-for="id in 7" :key="id"><Art :name="LEVEL_ART[id]" class="th" /></th><th>总用时</th><th></th></tr></thead>
        <tbody>
          <tr v-for="(r, i) in live.rows" :key="r.id">
            <td>{{ i + 1 }}</td>
            <td><b>{{ r.name }}</b></td>
            <td class="mono">{{ live.teams.find((t) => t.id === r.id)?.code }}</td>
            <td class="members">{{ live.teams.find((t) => t.id === r.id)?.members.map((m) => m.name).join('、') }}</td>
            <td v-for="id in 7" :key="id" :class="{ on: r.levels[id].solved }">{{ r.levels[id].solved ? fmtMs(r.levels[id].ms) : '·' }}</td>
            <td class="mono">{{ fmtMs(r.totalMs) }}</td>
            <td><button class="del" @click="act('/api/admin/delete-team', { id: r.id }, `删除队伍「${r.name}」？队员会回到选队界面。`)">删除</button></td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="danger">
      <button class="ginger-btn red small" @click="reset">全部重置（正式开始前清掉测试数据）</button>
    </section>
  </div>
</template>

<style scoped>
.admin { position: relative; max-width: 1200px; margin: 0 auto; padding: 24px 16px 60px; -webkit-user-select: text; user-select: text; min-height: 100vh; }
:global(body) { background: radial-gradient(120% 70% at 70% 0%, #2c5786, #0b1626 80%) fixed; }
h1 { font-family: var(--font-title); margin: 0 0 18px; display: flex; align-items: center; gap: 10px; }
.h1art { width: 44px; height: 44px; }
.th { width: 24px; height: 24px; margin: 0 auto; }
.bi { width: 18px; height: 18px; position: relative; }
.dot { display: inline-block; width: 16px; height: 16px; border-radius: 50%; background: #9aa7b4; margin-right: 10px; vertical-align: 1px; box-shadow: 0 0 0 3px rgba(255,255,255,.4); }
.dot.end { background: var(--gold); box-shadow: 0 0 0 3px rgba(255,255,255,.4), 0 0 12px var(--gold); }
.dot.on { background: #4fd18b; box-shadow: 0 0 0 3px rgba(255,255,255,.4), 0 0 12px #4fd18b; }
h2 { position: relative; margin: 0 0 10px; font-size: 18px; }
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 24px; margin-bottom: 24px; }
.ginger-panel > * { position: relative; }
.big { font-size: 26px; font-weight: 900; margin: 0 0 6px; }
.row { display: flex; gap: 14px; flex-wrap: wrap; margin-top: 12px; }
a.ginger-btn { text-decoration: none; }
.qr { width: 180px; border-radius: 12px; }
.mono { font-family: ui-monospace, monospace; word-break: break-all; }
.small { font-size: 13px; }
.msg { min-height: 1.5em; }
table { position: relative; width: 100%; border-collapse: collapse; font-size: 14px; }
th, td { padding: 8px 6px; text-align: center; border-bottom: 1px dashed rgba(255,250,240,.35); }
td.members { text-align: left; max-width: 240px; font-size: 13px; }
td.on { color: var(--gold); font-weight: 900; }
.del { background: var(--red-dark); color: #fff; border: 0; border-radius: 8px; padding: 4px 10px; cursor: pointer; }
.danger { margin-top: 30px; text-align: right; }
@media (max-width: 700px) { table { font-size: 12px; } th, td { padding: 4px 2px; } }
</style>
