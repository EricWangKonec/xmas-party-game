<script setup>
// 页面内扫码：打开后置摄像头，用 jsQR 识别队友手机上的队伍二维码
// 注意：浏览器只允许在 https（或 localhost）下调用摄像头，局域网 http 地址用不了
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import jsQR from 'jsqr';
import Modal from './Modal.vue';

const emit = defineEmits(['result', 'close', 'error']);
const { t } = useI18n();
const video = ref(null);
let stream = null, raf = 0, canvas, ctx, stopped = false;

async function start() {
  // 非 https 页面（比如局域网 http 地址）浏览器直接不提供摄像头接口
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) { emit('error', 'camera_https'); return; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch { emit('error', 'camera'); return; }
  if (stopped) { stop(); return; }
  video.value.srcObject = stream;
  await video.value.play().catch(() => {});
  canvas = document.createElement('canvas');
  ctx = canvas.getContext('2d', { willReadFrequently: true });
  scan();
}
function scan() {
  raf = requestAnimationFrame(scan);
  const v = video.value;
  if (!v || v.readyState < 2) return;
  // 缩小到 480 宽再识别，手机上更流畅
  const w = Math.min(480, v.videoWidth), h = Math.round((v.videoHeight / v.videoWidth) * w);
  canvas.width = w; canvas.height = h;
  ctx.drawImage(v, 0, 0, w, h);
  const code = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
  if (code?.data) { stop(); emit('result', code.data); }
}
function stop() {
  stopped = true;
  cancelAnimationFrame(raf);
  stream?.getTracks().forEach((tr) => tr.stop());
  stream = null;
}
onMounted(start);
onBeforeUnmount(stop);
</script>

<template>
  <Modal open @close="stop(); emit('close')">
    <div class="scanner">
      <h2 class="page-title">{{ t('team.scanTitle') }}</h2>
      <div class="viewport">
        <video ref="video" playsinline muted />
        <div class="frame"><i /><i /><i /><i /></div>
        <div class="laser" />
      </div>
    </div>
  </Modal>
</template>

<style scoped>
.scanner { position: relative; display: flex; flex-direction: column; align-items: center; gap: 12px; }
.page-title { font-size: 24px; margin: 0; }
.viewport { position: relative; width: 100%; aspect-ratio: 1; border-radius: 20px; overflow: hidden; background: #0b1626; box-shadow: 0 0 0 5px var(--icing), 0 8px 0 5px var(--ginger-edge); }
video { width: 100%; height: 100%; object-fit: cover; display: block; }
.frame { position: absolute; inset: 14%; }
.frame i { position: absolute; width: 28px; height: 28px; border: 5px solid var(--icing); }
.frame i:nth-child(1) { top: 0; left: 0; border-right: 0; border-bottom: 0; border-radius: 10px 0 0 0; }
.frame i:nth-child(2) { top: 0; right: 0; border-left: 0; border-bottom: 0; border-radius: 0 10px 0 0; }
.frame i:nth-child(3) { bottom: 0; left: 0; border-right: 0; border-top: 0; border-radius: 0 0 0 10px; }
.frame i:nth-child(4) { bottom: 0; right: 0; border-left: 0; border-top: 0; border-radius: 0 0 10px 0; }
.laser { position: absolute; left: 14%; right: 14%; height: 3px; background: var(--red); box-shadow: 0 0 12px var(--red); animation: laser 1.8s ease-in-out infinite alternate; top: 14%; }
@keyframes laser { to { top: 86%; } }
.hint { position: relative; margin: 0; }
</style>
