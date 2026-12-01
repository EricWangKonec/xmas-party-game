<script setup>
// 背景：night = 雪夜小镇（菜单类页面）；cozy = 温暖的室内墙纸 + 彩灯（关卡页，安静不干扰）
defineProps({ variant: { type: String, default: 'night' } });
const stars = Array.from({ length: 36 }, (_, i) => ({
  x: (i * 37.7) % 100, y: (i * 23.3) % 46, s: 1 + ((i * 7) % 3), d: (i % 7) * 0.5,
}));
const bulbs = ['#ff5a5a', '#ffd34d', '#5fd38d', '#5ab6ff', '#ff8ad8'];
</script>

<template>
  <div class="scenery" :class="variant" aria-hidden="true">
    <template v-if="variant === 'night'">
      <div class="sky" />
      <i v-for="(st, i) in stars" :key="i" class="star" :style="{ left: st.x + '%', top: st.y + '%', width: st.s + 'px', height: st.s + 'px', animationDelay: st.d + 's' }" />
      <div class="moon" />
      <!-- 山和雪地：铺满整个宽度（允许拉伸） -->
      <svg class="ground" viewBox="0 0 400 260" preserveAspectRatio="none">
        <path d="M0 150 Q60 105 120 140 T240 128 T400 120 V260 H0Z" fill="#23476b" />
        <path d="M0 175 Q80 140 160 170 T320 160 T400 158 V260 H0Z" fill="#dce9f5" />
        <path d="M0 205 Q100 190 200 206 T400 200 V260 H0Z" fill="#f4f9ff" />
        <path d="M0 225 Q120 212 240 228 T400 224 V260 H0Z" fill="#ffffff" />
      </svg>
      <!-- 小屋和树：保持比例居中 -->
      <svg class="town" viewBox="0 0 400 260" preserveAspectRatio="xMidYMax meet">
        <g fill="#174a35">
          <path d="M28 182 l18 -46 l18 46z" /><path d="M34 160 l12 -36 l12 36z" />
          <path d="M338 176 l20 -52 l20 52z" /><path d="M345 150 l13 -38 l13 38z" />
          <path d="M370 186 l14 -34 l14 34z" />
        </g>
        <g>
          <rect x="150" y="150" width="96" height="62" fill="#7a3f1d" />
          <path d="M140 154 L198 112 L256 154Z" fill="#fff" />
          <path d="M146 154 L198 117 L250 154Z" fill="#9e2a2b" />
          <rect x="224" y="116" width="12" height="26" fill="#5c2f15" />
          <rect x="164" y="166" width="22" height="20" rx="3" fill="#ffd36b" class="win" />
          <rect x="210" y="166" width="22" height="20" rx="3" fill="#ffd36b" class="win w2" />
          <rect x="188" y="182" width="20" height="30" rx="3" fill="#4a230d" />
          <path d="M140 154 Q170 162 198 150 Q226 162 256 154" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" />
        </g>
        <path d="M0 210 Q100 196 200 212 T400 206 V260 H0Z" fill="#f4f9ff" />
        <path d="M0 228 Q120 216 240 231 T400 227 V260 H0Z" fill="#ffffff" />
      </svg>
    </template>
    <template v-else>
      <div class="wall" />
      <svg class="garland" viewBox="0 0 400 60" preserveAspectRatio="none">
        <path d="M-5 8 Q100 50 200 14 T405 10" stroke="#1d5e3b" stroke-width="10" fill="none" stroke-linecap="round" />
        <path d="M-5 8 Q100 50 200 14 T405 10" stroke="#2f8f5b" stroke-width="5" fill="none" stroke-dasharray="2 6" stroke-linecap="round" />
      </svg>
      <div class="bulbs">
        <i v-for="n in 9" :key="n" :style="{ background: bulbs[n % 5], animationDelay: n * 0.3 + 's', left: (n * 11 - 5) + '%', top: (n % 2 ? 22 : 30) + 'px' }" />
      </div>
    </template>
  </div>
</template>

<style scoped>
.scenery { position: fixed; inset: 0; z-index: 0; overflow: hidden; pointer-events: none; }
.sky { position: absolute; inset: 0; background: radial-gradient(120% 70% at 70% 8%, #2c5786 0%, #18324f 40%, #0b1626 80%); }
.star { position: absolute; background: #fff; border-radius: 50%; animation: twinkle 2.6s ease-in-out infinite alternate; }
@keyframes twinkle { from { opacity: .25; } to { opacity: 1; } }
.moon {
  position: absolute; top: calc(env(safe-area-inset-top) + 70px); right: 12%; width: 64px; height: 64px; border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #fffbe9, #f4e3a8 70%);
  box-shadow: 0 0 40px 12px rgba(255, 240, 190, .28);
}
.ground { position: absolute; left: 0; right: 0; bottom: 0; width: 100%; height: 42vh; min-height: 220px; }
.town { position: absolute; left: 50%; bottom: 0; translate: -50% 0; width: min(100%, 42vh * 1.54); min-width: 340px; height: 42vh; min-height: 220px; }
.win { animation: glow 3s ease-in-out infinite alternate; }
.w2 { animation-delay: 1.2s; }
@keyframes glow { from { fill: #ffd36b; } to { fill: #ffb347; } }

.wall {
  position: absolute; inset: 0;
  background:
    repeating-linear-gradient(90deg, rgba(255,255,255,.035) 0 2px, transparent 2px 46px),
    repeating-linear-gradient(0deg, rgba(0,0,0,.08) 0 2px, transparent 2px 46px),
    radial-gradient(120% 80% at 50% 0%, #2a5e45 0%, #17392b 60%, #0f251c 100%);
}
.garland { position: absolute; top: env(safe-area-inset-top); left: 0; width: 100%; height: 60px; }
.bulbs { position: absolute; top: env(safe-area-inset-top); left: 0; right: 0; height: 60px; }
.bulbs i {
  position: absolute; width: 9px; height: 14px; border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
  animation: blink 1.8s ease-in-out infinite alternate; box-shadow: 0 0 10px currentColor;
}
@keyframes blink { from { opacity: .45; filter: brightness(.8); } to { opacity: 1; filter: brightness(1.3); } }
</style>
