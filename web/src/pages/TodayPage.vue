<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api, type ContentItem } from '../api'
import { useAppStore } from '../stores/app'
import PlanMeter from '../components/PlanMeter.vue'
import WeekPlanner from '../components/WeekPlanner.vue'
import { SUBJECT_META } from '../constants'

const app = useAppStore()
const router = useRouter()

const loading = ref(true)
const tasks = ref<ContentItem[]>([])
const taskDone = ref<Record<string, boolean>>({})
const wrongTask = ref<{ question_id: string; stem: string; subject: string } | null>(null)
const wrongCount = ref(0)
const week = ref<{ day: string; count: number }[]>([])
const resume = ref<{ id: string; title: string; subject: string; seconds: number; status: string } | null>(null)
const recentNotes = ref<{ content_id: string; text: string; updated_at: string; title: string }[]>([])
const stats = ref<{
  subjects: { subject: string; total: number; done: number; rate: number }[]
  todayDone: number
  dailyGoal: number
  streak: number
}>()

const goalPct = computed(() => stats.value ? Math.min(100, Math.round(stats.value.todayDone / stats.value.dailyGoal * 100)) : 0)
const doneCount = computed(() => stats.value ? stats.value.subjects.reduce((a, b) => a + b.done, 0) : 0)
const totalCount = computed(() => stats.value ? stats.value.subjects.reduce((a, b) => a + b.total, 0) : 0)
const nextUp = computed(() => {
  if (resume.value && resume.value.status !== 'done') return resume.value
  return resume.value || null
})

async function load() {
  loading.value = true
  try {
    const [t, s] = await Promise.all([api.today(), api.stats()])
    tasks.value = t.tasks
    wrongTask.value = t.wrongTask
    week.value = t.week
    resume.value = t.resume
    recentNotes.value = t.recentNotes
    stats.value = s
    taskDone.value = {}
    for (const task of t.tasks) taskDone.value[task.id] = false
    try {
      const w = await api.wrongList()
      wrongCount.value = w.length
    } catch { /* 错题数取不到不影响首页 */ }
  } catch (e: any) {
    if (e.status !== 401) app.toast(e.message || '加载失败', 'err')
  } finally {
    loading.value = false
  }
}

async function markDone(task: ContentItem) {
  if (taskDone.value[task.id]) return
  try {
    await api.reportProgress({ contentId: task.id, status: 'done' })
    taskDone.value[task.id] = true
    app.toast('已完成，进度已更新', 'ok')
    const s = await api.stats()
    stats.value = s
  } catch (e: any) {
    app.toast(e.message || '操作失败', 'err')
  }
}

function openTask(task: ContentItem) {
  router.push(`/read/${task.id}`)
}

function openWrong() {
  router.push({ path: '/practice', query: { wrong: '1' } })
}

function continueLearning() {
  if (nextUp.value) router.push(`/read/${nextUp.value.id}`)
  else if (tasks.value[0]) router.push(`/read/${tasks.value[0].id}`)
  else router.push('/subjects')
}

onMounted(load)
</script>

