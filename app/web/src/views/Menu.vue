<script setup>
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { store } from '../lib/store.js';
import { sfx } from '../lib/audio.js';
import Art from '../components/Art.vue';

const router = useRouter();
const { t } = useI18n();
function go(path) { sfx('tap'); router.push(path); }
function start() {
  if (store.team) return go('/levels');
  go('/name');
}
</script>

<template>
  <div class="page page-center">
    <div class="col">
      <div class="logo">
        <Art name="santa" class="santa" />
        <h1 class="title title-font">{{ t('app.title') }}</h1>
      </div>
      <div class="buttons stagger">
        <button class="ginger-btn red wide" @click="start">{{ store.team ? t('menu.continue') : t('menu.start') }}</button>
        <button class="ginger-btn wide" @click="go('/story')">{{ t('menu.story') }}</button>
        <button class="ginger-btn wide" @click="go('/leaderboard')">{{ t('menu.leaderboard') }}</button>
        <button class="ginger-btn wide" @click="go('/language')">{{ t('menu.language') }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.logo { text-align: center; margin-bottom: 6px; }
.santa { width: 88px; height: 88px; margin: 0 auto; animation: wobble 3s ease-in-out infinite; }
@keyframes wobble { 0%, 100% { rotate: -6deg; } 50% { rotate: 6deg; } }
.title { text-wrap: balance; margin: 6px 0 0; font-size: clamp(28px, 9vw, 46px); line-height: 1.15; font-weight: 700; text-shadow: 0 4px 0 var(--red-dark), 0 8px 20px rgba(0,0,0,.5); }
.buttons { display: flex; flex-direction: column; gap: 16px; }
</style>
