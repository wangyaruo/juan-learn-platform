<script setup lang="ts">
import { onErrorCaptured, ref } from 'vue'

const error = ref<Error | null>(null)

onErrorCaptured((err) => {
  error.value = err as Error
  console.error('[页面错误]', err)
  return false
})

function retry() {
  error.value = null
  location.reload()
}
</script>

<template>
  <slot v-if="!error" />
  <div v-else class="card" style="padding: var(--space-lg)">
    <h3 style="margin-bottom: var(--space-2xs)">页面出了点问题</h3>
    <p class="muted small" style="margin: 0 0 var(--space-sm)">刚才的操作触发了前端错误，数据没有丢失。</p>
    <button class="btn btn-primary btn-sm" @click="retry">重新加载</button>
  </div>
</template>
