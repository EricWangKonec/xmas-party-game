<script setup>
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { LANGUAGES, setLanguage } from '../i18n/index.js';
import { sfx } from '../lib/audio.js';
import Icon from '../components/Icon.vue';

const router = useRouter();
const { locale } = useI18n();
function pick(code) {
  sfx('tap');
  setLanguage(code);
  setTimeout(() => router.push('/menu'), 250);
}
</script>

<template>
  <div class="page">
    <div class="col stagger lang-grid">
      <button v-for="l in LANGUAGES" :key="l.code" class="ginger-btn small wide" :class="{ green: locale === l.code }" @click="pick(l.code)">
        {{ l.label }}<Icon v-if="locale === l.code" name="check" class="ck" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.lang-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 10px; }
.lang-grid .ginger-btn { padding: 8px 6px; font-size: 16px; }
.ck { width: 20px; height: 20px; position: relative; }
</style>
