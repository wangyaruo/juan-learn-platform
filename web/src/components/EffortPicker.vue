<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'

const props = defineProps<{ modelValue: number; options: { value: number; label: string }[] }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: number): void }>()
const wrap = ref<HTMLElement | null>(null)
const indicator = ref<{ left: number; width: number; base: number }>({ left: 0, width: 0, base: 0 })

function measure() {
  if (!wrap.value) return
  const btns = wrap.value.querySelectorAll('button')
  const idx = props.options.findIndex(o => o.value === props.modelValue)
  const el = btns[Math.max(0, idx)] as HTMLElement | undefined
  if (el) indicator.value = { left: el.offsetLeft, width: el.offsetWidth, base: btns[0] ? (btns[0] as HTMLElement).offsetLeft : 0 }
}

watch(() => props.modelValue, () => nextTick(measure))
onMounted(() => nextTick(measure))
</script>

<template>
  <div ref="wrap" class="effort" role="tablist">
    <span class="effort-ind" :style="{ width: indicator.width + 'px', transform: 'translateX(' + (indicator.left - indicator.base) + 'px)' }"></span>
    <button
      v-for="o in options" :key="o.value" type="button" role="tab"
      :class="{ on: o.value === modelValue }" :aria-selected="o.value === modelValue"
      @click="emit('update:modelValue', o.value)"
    >{{ o.label }}</button>
  </div>
</template>
