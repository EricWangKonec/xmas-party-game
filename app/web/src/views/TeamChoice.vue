<script setup>
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { sfx } from '../lib/audio.js';
import Art from '../components/Art.vue';

const router = useRouter();
const { t } = useI18n();
function go(p) { sfx('tap'); router.push(p); }
</script>

<template>
  <div class="page page-center">
    <div class="col stagger">
      <h2 class="page-title">{{ t('team.title') }}</h2>
      <Art name="gingerbread-pair" class="pair" />
      <button class="ginger-btn red wide" @click="go('/team/create')">{{ t('team.create') }}</button>
      <button class="ginger-btn green wide" @click="go('/team/join')">{{ t('team.join') }}</button>
    </div>
  </div>
</template>

<style scoped>
.pair { width: 150px; height: 80px; margin: 0 auto; }
</style>
