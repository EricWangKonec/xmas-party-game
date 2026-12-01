<script setup>
// 选关：6 只普通袜子 + 第 7 只金袜子（前 6 关全开后才解锁）
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import Sock from '../components/Sock.vue';
import { store, showToast } from '../lib/store.js';
import { sfx } from '../lib/audio.js';
import { LEVEL_ART } from '../levels/index.js';
import Art from '../components/Art.vue';

const router = useRouter();
const { t } = useI18n();
const team = computed(() => store.team);

function open(id) {
  if (id === 7 && team.value.finished) { sfx('tap'); return router.push('/finale'); }
  if (store.game.ended) { sfx('wrong'); return showToast(t('errors.game_ended')); }
  if (!store.game.started) { sfx('wrong'); return showToast(t('levels.notStarted')); }
  if (id === 7 && !team.value.unlockedFinal) { sfx('wrong'); return showToast(t('levels.finalLocked')); }
  if (id === 7 && team.value.finished) { sfx('tap'); return router.push('/finale'); }
  sfx('tap');
  router.push(`/level/${id}`);
}
function sub(id) {
  const by = team.value?.levels[id]?.solvedBy;
  return by ? t('levels.solvedBy', { name: by.name }) : '';
}
</script>

<template>
  <div class="page" v-if="team">
    <div class="col">


      <div class="mantel">
        <div class="rope" />
        <div class="grid stagger">
          <Sock v-for="id in team.order" :key="id" :level="id" :art="LEVEL_ART[id]" :label="t(`level.names.${id}`)"
                :state="team.levels[id].solved ? 'opened' : 'closed'" :digit="team.levels[id].digit" :subtitle="sub(id)"
                @click="open(id)" />
        </div>
      </div>

      <Transition name="pop">
        <div v-if="store.game.ended" class="notice ginger-panel ended" @click="router.push('/leaderboard')">
          <Art name="medal-1" class="nart" /><span>{{ t('levels.ended') }}</span>
        </div>
        <div v-else-if="!store.game.started" class="notice ginger-panel">
          <Art name="hourglass" class="nart spin" /><span>{{ t('levels.waitStart') }}</span>
        </div>
      </Transition>

      <div class="final">
        <Sock :level="7" big gold :art="LEVEL_ART[7]" :label="t('level.names.7')"
              :state="team.levels[7].solved ? 'opened' : team.unlockedFinal ? 'closed' : 'locked'"
              :subtitle="team.unlockedFinal ? (team.levels[7].solved ? sub(7) : t('levels.finalReady')) : t('levels.finalLocked')"
              @click="open(7)" />
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 浮在页面正中、压在袜子上面的提示卡 */
.notice {
  position: fixed; left: 50%; top: 50%; translate: -50% -50%; z-index: 15;
  width: min(300px, calc(100% - 48px)); padding: 22px 20px;
  display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; font-weight: 900; font-size: 17px;
}
.notice > * { position: relative; }
.notice.ended { cursor: pointer; }
.nart { width: 56px; height: 56px; }
.spin { animation: flip 2.4s ease-in-out infinite; }
@keyframes flip { 0%, 40% { rotate: 0deg; } 50%, 90% { rotate: 180deg; } 100% { rotate: 360deg; } }
.mantel { position: relative; padding-top: 4px; }
.rope { position: absolute; top: 10px; left: -4px; right: -4px; height: 3px; background: repeating-linear-gradient(90deg, #f4c04e 0 8px, #fff 8px 12px); border-radius: 2px; }
.grid { display: grid; grid-template-columns: repeat(3, 1fr); row-gap: 14px; justify-items: center; }
.final { display: flex; justify-content: center; margin-top: 4px; }
</style>
