<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { store, createTeam, showToast } from '../lib/store.js';
import { sfx } from '../lib/audio.js';

const router = useRouter();
const { t } = useI18n();
const name = ref('');
const busy = ref(false);
const shake = ref(false);

async function submit() {
  busy.value = true;
  try {
    if (!name.value.trim()) throw { code: 'team_name_empty' };
    const reloading = await createTeam(name.value);
    sfx('open');
    if (reloading) return;
    router.push('/levels');
    setTimeout(() => (store.teamModal = true), 700); // 建队后直接弹出队伍码，方便拉队友
  } catch (e) {
    sfx('wrong'); shake.value = true; setTimeout(() => (shake.value = false), 450);
    showToast(t(`errors.${e.code}`, t('errors.generic')));
  } finally { busy.value = false; }
}
</script>

<template>
  <div class="page page-center">
    <form class="col stagger" @submit.prevent="submit">
      <h2 class="page-title">{{ t('team.createTitle') }}</h2>
      <input v-model="name" class="icing-input" :class="{ shake }" maxlength="20" :placeholder="t('team.namePlaceholder')" enterkeyhint="done" />
      <button class="ginger-btn red wide" :disabled="busy">{{ t('team.createBtn') }}</button>
    </form>
  </div>
</template>
