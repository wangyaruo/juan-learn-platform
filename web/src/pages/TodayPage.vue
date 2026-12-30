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
const week = ref<{ day: string; count: number }[]>([])
const resume = ref<{ id: string; title: string; subject: string; seconds: number; status: string } | null>(null)
const recentNotes = ref<{ content_id: string; text: string; updated_at: string; title: string }[]>([])
const stats = ref<{
  subjects: { subject: string; total: number; done: number; rate: number }[]
  todayDone: number
  dailyGoal: number
  streak: number
}>()

const greeting = computed(() => {
  const h = new Date().getHours()
  if (h < 6) return '夜深了'
  if (h < 12) return '早上好'
  if (h < 18) return '下午好'
  return '晚上好'
})
const goalPct = computed(() => stats.value ? Math.min(100, Math.round(stats.value.todayDone / stats.value.dailyGoal * 100)) : 0)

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

onMounted(load)
</script>

<template>
  <div>
    <section class="hero">
      <div>
        <div class="hl">{{ greeting }}，{{ app.account?.nickname }}</div>
        <div class="ht">今天也积累一点财务、会计和外贸</div>
        <div class="hs">已连续学习 {{ stats?.streak || 0 }} 天 · 今日完成 {{ stats?.todayDone || 0 }} / {{ stats?.dailyGoal || 3 }} 条</div>
      </div>
      <div class="hero-num">
        {{ goalPct }}%
        <small>今日目标完成度</small>
      </div>
    </section>

    <div class="grid grid-2">
      <section class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0;font-size:15px">今日任务</h3>
          <span class="muted small">3 条内容 + 1 道错题</span>
        </div>
        <div v-if="loading" class="empty">加载中…</div>
        <div v-else-if="tasks.length === 0" class="empty">暂时没有待学内容</div>
        <div v-else class="task-list">
          <div
            v-for="task in tasks" :key="task.id" class="task-item"
            :class="{ done: taskDone[task.id] }"
            role="button" tabindex="0"
            @click="openTask(task)" @keydown.enter="openTask(task)"
          >
            <span class="task-check" :title="taskDone[task.id] ? '已完成' : '标记完成'" @click.stop="markDone(task)">✓</span>
            <div style="min-width:0;flex:1">
              <div class="task-title">{{ task.title }}</div>
              <div class="task-sub">{{ SUBJECT_META[task.subject]?.name }} · {{ task.category }} · {{ task.minutes }} 分钟</div>
            </div>
            <span class="badge">去学习 →</span>
          </div>
        </div>

        <div v-if="wrongTask" class="task-item" style="margin-top:8px" role="button" tabindex="0" @click="openWrong" @keydown.enter="openWrong">
          <span class="task-check" style="border-style:dashed">?</span>
          <div style="min-width:0;flex:1">
            <div class="task-title">错题回顾：{{ wrongTask.stem.slice(0, 34) }}{{ wrongTask.stem.length > 34 ? '…' : '' }}</div>
            <div class="task-sub">{{ SUBJECT_META[wrongTask.subject]?.name || wrongTask.subject }} · 来自错题本</div>
          </div>
          <span class="badge">去练习 →</span>
        </div>
      </section>

      <div style="display:flex;flex-direction:column;gap:14px;min-width:0">
        <section class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
            <h3 style="margin:0;font-size:15px">学科进度</h3>
            <span class="muted small">共 {{ stats?.subjects.reduce((a, b) => a + b.total, 0) || 0 }} 条内容</span>
          </div>
          <div v-if="stats" style="display:flex;flex-direction:column;gap:10px;margin-top:10px">
            <div v-for="s in stats.subjects" :key="s.subject">
              <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:4px">
                <span>{{ SUBJECT_META[s.subject]?.name }} <span class="muted">· {{ s.done }}/{{ s.total }}</span></span>
                <span class="muted">{{ s.rate }}%</span>
              </div>
              <PlanMeter :value="s.rate" :color="SUBJECT_META[s.subject]?.color" />
            </div>
          </div>
        </section>

        <section class="card">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h3 style="margin:0;font-size:15px">本周打卡</h3>
            <span class="muted small">连续 {{ stats?.streak || 0 }} 天</span>
          </div>
          <WeekPlanner :week="week" />
        </section>
      </div>
    </div>

    <div class="grid grid-2" style="margin-top:14px">
      <section class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0;font-size:15px">继续上次学习</h3>
        </div>
        <div v-if="resume" class="task-item" role="button" tabindex="0" @click="openTask(resume as any)" @keydown.enter="openTask(resume as any)">
          <div style="min-width:0;flex:1">
            <div class="task-title">{{ resume.title }}</div>
            <div class="task-sub">上次停留 {{ resume.seconds }} 秒 · {{ resume.status === 'done' ? '已完成' : '学习中' }}</div>
          </div>
          <span class="badge">继续 →</span>
        </div>
        <div v-else class="empty">还没有学习记录，从今日任务开始吧</div>
      </section>

      <section class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0;font-size:15px">最近笔记</h3>
          <router-link to="/review" class="small muted">查看全部 →</router-link>
        </div>
        <div v-if="recentNotes.length === 0" class="empty">还没有笔记，在内容详情页可以记录</div>
        <div v-else class="task-list">
          <div v-for="n in recentNotes" :key="n.content_id" class="task-item" role="button" tabindex="0" @click="router.push(`/read/${n.content_id}`)" @keydown.enter="router.push(`/read/${n.content_id}`)">
            <div style="min-width:0;flex:1">
              <div class="task-title">{{ n.title }}</div>
              <div class="task-sub">{{ n.text.slice(0, 40) }}{{ n.text.length > 40 ? '…' : '' }}</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
