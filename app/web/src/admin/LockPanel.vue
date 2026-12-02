<script setup>
// 主持人后台 · 门锁面板：涂鸦设置、预置密码池、批量下发/清除密码、开锁记录（现场证据）
// 名次按通关先后，门锁这里只管「每队的密码在锁上能用」
import { computed, reactive, ref, watch } from 'vue';
import { live, adminApi } from './live.js';

const props = defineProps({ teams: Array });
const msg = ref('');
const busy = ref('');
const form = reactive({});
const editing = ref(false);
const testResult = ref(null);
const lockList = ref(null);
const pulled = ref(null);
const rawView = ref(null);
const poolTarget = ref(15);
const poolWarn = ref(3);

const st = computed(() => live.lock ?? { configured: false, settings: {}, pool: { rows: [] } });
const creds = computed(() => st.value.settings?.creds ?? {});
const pool = computed(() => st.value.pool ?? { rows: [], free: 0 });
function fillForm() {
  const { creds: _c, ...s } = st.value.settings ?? {};
  Object.assign(form, { ...s, matchCodes: (s.matchCodes ?? []).join(', ') });
}
watch(() => live.lock, (v) => { if (v && !editing.value) fillForm(); }, { immediate: true });
// 预置数量 / 报警线：第一次拿到服务器的值时填进来
let poolInit = false;
watch(() => live.lock?.pool, (p) => { if (p && !poolInit) { poolInit = true; poolTarget.value = p.target ?? 15; poolWarn.value = p.warn ?? 3; } }, { immediate: true });

async function run(label, fn) {
  busy.value = label; msg.value = '';
  try { const r = await fn(); msg.value = `${label}：完成`; return r; }
  catch (e) { msg.value = `${label}：失败 ${e.message}`; }
  finally { busy.value = ''; }
}
const save = () => run('保存设置', async () => { await adminApi('/api/admin/lock/settings', { ...form }); editing.value = false; fillForm(); });
const reconnect = () => run('重新读取', () => adminApi('/api/admin/lock/reconnect', {}));
const test = () => run('测试连接', async () => { testResult.value = await adminApi('/api/admin/lock/test', {}); });
const fillPool = () => run('预置密码', async () => {
  await adminApi('/api/admin/lock/settings', { ...form, poolTarget: poolTarget.value, poolWarn: poolWarn.value });
  await adminApi('/api/admin/lock/pool', { target: poolTarget.value });
});
const needTeams = computed(() => props.teams.filter((t) => t.lock?.status !== 'ok'));
const bindAll = () => run('分配预置密码', async () => {
  if (!confirm(`给 ${needTeams.value.length} 个没有可用密码的队伍各分一个预置密码？这些队伍的开门密码数字会变。`)) return;
  const r = await adminApi('/api/admin/lock/bind-all', {}); msg.value = `已给 ${r.bound} 个队伍分配`;
});
const manual = computed(() => (pool.value.rows ?? []).filter((r) => r.kind === 'manual'));
const autoRows = computed(() => (pool.value.rows ?? []).filter((r) => r.kind !== 'manual'));
const pct = computed(() => { const n = (pool.value.rows ?? []).length; return n ? Math.round((pool.value.free / n) * 100) : 0; });
const genManual = () => run('生成密码', () => adminApi('/api/admin/lock/manual-generate', { n: manual.value.length ? 5 : 15 }));
const markAll = () => run('标记已录入', () => adminApi('/api/admin/lock/manual-mark', { ids: [], ok: true }));
const mark = (p, ok) => run(ok ? '标记已录入' : '改回待录入', () => adminApi('/api/admin/lock/manual-mark', { ids: [p.id], ok }));
const removeOne = (p) => { if (confirm(`从池里移除 ${p.label}（${p.code}）？锁上的那条请在锁上自己删。`)) return run('移除', () => adminApi('/api/admin/lock/manual-remove', { id: p.id })); };
const saveWarn = () => adminApi('/api/admin/lock/settings', { ...form, poolWarn: poolWarn.value }).catch(() => {});
const syncMissing = () => run('下发缺的密码', () => adminApi('/api/admin/lock/sync', { replace: false }));
const purge = () => {
  if (!confirm('删掉锁上所有本游戏建的临时密码（名称以 Santa 开头的，包括预置池）？别的密码不动。')) return;
  return run('清除锁上的游戏密码', () => adminApi('/api/admin/lock/purge', {}));
};
const refresh = () => run('刷新状态', () => adminApi('/api/admin/lock/refresh', {}));
const listLock = () => run('读取锁上的临时密码', async () => { lockList.value = (await adminApi('/api/admin/lock/passwords', {})).list; });
const range = ref('game');
function pull() {
  const now = Date.now();
  const start = range.value === 'game' ? (live.game.startedAt ?? now - 86400000) : now - Number(range.value) * 3600000;
  return run('拉取开门日志', async () => { pulled.value = (await adminApi('/api/admin/lock/logs', { start, end: now + 60000 })).logs; });
}
const assign = (ev, el) => {
  const teamId = el.value;
  const name = props.teams.find((t) => t.id === Number(teamId))?.name;
  if (!confirm(teamId ? `把这条开锁记录标记为「${name}」开的门？` : '取消这条记录的队伍归属？')) { el.value = ev.teamId ?? ''; return; }
  return run('手动标记', () => adminApi('/api/admin/lock/assign', { eventId: ev.id, teamId: Number(teamId) || null }));
};
const showRaw = (ev) => run('原始数据', async () => { rawView.value = { id: ev.id, raw: (await adminApi('/api/admin/lock/raw', { eventId: ev.id })).raw }; });

