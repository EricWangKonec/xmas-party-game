<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { store, setName, joinTeam, showToast } from '../lib/store.js';
import { sfx } from '../lib/audio.js';

const router = useRouter();
const { t } = useI18n();
const name = ref(store.player?.name ?? '');
const busy = ref(false);
const shake = ref(false);

function fail(code) {
  sfx('wrong'); shake.value = true; setTimeout(() => (shake.value = false), 450);
  showToast(t(`errors.${code}`, t('errors.generic')));
}
async function done() {
  if (!name.value.trim()) return fail('name_empty');
  busy.value = true;
  try {
    await setName(name.value);
    sfx('tap');
    if (!store.team && store.pendingTeamCode) {
      try { if (await joinTeam(store.pendingTeamCode)) return; } catch (e) { store.pendingTeamCode = null; fail(e.code); }
    }
    router.push(store.team ? '/levels' : '/team');
  } catch (e) { fail(e.code); } finally { busy.value = false; }
}
</script>

<template>
  <div class="page page-center">
    <form class="col stagger" @submit.prevent="done">
      <h2 class="page-title">{{ t('name.title') }}</h2>
      <input v-model="name" class="icing-input" :class="{ shake }" maxlength="16" :placeholder="t('name.placeholder')" autocomplete="nickname" enterkeyhint="done" />
      <p v-if="store.pendingTeamCode" class="hint">{{ t('team.autoJoin', { code: store.pendingTeamCode }) }}</p>
      <button class="ginger-btn red wide" :disabled="busy">{{ t('name.done') }}</button>
    </form>
  </div>
</template>
