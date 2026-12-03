<script setup>
// 主持人后台：现场流程、看各队进度、门锁密码、删队伍、全部重置、打开大屏
import { computed, onMounted, ref } from 'vue';
import QRCode from 'qrcode';
import { live, adminApi, loadInfo, connect } from './live.js';
import { fmtMs } from '../lib/format.js';
import { LEVEL_ART } from '../levels/index.js';
import Art from '../components/Art.vue';
import Icon from '../components/Icon.vue';
import LockPanel from './LockPanel.vue';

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
const teamOf = (r) => live.teams.find((t) => t.id === r.id) ?? {};
async function screen(mode) {
  try { await adminApi('/api/admin/screen', { mode }); } catch (e) { msg.value = `失败：${e.message}`; }
}
// 现场流程：按顺序点下去就行；当前所在的那一步高亮
const steps = computed(() => {
  const m = live.screen.mode, g = live.game;
  const boardShowsQr = m === 'board' && !g.started && !g.ended;
  return [
    { id: 'video', label: '播放故事视频', note: '大屏从头播放，放完自动出二维码', now: m === 'video', run: () => screen('video') },
    { id: 'stopvideo', label: '结束播放', note: '停止视频，切到二维码', disabled: m !== 'video', run: () => screen('qr') },
    { id: 'qr', label: '显示二维码', note: '大家扫码入场、组队', now: m === 'qr' || boardShowsQr, run: () => screen('qr') },
    { id: 'start', label: '开始游戏', note: g.started ? '进行中' : '玩家可以开始解关', done: g.started || g.ended, disabled: g.started || g.ended,
      run: () => act('/api/admin/start', null, '开始游戏？开始后玩家就能打开关卡。') },
    { id: 'board', label: '显示记分板', note: g.started || g.ended ? '实时排行榜；第 1/2/3 个通关的自动挂金银铜牌' : '游戏开始前会先显示二维码', now: m === 'board' && !boardShowsQr && !g.ended, run: () => screen('board') },
  ];
});
// 密码池报警：已配置门锁、池里可用的 ≤ 报警线（预置中不报）
const poolAlert = computed(() => {
  const l = live.lock;
  return l?.configured && l.pool && !l.pool.running && (l.pool.free <= l.pool.warn || noCode.value.length > 0);
});
// 还没分到门锁密码的队伍（池子用完后新建的）：能照常玩，补了密码会自动分上，数字也会跟着更新
const noCode = computed(() => live.teams.filter((t) => t.lock?.status !== 'ok'));
const screenNow = computed(() => {
  const m = live.screen.mode;
  if (m === 'video') return '播放故事视频';
  if (m === 'qr') return '入场二维码';
  if (live.game.ended) return '颁奖排行榜';
  return live.game.started ? '实时记分板' : '记分板（游戏未开始，先显示二维码）';
});
// 门锁：每队的密码下发状态
const LOCK_STATUS = { none: '未下发', pending: '下发中…', ok: '已下发', error: '下发失败' };
function lockTip(t) {
  const l = t.lock ?? {};
  return [l.pwdId && `涂鸦密码 ID ${l.pwdId}`, l.sn && `锁上编号 ${l.sn}`, l.error].filter(Boolean).join(' · ');
}
const fmtClock = (ms) => new Date(ms).toLocaleTimeString('zh-CN', { hour12: false });
// ---------- 颁奖：通关第 7 关的队伍，主持人确认现场真的开了门后颁金/银/铜（大屏弹恭喜 + 挂牌） ----------
const MEDAL = { 1: '金牌', 2: '银牌', 3: '铜牌' };
const finishedRows = computed(() => live.rows.filter((r) => r.finishedAt || r.award).sort((a, b) => (a.finishedAt ?? 9e15) - (b.finishedAt ?? 9e15)));
const awardHolder = (place) => live.rows.find((r) => r.award === place);
function award(r, place) {
  if (place && r.award === place) return;
  const other = place ? awardHolder(place) : null;
  const text = place
    ? `确认「${r.name}」已经在现场打开门？给他们颁${MEDAL[place]}，大屏会弹出恭喜。${other ? `\n（${MEDAL[place]}现在在「${other.name}」，会转给这一队）` : ''}`
    : `收回「${r.name}」的${MEDAL[r.award]}？`;
  act('/api/admin/award', { teamId: r.id, place: place || 0 }, text);
}

