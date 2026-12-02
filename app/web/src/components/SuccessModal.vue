<script setup>
// 通关弹窗：撒彩带 + 本地用时 + 本队成绩（最先解开的人）+ 掉出的数字
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Modal from './Modal.vue';
import Art from './Art.vue';
import Icon from './Icon.vue';
import { fmtMs } from '../lib/format.js';
import { store } from '../lib/store.js';
import { chapterFor } from '../content/oppo-story.js';

const props = defineProps({ result: Object, localMs: Number, replay: Boolean, level: Number });
const emit = defineEmits(['back']);
const { t, locale } = useI18n();
// 每过一关显示一段 OPPO Australia 的小故事
const story = computed(() => chapterFor(props.level, locale.value));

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
      <Art class="gift" name="gift" />
      <h2 class="page-title">{{ t('success.title') }}</h2>

      <template v-if="result.digit">
        <div class="digit">{{ result.digit }}</div>
      </template>

      <p class="times">
        <span><Icon name="clock" class="vi" />{{ t('success.meShort') }} <b>{{ fmtMs(localMs) }}</b></span>
        <span><Icon name="trophy" class="vi" />{{ t('success.teamShort') }} <b>{{ fmtMs(result.teamMs) }}</b></span>
      </p>
      <div v-if="story" class="story">
        <div class="s-head">{{ story.label }}</div>
        <div class="s-title"><b class="s-year">{{ story.year }}</b>{{ story.title }}</div>
        <p class="s-text">{{ story.text }}</p>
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
.times { margin: 0; display: flex; justify-content: center; gap: 16px; white-space: nowrap; font-size: 14px; font-weight: 800; }
.times span { display: inline-flex; align-items: center; gap: 4px; }
.times b { font-size: 17px; font-weight: 900; color: var(--gold); font-variant-numeric: tabular-nums; }
.times small { font-size: 12px; color: var(--muted); }
.vi { width: 16px; height: 16px; color: var(--gold); flex: none; }
.note { font-size: 13px; color: var(--muted); margin: 0; }
.story { width: 100%; text-align: left; background: var(--icing); color: var(--text-dark); border-radius: 18px; padding: 12px 14px; box-shadow: 0 4px 0 var(--ginger-edge); }
.s-head { font-size: 11px; font-weight: 900; text-transform: uppercase; letter-spacing: .04em; color: var(--red-dark); }
.s-title { margin-top: 6px; font-size: 16px; font-weight: 900; line-height: 1.25; }
.s-year { display: inline-block; margin-right: 6px; padding: 1px 8px; border-radius: 999px; background: var(--green); color: #fff; font-size: 12px; vertical-align: 2px; }
.s-text { margin: 6px 0 0; font-size: 15px; line-height: 1.45; font-weight: 700; }
.confetti { position: absolute; inset: 0; overflow: hidden; pointer-events: none; border-radius: 28px; }
.confetti i { position: absolute; top: -12px; width: 8px; height: 14px; border-radius: 2px; animation: fall linear infinite; }
@keyframes fall { to { transform: translateY(640px) rotate(540deg); } }
</style>
