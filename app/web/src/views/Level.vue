<script setup>
// 关卡外壳：开局登记（开始计时）→ 加载具体关卡组件 → 提交答案 → 通关弹窗
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import SuccessModal from '../components/SuccessModal.vue';
import { api } from '../lib/api.js';
import { store, showToast } from '../lib/store.js';
import { sfx } from '../lib/audio.js';
import { LEVEL_COMPONENTS } from '../levels/index.js';

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const level = Number(route.params.id);

const info = ref(null);
const comp = shallowRef(null);
const result = ref(null);
const localMs = ref(0);
const shaking = ref(false);
const now = ref(Date.now());
let offset = 0; // 服务器时间 - 本机时间
let tick;
const pageOpenedAt = Date.now();

const replay = computed(() => !!info.value?.teamSolved || !!info.value?.mySolvedAt);
// 第一次玩：从自己第一次打开算（离开再回来也接着算）；重玩：从这次进入算
const elapsed = computed(() => {
  if (!info.value) return 0;
  if (info.value.mySolvedAt) return now.value - pageOpenedAt;
  return now.value + offset - info.value.myOpenedAt;
});

onMounted(async () => {
  try {
    info.value = await api(`/api/level/${level}/open`, {});
    offset = info.value.serverNow - Date.now();
    comp.value = defineAsyncComponent(LEVEL_COMPONENTS[level]);
    tick = setInterval(() => (now.value = Date.now()), 500);
  } catch (e) {
    showToast(t(`errors.${e.code}`, t('errors.generic')));
    router.replace('/levels');
  }
});
onBeforeUnmount(() => { clearInterval(tick); clearTimeout(celebrateTimer); store.hud = null; store.celebrating = false; });
// 计时显示在顶栏关卡名那一行
watch([elapsed, replay], ([ms, rp]) => { store.hud = info.value ? { ms, replay: rp } : null; }, { immediate: true });

// celebrateMs：过关的那一刻就提交（计时停在这一刻、成绩马上算数），
// 再等关卡自己的庆祝动画播完（铃铛奏乐、挂满圣诞树…）才弹通关窗口；这段时间不能返回
let celebrateTimer = 0;
async function submit(answer, { celebrateMs = 0 } = {}) {
  try {
    const r = await api(`/api/level/${level}/submit`, { answer });
    if (!r.correct) {
      if (r.teamLockMs) store.lockouts = { ...store.lockouts, [level]: { until: Date.now() + r.teamLockMs, by: store.player?.name } };
      sfx('wrong');
      shaking.value = true; setTimeout(() => (shaking.value = false), 450);
      showToast(r.cooldownMs ? t('level.cooldown', { s: Math.ceil(r.cooldownMs / 1000) }) : t('level.wrong'));
      return false;
    }
    clearInterval(tick);
    if (r.team) store.team = r.team;
    localMs.value = info.value.mySolvedAt ? Date.now() - pageOpenedAt : r.myMs;
    // 最后一关：直接进结尾动画页
    if (level === 7) { router.replace('/finale'); return true; }
    const show = () => { store.celebrating = false; sfx('success'); result.value = r; };
    if (celebrateMs > 0) { store.celebrating = true; clearTimeout(celebrateTimer); celebrateTimer = setTimeout(show, celebrateMs); }
    else show();
    return true;
  } catch (e) {
    sfx('wrong');
    if (e.code === 'team_locked') {
      store.lockouts = { ...store.lockouts, [level]: { until: Date.now() + (e.data?.cooldownMs ?? 0), by: store.lockouts[level]?.by ?? null } };
      return false;
    }
    showToast(e.code === 'cooldown' ? t('level.cooldown', { s: Math.ceil((e.data?.cooldownMs ?? 0) / 1000) }) : t(`errors.${e.code}`, t('errors.generic')));
    return false;
  }
}
</script>

<template>
  <!-- 关卡页正好一屏高：游戏内容区自适应撑满剩余高度，不同手机都不会空出一截或被截掉 -->
  <div class="page level-page">
    <div class="level-body" :class="{ shake: shaking }">
      <component :is="comp" v-if="comp && info" :level="level" :info="info" :submit="submit" />
      <p v-else class="hint">{{ t('level.loading') }}</p>
    </div>
    <SuccessModal :result="result" :local-ms="localMs" :replay="result && !result.teamFirst" :level="level" @back="router.push('/levels')" />
  </div>
</template>

<style scoped>

.level-page { height: 100dvh; min-height: 0; padding-bottom: calc(12px + env(safe-area-inset-bottom)); }
.level-body { flex: 1; min-height: 0; width: 100%; max-width: 440px; display: flex; flex-direction: column; }
</style>
