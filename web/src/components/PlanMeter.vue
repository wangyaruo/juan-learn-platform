<script setup lang="ts">
import { computed } from 'vue'
const props = defineProps<{ value: number; color?: string; height?: number }>()
const pct = computed(() => Math.max(0, Math.min(100, Math.round(props.value))))
</script>

<template>
  <div class="meter" :style="{ height: (height || 8) + 'px' }" role="progressbar" :aria-valuenow="pct" aria-valuemin="0" aria-valuemax="100">
    <i :style="{ width: pct + '%', background: color || 'var(--brand)' }"></i>
  </div>
</template>
