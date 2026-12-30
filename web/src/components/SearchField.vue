<script setup lang="ts">
import { ref, watch } from 'vue'
import Icon from './Icon.vue'
const props = defineProps<{ modelValue: string; placeholder?: string }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: string): void; (e: 'search', v: string): void }>()
const inputEl = ref<HTMLInputElement | null>(null)
const local = ref(props.modelValue)
let timer: number | undefined

watch(() => props.modelValue, v => { if (v !== local.value) local.value = v })
watch(local, v => {
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    emit('update:modelValue', v)
    emit('search', v)
  }, 250)
})

function clear() {
  local.value = ''
  inputEl.value?.focus()
}

defineExpose({ focus: () => inputEl.value?.focus() })
</script>

<template>
  <label class="search">
    <span class="ico"><Icon name="search" style="width:15px;height:15px" /></span>
    <input
      ref="inputEl"
      v-model="local"
      type="text"
      :placeholder="placeholder || '搜索内容、标签'"
      aria-label="搜索"
      @keydown.esc="local = ''"
    />
    <button v-if="local" class="clear" type="button" aria-label="清空搜索" @click="clear">×</button>
  </label>
</template>
