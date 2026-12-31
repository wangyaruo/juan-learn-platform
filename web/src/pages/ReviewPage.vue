<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api, type ContentItem } from '../api'
import { useAppStore } from '../stores/app'
import { SUBJECT_META, DIFF_NAME } from '../constants'

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']
const app = useAppStore()
const router = useRouter()

type Tab = 'wrong' | 'fav' | 'notes'
const tab = ref<Tab>('wrong')
const loading = ref(true)
const wrong = ref<any[]>([])
const favs = ref<(ContentItem & { favorited_at: string })[]>([])
const notes = ref<{ content_id: string; text: string; updated_at: string; title: string; subject: string; category: string }[]>([])

// 收藏夹抽屉
const drawerOpen = ref(false)

async function loadAll() {
  loading.value = true
  try {
    const [w, f, n] = await Promise.all([api.wrongList(), api.favorites(), api.noteList()])
    wrong.value = w
    favs.value = f
    notes.value = n
  } catch (e: any) {
    if (e.status !== 401) app.toast(e.message || '加载失败', 'err')
  } finally {
    loading.value = false
  }
}

async function removeWrong(id: string) {
  try {
    await api.removeWrong(id)
    wrong.value = wrong.value.filter(x => x.id !== id)
    app.toast('已移出错题本', 'info')
  } catch (e: any) {
    app.toast(e.message || '操作失败', 'err')
  }
}

async function removeFav(id: string) {
  try {
    await api.removeFavorite(id)
    app.setFavorite(id, false)
    favs.value = favs.value.filter(x => x.id !== id)
    app.toast('已取消收藏', 'info')
  } catch (e: any) {
    app.toast(e.message || '操作失败', 'err')
  }
}

function fmt(ts: string) {
  return ts ? new Date(ts).toLocaleString() : ''
}

onMounted(loadAll)
</script>

<template>
  <div>
    <div class="page-head" style="display:flex;justify-content:space-between;align-items:flex-end">
      <div>
        <h1>错题与收藏</h1>
        <p>错题本、收藏夹与个人笔记。错题连续答对两次会自动移出。</p>
      </div>
      <button class="btn btn-sm" @click="drawerOpen = true">收藏夹抽屉（{{ favs.length }}）</button>
    </div>

    <div class="chips" style="margin-bottom:14px">
      <button class="chip" :class="{ on: tab === 'wrong' }" @click="tab = 'wrong'">错题（{{ wrong.length }}）</button>
      <button class="chip" :class="{ on: tab === 'fav' }" @click="tab = 'fav'">收藏（{{ favs.length }}）</button>
      <button class="chip" :class="{ on: tab === 'notes' }" @click="tab = 'notes'">笔记（{{ notes.length }}）</button>
    </div>

    <div v-if="loading" class="card empty">加载中…</div>

    <!-- 错题 -->
    <template v-else-if="tab === 'wrong'">
      <div v-if="wrong.length === 0" class="empty">错题本是空的。去<router-link to="/practice" style="color: var(--color-accent)">练习自测</router-link>做一组，答错的题会自动收进来。</div>
      <div v-for="q in wrong" :key="q.id" class="panel" style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <div class="chips">
            <span class="badge" :class="'b-' + q.subject">{{ SUBJECT_META[q.subject]?.name }}</span>
            <span class="badge">{{ q.category }}</span>
            <span class="badge" :class="'b-d' + q.difficulty">{{ DIFF_NAME[q.difficulty] }}</span>
            <span class="badge">答错 {{ q.wrong_count }} 次</span>
            <span class="badge">连对 {{ q.correct_streak }} / 2</span>
          </div>
          <button class="btn btn-ghost btn-sm btn-danger" @click="removeWrong(q.id)">移出错题</button>
        </div>
        <div class="q-stem" style="margin:6px 0 10px">{{ q.stem }}</div>
        <ol class="q-options" style="list-style:none">
          <li v-for="(opt, i) in q.options" :key="i">
            <div class="q-opt" :class="{ right: LETTERS[Number(i)] === q.answer }" style="cursor:default">
              <span class="k">{{ LETTERS[Number(i)] }}</span>
              <span>{{ opt }}</span>
            </div>
          </li>
        </ol>
        <div class="q-explain">{{ q.explanation }}</div>
      </div>
    </template>

    <!-- 收藏 -->
    <template v-else-if="tab === 'fav'">
      <div v-if="favs.length === 0" class="empty">还没有收藏。在<router-link to="/subjects" style="color: var(--color-accent)">学科目录</router-link>打开一条内容，点右上角的收藏。</div>
      <div v-for="f in favs" :key="f.id" class="content-card" style="margin-bottom:12px" role="button" tabindex="0"
           @click="router.push(`/read/${f.id}`)" @keydown.enter="router.push(`/read/${f.id}`)">
        <div class="cc-meta">
          <span class="badge" :class="'b-' + f.subject">{{ SUBJECT_META[f.subject]?.name }}</span>
          <span class="badge">{{ f.category }}</span>
          <span class="badge">{{ DIFF_NAME[f.difficulty] }}</span>
        </div>
        <div class="cc-title">{{ f.title }}</div>
        <div class="cc-summary">{{ f.summary }}</div>
        <div class="cc-meta">
          <span class="muted small">收藏于 {{ fmt(f.favorited_at) }}</span>
          <button class="btn btn-ghost btn-sm btn-danger" style="margin-left:auto" @click.stop="removeFav(f.id)">取消收藏</button>
        </div>
      </div>
    </template>

    <!-- 笔记 -->
    <template v-else>
      <div v-if="notes.length === 0" class="empty">还没有笔记。在内容详情页底部展开「我的笔记」就能记录。</div>
      <div v-for="n in notes" :key="n.content_id" class="panel" style="margin-bottom:12px;cursor:pointer"
           role="button" tabindex="0" @click="router.push(`/read/${n.content_id}`)" @keydown.enter="router.push(`/read/${n.content_id}`)">
        <div class="chips" style="margin-bottom:6px">
          <span class="badge" :class="'b-' + n.subject">{{ SUBJECT_META[n.subject]?.name }}</span>
          <span class="badge">{{ n.category }}</span>
          <span class="muted small">更新于 {{ fmt(n.updated_at) }}</span>
        </div>
        <div style="font-weight:600;margin-bottom:4px">{{ n.title }}</div>
        <div class="muted small" style="white-space:pre-wrap">{{ n.text.slice(0, 160) }}{{ n.text.length > 160 ? '…' : '' }}</div>
      </div>
    </template>

    <!-- 收藏夹抽屉 -->
    <Teleport to="body">
      <Transition name="drawer">
        <div v-if="drawerOpen" class="drawer-mask" @click="drawerOpen = false"></div>
      </Transition>
      <Transition name="drawer">
        <aside v-if="drawerOpen" class="drawer" role="dialog" aria-label="收藏夹">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
            <h3 style="margin:0">收藏夹（{{ favs.length }}）</h3>
            <button class="btn btn-ghost btn-sm" @click="drawerOpen = false">关闭 ✕</button>
          </div>
          <div v-if="favs.length === 0" class="empty">还没有收藏</div>
          <div v-for="f in favs" :key="f.id" class="task-item" style="margin-bottom:8px"
               role="button" tabindex="0"
               @click="drawerOpen = false; router.push(`/read/${f.id}`)">
            <div style="min-width:0;flex:1">
              <div class="task-title">{{ f.title }}</div>
              <div class="task-sub">{{ SUBJECT_META[f.subject]?.name }}　{{ f.category }}</div>
            </div>
          </div>
        </aside>
      </Transition>
    </Teleport>
  </div>
</template>
