<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, type ContentItem, type SubjectInfo } from '../api'
import { useAppStore } from '../stores/app'
import ContentCard from '../components/ContentCard.vue'
import FilterChip from '../components/FilterChip.vue'
import Icon from '../components/Icon.vue'
import { SUBJECT_META } from '../constants'

const app = useAppStore()
const route = useRoute()
const router = useRouter()

const subjects = ref<SubjectInfo[]>([])
const types = ref<{ key: string; name: string }[]>([])
const tags = ref<{ tag: string; n: number }[]>([])
const items = ref<ContentItem[]>([])
const total = ref(0)
const loading = ref(true)

const currentSubject = ref<string>('finance')
const category = ref<string>('')
const type = ref<string>('')
const difficulty = ref<number | ''>('')
const selectedTags = ref<string[]>([])
const keyword = ref(String(route.query.q || ''))
const page = ref(1)
const pageSize = 20

const morphOpen = ref(false)
const morphKeyword = ref('')
const tagsExpanded = ref(false)
const visibleTags = computed(() => tagsExpanded.value ? tags.value.slice(0, 40) : tags.value.slice(0, 14))
const searchHistory = ref<string[]>(JSON.parse(localStorage.getItem('jl.searchHistory') || '[]'))

const currentSubjectInfo = computed(() => subjects.value.find(s => s.key === currentSubject.value))
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))

function selectSubject(key: string) {
  if (currentSubject.value === key) return
  currentSubject.value = key
  category.value = ''
  type.value = ''
  difficulty.value = ''
  selectedTags.value = []
  morphOpen.value = false
  morphKeyword.value = ''
  keyword.value = ''
  if (route.query.q) router.replace({ path: '/subjects', query: {} })
  page.value = 1
  load()
}

function chooseCategory(c: string) {
  category.value = category.value === c ? '' : c
  page.value = 1
  load()
}

function toggleTag(t: string) {
  const i = selectedTags.value.indexOf(t)
  if (i >= 0) selectedTags.value.splice(i, 1)
  else selectedTags.value.push(t)
  page.value = 1
  load()
}

function toggleType(k: string) {
  type.value = type.value === k ? '' : k
  page.value = 1
  load()
}

function setDiff(d: number | '') {
  difficulty.value = difficulty.value === d ? '' : d
  page.value = 1
  load()
}

function clearAll() {
  category.value = ''
  type.value = ''
  difficulty.value = ''
  selectedTags.value = []
  keyword.value = ''
  morphKeyword.value = ''
  morphOpen.value = false
  page.value = 1
  load()
}

function openMorph() { morphOpen.value = true }

function onMorphSearch() {
  keyword.value = morphKeyword.value
  page.value = 1
  load()
}

function recordHistory(q: string) {
  const v = q.trim()
  if (!v) return
  const next = [v, ...searchHistory.value.filter(x => x !== v)].slice(0, 8)
  searchHistory.value = next
  try { localStorage.setItem('jl.searchHistory', JSON.stringify(next)) } catch { /* 忽略 */ }
}

function applyHistory(q: string) {
  morphKeyword.value = q
  keyword.value = q
  page.value = 1
  load()
}

function clearHistory() {
  searchHistory.value = []
  try { localStorage.removeItem('jl.searchHistory') } catch { /* 忽略 */ }
}

function onKeyEnter() { recordHistory(morphKeyword.value) }

async function load() {
  loading.value = true
  try {
    const res = await api.contents({
      subject: currentSubject.value,
      category: category.value || undefined,
      type: type.value || undefined,
      difficulty: difficulty.value === '' ? undefined : difficulty.value,
      tag: selectedTags.value.length ? selectedTags.value[0] : undefined,
      q: keyword.value.trim() || undefined,
      page: page.value,
      pageSize,
    })
    items.value = res.items
    total.value = res.total
  } catch (e: any) {
    if (e.status !== 401) app.toast(e.message || '加载失败', 'err')
  } finally {
    loading.value = false
  }
}

function goPage(p: number) {
  page.value = p
  load()
}

onMounted(async () => {
  try {
    const [s, t] = await Promise.all([api.subjects(), api.tags()])
    subjects.value = s.subjects
    types.value = s.types
    tags.value = t
    if (route.query.q) {
      keyword.value = String(route.query.q)
      morphKeyword.value = String(route.query.q)
      morphOpen.value = true
    }
    await load()
  } catch (e: any) {
    app.toast(e.message || '初始化失败', 'err')
  }
})

watch(() => route.query.q, v => {
  const val = String(v || '')
  if (val !== keyword.value) { keyword.value = val; page.value = 1; load() }
})
</script>

