<script setup lang="ts">
defineProps<{ active?: boolean; label: string; count?: number }>()
defineEmits<{ (e: 'toggle'): void }>()
</script>

<template>
  <button type="button" class="chip" :class="{ on: active }" :aria-pressed="!!active" @click="$emit('toggle')">
    <span>{{ label }}</span>
    <span v-if="count !== undefined" class="n">{{ count }}</span>
  </button>
</template>
