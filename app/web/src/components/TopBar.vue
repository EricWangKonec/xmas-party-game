<script setup>
// 全程常驻：左上返回，右上音乐开关 + 队伍（已入队才显示）
import { useI18n } from 'vue-i18n';
import Icon from './Icon.vue';
import { audioState, toggleMusic, sfx } from '../lib/audio.js';
import { store } from '../lib/store.js';
import { fmtMs } from '../lib/format.js';

// gamePage：关卡页 —— 左返回、中间姜饼条放关卡名、右静音，不显示队伍按钮（邀请队友回选关页）
defineProps({ showBack: Boolean, title: String, gamePage: Boolean });
const emit = defineEmits(['back']);
const { t } = useI18n();

function onMusic() { toggleMusic(); sfx('tap'); }
function onTeam() { sfx('tap'); store.teamModal = true; }
function onBack() { sfx('tap'); emit('back'); }
</script>

<template>
  <header class="topbar" :class="{ game: gamePage }">
    <div class="side">
      <Transition name="pop">
        <button v-if="showBack" class="cookie-btn" :aria-label="t('a11y.back')" @click="onBack"><Icon name="back" /></button>
      </Transition>
    </div>
    <div class="title">
      <Transition name="pop" mode="out-in"><span v-if="title" :key="title" class="title-font" :class="{ 'ginger-bar strip': gamePage }"><Icon v-if="gamePage && store.hud?.replay" name="check" class="done" /><span class="t">{{ title }}</span><span v-if="gamePage && store.hud" class="timer" :class="{ replay: store.hud.replay }"><Icon name="clock" class="ck" />{{ fmtMs(store.hud.ms) }}</span></span></Transition>
    </div>
    <div class="side right">
      <!-- 队伍在左、静音在右：进关卡时队伍按钮弹出消失，静音按钮位置不动 -->
      <Transition name="pop">
        <button v-if="store.team && !gamePage" class="cookie-btn" :aria-label="t('a11y.team')" @click="onTeam"><Icon name="team" /></button>
      </Transition>
      <button class="cookie-btn" :aria-label="audioState.on ? t('a11y.musicOff') : t('a11y.musicOn')" @click="onMusic">
        <Icon :name="audioState.on ? 'music-on' : 'music-off'" />
      </button>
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
.game .side.right { min-width: 48px; }
.game .title { overflow: visible; padding-bottom: 4px; }
.strip { display: flex; justify-content: center; width: 100%; min-height: 44px; padding: 6px 18px; font-size: 23px; font-weight: 900; }
.strip { justify-content: space-between; gap: 10px; }
.strip .t { flex: 1; text-align: left; position: relative; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.timer { position: relative; display: inline-flex; align-items: center; gap: 4px; font-family: var(--font-body); font-size: 17px; font-variant-numeric: tabular-nums; color: var(--icing); }
.timer.replay { color: var(--gold); }
.done { position: relative; flex: none; width: 22px; height: 22px; padding: 2px; margin-right: -4px; border-radius: 50%; background: var(--green); color: #fff; stroke-width: 3.4; }
.ck { width: 17px; height: 17px; }
.title { flex: 1; text-align: center; font-size: 22px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 2px 0 rgba(0,0,0,.35); pointer-events: none; }
</style>
