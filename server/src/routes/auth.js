import { Router } from 'express'
import { query } from '../db.js'
import {
  hashPassword, verifyPassword, createSession, destroySession,
  readSessionToken, setSessionCookie, clearSessionCookie,
} from '../auth.js'

const router = Router()

// 登录失败限流：同一 IP 15 分钟内失败 5 次即 429
const FAIL_WINDOW_MS = 15 * 60 * 1000
const FAIL_LIMIT = 5
const failures = new Map() // ip -> { count, firstAt }

function ipOf(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown'
}

function isLimited(ip) {
  const f = failures.get(ip)
  if (!f) return false
  if (Date.now() - f.firstAt > FAIL_WINDOW_MS) {
    failures.delete(ip)
    return false
  }
  return f.count >= FAIL_LIMIT
}

function recordFailure(ip) {
  const f = failures.get(ip)
  if (!f || Date.now() - f.firstAt > FAIL_WINDOW_MS) {
    failures.set(ip, { count: 1, firstAt: Date.now() })
  } else {
    f.count += 1
  }
}

function validCredential(v) {
  return typeof v === 'string' && v.length >= 1 && v.length <= 100
}

/* 是否已初始化账号：前端据此决定是否展示注册表单 */
router.get('/status', async (req, res, next) => {
  try {
    const r = await query('SELECT count(*)::int AS n FROM accounts')
    res.json({ code: 0, data: { initialized: r.rows[0].n > 0 } })
  } catch (err) { next(err) }
})

/* 初始化唯一账号：仅当 accounts 表为空时允许，创建后永久关闭 */
router.post('/init', async (req, res, next) => {
  try {
    const { username, password, nickname } = req.body || {}
    if (!validCredential(username) || !validCredential(password)) {
      return res.status(400).json({ code: 400, message: '账号和密码不能为空，且不超过 100 个字符' })
    }
    const r = await query('SELECT count(*)::int AS n FROM accounts')
    if (r.rows[0].n > 0) {
      return res.status(403).json({ code: 403, message: '账号已初始化，不允许再次创建' })
    }
    const nick = (typeof nickname === 'string' && nickname.trim()) || username
    const inserted = await query(
      'INSERT INTO accounts (username, nickname, password_hash) VALUES ($1, $2, $3) RETURNING id, username, nickname, created_at',
      [username, nick.slice(0, 40), hashPassword(password)]
    )
    const token = await createSession(inserted.rows[0].id)
    setSessionCookie(res, token)
    res.status(201).json({ code: 0, data: publicAccount(inserted.rows[0]) })
  } catch (err) {
    // 并发下唯一索引兜底
    if (err.code === '23505') {
      return res.status(403).json({ code: 403, message: '账号已初始化，不允许再次创建' })
    }
    next(err)
  }
})

/* 登录 */
router.post('/login', async (req, res, next) => {
  try {
    const ip = ipOf(req)
    if (isLimited(ip)) {
      return res.status(429).json({ code: 429, message: '失败次数过多，请 15 分钟后再试' })
    }
    const { username, password } = req.body || {}
    if (!validCredential(username) || !validCredential(password)) {
      return res.status(400).json({ code: 400, message: '请输入账号和密码' })
    }
    const r = await query(
      'SELECT id, username, nickname, password_hash, created_at FROM accounts WHERE username = $1',
      [username]
    )
    if (r.rowCount === 0 || !verifyPassword(password, r.rows[0].password_hash)) {
      recordFailure(ip)
      return res.status(401).json({ code: 401, message: '账号或密码错误' })
    }
    failures.delete(ip)
    const token = await createSession(r.rows[0].id)
    setSessionCookie(res, token)
    res.json({ code: 0, data: publicAccount(r.rows[0]) })
  } catch (err) { next(err) }
})

/* 退出：删除会话并清 Cookie */
router.post('/logout', async (req, res, next) => {
  try {
    const token = readSessionToken(req)
    await destroySession(token)
    clearSessionCookie(res)
    res.json({ code: 0, data: { ok: true } })
  } catch (err) { next(err) }
})

function publicAccount(row) {
  return {
    id: row.id,
    username: row.username,
    nickname: row.nickname,
    createdAt: row.created_at,
  }
}

export default router
