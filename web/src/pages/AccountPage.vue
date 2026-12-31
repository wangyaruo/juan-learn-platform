<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../api'
import { useAppStore } from '../stores/app'

const app = useAppStore()
const router = useRouter()

const stats = ref<{ doneCount: number; studiedDays: number; favoriteCount: number; wrongCount: number } | null>(null)
const nickname = ref(app.account?.nickname || '')
const saving = ref(false)
const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const pwError = ref('')
const pwSaving = ref(false)

async function changePassword() {
  pwError.value = ''
  if (!currentPassword.value) { pwError.value = '请输入当前密码'; return }
  if (newPassword.value.length < 8) { pwError.value = '新密码至少 8 位'; return }
  if (newPassword.value !== confirmPassword.value) { pwError.value = '两次输入的新密码不一致'; return }
  pwSaving.value = true
  try {
    await api.changePassword({ currentPassword: currentPassword.value, newPassword: newPassword.value })
    currentPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
    app.toast('密码已修改，其他设备上的会话已失效', 'ok')
  } catch (e: any) {
    pwError.value = e.message || '修改失败'
  } finally {
    pwSaving.value = false
  }
}

const initial = computed(() => (app.account?.nickname || app.account?.username || '?').slice(0, 1).toUpperCase())

async function saveNickname() {
  const v = nickname.value.trim()
  if (!v) { app.toast('昵称不能为空', 'err'); return }
  if (v === app.account?.nickname) { app.toast('昵称没有变化', 'info'); return }
  saving.value = true
  try {
    const updated = await api.patchAccount({ nickname: v })
    if (app.account) app.account.nickname = updated.nickname
    app.toast('昵称已更新', 'ok')
  } catch (e: any) {
    app.toast(e.message || '保存失败', 'err')
  } finally {
    saving.value = false
  }
}

async function logout() {
  await app.logout()
  app.toast('已退出登录', 'info')
  router.replace('/login')
}

function fmtDate(ts?: string) {
  return ts ? new Date(ts).toLocaleString() : '—'
}

onMounted(async () => {
  try { stats.value = await api.accountStats() } catch { /* 忽略 */ }
})
</script>

<template>
  <div>
    <div class="page-head">
      <h1>账号信息</h1>
      <p>单账号平台，没有角色与权限区分，所有功能对当前账号完整开放。</p>
    </div>

    <div class="grid grid-2" style="gap: var(--space-xl); align-items: start">
      <div style="display:flex;flex-direction:column;gap:var(--space-lg);min-width:0">
      <section>
        <div style="display:flex;align-items:center;gap:var(--space-sm);margin-bottom:var(--space-md)">
          <div class="avatar">{{ initial }}</div>
          <div>
            <div style="font-family:var(--font-display);font-weight:500;font-size:20px;letter-spacing:-0.015em;color:var(--color-ink)">{{ app.account?.nickname }}</div>
            <div class="muted small">@{{ app.account?.username }}</div>
            <div class="muted small">注册时间：{{ fmtDate(app.account?.createdAt) }}</div>
          </div>
        </div>

        <div class="field">
          <label for="nick">昵称</label>
          <div style="display:flex;gap:var(--space-2xs)">
            <input id="nick" v-model="nickname" class="input" style="flex:1;min-width:0" maxlength="40" placeholder="1–40 个字符" />
            <button class="btn btn-primary" style="flex:none" :disabled="saving" @click="saveNickname">{{ saving ? '保存中…' : '保存' }}</button>
          </div>
        </div>

        <div style="margin-top:var(--space-md);padding-top:var(--space-sm);border-top:1px solid var(--color-rule);display:flex;justify-content:space-between;align-items:center;gap:var(--space-sm)">
          <span class="muted small">账号名不可修改</span>
          <button class="btn btn-sm btn-danger" @click="logout">退出登录</button>
        </div>
      </section>

      <section>
        <div class="section-title">
          <h2>修改密码</h2>
        </div>
        <div class="field">
          <label for="cp">当前密码</label>
          <input id="cp" v-model="currentPassword" class="input" type="password" autocomplete="current-password" />
        </div>
        <div class="field">
          <label for="np">新密码（至少 8 位）</label>
          <input id="np" v-model="newPassword" class="input" type="password" autocomplete="new-password" />
        </div>
        <div class="field">
          <label for="cf">确认新密码</label>
          <input id="cf" v-model="confirmPassword" class="input" type="password" autocomplete="new-password" />
        </div>
        <div class="auth-err" role="alert">{{ pwError }}</div>
        <button class="btn btn-primary" :disabled="pwSaving" @click="changePassword">{{ pwSaving ? '保存中…' : '修改密码' }}</button>
        <p class="muted small" style="margin: var(--space-xs) 0 0">修改后其他设备上的登录会失效，只会保留当前这一次。</p>
      </section>
      </div>

      <section>
        <div class="section-title">
          <h2>学习统计</h2>
        </div>
        <div class="tally">
          <div class="tally-row"><span>已学条目</span><b>{{ stats?.doneCount ?? '—' }}</b></div>
          <div class="tally-row"><span>学习天数</span><b>{{ stats?.studiedDays ?? '—' }}</b></div>
          <div class="tally-row"><span>收藏</span><b>{{ stats?.favoriteCount ?? '—' }}</b></div>
          <div class="tally-row"><span>错题</span><b>{{ stats?.wrongCount ?? '—' }}</b></div>
        </div>
        <p class="muted small" style="margin:var(--space-sm) 0 0">
          这里仅展示账号与学习记录，不提供角色分配、权限审批或管理员后台。
        </p>
      </section>
    </div>
  </div>
</template>
