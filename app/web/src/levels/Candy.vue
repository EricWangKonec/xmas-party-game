<script setup>
// 糖果关：拖动旋转一团 3D 方块，在 5 个特定角度分别拼出 5 种糖果，全部找到就通关
// 每队的方块布局由队伍码决定（同队一样，可以互相提示角度；不同队不一样）
// 已找到的糖果存在本机，离开再回来不会丢；本队已通关后重玩从零开始
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Art from '../components/Art.vue';
import { CANDIES } from './candy/shapes.js';
import { CandyHunt } from './candy/engine.js';
import { store } from '../lib/store.js';
import { sfx } from '../lib/audio.js';
import { load, save } from '../lib/storage.js';

const props = defineProps({ level: Number, info: Object, submit: Function });
const { t } = useI18n();
const ANSWER = 'sweet-five';

const canvas = ref(null);
const replay = !!props.info?.mySolvedAt;
const KEY = `xs_candy_${store.team?.code}_${store.player?.id}`;
const found = ref(replay ? [] : load(KEY, []));
const banner = ref(null);
const failed = ref(false);
let game = null, bannerTimer;

const allFound = computed(() => CANDIES.every((c) => found.value.includes(c.id)));

async function finish() {
  failed.value = false;
  const ok = await props.submit(ANSWER);
  if (!ok) failed.value = true;
}
function onFound(id) {
  found.value = [...found.value, id];
  if (!replay) save(KEY, found.value);
  sfx('open');
  banner.value = id;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => (banner.value = null), 2000);
  if (allFound.value) setTimeout(finish, 1800);
}

onMounted(() => {
  game = new CandyHunt(canvas.value, { seed: `${store.team?.code ?? 'x'}-candy`, found: found.value, onFound });
  if (props.info?.devAnswer) window.__candyHunt = game; // 仅测试模式：方便自动化测试转到指定角度
  if (allFound.value) finish(); // 之前已经全找到但没提交成功（比如断网）
});
onBeforeUnmount(() => { game?.dispose(); clearTimeout(bannerTimer); });
</script>

<template>
  <div class="candy">
    <p class="q-text">{{ t('candy.question') }}</p>

    <div class="stage">
      <canvas ref="canvas" class="scene" />
      <Transition name="pop">
        <div v-if="banner" :key="banner" class="banner ginger-bar">
          <Art :name="CANDIES.find((c) => c.id === banner).art" class="b-art" />
          <span>{{ t('candy.found', { name: t(`candy.names.${banner}`) }) }}</span>
        </div>
      </Transition>
    </div>

    <div class="tray">
      <div v-for="c in CANDIES" :key="c.id" class="slot" :class="{ got: found.includes(c.id) }">
        <Art :name="c.art" class="s-art" />
        <span class="s-name">{{ t(`candy.names.${c.id}`) }}</span>
      </div>
    </div>

    <button v-if="failed && allFound" class="ginger-btn red wide" @click="finish">{{ t('level.submit') }}</button>
  </div>
</template>

<style scoped>
.candy { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; }

.stage {
  position: relative; flex: 1; min-height: 240px; border-radius: 24px; overflow: hidden;
  background: radial-gradient(circle at 50% 45%, #2b4a6b 0%, #142638 70%);
  box-shadow: 0 0 0 5px var(--ginger), 0 0 0 8px var(--icing), 0 9px 0 8px var(--ginger-edge), 0 14px 24px rgba(0,0,0,.4);
  margin: 6px 4px 8px;
}
.scene { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; cursor: grab; }
.scene:active { cursor: grabbing; }
.banner { position: absolute; left: 50%; bottom: 16px; translate: -50% 0; white-space: nowrap; font-size: 17px; padding: 8px 18px 8px 12px; pointer-events: none; }
.banner > * { position: relative; }
.b-art { width: 30px; height: 30px; }

.tray { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
.slot { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 8px 2px 6px; border-radius: 16px; background: rgba(0,0,0,.28); transition: background .3s; }
.s-art { width: 40px; height: 40px; filter: brightness(0) opacity(.35); transition: filter .4s; }
.s-name { font-size: 11px; font-weight: 800; text-align: center; line-height: 1.15; opacity: .45; }
.slot.got { background: rgba(244,192,78,.22); box-shadow: 0 0 0 2px var(--gold); }
.slot.got .s-art { filter: none; animation: pop-in .6s var(--bounce); }
.slot.got .s-name { opacity: 1; color: var(--gold); }
</style>
