<script setup lang="ts">
import { useAppStore } from '../stores/app'
const app = useAppStore()
const icons: Record<string, string> = { info: '✓', ok: '✓', err: '✕' }
</script>

<template>
  <div class="toast-wrap" aria-live="polite">
    <TransitionGroup name="toast">
      <div
        v-for="t in app.toasts"
        :key="t.id"
        class="toast"
        :class="t.kind"
        @click="app.dismissToast(t.id)"
      >
        <span>{{ icons[t.kind] || '•' }}</span>
        <span>{{ t.text }}</span>
      </div>
    </TransitionGroup>
  </div>
</template>
