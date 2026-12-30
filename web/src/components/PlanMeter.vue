<script setup lang="ts">
import { computed } from 'vue'
const props = defineProps<{ value: number; color?: string; height?: number }>()
const pct = computed(() => Math.max(0, Math.min(100, props.value)))
</script>

<template>
  <div class="meter" :style="{ height: (height || 6) + 'px' }" role="progressbar" :aria-valuenow="Math.round(pct)" aria-valuemin="0" aria-valuemax="100">
    <i :style="{ transform: 'scaleX(' + (pct / 100) + ')', background: color || 'var(--color-accent)' }"></i>
  </div>
</template>
