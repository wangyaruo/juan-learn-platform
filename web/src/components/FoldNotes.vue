<script setup lang="ts">
import { ref, watch } from 'vue'
import { api } from '../api'
import { useAppStore } from '../stores/app'

const props = defineProps<{ contentId: string }>()
const app = useAppStore()
const open = ref(false)
const text = ref('')
const loaded = ref(false)
const saving = ref(false)
const savedAt = ref<string | null>(null)
const dirty = ref(false)

async function ensureLoaded() {
  if (loaded.value) return
  try {
    const r = await api.getNote(props.contentId)
    text.value = r.text || ''
    savedAt.value = r.updated_at
    loaded.value = true
  } catch (e: any) {
    app.toast(e.message || '读取笔记失败', 'err')
  }
}

function onToggle() {
  open.value = !open.value
  if (open.value) ensureLoaded()
}

async function save() {
  if (saving.value) return
  saving.value = true
  try {
    const r = await api.saveNote(props.contentId, text.value)
    savedAt.value = r.updated_at
    dirty.value = false
    app.toast('笔记已保存', 'ok')
  } catch (e: any) {
    app.toast(e.message || '保存失败', 'err')
  } finally {
    saving.value = false
  }
}

watch(text, () => { if (loaded.value) dirty.value = true })
</script>

<template>
  <div class="notes-panel">
    <div class="notes-head" role="button" tabindex="0" :aria-expanded="open" @click="onToggle" @keydown.enter="onToggle">
      <h3>我的笔记 {{ savedAt && !dirty ? '· 已保存' : (dirty ? '· 未保存' : '') }}</h3>
      <span class="muted small">{{ open ? '收起 ▴' : '展开 ▾' }}</span>
    </div>
    <div v-show="open" class="notes-body">
      <textarea v-model="text" class="input" placeholder="记录这条内容的要点、疑问或自己的案例…"></textarea>
      <div class="notes-foot">
        <span>{{ dirty ? '有改动尚未保存' : (savedAt ? '上次保存：' + new Date(savedAt).toLocaleString() : '还没有笔记') }}</span>
        <button class="btn btn-primary btn-sm" :disabled="saving || !dirty" @click="save">
          {{ saving ? '保存中…' : '保存笔记' }}
        </button>
      </div>
    </div>
  </div>
</template>
