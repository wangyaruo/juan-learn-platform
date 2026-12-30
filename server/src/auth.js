import crypto from 'node:crypto'
import { query } from './db.js'

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 }
const SESSION_DAYS = 7
const COOKIE_NAME = 'jl_sid'

/* ---------------- 密码：scrypt + 随机盐 ---------------- */
export function hashPassword(plain) {
  const salt = crypto.randomBytes(16)
  const derived = crypto.scryptSync(plain, salt, SCRYPT.keylen, {
    N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p,
  })
  return `scrypt:${salt.toString('hex')}:${derived.toString('hex')}`
}

export function verifyPassword(plain, stored) {
  if (!stored || !stored.startsWith('scrypt:')) return false
  const [, saltHex, hashHex] = stored.split(':')
  if (!saltHex || !hashHex) return false
  const salt = Buffer.from(saltHex, 'hex')
  const expected = Buffer.from(hashHex, 'hex')
  const actual = crypto.scryptSync(plain, salt, expected.length, {
    N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p,
  })
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected)
}

/* ---------------- 会话 token：库内只存 sha256 ---------------- */
export function newToken() {
  return crypto.randomBytes(32).toString('hex')
}

export function tokenHash(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function sessionExpiry() {
  const d = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000)
  return d
}

export function setSessionCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
    // 走 http://IP:端口 时为明文 HTTP，不能加 secure，否则 Cookie 不会被发送
    secure: process.env.COOKIE_SECURE === '1',
  })
}

export function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, { path: '/' })
}

export function readSessionToken(req) {
  return req.cookies?.[COOKIE_NAME] || null
}

export async function createSession(accountId) {
  const token = newToken()
  await query(
    'INSERT INTO sessions (token_hash, account_id, expires_at) VALUES ($1, $2, $3)',
    [tokenHash(token), accountId, sessionExpiry()]
  )
  return token
}

export async function destroySession(token) {
  if (!token) return
  await query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash(token)])
}

/* ---------------- 会话中间件 ---------------- */
export async function requireSession(req, res, next) {
  try {
    const token = readSessionToken(req)
    if (!token) return res.status(401).json({ code: 401, message: '请先登录' })
    const r = await query(
      `SELECT a.id, a.username, a.nickname, a.created_at, s.expires_at
         FROM sessions s JOIN accounts a ON a.id = s.account_id
        WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [tokenHash(token)]
    )
    if (r.rowCount === 0) {
      clearSessionCookie(res)
      return res.status(401).json({ code: 401, message: '登录已失效，请重新登录' })
    }
    req.account = {
      id: r.rows[0].id,
      username: r.rows[0].username,
      nickname: r.rows[0].nickname,
      createdAt: r.rows[0].created_at,
    }
    next()
  } catch (err) {
    next(err)
  }
}
