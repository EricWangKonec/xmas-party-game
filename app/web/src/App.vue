<script setup>
import { computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import TopBar from './components/TopBar.vue';
import Scenery from './components/Scenery.vue';
import Snow from './components/Snow.vue';
import TeamModal from './components/TeamModal.vue';
import { store } from './lib/store.js';
import { setMusicTrack } from './lib/audio.js';

const route = useRoute();
const router = useRouter();
const { t } = useI18n();

const title = computed(() => {
  if (route.meta.title) return t(route.meta.title);
  if (route.path.startsWith('/level/')) return t(`level.names.${route.params.id}`);
  return '';
});
// 铃铛关（第 5 关）要听音，不放背景音乐
const NO_MUSIC_LEVELS = new Set(['5']);
watch(() => [route.meta.music, route.meta.musicVol, route.params.id], ([m, vol, id]) => {
  if (route.path.startsWith('/level/') && NO_MUSIC_LEVELS.has(String(id))) return setMusicTrack(null);
  setMusicTrack(m ?? 'menu', vol);
}, { immediate: true });
// 队伍被主持人删掉等情况：被踢回菜单
watch(() => store.team, (team) => { if (!team && store.ready && route.meta.needTeam) router.replace('/menu'); });
</script>

<template>
  <Scenery :variant="route.meta.scene ?? 'night'" />
  <Snow v-if="route.meta.snow" />
  <TopBar v-if="!route.meta.noBar" :show-back="!!route.meta.back && !store.celebrating" :title="title" :game-page="!!route.meta.gamePage" @back="router.push(route.meta.back)" />
  <main class="stage">
    <RouterView v-slot="{ Component }">
      <Transition name="pop" mode="out-in">
        <component :is="Component" :key="route.path" />
      </Transition>
    </RouterView>
  </main>
  <TeamModal />
  <Transition name="pop">
    <div v-if="store.toast" class="toast ginger-bar" role="status">{{ store.toast }}</div>
  </Transition>
</template>

<style>
.stage { position: relative; z-index: 2; }
.toast {
  position: fixed; left: 50%; bottom: calc(150px + env(safe-area-inset-bottom)); z-index: 60;
  translate: -50% 0; max-width: calc(100% - 32px); padding: 12px 22px; justify-content: center; text-align: center;
}
</style>