// 下发失败的队伍：换成预置池里一个已在锁上生效的密码（会换掉本队的密码数字）
function bindPool(r) {
  act('/api/admin/lock/bind', { teamId: r.id }, `给「${r.name}」换成预置池里的密码？本队的开门密码数字会变（已经解开的关卡显示的数字也会跟着变）。`);
}

function reset() {
  const v = prompt('会删除所有玩家、队伍、成绩和开锁记录，并删掉锁上所有本游戏的临时密码。确认请输入 RESET');
  if (v === 'RESET') act('/api/admin/reset', { confirm: 'RESET' });
}
</script>

<template>
  <div class="admin">
    <h1><Art name="santa" class="h1art" />失踪的圣诞老人 · 主持人后台</h1>
    <div v-if="poolAlert" class="alert">
      <b v-if="noCode.length">{{ noCode.length }} 个队伍还没有门锁密码：{{ noCode.map((t) => t.name).join('、') }}</b>
      <b v-else>门锁密码池快用完了：只剩 {{ live.lock.pool.free }} 个可用密码</b>
      <span>请在下方「门锁 → 密码池」点「再生成 5 个」，在锁上录入后标记「已录入」，会自动分给缺密码的队伍（它们手机上的数字会跟着更新）。最好在它们通关第 7 关之前补上。</span>
      <a href="#lock" class="ginger-btn small">去预置</a>
    </div>
    <section class="ginger-panel flow">
      <h2>现场流程</h2>
      <div class="steps">
        <button v-for="(st, i) in steps" :key="st.id" class="step" :class="{ now: st.now, done: st.done }" :disabled="st.disabled" @click="st.run">
          <span class="n">{{ i + 1 }}</span>
          <b>{{ st.label }}</b>
          <small>{{ st.note }}</small>
        </button>
      </div>
      <p class="small">大屏现在：<b>{{ screenNow }}</b><span class="msg"> {{ msg }}</span></p>
    </section>
    <section class="ginger-panel awards">
      <h2>颁奖 <small>（队伍通关第 7 关后会出现在这里；确认他们在现场真的打开了门，再点奖牌。大屏会弹恭喜并挂上奖牌）</small></h2>
      <p v-if="!finishedRows.length" class="small">还没有队伍通关第 7 关</p>
      <div v-for="r in finishedRows" :key="r.id" class="aw-row" :class="{ fresh: !r.award }">
        <span class="aw-name"><Art v-if="r.award" :name="`medal-${r.award}`" class="aw-medal" /><b>{{ r.name }}</b></span>
        <span class="small">{{ r.finishedAt ? `第 ${r.finishPlace} 个通关 · ${fmtClock(r.finishedAt)}` : '' }}</span>
        <span class="aw-btns">
          <button v-for="pl in 3" :key="pl" class="medal-btn" :class="[`m${pl}`, { on: r.award === pl }]" @click="award(r, pl)">{{ MEDAL[pl] }}</button>
          <button v-if="r.award" class="medal-btn off" @click="award(r, 0)">收回</button>
        </span>
      </div>
    </section>
    <div class="cards">
      <section class="ginger-panel">
        <h2>游戏状态</h2>
        <p class="big"><i class="dot" :class="{ on: live.game.started, end: live.game.ended }" />{{ live.game.ended ? '已结束（颁奖中）' : live.game.started ? '进行中' : '未开始' }}</p>
        <p>在线玩家连接：{{ live.players }} · {{ live.connected ? '实时已连接' : '连接中…' }}</p>
        <p :class="live.screens ? 'ok' : 'warn'">{{ live.screens ? '大屏已连接' : '大屏未连接：在投影电脑打开大屏（右上角可全屏）' }}</p>
        <div class="row">
          <button v-if="live.game.started" class="ginger-btn small" @click="act('/api/admin/stop', null, '暂停后玩家不能再打开关卡，确定？')">暂停游戏</button>
          <button v-else-if="live.game.ended" class="ginger-btn small" @click="act('/api/admin/start', null, '重新开放后玩家可以继续答题，确定？')">重新开放</button>
          <a class="ginger-btn red small" href="/screen.html" target="_blank">打开大屏</a>
        </div>
      </section>
      <section class="ginger-panel">
        <h2>入场二维码</h2>
        <img v-if="qr" :src="qr" class="qr" />
        <p class="mono">{{ live.info?.joinUrl }}</p>
        <p class="small">门锁密码：每队不同，见下方队伍列表 · 故事视频：{{ live.info?.storyAvailable ? '已放置' : '未放置（app/media/story.mp4）' }}</p>
      </section>
    </div>

    <section class="ginger-panel">
      <h2>队伍（{{ live.teams.length }}）</h2>
      <div class="tscroll"><table>
        <thead><tr><th>#</th><th>队伍</th><th>码</th><th>成员</th><th v-for="id in 7" :key="id"><Art :name="LEVEL_ART[id]" class="th" /></th><th>总用时</th><th>通关</th><th>开门密码</th><th></th></tr></thead>
        <tbody>
          <tr v-for="(r, i) in live.rows" :key="r.id">
            <td>{{ i + 1 }}</td>
            <td><b>{{ r.name }}</b></td>
            <td class="mono">{{ live.teams.find((t) => t.id === r.id)?.code }}</td>
            <td class="members">{{ live.teams.find((t) => t.id === r.id)?.members.map((m) => m.name).join('、') }}</td>
            <td v-for="id in 7" :key="id" :class="{ on: r.levels[id].solved }">{{ r.levels[id].solved ? fmtMs(r.levels[id].ms) : '·' }}</td>
            <td class="mono">{{ fmtMs(r.totalMs) }}</td>
            <td class="door">
              <template v-if="r.finishPlace"><Art v-if="r.award" :name="`medal-${r.award}`" class="dm" /><b>第 {{ r.finishPlace }} 个</b><small>{{ fmtClock(r.finishedAt) }}</small></template>
              <span v-else>·</span>
            </td>
            <td class="lockc" :title="lockTip(teamOf(r))">
              <b class="mono">{{ teamOf(r).lock?.code }}</b>
              <small :class="`ls ${teamOf(r).lock?.status}`">{{ LOCK_STATUS[teamOf(r).lock?.status ?? 'none'] }}<template v-if="teamOf(r).lock?.sn"> #{{ teamOf(r).lock.sn }}</template></small>
              <small v-if="teamOf(r).lock?.error" class="lerr">{{ teamOf(r).lock.error }}</small>
              <small v-if="teamOf(r).door" class="ldoor">已开门 {{ fmtClock(teamOf(r).door.at) }}</small>
            </td>
            <td class="acts">
              <button v-if="live.lock?.configured" class="test" @click="act('/api/admin/lock/sync', { teamId: r.id, replace: !!teamOf(r).lock?.pwdId }, teamOf(r).lock?.pwdId ? `给「${r.name}」重新下发门锁密码？` : null)">{{ teamOf(r).lock?.pwdId ? '重发密码' : '下发密码' }}</button>
              <button v-if="teamOf(r).lock?.status !== 'ok' && live.lock?.pool?.free" class="test" @click="bindPool(r)">换成预置密码</button><button class="del" @click="act('/api/admin/delete-team', { id: r.id }, `删除队伍「${r.name}」？队员会回到选队界面。`)">删除</button></td>
          </tr>
        </tbody>
      </table></div>
    </section>

    <LockPanel id="lock" :teams="live.teams" />

    <section class="danger">
      <button class="ginger-btn red small" @click="reset">全部重置（正式开始前清掉测试数据）</button>
    </section>
  </div>
