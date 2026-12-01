<script setup>
// 第 7 关：把 6 只袜子里的数字排成正确顺序（点两个交换）。线索内容之后再设计
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { LEVEL_ART } from './index.js';
import Art from '../components/Art.vue';
import Icon from '../components/Icon.vue';
import { sfx } from '../lib/audio.js';

const props = defineProps({ level: Number, info: Object, submit: Function });
const { t } = useI18n();
const cards = ref((props.info?.digits ?? []).map((d) => ({ ...d })));
const picked = ref(null);

function tap(i) {
  sfx('tap');
  if (picked.value === null) { picked.value = i; return; }
  if (picked.value !== i) {
    const a = cards.value;
    [a[picked.value], a[i]] = [a[i], a[picked.value]];
  }
  picked.value = null;
}
function send() { props.submit(cards.value.map((c) => c.digit).join('')); }
</script>

<template>
  <div class="col stagger">
    <div class="ginger-panel card">
      <p>{{ t('final.desc') }}</p>
      <p class="hint wip"><Art name="wip" class="wipart" />{{ t('level.wip') }}</p>
    </div>
    <TransitionGroup name="swap" tag="div" class="digits">
      <button v-for="(c, i) in cards" :key="c.level" class="digit" :class="{ picked: picked === i }" @click="tap(i)">
        <span class="d">{{ c.digit }}</span>
        <Art :name="LEVEL_ART[c.level]" class="e" />
      </button>
    </TransitionGroup>
    <p class="hint">{{ t('final.hint') }}</p>
    <button class="ginger-btn red wide" @click="send"><Icon name="lock" class="bi" />{{ t('final.submit') }}</button>
  </div>
</template>

<style scoped>
.card p { margin: 0 0 6px; text-align: center; }
.digits { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
.digit {
  border: 0; border-radius: 14px; padding: 8px 0 6px; cursor: pointer;
  background: var(--icing); color: var(--red-dark);
  box-shadow: inset 0 -4px 0 var(--icing-shadow), 0 4px 0 var(--ginger-edge);
  display: flex; flex-direction: column; align-items: center;
  transition: transform .2s var(--bounce), box-shadow .2s;
}
.digit .d { font-size: 30px; font-weight: 900; line-height: 1.1; }
.digit .e { width: 22px; height: 22px; }
.wip { display: flex; align-items: center; justify-content: center; gap: 6px; }
.wipart { width: 22px; height: 22px; }
.bi { width: 22px; height: 22px; position: relative; }
.digit.picked { transform: translateY(-8px) scale(1.08); box-shadow: inset 0 -4px 0 var(--icing-shadow), 0 4px 0 var(--ginger-edge), 0 0 0 4px var(--gold); }
.swap-move { transition: transform .4s var(--bounce); }
</style>
