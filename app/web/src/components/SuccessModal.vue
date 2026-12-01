<script setup>
// 通关弹窗：撒彩带 + 本地用时 + 本队成绩（最先解开的人）+ 掉出的数字
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Modal from './Modal.vue';
import Art from './Art.vue';
import Icon from './Icon.vue';
import { fmtMs } from '../lib/format.js';
import { store } from '../lib/store.js';

const props = defineProps({ result: Object, localMs: Number, replay: Boolean, final: Boolean });
const emit = defineEmits(['back']);
const { t } = useI18n();

const confetti = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 37) % 100, delay: (i % 9) * 0.12, dur: 1.6 + (i % 5) * 0.25,
  color: ['#d8343f', '#2f8f5b', '#f4c04e', '#fffaf0', '#5ab6ff'][i % 5], rot: (i * 47) % 360,
}));
const firstName = computed(() => {
  const by = props.result?.solvedBy;
  if (!by) return '';
  return by.id === store.player?.id ? `${by.name} (${t('success.you')})` : by.name;
});
</script>

<template>
  <Modal :open="!!result" :closable="false">
    <div class="confetti" aria-hidden="true">
      <i v-for="(c, i) in confetti" :key="i" :style="{ left: c.left + '%', background: c.color, animationDelay: c.delay + 's', animationDuration: c.dur + 's', rotate: c.rot + 'deg' }" />
    </div>
    <div class="body stagger" v-if="result">
      <Art class="gift" :name="final ? 'santa' : 'gift'" />
      <h2 class="page-title">{{ final ? t('final.success') : t('success.title') }}</h2>

      <template v-if="final">
        <div class="code">
          <span v-for="(d, i) in result.lockCode" :key="i">{{ d }}</span>
        </div>
        <p class="big-hint">{{ t('final.openLock') }}</p>
      </template>
      <template v-else-if="result.digit">
        <div class="lbl">{{ t('success.digit') }}</div>
        <div class="digit">{{ result.digit }}</div>
      </template>

      <div class="stats">
        <div class="stat">
          <div class="lbl">{{ t('success.yourTime') }}</div>
          <div class="val"><Icon name="clock" class="vi" />{{ fmtMs(localMs) }}</div>
        </div>
        <div class="stat">
          <div class="lbl">{{ t('success.teamTime') }}</div>
          <div class="val"><Icon name="trophy" class="vi" />{{ fmtMs(result.teamMs) }}</div>
          <div class="by">{{ t('success.firstBy') }}：{{ firstName }}</div>
        </div>
      </div>
      <p v-if="replay" class="note">{{ t('success.replayNote') }}</p>
      <button class="ginger-btn green wide" @click="emit('back')">{{ t('success.back') }}</button>
    </div>
  </Modal>
</template>

<style scoped>
.body { position: relative; display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; }
.gift { width: 84px; height: 84px; flex: none; animation: bounce-gift 1s var(--bounce) infinite alternate !important; }
@keyframes bounce-gift { from { transform: translateY(0) rotate(-6deg); } to { transform: translateY(-10px) rotate(6deg) scale(1.08); } }
.page-title { margin: 0; }
.lbl { font-size: 13px; color: var(--muted); font-weight: 800; }
.digit {
  width: 84px; height: 84px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  background: var(--gold); color: var(--text-dark); font-size: 48px; font-weight: 900;
  box-shadow: 0 0 0 5px var(--icing), 0 7px 0 5px #a3700f, 0 0 30px 10px rgba(244, 192, 78, .6);
}
.code { display: flex; gap: 6px; }
.code span { width: 40px; height: 52px; display: flex; align-items: center; justify-content: center; border-radius: 12px; background: var(--icing); color: var(--red-dark); font-size: 30px; font-weight: 900; box-shadow: 0 4px 0 var(--ginger-edge); }
.big-hint { font-weight: 900; font-size: 17px; margin: 0; }
.stats { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%; }
.stat { background: rgba(0,0,0,.18); border-radius: 18px; padding: 10px 8px; }
.val { font-size: 22px; font-weight: 900; display: flex; align-items: center; justify-content: center; gap: 6px; }
.vi { width: 20px; height: 20px; color: var(--gold); }
.by { font-size: 12px; color: var(--muted); word-break: break-word; }
.note { font-size: 13px; color: var(--muted); margin: 0; }
.confetti { position: absolute; inset: 0; overflow: hidden; pointer-events: none; border-radius: 28px; }
.confetti i { position: absolute; top: -12px; width: 8px; height: 14px; border-radius: 2px; animation: fall linear infinite; }
@keyframes fall { to { transform: translateY(640px) rotate(540deg); } }
</style>
