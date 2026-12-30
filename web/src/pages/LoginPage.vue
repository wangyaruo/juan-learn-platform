<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'

const app = useAppStore()
const router = useRouter()

const username = ref('')
const password = ref('')
const nickname = ref('')
const confirm = ref('')
const error = ref('')
const busy = ref(false)

async function submit() {
  error.value = ''
  if (!username.value.trim() || !password.value) { error.value = '请输入账号和密码'; return }
  if (app.needInit && password.value !== confirm.value) { error.value = '两次输入的密码不一致'; return }
  busy.value = true
  try {
    if (app.needInit) {
      await app.initAccount(username.value.trim(), password.value, nickname.value.trim() || undefined)
      app.toast('账号已创建，欢迎开始学习', 'ok')
    } else {
      await app.login(username.value.trim(), password.value)
      app.toast('登录成功', 'ok')
    }
    router.replace('/today')
  } catch (e: any) {
    error.value = e.message || '操作失败'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="auth-wrap">
    <div class="auth-bg"></div>
    <form class="panel auth-card" @submit.prevent="submit">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:16px">
        <div class="brand-mark">卷</div>
        <div>
          <h1 style="margin:0;font-size:22px">卷学</h1>
          <div class="small muted">财务、会计、外贸</div>
        </div>
      </div>

      <template v-if="app.needInit">
        <p class="sub">首次使用，请先创建唯一账号。创建后此入口永久关闭。</p>
        <div class="field">
          <label for="u">账号</label>
          <input id="u" v-model="username" class="input" autocomplete="username" placeholder="例如 wangyaruo" />
        </div>
        <div class="field">
          <label for="n">昵称（可选）</label>
          <input id="n" v-model="nickname" class="input" placeholder="显示在头像与账号页" />
        </div>
        <div class="field">
          <label for="p">密码</label>
          <input id="p" v-model="password" class="input" type="password" autocomplete="new-password" />
        </div>
        <div class="field">
          <label for="c">确认密码</label>
          <input id="c" v-model="confirm" class="input" type="password" autocomplete="new-password" />
        </div>
      </template>

      <template v-else>
        <p class="sub">登录后继续你的学习。</p>
        <div class="field">
          <label for="u">账号</label>
          <input id="u" v-model="username" class="input" autocomplete="username" />
        </div>
        <div class="field">
          <label for="p">密码</label>
          <input id="p" v-model="password" class="input" type="password" autocomplete="current-password" />
        </div>
      </template>

      <div class="auth-err" role="alert">{{ error }}</div>
      <button class="btn btn-primary" style="width:100%" type="submit" :disabled="busy">
        {{ busy ? '处理中…' : (app.needInit ? '创建账号并登录' : '登录') }}
      </button>
    </form>
  </div>
</template>
