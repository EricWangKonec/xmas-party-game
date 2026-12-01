<script setup>
// 占位关卡：只有一个答案输入框，用来跑通流程。真正的关卡做好后替换 index.js 里的映射
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { LEVEL_ART } from './index.js';
import Art from '../components/Art.vue';

const props = defineProps({ level: Number, info: Object, submit: Function });
const { t } = useI18n();
const answer = ref('');
async function send() {
  const ok = await props.submit(answer.value);
  if (!ok) answer.value = '';
}
</script>

<template>
  <div class="ph">
    <div class="ginger-panel card">
      <Art :name="LEVEL_ART[level]" class="big" />
      <p class="wip"><Art name="wip" class="wipart" />{{ t('level.wip') }}</p>
      <p v-if="info?.devAnswer" class="dev">{{ t('level.devAnswer', { answer: info.devAnswer }) }}</p>
    </div>
    <form class="col" @submit.prevent="send">
      <input v-model="answer" class="icing-input" :placeholder="t('level.answer')" autocomplete="off" enterkeyhint="send" />
      <button class="ginger-btn red wide">{{ t('level.submit') }}</button>
    </form>
  </div>
</template>

<style scoped>
.ph { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 16px; }
.ph .col { max-width: none; }
.card { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.big { position: relative; width: 96px; height: 96px; margin: 4px auto 6px; filter: drop-shadow(0 4px 0 rgba(0,0,0,.2)); }
.wip { position: relative; display: flex; align-items: center; justify-content: center; gap: 8px; }
.wipart { width: 26px; height: 26px; }
.dev { position: relative; }
.dev { color: var(--gold); font-weight: 900; }
</style>
