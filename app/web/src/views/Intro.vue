<script setup>
// 开场：① 声音提示（顺便完成手机音频解锁）→ ② 选择语言 → ③ 圣诞小动画 → 自动进入主菜单
import { ref, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { setMusicOn, unlockAudio, sfx } from '../lib/audio.js';
import Icon from '../components/Icon.vue';
import Art from '../components/Art.vue';
import { LANGUAGES, setLanguage } from '../i18n/index.js';

const router = useRouter();
const { t, locale } = useI18n();
const step = ref('sound');
let timer;

function choose(on) {
  setMusicOn(on);
  unlockAudio();
  sfx('tap');
  step.value = 'lang';
}
function pickLang(code) {
  setLanguage(code);
  sfx('open');
  step.value = 'splash';
  timer = setTimeout(next, 3600);
}
function next() { clearTimeout(timer); router.replace('/menu'); }
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <div class="page page-center">
    <Transition name="pop" mode="out-in">
      <div v-if="step === 'sound'" key="sound" class="col">
        <div class="ginger-panel sound stagger">
          <div class="speaker"><Icon name="music-on" /></div>
          <h2 class="page-title">{{ t('sound.title') }}</h2>
          <button class="ginger-btn red wide" @pointerdown="setMusicOn(true)" @click="choose(true)"><Art name="bell" class="bi" />{{ t('sound.on') }}</button>
          <button class="ginger-btn small wide" @pointerdown="setMusicOn(false)" @click="choose(false)">{{ t('sound.off') }}</button>
        </div>
      </div>

      <div v-else-if="step === 'lang'" key="lang" class="col">
        <div class="ginger-panel langs">
          <h2 class="page-title">{{ t('intro.chooseLang') }}</h2>
          <div class="lang-grid stagger">
            <button v-for="l in LANGUAGES" :key="l.code" class="ginger-btn small" :class="{ green: locale === l.code }" @click="pickLang(l.code)">{{ l.label }}</button>
          </div>
        </div>
      </div>

      <div v-else key="splash" class="splash" @click="next">
        <Art name="flying-sleigh" class="sleigh" />
        <Art name="santa" class="hat" />
        <h1 class="title title-font">
          <span v-for="(ch, i) in [...t('app.title')]" :key="i" :style="{ animationDelay: 0.6 + i * 0.07 + 's' }">{{ ch === ' ' ? ' ' : ch }}</span>
        </h1>
        <p class="subtitle">{{ t('app.subtitle') }}</p>
        <p class="tap">{{ t('intro.tap') }}</p>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.sound { display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; padding-top: 34px; }
.speaker {
  width: 76px; height: 76px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  background: var(--icing); color: var(--red); box-shadow: 0 5px 0 var(--ginger-edge);
  animation: pop-in .55s var(--bounce) both, ring 1.4s ease-in-out .6s infinite !important;
}
.speaker :deep(svg) { width: 42px; height: 42px; }
@keyframes ring { 0%, 100% { rotate: 0deg; } 20% { rotate: -12deg; } 40% { rotate: 10deg; } 60% { rotate: -6deg; } }
.langs { display: flex; flex-direction: column; align-items: center; gap: 14px; padding-top: 28px; }
.langs > * { position: relative; }
.lang-grid { width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 12px 10px; }
.lang-grid .ginger-btn { width: 100%; padding: 8px 6px; font-size: 16px; }
.desc { margin: 0; font-size: 15px; color: var(--text); opacity: .95; }

.splash { width: 100%; max-width: 440px; min-height: 70dvh; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 10px; cursor: pointer; position: relative; }
.sleigh { position: absolute; top: 6%; width: 170px; height: 54px; animation: fly 3.2s ease-in-out both; filter: drop-shadow(0 0 8px rgba(255, 230, 160, .6)); }
.bi { width: 26px; height: 26px; position: relative; }
@keyframes fly { 0% { left: -60%; top: 22%; } 100% { left: 120%; top: 0%; } }
.hat { width: 110px; height: 110px; animation: drop .9s var(--bounce) .2s both; filter: drop-shadow(0 8px 10px rgba(0,0,0,.4)); }
@keyframes drop { from { transform: translateY(-120px) rotate(-20deg); opacity: 0; } to { transform: none; opacity: 1; } }
.title { margin: 0; font-size: clamp(28px, 9vw, 52px); line-height: 1.15; font-weight: 700; display: flex; flex-wrap: wrap; justify-content: center;
  text-shadow: 0 4px 0 var(--red-dark), 0 8px 20px rgba(0,0,0,.5); }
.title span { display: inline-block; animation: letter .6s var(--bounce) both; }
@keyframes letter { from { transform: translateY(-40px) scale(.3); opacity: 0; } to { transform: none; opacity: 1; } }
.subtitle { margin: 0; color: var(--gold); font-weight: 800; animation: pop-in .6s var(--bounce) 1.6s both; }
.tap { margin-top: 30px; font-size: 13px; color: var(--muted); animation: pop-in .6s var(--bounce) 2.2s both, breathe 1.6s ease-in-out 2.8s infinite; }
@keyframes breathe { 50% { opacity: .45; } }
</style>
