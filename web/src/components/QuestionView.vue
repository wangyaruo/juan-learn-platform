<script setup lang="ts">
import { computed, ref } from 'vue'
import { api, type Question, type AttemptResult } from '../api'
import { useAppStore } from '../stores/app'

const props = defineProps<{ question: Question; index?: number; showAnswer?: boolean }>()
const emit = defineEmits<{ (e: 'answered', r: AttemptResult): void }>()
const app = useAppStore()

const KEY = ['A', 'B', 'C', 'D', 'E', 'F']
const chosen = ref<string>('')
const result = ref<AttemptResult | null>(null)
const busy = ref(false)

const submitted = computed(() => result.value !== null)

async function pick(key: string) {
  if (submitted.value || busy.value) return
  chosen.value = key
  busy.value = true
  try {
    const r = await api.submitAttempt({ questionId: props.question.id, chosen: key })
    result.value = r
    emit('answered', r)
  } catch (e: any) {
    chosen.value = ''
    app.toast(e.message || '提交失败', 'err')
  } finally {
    busy.value = false
  }
}

function optionClass(key: string) {
  if (!result.value) return chosen.value === key ? 'chosen' : ''
  if (key === result.value.answer) return 'right'
  if (key === chosen.value) return 'wrong'
  return ''
}
</script>

<template>
  <div class="q-card" :style="index ? 'border-top:1px dashed var(--border)' : ''">
    <div class="badge">第 {{ index || 1 }} 题</div>
    <div class="q-stem">{{ question.stem }}</div>
    <div class="q-options" role="radiogroup">
      <button
        v-for="(opt, i) in question.options" :key="i" type="button"
        class="q-opt" :class="optionClass(KEY[i])"
        :disabled="submitted" :aria-checked="chosen === KEY[i]" role="radio"
        @click="pick(KEY[i])"
      >
        <span class="k">{{ KEY[i] }}</span>
        <span>{{ opt }}</span>
      </button>
    </div>
    <div v-if="result" class="q-explain">
      <div :class="result.isCorrect ? 'q-result-ok' : 'q-result-no'">
        {{ result.isCorrect ? '✓ 回答正确' : '✕ 回答错误，正确答案：' + result.answer }}
      </div>
      <div style="margin-top:4px">{{ result.explanation }}</div>
      <div v-if="result.wrongAction === 'added'" class="small muted" style="margin-top:4px">已加入错题本，之后答对两次会自动移出。</div>
      <div v-else-if="result.wrongAction === 'removed'" class="small muted" style="margin-top:4px">已连续答对两次，本题移出错题本。</div>
    </div>
  </div>
</template>
