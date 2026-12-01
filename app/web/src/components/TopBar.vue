<script setup>
// 全程常驻：左上返回，右上音乐开关 + 队伍（已入队才显示）
import { useI18n } from 'vue-i18n';
import Icon from './Icon.vue';
import { audioState, toggleMusic, sfx } from '../lib/audio.js';
import { store } from '../lib/store.js';

defineProps({ showBack: Boolean, title: String });
const emit = defineEmits(['back']);
const { t } = useI18n();

function onMusic() { toggleMusic(); sfx('tap'); }
function onTeam() { sfx('tap'); store.teamModal = true; }
function onBack() { sfx('tap'); emit('back'); }
</script>

<template>
  <header class="topbar">
    <div class="side">
      <Transition name="pop">
        <button v-if="showBack" class="cookie-btn" :aria-label="t('a11y.back')" @click="onBack"><Icon name="back" /></button>
      </Transition>
    </div>
    <div class="title">
      <Transition name="pop" mode="out-in"><span v-if="title" :key="title" class="title-font">{{ title }}</span></Transition>
    </div>
    <div class="side right">
      <button class="cookie-btn" :aria-label="audioState.on ? t('a11y.musicOff') : t('a11y.musicOn')" @click="onMusic">
        <Icon :name="audioState.on ? 'music-on' : 'music-off'" />
      </button>
      <Transition name="pop">
        <button v-if="store.team" class="cookie-btn" :aria-label="t('a11y.team')" @click="onTeam"><Icon name="team" /></button>
      </Transition>
    </div>
  </header>
</template>

<style scoped>
.topbar {
  position: fixed; top: 0; left: 0; right: 0; z-index: 20;
  height: calc(var(--top-h) + env(safe-area-inset-top));
  padding: calc(env(safe-area-inset-top) + 8px) 12px 8px;
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  pointer-events: none;
}
.topbar > * { pointer-events: auto; }
.side { display: flex; gap: 10px; min-width: 48px; }
.side.right { justify-content: flex-end; min-width: 106px; }
.title { flex: 1; text-align: center; font-size: 22px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 2px 0 rgba(0,0,0,.35); pointer-events: none; }
</style>