</template>

<style scoped>
.admin { position: relative; max-width: 1400px; margin: 0 auto; padding: 24px 16px 60px; -webkit-user-select: text; user-select: text; min-height: 100vh; }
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
.flow { margin-bottom: 24px; }
.awards { margin-bottom: 24px; }
.awards h2 small { font-size: 12px; font-weight: 400; opacity: .85; }
.aw-row { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; padding: 10px 12px; margin-top: 8px; border-radius: 12px; background: rgba(0,0,0,.18); }
.aw-row.fresh { box-shadow: inset 0 0 0 3px var(--gold); animation: aw-blink 1.4s ease-in-out infinite; }
@keyframes aw-blink { 50% { box-shadow: inset 0 0 0 3px rgba(244,192,78,.3); } }
.aw-name { display: flex; align-items: center; gap: 8px; min-width: 160px; font-size: 17px; }
.aw-medal { width: 34px; height: 34px; }
.aw-btns { margin-left: auto; display: flex; gap: 8px; }
.medal-btn { border: 0; border-radius: 10px; padding: 8px 14px; font: inherit; font-weight: 900; cursor: pointer; color: #3a2410; opacity: .75; }
.medal-btn.m1 { background: #f4c04e; } .medal-btn.m2 { background: #dfe6ee; } .medal-btn.m3 { background: #e09a5f; }
.medal-btn.on { opacity: 1; box-shadow: 0 0 0 3px #fffaf0, 0 0 14px rgba(255,255,255,.6); }
.medal-btn.off { background: rgba(255,255,255,.2); color: #fff; }
.medal-btn:hover { opacity: 1; }
.alert { position: sticky; top: 8px; z-index: 50; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin-bottom: 18px; padding: 14px 18px; border-radius: 16px; background: #c0392b; box-shadow: 0 0 0 3px #fffaf0, 0 8px 24px rgba(0,0,0,.4); animation: alert-pulse 1.6s ease-in-out infinite; }
.alert b { font-size: 18px; }
.alert span { flex: 1; min-width: 260px; font-size: 14px; }
@keyframes alert-pulse { 50% { box-shadow: 0 0 0 3px #fffaf0, 0 0 28px 6px rgba(255,107,107,.8); } }
.steps { position: relative; display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; margin-bottom: 10px; }
.step { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 12px; text-align: left; border: 0; border-radius: 16px; cursor: pointer; background: rgba(0,0,0,.18); color: inherit; font: inherit; box-shadow: inset 0 0 0 2px rgba(255,250,240,.25); transition: transform .15s; }
.step:hover:not(:disabled):not(.now) { transform: translateY(-2px); background: rgba(0,0,0,.28); }
.step:disabled { cursor: default; opacity: .45; }
.step.done { opacity: .7; }
.step.now { background: var(--green); opacity: 1; box-shadow: inset 0 0 0 3px #fffaf0, 0 0 16px rgba(79,209,139,.6); }
.step .n { width: 26px; height: 26px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: var(--icing); color: var(--red-dark); font-weight: 900; font-size: 14px; }
.step b { font-size: 16px; }
.step small { font-size: 12px; opacity: .85; line-height: 1.3; }
@media (max-width: 900px) { .steps { grid-template-columns: repeat(2, 1fr); } }
.ok { color: #7dff9b; font-weight: 900; }
.warn { color: var(--gold); font-weight: 900; }
table { position: relative; width: 100%; border-collapse: collapse; font-size: 14px; }
th, td { padding: 8px 6px; text-align: center; border-bottom: 1px dashed rgba(255,250,240,.35); }
td.members { text-align: left; max-width: 240px; font-size: 13px; }
td.on { color: var(--gold); font-weight: 900; }
.tscroll { position: relative; overflow-x: auto; }
.acts { white-space: nowrap; }
.lockc { white-space: nowrap; }
.lockc b { display: block; font-size: 15px; letter-spacing: 1px; }
.ls { font-size: 11px; opacity: .85; }
.ls.ok { color: #7dff9b; } .ls.error { color: #ff8a8a; } .ls.pending { color: var(--gold); }
.lerr { display: block; font-size: 11px; color: #ffb4a8; max-width: 160px; white-space: normal; }
.door { white-space: nowrap; }
.door small { display: block; font-size: 11px; opacity: .85; }
.ldoor { display: block; font-size: 11px; color: #7dff9b; }
.dm { width: 30px; height: 30px; margin: 0 auto; }
.test { background: #3f6fb5; color: #fff; border: 0; border-radius: 8px; padding: 4px 10px; cursor: pointer; margin-right: 6px; }
.test.on { background: #6b7686; }
.del { background: var(--red-dark); color: #fff; border: 0; border-radius: 8px; padding: 4px 10px; cursor: pointer; }
.danger { margin-top: 30px; text-align: right; }
@media (max-width: 700px) { table { font-size: 12px; } th, td { padding: 4px 2px; } }
</style>
