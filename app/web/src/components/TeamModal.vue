<script setup>
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import QRCode from 'qrcode';
import Modal from './Modal.vue';
import Art from './Art.vue';
import { store } from '../lib/store.js';

const { t } = useI18n();
const qr = ref('');
watch(() => [store.teamModal, store.joinUrl], async () => {
  if (store.teamModal && store.joinUrl) {
    qr.value = await QRCode.toDataURL(store.joinUrl, { margin: 1, width: 420, color: { dark: '#4a2810', light: '#fffaf0' } });
  }
}, { immediate: true });
</script>

<template>
  <Modal :open="store.teamModal && !!store.team" @close="store.teamModal = false">
    <div class="team" v-if="store.team">
      <h2 class="page-title">{{ store.team.name }}</h2>
      <div class="code-block">
        <div class="lbl">{{ t('teamModal.code') }}</div>
        <div class="code">
          <span v-for="(ch, i) in store.team.code" :key="i">{{ ch }}</span>
        </div>
      </div>
      <img v-if="qr" :src="qr" class="qr" alt="QR" />
      <div class="lbl">{{ t('teamModal.members') }}</div>
      <ul class="members">
        <li v-for="m in store.team.members" :key="m.id" :class="{ me: m.id === store.player?.id }">
          <Art name="gingerbread" class="gb" />{{ m.name }}<small v-if="m.id === store.player?.id"> ({{ t('teamModal.you') }})</small>
        </li>
      </ul>
    </div>
  </Modal>
</template>

<style scoped>
.team { position: relative; display: flex; flex-direction: column; align-items: center; gap: 10px; }
.page-title { font-size: 26px; margin: 0; word-break: break-word; }
.lbl { font-size: 13px; color: var(--muted); font-weight: 800; letter-spacing: .5px; }
.code-block { display: flex; flex-direction: column; align-items: center; gap: 4px; }
.code { display: flex; gap: 8px; }
.code span {
  width: 46px; height: 54px; display: flex; align-items: center; justify-content: center;
  background: var(--icing); color: var(--red-dark); border-radius: 14px;
  font-size: 30px; font-weight: 900; box-shadow: inset 0 -4px 0 var(--icing-shadow), 0 4px 0 var(--ginger-edge);
}
.qr { width: 180px; height: 180px; border-radius: 16px; box-shadow: 0 0 0 6px var(--icing), 0 8px 0 6px var(--ginger-edge); margin: 8px 0 4px; }
.hint { color: var(--muted); font-size: 13px; }
.members { list-style: none; padding: 0; margin: 0; width: 100%; display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
.members li { display: flex; align-items: center; gap: 6px; background: rgba(0,0,0,.18); border-radius: 14px; padding: 6px 12px; font-weight: 800; }
.gb { width: 20px; height: 20px; }
.members li.me { background: var(--green); }
.members small { font-weight: 700; opacity: .85; }
</style>
