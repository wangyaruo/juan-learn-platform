<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api, type Question, type AttemptResult } from '../api'
import { useAppStore } from '../stores/app'
import EffortPicker from '../components/EffortPicker.vue'
import QuestionView from '../components/QuestionView.vue'
import { SUBJECT_META, DIFF_NAME } from '../constants'

const app = useAppStore()
const route = useRoute()

const subject = ref<string>('')
const difficulty = ref<number>(0)
const count = ref(5)
const countOptions = [
  { value: 5, label: '5 题' }, { value: 10, label: '10 题' }, { value: 20, label: '20 题' },
]
const diffOptions = [
  { value: 0, label: '不限' }, { value: 1, label: '入门' }, { value: 2, label: '进阶' }, { value: 3, label: '挑战' },
]

// 做题模式：index 模式（逐题） 或 wrong 模式（错题本列表）
const mode = ref<'index' | 'wrong'>('index')
const loading = ref(true)
const questions = ref<Question[]>([])
const cur = ref(0)
const answers = ref<Record<string, AttemptResult>>({})
const finished = ref(false)

const current = computed(() => questions.value[cur.value] || null)
const answeredCount = computed(() => Object.keys(answers.value).length)
const correctCount = computed(() => Object.values(answers.value).filter(a => a.isCorrect).length)

async function load() {
  if (mode.value === 'wrong') {
    loading.value = true
    try {
      const w = await api.wrongList()
      questions.value = w.map(x => ({ ...x }))
      cur.value = 0
      answers.value = {}
      finished.value = false
    } catch (e: any) {
      if (e.status !== 401) app.toast(e.message || '加载错题失败', 'err')
    } finally {
      loading.value = false
    }
    return
  }
  loading.value = true
  try {
    const res = await api.practice({
      subject: subject.value || undefined,
      difficulty: difficulty.value === 0 ? undefined : difficulty.value,
      count: count.value,
    })
    questions.value = res.items
    cur.value = 0
    answers.value = {}
    finished.value = false
  } catch (e: any) {
    if (e.status !== 401) app.toast(e.message || '加载题目失败', 'err')
  } finally {
    loading.value = false
  }
}

function onAnswered(r: AttemptResult) {
  answers.value = { ...answers.value, [r.questionId]: r }
}

function next() {
  if (cur.value < questions.value.length - 1) cur.value += 1
  else finished.value = true
}

function prev() {
  if (cur.value > 0) cur.value -= 1
}

function dotClass(q: Question) {
  const a = answers.value[q.id]
  if (!a) return ''
  return a.isCorrect ? 'ok' : 'no'
}

function restart() {
  load()
}

function setSubject(s: string) {
  subject.value = subject.value === s ? '' : s
  mode.value = 'index'
  load()
}

async function removeWrong(q: Question) {
  try {
    await api.removeWrong(q.id)
    questions.value = questions.value.filter(x => x.id !== q.id)
    app.toast('已移出错题本', 'info')
  } catch (e: any) {
    app.toast(e.message || '操作失败', 'err')
  }
}

watch([difficulty, count], () => { if (mode.value === 'index') load() })

onMounted(() => {
  if (route.query.wrong === '1') {
    mode.value = 'wrong'
    load()
  } else {
    load()
  }
})
</script>

<template>
  <div>
    <div class="page-head">
      <h1>练习自测</h1>
      <p>按学科与难度抽题，答错自动进入错题本；连续答对两次后移出。</p>
    </div>

    <div class="card" style="margin-bottom:14px;display:flex;gap:16px;flex-wrap:wrap;align-items:center">
      <EffortPicker v-model="difficulty" :options="diffOptions" />
      <EffortPicker v-model="count" :options="countOptions" />
      <div class="chips">
        <button
          v-for="s in Object.entries(SUBJECT_META)" :key="s[0]"
          class="chip" :class="{ on: subject === s[0] }"
          @click="setSubject(s[0])"
        >{{ s[1].name }}</button>
        <button class="chip" :class="{ on: mode === 'wrong' }" @click="mode = 'wrong'; load()">错题本</button>
      </div>
      <button class="btn btn-sm" style="margin-left:auto" @click="restart">重新抽题</button>
    </div>

    <!-- 错题本模式 -->
    <template v-if="mode === 'wrong'">
      <div v-if="loading" class="card empty">加载中…</div>
      <div v-else-if="questions.length === 0" class="card empty">错题本是空的，先去练习吧</div>
      <div v-else>
        <div v-for="(q, i) in questions" :key="q.id" class="card" style="margin-bottom:12px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <div class="chips">
              <span class="badge" :class="'b-' + q.subject">{{ SUBJECT_META[q.subject]?.name }}</span>
              <span class="badge">{{ q.category }}</span>
              <span class="badge" :class="'b-d' + q.difficulty">{{ DIFF_NAME[q.difficulty] }}</span>
              <span class="badge">连对 {{ (q as any).correct_streak || 0 }} / 2</span>
            </div>
            <button class="btn btn-ghost btn-sm btn-danger" @click="removeWrong(q)">移出错题</button>
          </div>
          <QuestionView :question="q" :index="i + 1" />
          <details style="margin-top:6px">
            <summary class="small muted" style="cursor:pointer">查看正确答案与解析</summary>
            <div class="small" style="margin-top:6px">正确答案：<b>{{ (q as any).answer }}</b>　{{ (q as any).explanation }}</div>
          </details>
        </div>
      </div>
    </template>

    <!-- 抽题模式 -->
    <template v-else>
      <div v-if="loading" class="card empty">加载中…</div>
      <div v-else-if="questions.length === 0" class="card empty">没有符合条件的题目</div>
      <div v-else-if="finished" class="card result-box">
        <div class="result-score">{{ correctCount }}<small> / {{ questions.length }}</small></div>
        <p class="muted" style="margin:8px 0 18px">答对 {{ correctCount }} 题，答错 {{ questions.length - correctCount }} 题{{ questions.length - correctCount > 0 ? '，错题已进入错题本' : '' }}</p>
        <button class="btn btn-primary" @click="restart">再练一组</button>
      </div>
      <template v-else-if="current">
        <div class="card" style="margin-bottom:12px">
          <QuestionView
            :key="current.id" :question="current" :index="cur + 1"
            @answered="onAnswered"
          />
          <div class="q-nav">
            <div class="q-dots">
              <span v-for="(q, i) in questions" :key="q.id" class="q-dot"
                    :class="[i === cur ? 'on' : '', dotClass(q)]"></span>
            </div>
            <div style="display:flex;gap:8px">
              <button class="btn btn-sm" :disabled="cur === 0" @click="prev">上一题</button>
              <button class="btn btn-primary btn-sm" :disabled="!answers[current.id]" @click="next">
                {{ cur === questions.length - 1 ? '查看结果' : '下一题' }}
              </button>
            </div>
          </div>
        </div>
        <div class="muted small" style="text-align:center">已答 {{ answeredCount }} / {{ questions.length }} 题</div>
      </template>
    </template>
  </div>
</template>
