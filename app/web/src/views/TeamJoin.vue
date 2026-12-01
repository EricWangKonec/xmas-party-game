<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { joinTeam, showToast } from '../lib/store.js';
import { parseTeamCode } from '../lib/base.js';
import { sfx } from '../lib/audio.js';
import QrScanner from '../components/QrScanner.vue';

const router = useRouter();
const { t } = useI18n();
const code = ref('');
const busy = ref(false);
const shake = ref(false);
const scanning = ref(false);

function onInput(e) { code.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); }
function fail(c) {
  sfx('wrong'); shake.value = true; setTimeout(() => (shake.value = false), 450);
  showToast(t(`errors.${c}`, t('errors.generic')));
}
async function submit() {
  busy.value = true;
  try {
    const reloading = await joinTeam(code.value);
    sfx('open');
    if (!reloading) router.push('/levels');
  } catch (e) { fail(e.code); } finally { busy.value = false; }
}
function onScan(text) {
  scanning.value = false;
  const c = parseTeamCode(text);
  if (!c) return fail('bad_qr');
  code.value = c;
  submit();
}
function onScanError(c) { scanning.value = false; fail(c); }
</script>

<template>
  <div class="page page-center">
    <form class="col stagger" @submit.prevent="submit">
      <h2 class="page-title">{{ t('team.joinTitle') }}</h2>
      <input :value="code" class="icing-input code" :class="{ shake }" maxlength="4" :placeholder="t('team.codePlaceholder')"
             autocapitalize="characters" autocomplete="off" spellcheck="false" enterkeyhint="go" @input="onInput" />
      <button class="ginger-btn green wide" :disabled="busy || code.length !== 4">{{ t('team.joinBtn') }}</button>
      <button type="button" class="ginger-btn small wide" @click="sfx('tap'); scanning = true">
        <svg class="qr-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M4 12h16" /></svg>
        {{ t('team.scanBtn') }}
      </button>
    </form>
    <QrScanner v-if="scanning" @result="onScan" @error="onScanError" @close="scanning = false" />
  </div>
</template>

<style scoped>
.code { font-size: 30px; letter-spacing: 12px; text-transform: uppercase; }
.code::placeholder { font-size: 18px; letter-spacing: 2px; }
.qr-ic { width: 22px; height: 22px; position: relative; }
</style>
