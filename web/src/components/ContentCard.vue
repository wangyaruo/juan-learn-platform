<script setup lang="ts">
import type { ContentItem } from '../api'

const props = defineProps<{ item: ContentItem; subjectName: string }>()
defineEmits<{ (e: 'open', id: string): void }>()

const TYPE_NAME: Record<string, string> = {
  concept: '概念', formula: '公式', case: '案例', term: '术语',
}
const DIFF_NAME: Record<number, string> = { 1: '入门', 2: '进阶', 3: '挑战' }
</script>

<template>
  <article class="content-card" :data-subject="item.subject" tabindex="0" role="button" @click="$emit('open', item.id)" @keydown.enter="$emit('open', item.id)">
    <div class="cc-meta">
      <span class="badge" :class="'b-' + item.subject">{{ subjectName }}</span>
      <span class="badge">{{ item.category }}</span>
    </div>
    <div class="cc-title">{{ item.title }}</div>
    <div class="cc-summary">{{ item.summary }}</div>
    <div class="cc-meta">
      <span class="cc-kind" :class="'type-' + item.type">{{ TYPE_NAME[item.type] || item.type }}</span>
      <span class="cc-kind">{{ DIFF_NAME[item.difficulty] }}</span>
      <span class="cc-kind">{{ item.minutes }} 分钟</span>
    </div>
  </article>
</template>
