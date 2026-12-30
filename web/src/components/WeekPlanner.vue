<script setup lang="ts">
import { computed } from 'vue'
const props = defineProps<{ week: { day: string; count: number }[] }>()

const WEEK_CN = ['一', '二', '三', '四', '五', '六', '日']
const today = new Date()
const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

const maxCount = computed(() => Math.max(1, ...props.week.map(w => w.count)))
const days = computed(() => props.week.map((w, i) => ({
  label: '周' + WEEK_CN[i],
  day: w.day,
  count: w.count,
  pct: w.count === 0 ? 0 : Math.max(8, Math.round((w.count / maxCount.value) * 100)),
  isToday: w.day === todayStr,
})))
</script>

<template>
  <div class="week" role="img" aria-label="本周每日学习条目数">
    <div v-for="d in days" :key="d.day" class="week-day" :class="{ today: d.isToday }">
      <div class="week-bar"><i :style="{ height: d.pct + '%' }"></i></div>
      <span>{{ d.label }}</span>
    </div>
  </div>
</template>
