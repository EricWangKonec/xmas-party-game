<script setup>
// 一个关卡 = 一只圣诞袜。状态：locked（第 7 只未解锁）/ closed / opened（显示数字）
import Icon from './Icon.vue';
import Art from './Art.vue';
const props = defineProps({
  level: Number, label: String, art: String,
  state: { type: String, default: 'closed' }, // locked | closed | opened
  digit: { type: String, default: null },
  big: Boolean, gold: Boolean, subtitle: String,
});
const palette = [
  ['#d8343f', '#9e1d2a'], ['#2f8f5b', '#1d5e3b'], ['#d8343f', '#9e1d2a'],
  ['#2f8f5b', '#1d5e3b'], ['#d8343f', '#9e1d2a'], ['#2f8f5b', '#1d5e3b'], ['#e0a630', '#a3700f'],
];
const [c1, c2] = palette[(props.level - 1) % palette.length];
</script>

<template>
  <button class="sock" :class="[state, { big, gold }]" :disabled="state === 'locked' && false">
    <svg viewBox="0 0 100 120" class="shape">
      <defs>
        <pattern :id="`stripe${level}`" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="12" height="12" :fill="state === 'locked' ? '#7d7d86' : c1" />
          <rect width="5" height="12" :fill="state === 'locked' ? '#6a6a73' : c2" opacity=".55" />
        </pattern>
      </defs>
      <!-- 挂绳 -->
      <path d="M50 2 Q46 10 40 14" stroke="#f4c04e" stroke-width="3" fill="none" />
      <!-- 袜身 -->
      <path d="M28 22 H72 V70 Q72 78 66 84 L50 102 Q38 114 24 108 Q10 100 18 86 L30 72 V22Z"
            :fill="`url(#stripe${level})`" stroke="rgba(0,0,0,.25)" stroke-width="2" />
      <!-- 袜跟袜尖 -->
      <path d="M18 86 Q10 100 24 108 Q36 113 44 104 Q30 104 22 92Z" fill="#fffaf0" opacity=".92" />
      <!-- 毛绒袜口 -->
      <rect x="22" y="12" width="56" height="20" rx="10" fill="#fffaf0" />
      <circle cx="30" cy="18" r="2.2" fill="#ead9bf" /><circle cx="44" cy="25" r="2" fill="#ead9bf" /><circle cx="60" cy="17" r="2.2" fill="#ead9bf" /><circle cx="70" cy="25" r="1.8" fill="#ead9bf" />
    </svg>
    <span class="emoji" v-if="state !== 'locked'"><Art :name="art" /></span>
    <span class="lock" v-else><Icon name="lock" /></span>
    <Transition name="pop">
      <span v-if="state === 'opened' && digit" class="tag">{{ digit }}</span>
    </Transition>
    <span v-if="state === 'opened' && gold" class="tag star"><Art name="star" /></span>
    <span class="label">{{ label }}</span>
    <span v-if="subtitle" class="sub">{{ subtitle }}</span>
  </button>
</template>

<style scoped>
.sock {
  position: relative; border: 0; background: none; padding: 0; cursor: pointer;
  display: flex; flex-direction: column; align-items: center; gap: 2px;
  transform-origin: 50% 0; animation: swing 4s ease-in-out infinite;
  transition: transform .2s var(--bounce);
}
.sock:nth-child(2n) { animation-delay: -1.3s; }
.sock:nth-child(3n) { animation-delay: -2.4s; }
.sock:active { transform: scale(.92); }
@keyframes swing { 0%, 100% { rotate: -3deg; } 50% { rotate: 3deg; } }
.shape { width: 84px; height: 100px; filter: drop-shadow(0 6px 6px rgba(0,0,0,.35)); }
.big .shape { width: 118px; height: 140px; }
.emoji { position: absolute; top: 40px; left: 50%; width: 40px; height: 40px; padding: 4px; transform: translateX(-62%); border-radius: 50%; background: var(--icing); box-shadow: 0 0 0 2px rgba(255,255,255,.6), 0 3px 0 rgba(0,0,0,.25); }
.big .emoji { top: 52px; width: 56px; height: 56px; padding: 6px; }
.lock { position: absolute; top: 46px; left: 50%; transform: translateX(-60%); color: #e8e8ee; }
.lock :deep(svg) { width: 26px; height: 26px; }
.big .lock { top: 62px; }
.big .lock :deep(svg) { width: 36px; height: 36px; }
.tag {
  position: absolute; top: 2px; right: 4px; min-width: 40px; height: 40px; padding: 0 6px;
  display: flex; align-items: center; justify-content: center;
  border-radius: 50%; background: var(--gold); color: var(--text-dark);
  font-weight: 900; font-size: 24px;
  box-shadow: 0 0 0 3px var(--icing), 0 4px 0 3px #a3700f, 0 0 18px 4px rgba(244, 192, 78, .7);
  animation: tag-glow 1.8s ease-in-out infinite alternate;
}
.tag.star { padding: 6px; }
.tag.star :deep(svg) { width: 26px; height: 26px; }
@keyframes tag-glow { to { box-shadow: 0 0 0 3px var(--icing), 0 4px 0 3px #a3700f, 0 0 26px 8px rgba(244, 192, 78, .9); } }
.label { font-weight: 900; font-size: 14px; text-shadow: 0 2px 0 rgba(0,0,0,.4); max-width: 120px; text-align: center; line-height: 1.2; background: rgba(11,22,38,.62); padding: 2px 10px; border-radius: 10px; }
.big .label { font-size: 17px; }
.sub { font-size: 12px; color: var(--muted); max-width: 150px; text-align: center; line-height: 1.25; background: rgba(11,22,38,.62); padding: 1px 8px; border-radius: 8px; }
.locked { animation: none; opacity: .85; }
.locked .shape { filter: grayscale(.6) drop-shadow(0 6px 6px rgba(0,0,0,.35)); }
.gold:not(.locked) .shape { filter: drop-shadow(0 0 16px rgba(244, 192, 78, .8)) drop-shadow(0 6px 6px rgba(0,0,0,.35)); }
.opened .shape { filter: drop-shadow(0 0 10px rgba(255, 240, 190, .55)) drop-shadow(0 6px 6px rgba(0,0,0,.35)); }
</style>
