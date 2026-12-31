<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
import SearchField from './SearchField.vue'
import ToastStack from './ToastStack.vue'
import Icon from './Icon.vue'
import ErrorBoundary from './ErrorBoundary.vue'

const app = useAppStore()
const router = useRouter()
const route = useRoute()
const searchRef = ref<InstanceType<typeof SearchField> | null>(null)
const keyword = ref('')

const NAV = [
  { to: '/today', label: '今日', icon: 'today' as const },
  { to: '/subjects', label: '学科目录', icon: 'subjects' as const },
  { to: '/practice', label: '练习自测', icon: 'practice' as const },
  { to: '/review', label: '错题与收藏', icon: 'review' as const },
  { to: '/account', label: '账号信息', icon: 'account' as const },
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
        <div class="brand-title">卷学</div>
      </div>
      <nav class="nav" aria-label="主导航">
        <router-link v-for="n in NAV" :key="n.to" :to="n.to" class="nav-item">
          <Icon :name="n.icon" />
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
        <ErrorBoundary>
          <router-view v-slot="{ Component }">
            <component :is="Component" :key="route.fullPath" />
          </router-view>
        </ErrorBoundary>
      </main>
    </div>
    <ToastStack />
  </div>
</template>
