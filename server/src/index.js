import express from 'express'
import cookieParser from 'cookie-parser'
import dotenv from 'dotenv'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { ping } from './db.js'
import { requireSession } from './auth.js'
import authRouter from './routes/auth.js'
import accountRouter from './routes/account.js'
import contentRouter from './routes/content.js'
import studyRouter from './routes/study.js'
import practiceRouter from './routes/practice.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: join(__dirname, '..', '.env') })

const app = express()
const PORT = Number(process.env.PORT || 8300)
const WEB_DIR = process.env.WEB_DIR || join(__dirname, '..', '..', 'web', 'dist')

app.set('trust proxy', 1)
app.disable('x-powered-by')
app.use(express.json({ limit: '100kb' }))
app.use(cookieParser())

/* ---------------- 健康检查（不要求登录） ---------------- */
app.get('/api/health', async (req, res) => {
  try {
    const ok = await ping()
    res.json({ code: 0, data: { ok, db: ok ? 'up' : 'down' } })
  } catch {
    res.status(503).json({ code: 503, data: { ok: false, db: 'down' }, message: '数据库不可用' })
  }
})

/* ---------------- 业务接口 ---------------- */
app.use('/api/auth', authRouter)
app.use('/api', accountRouter)    // /api/me, /api/account, /api/account/stats
app.use('/api', contentRouter)   // /api/subjects, /api/contents, /api/tags ...
app.use('/api', studyRouter)     // /api/progress, /api/today, /api/stats
app.use('/api', practiceRouter)  // /api/practice, /api/attempts, /api/wrong, /api/favorites, /api/notes
app.use('/api', requireSession)  // 兜底：其他 /api 路径也需登录

/* ---------------- 前端静态资源与 SPA 兜底 ---------------- */
const indexFile = join(WEB_DIR, 'index.html')
const hasWeb = existsSync(indexFile)
if (hasWeb) {
  app.use(express.static(WEB_DIR, { index: false, maxAge: '1h' }))
}

app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ code: 404, message: '接口不存在' })
  }
  if (hasWeb && req.method === 'GET') {
    return res.sendFile(indexFile)
  }
  res.status(404).json({ code: 404, message: 'Not Found' })
})

/* ---------------- 统一错误处理 ---------------- */
app.use((err, req, res, next) => {
  console.error('[error]', err)
  if (res.headersSent) return next(err)
  res.status(500).json({ code: 500, message: '服务器内部错误' })
})

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[juan-learn] listening on 127.0.0.1:${PORT}, web=${hasWeb ? WEB_DIR : '未找到 dist'}`)
})
