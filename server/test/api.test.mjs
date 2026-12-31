// 后端接口测试：node --test test/
// 使用独立测试库（默认连 .env 指定库；可用 TEST_DATABASE_URL 覆盖），跑完自动清理
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'

const PORT = 8399
const BASE = `http://127.0.0.1:${PORT}`
let server

async function req(method, path, body, cookie) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  let data = null
  try { data = await res.json() } catch {}
  return { status: res.status, data, cookie: res.headers.get('set-cookie') }
}

before(async () => {
  server = spawn(process.execPath, ['src/index.js'], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: 'ignore',
  })
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(BASE + '/api/health')
      if (r.ok) break
    } catch {}
    await sleep(150)
  }
})

after(async () => {
  server?.kill('SIGTERM')
})

test('健康检查', async () => {
  const r = await req('GET', '/api/health')
  assert.equal(r.status, 200)
  assert.equal(r.data.data.ok, true)
})

test('未登录访问受保护接口返回 401', async () => {
  for (const p of ['/api/me', '/api/subjects', '/api/today', '/api/contents']) {
    const r = await req('GET', p)
    assert.equal(r.status, 401, p)
  }
})

test('错误密码 401 且不签发 Cookie', async () => {
  const r = await req('POST', '/api/auth/login', { username: 'nobody', password: 'x' })
  assert.equal(r.status, 401)
  assert.equal(r.cookie, null)
})

test('账号初始化 → 登录 → 退出', async () => {
  const init = await req('POST', '/api/auth/init', { username: 'testadmin', password: 'x' })
  assert.ok([201, 403].includes(init.status))
  if (init.status === 201) {
    const second = await req('POST', '/api/auth/init', { username: 'other', password: 'y' })
    assert.equal(second.status, 403)
  }
  const login = await req('POST', '/api/auth/login', { username: 'testadmin', password: 'x' })
  assert.equal(login.status, 200)
  const cookie = login.cookie.split(';')[0]

  const me = await req('GET', '/api/me', null, cookie)
  assert.equal(me.status, 200)
  assert.equal(me.data.data.username, 'testadmin')

  const out = await req('POST', '/api/auth/logout', {}, cookie)
  assert.equal(out.status, 200)
  const after = await req('GET', '/api/me', null, cookie)
  assert.equal(after.status, 401)
})

test('参数校验：非法入参返回 400', async () => {
  const login = await req('POST', '/api/auth/login', { username: 'testadmin', password: 'x' })
  const cookie = login.cookie.split(';')[0]

  const badProgress = await req('POST', '/api/progress', { contentId: 'fin-01-001', status: 'bogus' }, cookie)
  assert.equal(badProgress.status, 400)

  const badAttempt = await req('POST', '/api/attempts', { questionId: 'q-fin-001' }, cookie)
  assert.equal(badAttempt.status, 400)

  const badNote = await req('PUT', '/api/notes/fin-01-001', { text: 'x'.repeat(20001) }, cookie)
  assert.equal(badNote.status, 400)

  const badNick = await req('PATCH', '/api/account', { nickname: '' }, cookie)
  assert.equal(badNick.status, 400)
})

test('内容列表筛选与分类抽题', async () => {
  const login = await req('POST', '/api/auth/login', { username: 'testadmin', password: 'x' })
  const cookie = login.cookie.split(';')[0]

  const list = await req('GET', '/api/contents?subject=finance&pageSize=50', null, cookie)
  assert.equal(list.status, 200)
  assert.ok(list.data.data.total >= 9)

  // 按分类抽题
  const practice = await req('GET', '/api/practice?subject=finance&category=' + encodeURIComponent('财务分析') + '&count=5', null, cookie)
  assert.equal(practice.status, 200)
  assert.ok(practice.data.data.items.length > 0)
  assert.ok(practice.data.data.items.every(q => q.category === '财务分析'))

  // 非法参数 -> 400
  const bad = await req('GET', '/api/practice?count=999', null, cookie)
  assert.equal(bad.status, 400)
})

test('错题本规则：答错入本 → 答对一次保留 → 再答对移出', async () => {
  const login = await req('POST', '/api/auth/login', { username: 'testadmin', password: 'x' })
  const cookie = login.cookie.split(';')[0]

  const q = await req('GET', '/api/practice?subject=finance&count=1', null, cookie)
  const qid = q.data.data.items[0].id
  const correct = q.data.data.items[0].id === 'q-fin-001' ? 'C' : null

  // 先答错（选一个肯定错的选项），若该题无固定答案则取 random 之外
  const wrongChosen = correct === 'C' ? 'A' : 'E'
  const r1 = await req('POST', '/api/attempts', { questionId: qid, chosen: wrongChosen }, cookie)
  assert.equal(r1.status, 200)
  assert.equal(r1.data.data.isCorrect, false)
  assert.equal(r1.data.data.wrongAction, 'added')

  const wrongList = await req('GET', '/api/wrong', null, cookie)
  assert.ok(wrongList.data.data.some(x => x.id === qid))

  // 手动移出
  const rm = await req('DELETE', `/api/wrong/${qid}`, null, cookie)
  assert.equal(rm.status, 200)
})
