<script setup>
// 姜饼弹窗（Q 弹出现）
import Icon from './Icon.vue';
defineProps({ open: Boolean, closable: { type: Boolean, default: true } });
const emit = defineEmits(['close']);
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="backdrop" @click.self="closable && emit('close')">
        <div class="ginger-panel modal">
          <button v-if="closable" class="cookie-btn close" aria-label="close" @click="emit('close')"><Icon name="close" /></button>
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.backdrop {
  position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center;
  padding: 16px; background: rgba(5, 12, 22, .62); backdrop-filter: blur(3px);
}
.modal {
  width: 100%; max-width: 380px; max-height: calc(100dvh - 32px); overflow: auto;
  padding: 30px 22px 26px; animation: pop-in .5s var(--bounce) both;
}
.close { position: absolute; top: 12px; right: 12px; width: 42px; height: 42px; z-index: 2; }
.close :deep(svg) { width: 20px; height: 20px; }
.fade-enter-active, .fade-leave-active { transition: opacity .25s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
.fade-leave-active .modal { animation: pop-out .25s cubic-bezier(.6, -0.4, .7, .3) both; }
</style>
