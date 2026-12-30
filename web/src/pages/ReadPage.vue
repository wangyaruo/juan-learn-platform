<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, type ContentDetail, type Question } from '../api'
import { useAppStore } from '../stores/app'
import { renderMarkdown } from '../markdown'
import { SUBJECT_META, TYPE_NAME, DIFF_NAME } from '../constants'
import FavoriteButton from '../components/FavoriteButton.vue'
import FoldNotes from '../components/FoldNotes.vue'
import PlanMeter from '../components/PlanMeter.vue'
import QuestionView from '../components/QuestionView.vue'

const route = useRoute()
const router = useRouter()
const app = useAppStore()

const loading = ref(true)
const notFound = ref(false)
const detail = ref<ContentDetail | null>(null)
const questions = ref<Question[]>([])
const readPct = ref(0)
const activeHeading = ref('')
const markedDone = ref(false)
const showQuestions = ref(false)

const rendered = computed(() => detail.value ? renderMarkdown(detail.value.body) : { html: '', toc: [] })
const subjectName = computed(() => detail.value ? (SUBJECT_META[detail.value.subject]?.name || detail.value.subject) : '')

let startAt = 0
let maxScroll = 0
let scrollHandler: (() => void) | null = null
let reported = false

function onScroll() {
  const doc = document.documentElement
  const total = doc.scrollHeight - window.innerHeight
  const pct = total > 0 ? Math.min(100, Math.round((window.scrollY / total) * 100)) : 100
  readPct.value = Math.max(readPct.value, pct)
  if (readPct.value > maxScroll) maxScroll = readPct.value

  // TOC 高亮
  const headings = document.querySelectorAll('.md h2')
  let cur = ''
  for (const h of Array.from(headings)) {
    const top = (h as HTMLElement).getBoundingClientRect().top
    if (top <= 120) cur = h.id
  }
  activeHeading.value = cur
}

function scrollTo(id: string) {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

async function report(status: 'reading' | 'done') {
  if (!detail.value) return
  const seconds = Math.round((Date.now() - startAt) / 1000)
  try {
    await api.reportProgress({ contentId: detail.value.id, status, seconds })
  } catch { /* 静默失败，不打断阅读 */ }
}

async function markDone() {
  if (!detail.value) return
  await report('done')
  markedDone.value = true
  app.toast('已标记为完成', 'ok')
}

async function load() {
  loading.value = true
  notFound.value = false
  detail.value = null
  questions.value = []
  readPct.value = 0
  maxScroll = 0
  markedDone.value = false
  showQuestions.value = false
  try {
    const id = String(route.params.id)
    const [d, qs] = await Promise.all([
      api.content(id),
      api.contentQuestions(id).catch(() => []),
    ])
    detail.value = d
    questions.value = qs
    startAt = Date.now()
    reported = false
    document.title = `${d.title} ｜ 卷学`
    requestAnimationFrame(onScroll)
  } catch (e: any) {
    if (e.status === 404) notFound.value = true
    else app.toast(e.message || '加载失败', 'err')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  load()
  scrollHandler = () => onScroll()
  window.addEventListener('scroll', scrollHandler, { passive: true })
})

onBeforeUnmount(() => {
  if (scrollHandler) window.removeEventListener('scroll', scrollHandler)
  if (!reported && detail.value) {
    reported = true
    // 离开时上报一次阅读时长（不阻塞跳转）
    const seconds = Math.round((Date.now() - startAt) / 1000)
    navigator.sendBeacon?.(
      '/api/progress',
      new Blob([JSON.stringify({ contentId: detail.value.id, status: 'reading', seconds })], { type: 'application/json' })
    )
  }
})
</script>

<template>
  <div>
    <div class="read-progress" :style="{ transform: 'scaleX(' + (readPct / 100) + ')' }"></div>

    <div v-if="loading" class="card empty">加载中…</div>
    <div v-else-if="notFound" class="card empty">
      内容不存在或已被移除。<router-link to="/subjects" class="btn btn-sm" style="margin-left:8px">返回目录</router-link>
    </div>

    <div v-else-if="detail" class="reader">
      <article class="article">
        <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start">
          <div>
            <h1>{{ detail.title }}</h1>
            <div class="meta">
              <span class="badge" :class="'b-' + detail.subject">{{ subjectName }}</span>
              <span class="badge">{{ detail.category }}</span>
              <span class="badge">{{ TYPE_NAME[detail.type] || detail.type }}</span>
              <span class="badge" :class="'b-d' + detail.difficulty">{{ DIFF_NAME[detail.difficulty] }}</span>
              <span class="badge">{{ detail.minutes }} 分钟</span>
            </div>
          </div>
          <div class="article-actions" style="flex:none">
            <FavoriteButton :content-id="detail.id" />
            <button class="read-mark-done" :disabled="markedDone" @click="markDone">
              {{ markedDone ? '已完成' : '标记已完成' }}
            </button>
          </div>
        </div>

        <div class="md" v-html="rendered.html"></div>

        <div v-if="detail.source" class="muted small" style="margin-top:20px;padding-top:12px;border-top:1px dashed var(--border)">
          来源：{{ detail.source }}
        </div>

        <FoldNotes :content-id="detail.id" />

        <!-- 关联题目 -->
        <section v-if="questions.length">
          <div class="disclosure">
            <button type="button" class="disclosure-head" :aria-expanded="showQuestions" @click="showQuestions = !showQuestions">
              <h3>随堂自测（{{ questions.length }} 题）</h3>
              <span class="muted small">{{ showQuestions ? '收起' : '展开' }}</span>
            </button>
            <div v-if="showQuestions" class="disclosure-body">
              <QuestionView
                v-for="(q, i) in questions" :key="q.id"
                :question="q" :index="i + 1"
                @answered="app.toast($event.isCorrect ? '答对了' : '已加入错题本', $event.isCorrect ? 'ok' : 'info')"
              />
            </div>
          </div>
        </section>
      </article>

      <aside class="toc" v-if="rendered.toc.length">
        <div class="toc-title">目录</div>
        <a
          v-for="h in rendered.toc" :key="h.id" :href="'#' + h.id"
          :class="{ on: activeHeading === h.id }"
          @click.prevent="scrollTo(h.id)"
        >{{ h.text }}</a>
        <div style="margin-top:12px;padding:10px 8px 0;border-top:1px solid var(--border)">
          <div class="small muted" style="margin-bottom:4px">阅读进度 {{ readPct }}%</div>
          <PlanMeter :value="readPct" :height="6" />
        </div>
      </aside>
    </div>
  </div>
</template>
