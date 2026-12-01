<script setup>
// 故事视频：放 app/media/story.mp4 即可；播放时暂停背景音乐
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../lib/api.js';
import { pauseForVideo } from '../lib/audio.js';
import Art from '../components/Art.vue';

const { t } = useI18n();
const STORY_URL = '/media/story.mp4';
const available = ref(null);
onMounted(async () => { try { available.value = (await api('/api/story')).available; } catch { available.value = false; } });
onBeforeUnmount(() => pauseForVideo(false));
</script>

<template>
  <div class="page page-center">
    <div class="col">
      <div v-if="available" class="ginger-panel video-wrap">
        <video :src="STORY_URL" controls playsinline preload="metadata" @play="pauseForVideo(true)" @pause="pauseForVideo(false)" @ended="pauseForVideo(false)" />
      </div>
      <div v-else-if="available === false" class="ginger-panel soon">
        <Art name="tv" class="tv" />
        <p>{{ t('story.notReady') }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.video-wrap { padding: 14px; }
video { position: relative; width: 100%; border-radius: 16px; display: block; background: #000; }
.soon { text-align: center; }
.tv { position: relative; width: 90px; height: 90px; margin: 0 auto 4px; }
.soon p { position: relative; font-weight: 800; }
</style>