<template>
  <div>
    <div class="page-head">
      <h1>学科目录</h1>
      <p>财务、会计、外贸三个方向共 {{ total }} 条内容。按分类与类型筛选，点击卡片进入学习。</p>
    </div>

    <!-- 学科三选一 -->
    <div class="subject-rail" role="tablist" aria-label="学科">
      <button
        v-for="s in subjects" :key="s.key"
        class="subject-pill" :class="{ on: s.key === currentSubject }"
        role="tab" :aria-selected="s.key === currentSubject"
        @click="selectSubject(s.key)"
      >
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px">
          <span class="sp-name">{{ s.name }}</span>
          <span class="sp-en">{{ s.en }}</span>
        </div>
        <div class="sp-desc">{{ s.desc }}</div>
        <div class="sp-count">{{ s.count }} 条内容　{{ s.categories.length }} 个分类</div>
      </button>
    </div>

    <!-- 分类与搜索：分类块被点击后形变为搜索框 -->
    <div class="morph-bar">
      <template v-if="!morphOpen">
        <button
          v-for="c in (currentSubjectInfo?.categories || [])" :key="c.name"
          class="morph-chip" :class="{ on: category === c.name }"
          @click="chooseCategory(c.name)"
        >{{ c.name }}<span class="muted" style="font-size:11px">{{ c.count }}</span></button>
        <button class="morph-chip" :class="{ on: category === '' }" @click="chooseCategory('')">全部</button>
        <button class="morph-chip" @click="openMorph">
          <Icon name="search" style="width:13px;height:13px" /> 搜索内容
        </button>
      </template>
      <Transition name="morph" mode="out-in">
        <div v-if="morphOpen" class="morph-search" key="ms">
          <span class="ico"><Icon name="search" style="width:15px;height:15px" /></span>
          <input
            v-model="morphKeyword" type="text" placeholder="搜索标题、标签、摘要…"
            autofocus @input="onMorphSearch" @keydown.esc="morphOpen = false" @keydown.enter="onKeyEnter"
          />
          <button v-if="morphKeyword" class="clear" @click="morphKeyword = ''; onMorphSearch()">×</button>
        </div>
      </Transition>
      <button v-if="morphOpen" class="btn btn-ghost btn-sm" @click="morphOpen = false; morphKeyword = ''; keyword = ''; load()">收起搜索</button>
    </div>
    <div v-if="morphOpen && searchHistory.length && !morphKeyword" class="chips" style="margin-bottom: var(--space-sm)">
      <span class="muted small" style="margin-right: 4px">最近搜索</span>
      <button v-for="h in searchHistory" :key="h" class="chip" @click="applyHistory(h)">{{ h }}</button>
      <button class="chip" style="color: var(--color-muted)" @click="clearHistory">清空</button>
    </div>

    <!-- 筛选 -->
    <section class="filters">
      <div class="filter-row">
        <span class="label">类型</span>
        <div class="chips">
          <FilterChip v-for="t in types" :key="t.key" :label="t.name" :active="type === t.key" @toggle="toggleType(t.key)" />
        </div>
      </div>
      <div class="filter-row">
        <span class="label">难度</span>
        <div class="chips">
          <FilterChip label="入门" :active="difficulty === 1" @toggle="setDiff(1)" />
          <FilterChip label="进阶" :active="difficulty === 2" @toggle="setDiff(2)" />
          <FilterChip label="挑战" :active="difficulty === 3" @toggle="setDiff(3)" />
        </div>
      </div>
      <div class="filter-row">
        <span class="label">标签</span>
        <div class="chips">
          <FilterChip
            v-for="t in visibleTags" :key="t.tag" :label="t.tag" :count="t.n"
            :active="selectedTags.includes(t.tag)" @toggle="toggleTag(t.tag)"
          />
          <button v-if="tags.length > 14" class="chip" style="color: var(--color-accent)" @click="tagsExpanded = !tagsExpanded">
            {{ tagsExpanded ? '收起' : '展开全部 ' + tags.length + ' 个' }}
          </button>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px">
        <span class="muted small">共 {{ total }} 条结果</span>
        <button class="btn btn-ghost btn-sm" @click="clearAll">清空筛选</button>
      </div>
    </section>

    <!-- 内容卡片 -->
    <TransitionGroup name="stagger" tag="div" class="content-grid">
      <ContentCard
        v-for="(it, idx) in items" :key="it.id"
        :item="it" :subject-name="SUBJECT_META[it.subject]?.name || it.subject"
        :style="{ transitionDelay: (idx % 12) * 40 + 'ms' }"
        @open="id => router.push(`/read/${id}`)"
      />
    </TransitionGroup>

    <div v-if="!loading && items.length === 0" class="empty">
      没有符合条件的内容。<button class="btn btn-sm" style="margin-left:8px" @click="clearAll">清空筛选</button>
    </div>
    <div v-if="loading" class="empty">加载中…</div>

    <div v-if="totalPages > 1" style="display:flex;justify-content:center;gap:8px;margin-top:18px">
      <button class="btn btn-sm" :disabled="page <= 1" @click="goPage(page - 1)">上一页</button>
      <span class="muted small" style="display:inline-flex;align-items:center">{{ page }} / {{ totalPages }}</span>
      <button class="btn btn-sm" :disabled="page >= totalPages" @click="goPage(page + 1)">下一页</button>
    </div>
  </div>
</template>