<template>
  <div>
    <!-- Hero：标题 + 一句 + 主行动；右侧一块熏玻璃承载今日读数 -->
    <section class="hero">
      <div class="hero-grid" aria-hidden="true"></div>
      <div class="hero-inner">
        <div>
          <h1>今天也积累一点<br />财务、会计和外贸</h1>
          <p class="lede">按你的进度安排今日任务，读完即标记完成，答错的题会留在错题本里等你回来。</p>
          <div class="hero-actions">
            <button class="btn btn-primary" @click="continueLearning">
              {{ nextUp ? '继续上次学习' : '开始今日学习' }}
            </button>
            <router-link v-if="wrongTask" to="/practice?wrong=1" class="btn">回顾错题（{{ wrongCount }}）</router-link>
          </div>
        </div>
        <div class="hero-meter">
          <div class="panel" style="padding: var(--space-sm)">
            <div class="muted small" style="margin-bottom: 6px">今日目标完成度</div>
            <div class="result-score" style="font-size: 34px; text-align: left">{{ goalPct }}<small>%</small></div>
            <div style="margin-top: 10px">
              <PlanMeter :value="goalPct" :height="6" />
            </div>
            <div class="muted small" style="margin-top: 8px">已完成 {{ stats?.todayDone || 0 }} 条，目标 {{ stats?.dailyGoal || 3 }} 条</div>
          </div>
        </div>
      </div>
    </section>

    <div class="grid grid-2" style="gap: var(--space-md); align-items: start">
      <!-- 今日任务：行式列表，不套玻璃 -->
      <section>
        <div class="section-title">
          <h2>今日任务</h2>
          <span class="muted small">共 {{ tasks.length }} 条内容</span>
        </div>
        <div v-if="loading" class="empty">加载中…</div>
        <div v-else-if="tasks.length === 0" class="empty">
          今天的任务都完成了，去<router-link to="/subjects" style="color: var(--color-accent)">学科目录</router-link>挑一条新内容。
        </div>
        <div v-else class="task-list">
          <div
            v-for="task in tasks" :key="task.id" class="task-item"
            :class="{ done: taskDone[task.id] }"
            role="button" tabindex="0"
            @click="openTask(task)" @keydown.enter="openTask(task)"
          >
            <span class="task-check" :title="taskDone[task.id] ? '已完成' : '标记完成'" @click.stop="markDone(task)">✓</span>
            <div style="min-width: 0; flex: 1">
              <div class="task-title">{{ task.title }}</div>
              <div class="task-sub">{{ SUBJECT_META[task.subject]?.name }}　{{ task.category }}　{{ task.minutes }} 分钟</div>
            </div>
            <span class="task-go">去学习</span>
          </div>
        </div>

        <div v-if="wrongTask" class="task-item" style="margin-top: 4px" role="button" tabindex="0" @click="openWrong" @keydown.enter="openWrong">
          <span class="task-check" style="border-style: dashed">?</span>
          <div style="min-width: 0; flex: 1">
            <div class="task-title">错题回顾：{{ wrongTask.stem.slice(0, 34) }}{{ wrongTask.stem.length > 34 ? '…' : '' }}</div>
            <div class="task-sub">{{ SUBJECT_META[wrongTask.subject]?.name || wrongTask.subject }}　来自错题本</div>
          </div>
          <span class="task-go">去练习</span>
        </div>
      </section>

      <!-- 右列：一块玻璃承载学科进度，下面是本周打卡 -->
      <div style="display: flex; flex-direction: column; gap: var(--space-md); min-width: 0">
        <section class="panel">
          <div class="rows-head" style="border-bottom: 1px solid color-mix(in oklab, var(--color-light) 9%, transparent); padding-bottom: 10px">
            <span>学科进度</span>
            <span>{{ doneCount }} / {{ totalCount }} 条</span>
          </div>
          <div v-if="stats" class="progress-list">
            <div v-for="s in stats.subjects" :key="s.subject" class="progress-item">
              <div class="pl-head">
                <span class="pl-name">{{ SUBJECT_META[s.subject]?.name }}</span>
                <span class="pl-count">{{ s.done }} / {{ s.total }}　{{ s.rate }}%</span>
              </div>
              <PlanMeter :value="s.rate" :color="SUBJECT_META[s.subject]?.color" />
            </div>
          </div>
        </section>

        <section>
          <div class="section-title">
            <h2>本周打卡</h2>
            <span class="muted small">连续 {{ stats?.streak || 0 }} 天</span>
          </div>
          <WeekPlanner :week="week" />
        </section>
      </div>
    </div>

    <div class="grid grid-2" style="gap: var(--space-md); margin-top: var(--space-lg); align-items: start">
      <section>
        <div class="section-title">
          <h2>继续上次学习</h2>
        </div>
        <div v-if="resume" class="task-item" role="button" tabindex="0" @click="openTask(resume as any)" @keydown.enter="openTask(resume as any)">
          <div style="min-width: 0; flex: 1">
            <div class="task-title">{{ resume.title }}</div>
            <div class="task-sub">上次停留 {{ resume.seconds }} 秒　{{ resume.status === 'done' ? '已完成' : '学习中' }}</div>
          </div>
          <span class="task-go">继续</span>
        </div>
        <div v-else class="empty" style="text-align: left; padding-left: 0">
          还没有学习记录，从<router-link to="/subjects" style="color: var(--color-accent)">学科目录</router-link>挑一条开始吧。
        </div>
      </section>

      <section>
        <div class="section-title">
          <h2>最近笔记</h2>
          <router-link to="/review">查看全部</router-link>
        </div>
        <div v-if="recentNotes.length === 0" class="empty" style="text-align: left; padding-left: 0">
          还没有笔记，在内容详情页底部可以记录。先去读一条<router-link to="/subjects" style="color: var(--color-accent)">财务基础</router-link>吧。
        </div>
        <div v-else class="task-list">
          <div v-for="n in recentNotes" :key="n.content_id" class="task-item" role="button" tabindex="0" @click="router.push(`/read/${n.content_id}`)" @keydown.enter="router.push(`/read/${n.content_id}`)">
            <div style="min-width: 0; flex: 1">
              <div class="task-title">{{ n.title }}</div>
              <div class="task-sub">{{ n.text.slice(0, 40) }}{{ n.text.length > 40 ? '…' : '' }}</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
