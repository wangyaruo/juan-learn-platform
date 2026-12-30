<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
import SearchField from './SearchField.vue'
import ToastStack from './ToastStack.vue'

const app = useAppStore()
const router = useRouter()
const searchRef = ref<InstanceType<typeof SearchField> | null>(null)
const keyword = ref('')

const NAV = [
  { to: '/today', label: '今日', icon: '☀' },
  { to: '/subjects', label: '学科目录', icon: '▤' },
  { to: '/practice', label: '练习自测', icon: '✎' },
  { to: '/review', label: '错题与收藏', icon: '♡' },
  { to: '/account', label: '账号信息', icon: '◉' },
]

const initial = computed(() => (app.account?.nickname || app.account?.username || '?').slice(0, 1).toUpperCase())

function onSearch(v: string) {
  const q = v.trim()
  if (router.currentRoute.value.path !== '/subjects') {
    router.push({ path: '/subjects', query: q ? { q } : {} })
  } else {
    router.replace({ path: '/subjects', query: q ? { q } : {} })
  }
}

function onKeydown(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null
  const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
  if (e.key === '/' && !typing) {
    e.preventDefault()
    searchRef.value?.focus()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="shell">
    <aside class="side">
      <div class="brand">
        <div class="brand-mark">卷</div>
        <div>
          <div class="brand-title">卷学</div>
          <div class="brand-sub">财务 · 会计 · 外贸</div>
        </div>
      </div>
      <nav class="nav" aria-label="主导航">
        <router-link v-for="n in NAV" :key="n.to" :to="n.to" class="nav-item">
          <span class="nav-ico" aria-hidden="true">{{ n.icon }}</span>
          <span>{{ n.label }}</span>
        </router-link>
      </nav>
      <div class="side-foot">
        <router-link to="/account" class="nav-item">
          <span class="avatar" style="width: 26px; height: 26px; font-size: 12px">{{ initial }}</span>
          <span class="small" style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap">{{ app.account?.nickname }}</span>
        </router-link>
      </div>
    </aside>

    <div class="main">
      <header class="topbar">
        <SearchField ref="searchRef" v-model="keyword" @search="onSearch" />
        <span class="muted small" style="margin-left: auto">按 <kbd class="badge">/</kbd> 聚焦搜索</span>
        <router-link to="/account" class="avatar" style="width: 32px; height: 32px; font-size: 13px" :title="app.account?.nickname">
          {{ initial }}
        </router-link>
      </header>
      <main class="page-body">
        <router-view v-slot="{ Component }">
          <component :is="Component" />
        </router-view>
      </main>
    </div>
    <ToastStack />
  </div>
</template>