const CODE_NAMES = {
  unlock_temporary: '临时密码', unlock_password: '密码', unlock_fingerprint: '指纹', unlock_card: '卡片', unlock_app: 'App 远程',
  unlock_key: '机械钥匙', unlock_face: '人脸', unlock_dynamic: '动态密码', unlock_offline_pd: '离线密码', unlock_ble: '蓝牙',
  remote_no_dp_key: '远程开门', manual: '主持人标记',
};
const codeName = (c) => CODE_NAMES[c] ?? c;
const PHASE = { 0: '已删除', 1: '待下发', 2: '生效中', 3: '已冻结', 4: '删除中', 5: '已删除/没生效' };
const SOURCES = { poll: '开门日志', manual: '手动', push: '推送' };
const POOL_STATUS = { pending: '下发中…', ok: '已在锁上', error: '失败' };
const fmt = (t) => t ? new Date(t).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) : '—';
const teamName = (id) => props.teams.find((t) => t.id === id)?.name ?? '';
</script>

<template>
  <section class="ginger-panel lock">
    <h2>门锁（涂鸦）</h2>
    <div class="status">
      <span :class="st.configured ? 'ok' : 'warn'">{{ st.configured ? '已配置' : !st.hasCreds ? '未配置：先在 app/config.json 的 tuya 里填 accessId / accessSecret / region，再点「重新读取」' : '未配置：在下面「涂鸦设置」里填门锁设备 ID' }}</span>
      <span v-if="st.cleanup" :class="st.cleanup.running ? 'warn' : ''">清除锁上密码：{{ st.cleanup.running ? '进行中' : '完成' }} {{ st.cleanup.done }}/{{ st.cleanup.total }}<template v-if="st.cleanup.pending"> · {{ st.cleanup.pending }} 条锁上删除中</template><template v-if="st.cleanup.failed"> · {{ st.cleanup.failed }} 条失败</template></span>
      <span v-if="st.lastSyncError" class="warn small">最近一次下发错误：{{ st.lastSyncError }}</span>
    </div>

    <details class="settings" @toggle="editing = $event.target.open; if (!editing) fillForm()">
      <summary>涂鸦设置</summary>
      <p class="small creds">
        云项目凭证来自 <b class="mono">{{ creds.file }}</b>：
        数据中心 <b>{{ creds.regionLabel }}</b> ·
        Access ID <b class="mono">{{ creds.accessId || '未填' }}</b> ·
        Access Secret <b>{{ creds.hasSecret ? '已填' : '未填' }}</b> ·
        API <span class="mono">{{ creds.endpoint }}</span>
      </p>
      <div class="grid">
        <label>门锁设备 ID<input v-model="form.deviceId" autocomplete="off" /></label>
        <label>密码有效期（小时，默认 720 = 30 天）<input v-model.number="form.validHours" type="number" min="24" /></label>
        <label class="wide">开门记录里算作「临时密码开门」的方式（逗号分隔）<input v-model="form.matchCodes" /></label>
      </div>
      <div class="row">
        <button class="ginger-btn small" :disabled="!!busy" @click="save">保存设置</button>
        <button class="ginger-btn small" :disabled="!!busy" @click="reconnect">重新读取 config.json</button>
        <button class="ginger-btn small" :disabled="!!busy || !st.configured" @click="test">测试连接</button>
      </div>
      <p v-if="testResult" class="small">
        门锁：<b>{{ testResult.name }}</b>（{{ testResult.product || testResult.category }}）·
        <b :class="testResult.online ? 'ok' : 'warn'">{{ testResult.online ? '在线' : '离线' }}</b> ·
        锁上的临时密码：{{ testResult.tempPasswordError ?? testResult.tempPasswords + ' 个' }}
      </p>
    </details>

    <h3>密码池 <small>（建队时自动分一个；删队后密码收回，分给下一个队）</small></h3>
    <div class="pool-box" :class="{ low: st.configured && pool.free <= pool.warn }">
      <div class="pool-head">
        <div class="pool-n"><b>{{ pool.free }}</b><span>个可分配</span></div>
        <div class="pool-bar"><i :style="{ width: pct + '%' }" :class="{ low: pool.free <= pool.warn }" /><span class="pool-bar-t">已分给队伍 {{ pool.used ?? 0 }} 个 · 待在锁上录入 {{ pool.pending ?? 0 }} 个</span></div>
        <label class="inline small">剩 ≤ <input v-model.number="poolWarn" type="number" min="0" max="10" @change="saveWarn" /> 个时报警</label>
      </div>

      <h4>手动录入的密码（推荐）</h4>
      <ol class="steps">
        <li :class="{ now: !manual.length, done: manual.length }"><b>生成密码</b>：
          <button class="ginger-btn small" :disabled="!!busy" @click="genManual">{{ manual.length ? '再生成 5 个' : '生成 15 个' }}</button>
          <span class="small">6 位、各不相同，排除 123456、666666、112233 这类好猜的</span></li>
        <li :class="{ now: pool.pending, done: manual.length && !pool.pending }"><b>在门锁上录入</b>：在锁上（或涂鸦 App 的门锁成员里）同一个用户下逐个添加密码，名称按下表 PWD_1、PWD_2… 对应。</li>
        <li :class="{ now: pool.pending, done: manual.length && !pool.pending }"><b>标记已录入</b>：录好一个点一个「已录入」，或全部录完点
          <button class="ginger-btn small" :disabled="!!busy || !pool.pending" @click="markAll">全部标记为已录入</button>。只有已录入的才会分给队伍。</li>
      </ol>
      <table v-if="manual.length" class="mtable">
        <thead><tr><th>名称</th><th>密码</th><th>状态</th><th></th></tr></thead>
        <tbody>
          <tr v-for="p in manual" :key="p.id" :class="p.status">
            <td class="mono"><b>{{ p.label }}</b></td>
            <td class="mono code">{{ p.code }}</td>
            <td>{{ p.teamId ? '已分给 ' + (p.teamName ?? '') : p.status === 'ok' ? '已录入，可分配' : '待在锁上录入' }}</td>
            <td class="acts">
              <button v-if="p.status === 'pending'" class="x ok" @click="mark(p, true)">已录入</button>
              <button v-else-if="!p.teamId" class="x" @click="mark(p, false)">改回待录入</button>
              <button v-if="!p.teamId" class="x" @click="removeOne(p)">移除</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-if="manual.length" class="small">表里的密码只在这里显示一次性生成的结果，录入锁上后请妥善保管。删除队伍不会删锁上的这些密码，只是收回来给别的队用。</p>

      <div v-if="needTeams.length && pool.free" class="row">
        <span class="warn small">有 {{ needTeams.length }} 个队伍还没有可用密码</span>
        <button class="ginger-btn small" :disabled="!!busy" @click="bindAll">给它们分配</button>
      </div>

      <details class="auto">
        <summary>自动下发临时密码（这把锁最多存 5 个，需要锁醒着）</summary>
        <div class="row">
          <label class="inline">预置到 <input v-model.number="poolTarget" type="number" min="1" max="30" /> 个可用</label>
          <button class="ginger-btn small" :disabled="!!busy || !st.configured || pool.running" @click="fillPool">{{ pool.running ? '下发中…' : '自动下发' }}</button>
          <span class="pmsg small" :class="{ warn: /失败|休眠|满/.test(pool.msg) }">{{ pool.msg }}</span>
        </div>
        <div class="chips">
          <span v-for="p in autoRows" :key="p.id" class="chip" :class="[p.status, { used: p.teamId }]" :title="p.error || ''">
            <b class="mono">{{ p.code }}</b> <small>#{{ p.sn ?? '—' }} {{ p.teamId ? '→ ' + (p.teamName ?? '') : POOL_STATUS[p.status] }}</small>
          </span>
        </div>
      </details>
    </div>

    <h3>锁上的密码</h3>
    <div class="row">
      <button class="ginger-btn small" :disabled="!!busy || !st.configured" @click="syncMissing">给没有密码的队伍下发</button>
      <button class="ginger-btn small" :disabled="!!busy || !st.configured" @click="refresh">刷新各队状态</button>
      <button class="ginger-btn small" :disabled="!!busy || !st.configured" @click="listLock">查看锁上的临时密码</button>
      <button class="ginger-btn small red" :disabled="!!busy || !st.configured || st.cleanup?.running" @click="purge">清除锁上的游戏密码</button>
    </div>
    <p class="small msg">{{ busy ? busy + '…' : msg }}</p>

    <div v-if="lockList" class="box">
      <div class="box-head"><b>锁上的临时密码（{{ lockList.length }}）</b><button class="x" @click="lockList = null">关闭</button></div>
      <table>
        <thead><tr><th>ID</th><th>名称</th><th>编号 sn</th><th>状态</th><th>次数</th><th>生效</th><th>失效</th><th>对应</th></tr></thead>
        <tbody>
          <tr v-for="p in lockList" :key="p.id">
            <td class="mono">{{ p.id }}</td><td>{{ p.name }}</td><td class="mono">{{ p.sn ?? '—' }}</td>
            <td>{{ PHASE[p.phase] ?? p.phase }}{{ p.delivery_status === 2 ? '·已到锁上' : p.delivery_status === 1 ? '·下发中' : '' }}</td>
            <td>{{ p.type === 0 ? '多次' : p.type === 1 ? '一次' : p.type }}</td>
            <td>{{ fmt(p.effective_time * 1000) }}</td><td>{{ fmt(p.invalid_time * 1000) }}</td>
            <td>{{ teams.find((t) => t.lock?.pwdId === String(p.id))?.name ?? (pool.rows.find((r) => r.pwdId === String(p.id)) ? '预置池' : '') }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <h3>开锁记录 <small>（现场证据，不影响名次。从涂鸦拉取开门日志，临时密码的编号自动对上队伍）</small></h3>
    <div class="row">
      <select v-model="range"><option value="game">从游戏开始</option><option value="1">最近 1 小时</option><option value="24">最近 24 小时</option><option value="168">最近 7 天</option></select>
      <button class="ginger-btn small" :disabled="!!busy || !st.configured" @click="pull">从涂鸦拉取开门日志</button>
      <span v-if="pulled" class="small">刚拉到 {{ pulled.length }} 条（已合并到下面）</span>
    </div>
    <div class="scroll">
      <table>
        <thead><tr><th>开门时间</th><th>方式</th><th>编号</th><th>来源</th><th>队伍</th><th></th></tr></thead>
        <tbody>
          <tr v-if="!live.events.length"><td colspan="6" class="small">还没有开锁记录</td></tr>
          <tr v-for="ev in live.events" :key="ev.id">
            <td class="mono">{{ fmt(ev.at) }}</td>
            <td>{{ codeName(ev.code) }}</td>
            <td class="mono">{{ ev.value }}</td>
            <td>{{ SOURCES[ev.source] ?? ev.source }}</td>
            <td>
              <select v-if="ev.source !== 'manual'" :value="ev.teamId ?? ''" @change="assign(ev, $event.target)">
                <option value="">{{ ev.teamId ? '（取消归属）' : '—' }}</option>
                <option v-for="t in teams" :key="t.id" :value="t.id">{{ t.name }}</option>
              </select>
              <span v-else>{{ teamName(ev.teamId) }}</span>
              <small v-if="ev.match === 'manual' && ev.source !== 'manual'"> 手动</small>
            </td>
            <td><button v-if="ev.source !== 'manual'" class="x" @click="showRaw(ev)">原始</button></td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="rawView" class="box"><div class="box-head"><b>记录 #{{ rawView.id }} 原始数据</b><button class="x" @click="rawView = null">关闭</button></div><pre>{{ rawView.raw ? JSON.stringify(JSON.parse(rawView.raw), null, 2) : '（无）' }}</pre></div>
  </section>
</template>

<style scoped>
.lock { margin-bottom: 24px; }
.lock > * { position: relative; }
h2 { margin: 0 0 10px; font-size: 18px; }
h3 { margin: 18px 0 8px; font-size: 16px; }
h3 small { font-weight: 400; font-size: 12px; opacity: .8; }
.status { display: flex; flex-wrap: wrap; gap: 6px 22px; font-size: 14px; }
.ok { color: #7dff9b; font-weight: 900; }
.warn { color: var(--gold); font-weight: 900; }
.small { font-size: 12px; }
.msg { min-height: 1.4em; margin: 6px 0 0; }
.settings { margin: 12px 0; padding: 10px 12px; border-radius: 12px; background: rgba(0,0,0,.18); }
.settings summary { cursor: pointer; font-weight: 900; }
.creds { margin: 10px 0 0; line-height: 1.8; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px 14px; margin: 12px 0; }
.grid label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; font-weight: 800; }
.grid label.wide { grid-column: 1 / -1; }
input, select { font: inherit; font-size: 14px; padding: 6px 8px; border-radius: 8px; border: 0; background: #fffaf0; color: #3a2410; }
.inline input { width: 60px; margin: 0 4px; }
.big-n { font-size: 20px; color: var(--gold); }
.row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin-top: 10px; }
h4 { margin: 14px 0 6px; font-size: 15px; }
.mtable { margin-top: 8px; }
.mtable .code { font-size: 16px; letter-spacing: 2px; }
.mtable tr.pending td { color: var(--gold); }
.mtable .acts { white-space: nowrap; }
.x.ok { background: #2f8f5b; }
.auto { margin-top: 14px; }
.auto summary { cursor: pointer; font-size: 13px; font-weight: 800; opacity: .85; }
.pool-box { padding: 12px 14px; border-radius: 14px; background: rgba(0,0,0,.18); }
.pool-box.low { box-shadow: inset 0 0 0 3px #ff6b6b; }
.pool-head { display: flex; align-items: center; gap: 16px; }
.pool-n { display: flex; flex-direction: column; align-items: center; min-width: 70px; }
.pool-n b { font-size: 34px; line-height: 1; color: var(--gold); }
.pool-n span { font-size: 12px; }
.pool-box.low .pool-n b { color: #ff8a8a; }
.pool-bar { position: relative; flex: 1; height: 26px; border-radius: 13px; background: rgba(255,255,255,.18); overflow: hidden; }
.pool-bar i { position: absolute; inset: 0 auto 0 0; background: #4fd18b; transition: width .5s; }
.pool-bar i.low { background: #ff6b6b; }
.pool-bar-t { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800; }
.why { margin: 10px 0 4px; opacity: .85; }
.steps { margin: 6px 0 0; padding-left: 22px; display: flex; flex-direction: column; gap: 8px; font-size: 14px; }
.steps li { opacity: .7; }
.steps li.now { opacity: 1; }
.steps li.now::marker { color: var(--gold); font-weight: 900; }
.steps li.done { opacity: .55; }
.steps .inline { margin: 0 8px; font-size: 13px; }
.pmsg { display: inline-block; margin-left: 6px; font-weight: 800; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.chip { padding: 4px 10px; border-radius: 10px; background: rgba(0,0,0,.22); font-size: 13px; }
.chip.ok { box-shadow: inset 0 0 0 2px #4fd18b; }
.chip.ok.used { box-shadow: none; opacity: .7; }
.chip.pending { box-shadow: inset 0 0 0 2px var(--gold); }
.chip.error { box-shadow: inset 0 0 0 2px #ff8a8a; }
.scroll { max-height: 420px; overflow: auto; border-radius: 10px; margin-top: 8px; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th, td { padding: 6px; text-align: left; border-bottom: 1px dashed rgba(255,250,240,.3); }
th { position: sticky; top: 0; background: #7a4520; }
td select { font-size: 12px; padding: 3px 4px; max-width: 140px; }
.mono { font-family: ui-monospace, monospace; }
.box { margin-top: 12px; padding: 10px; border-radius: 10px; background: rgba(0,0,0,.25); }
.box-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
.x { background: rgba(255,255,255,.15); color: inherit; border: 0; border-radius: 6px; padding: 3px 8px; cursor: pointer; font-size: 12px; }
pre { margin: 0; max-height: 320px; overflow: auto; font-size: 12px; white-space: pre-wrap; word-break: break-all; }
</style>
