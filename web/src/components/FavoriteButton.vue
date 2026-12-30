<script setup lang="ts">
import { ref } from 'vue'
import { api } from '../api'
import { useAppStore } from '../stores/app'

const props = defineProps<{ contentId: string }>()
const app = useAppStore()
const burstKey = ref(0)
const bursting = ref(false)
const busy = ref(false)

const DOTS = Array.from({ length: 8 }, (_, i) => {
  const ang = (i / 8) * Math.PI * 2
  const r = 16 + (i % 2) * 6
  return { dx: Math.round(Math.cos(ang) * r) + 'px', dy: Math.round(Math.sin(ang) * r) + 'px' }
})

async function toggle() {
  if (busy.value) return
  busy.value = true
  try {
    const on = app.isFavorite(props.contentId)
    if (on) {
      await api.removeFavorite(props.contentId)
      app.setFavorite(props.contentId, false)
      app.toast('已取消收藏', 'info')
    } else {
      await api.addFavorite(props.contentId)
      app.setFavorite(props.contentId, true)
      app.toast('已加入收藏', 'ok')
      fireBurst()
    }
  } catch (e: any) {
    app.toast(e.message || '操作失败', 'err')
  } finally {
    busy.value = false
  }
}

function fireBurst() {
  bursting.value = false
  burstKey.value += 1
  requestAnimationFrame(() => { bursting.value = true })
  window.setTimeout(() => { bursting.value = false }, 560)
}
</script>

<template>
  <button
    type="button"
    class="fav-btn"
    :class="{ on: app.isFavorite(contentId), burst: bursting }"
    :aria-pressed="app.isFavorite(contentId)"
    @click="toggle"
  >
    <svg v-if="app.isFavorite(contentId)" viewBox="0 0 24 24" width="15" height="15" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
    </svg>
    <svg v-else viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
    </svg>
    <span>{{ app.isFavorite(contentId) ? '已收藏' : '收藏' }}</span>
    <span class="burst-dots" :class="{ 'burst-go': bursting }" :key="burstKey" aria-hidden="true">
      <i v-for="(d, i) in DOTS" :key="i" :style="{ '--dx': d.dx, '--dy': d.dy, animationDelay: (i * 12) + 'ms' }"></i>
    </span>
  </button>
</template>
