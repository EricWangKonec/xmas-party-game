<script setup>
// 关卡外壳：开局登记（开始计时）→ 加载具体关卡组件 → 提交答案 → 通关弹窗
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import Icon from '../components/Icon.vue';
import SuccessModal from '../components/SuccessModal.vue';
import { api } from '../lib/api.js';
import { store, showToast } from '../lib/store.js';
import { sfx } from '../lib/audio.js';
import { fmtMs } from '../lib/format.js';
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
onBeforeUnmount(() => clearInterval(tick));

async function submit(answer) {
  try {
    const r = await api(`/api/level/${level}/submit`, { answer });
    if (!r.correct) {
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
    sfx('success');
    result.value = r;
    return true;
  } catch (e) {
    sfx('wrong');
    showToast(e.code === 'cooldown' ? t('level.cooldown', { s: Math.ceil((e.data?.cooldownMs ?? 0) / 1000) }) : t(`errors.${e.code}`, t('errors.generic')));
    return false;
  }
}
</script>

<template>
  <div class="page">
    <div class="col">
      <div class="ginger-bar status">
        <Icon name="clock" class="clock" />
        <span class="time">{{ fmtMs(elapsed) }}</span>
        <span v-if="replay" class="replay">{{ t('level.replay') }}</span>
      </div>
      <div :class="{ shake: shaking }">
        <component :is="comp" v-if="comp && info" :level="level" :info="info" :submit="submit" />
        <p v-else class="hint">{{ t('level.loading') }}</p>
      </div>
    </div>
    <SuccessModal :result="result" :local-ms="localMs" :replay="result && !result.teamFirst" :final="level === 7" @back="router.push('/levels')" />
  </div>
</template>

<style scoped>
.status { justify-content: flex-start; }
.clock { width: 20px; height: 20px; position: relative; }
.time { font-size: 18px; font-variant-numeric: tabular-nums; position: relative; }
.replay { margin-left: auto; font-size: 12px; color: var(--gold); text-align: right; line-height: 1.2; position: relative; }
</style>
