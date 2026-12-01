<script setup>
// 轻量飘雪（canvas），只在菜单类页面显示；切到后台自动暂停
import { onMounted, onBeforeUnmount, ref } from 'vue';

const canvas = ref(null);
let raf = 0, flakes = [], w = 0, h = 0, dpr = 1, last = 0;

function resize() {
  const c = canvas.value; if (!c) return;
  dpr = Math.min(2, window.devicePixelRatio || 1);
  w = c.clientWidth; h = c.clientHeight;
  c.width = w * dpr; c.height = h * dpr;
  const target = Math.round(Math.min(140, (w * h) / 5200));
  while (flakes.length < target) flakes.push(makeFlake(true));
  flakes.length = target;
}
function makeFlake(anywhere) {
  const r = Math.random() ** 2 * 3.2 + 1;
  return { x: Math.random() * w, y: anywhere ? Math.random() * h : -10, r, vy: 18 + r * 14, phase: Math.random() * 6.28, sway: 8 + Math.random() * 18, o: .45 + Math.random() * .5 };
}
function frame(t) {
  raf = requestAnimationFrame(frame);
  const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
  const ctx = canvas.value.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#fff';
  for (const f of flakes) {
    f.y += f.vy * dt; f.phase += dt * .9;
    const x = f.x + Math.sin(f.phase) * f.sway;
    if (f.y > h + 10) Object.assign(f, makeFlake(false));
    ctx.globalAlpha = f.o;
    ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, 6.283); ctx.fill();
  }
}
function onVis() { cancelAnimationFrame(raf); if (document.visibilityState === 'visible') { last = performance.now(); raf = requestAnimationFrame(frame); } }

onMounted(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  resize(); window.addEventListener('resize', resize); document.addEventListener('visibilitychange', onVis);
  raf = requestAnimationFrame(frame);
});
onBeforeUnmount(() => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', onVis); });
</script>

<template><canvas ref="canvas" class="snow" aria-hidden="true" /></template>

<style scoped>
.snow { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 1; }
</style>
