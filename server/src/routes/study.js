import { Router } from 'express'
import { query } from '../db.js'
import { requireSession } from '../auth.js'
import { SUBJECT_KEYS } from '../catalog.js'

const SUBJECT_ORDER = SUBJECT_KEYS

const router = Router()
router.use(requireSession)

/* 上报阅读进度 / 完成状态 */
router.post('/progress', async (req, res, next) => {
  try {
    const { contentId, status, seconds } = req.body || {}
    if (!contentId || !['reading', 'done'].includes(status)) {
      return res.status(400).json({ code: 400, message: '参数不完整' })
    }
    const id = req.account.id
    const secs = Number.isFinite(Number(seconds)) ? Math.max(0, Math.round(Number(seconds))) : 0
    await query(
      `INSERT INTO progress (account_id, content_id, status, seconds, last_at)
       VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (account_id, content_id)
       DO UPDATE SET
         status = CASE WHEN progress.status = 'done' THEN 'done' ELSE EXCLUDED.status END,
         seconds = GREATEST(progress.seconds, EXCLUDED.seconds),
         last_at = now()`,
      [id, contentId, status, secs]
    )
    res.json({ code: 0, data: { contentId, status } })
  } catch (err) { next(err) }
})

/* 今日页：任务、本周打卡、继续学习入口、最近笔记 */
router.get('/today', async (req, res, next) => {
  try {
    const id = req.account.id

    // 今日任务：近 7 天未学内容取 3 条（排除已 done），错题取 1 题
    const tasksR = await query(
      `SELECT c.id, c.subject, c.category, c.title, c.type, c.difficulty, c.minutes, c.summary
         FROM contents c
         LEFT JOIN progress p ON p.content_id = c.id AND p.account_id = $1
        WHERE p.content_id IS NULL OR p.status = 'reading'
        ORDER BY p.last_at NULLS FIRST, c.sort_order ASC
        LIMIT 3`,
      [id]
    )
    const wrongR = await query(
      `SELECT w.question_id, q.stem, q.subject, q.difficulty
         FROM wrong_book w JOIN questions q ON q.id = w.question_id
        WHERE w.account_id = $1 AND w.removed_at IS NULL
        ORDER BY w.last_wrong_at DESC LIMIT 1`,
      [id]
    )

    // 本周（周一起）每日学习条目数
    const weekR = await query(
      `SELECT to_char(d, 'YYYY-MM-DD') AS day,
              COALESCE(s.n, 0) AS count
         FROM generate_series(date_trunc('week', now())::date, (date_trunc('week', now()) + interval '6 days')::date, interval '1 day') AS d
         LEFT JOIN (
           SELECT last_at::date AS day, count(*) AS n
             FROM progress WHERE account_id = $1 GROUP BY last_at::date
         ) s ON s.day = d::date
        ORDER BY d`,
      [id]
    )

    const resumeR = await query(
      `SELECT c.id, c.title, c.subject, p.seconds, p.status
         FROM progress p JOIN contents c ON c.id = p.content_id
        WHERE p.account_id = $1
        ORDER BY p.last_at DESC LIMIT 1`,
      [id]
    )

    const notesR = await query(
      `SELECT n.content_id, n.text, n.updated_at, c.title
         FROM notes n JOIN contents c ON c.id = n.content_id
        WHERE n.account_id = $1
        ORDER BY n.updated_at DESC LIMIT 3`,
      [id]
    )

    res.json({
      code: 0,
      data: {
        tasks: tasksR.rows,
        wrongTask: wrongR.rows[0] || null,
        week: weekR.rows.map(r => ({ day: r.day, count: r.count })),
        resume: resumeR.rows[0] || null,
        recentNotes: notesR.rows,
      },
    })
  } catch (err) { next(err) }
})

/* 学科完成率、每日目标、连续天数 */
router.get('/stats', async (req, res, next) => {
  try {
    const id = req.account.id
    const totalR = await query('SELECT subject, count(*)::int AS n FROM contents GROUP BY subject')
    const doneR = await query(
      `SELECT c.subject, count(*)::int AS n
         FROM progress p JOIN contents c ON c.id = p.content_id
        WHERE p.account_id = $1 AND p.status = 'done'
        GROUP BY c.subject`,
      [id]
    )
    const totals = Object.fromEntries(totalR.rows.map(r => [r.subject, r.n]))
    const dones = Object.fromEntries(doneR.rows.map(r => [r.subject, r.n]))
    // 固定学科顺序：财务 → 会计 → 外贸，避免随查询顺序变化
    const subjects = SUBJECT_ORDER.filter(s => totals[s]).map(s => ({
      subject: s,
      total: totals[s],
      done: dones[s] || 0,
      rate: totals[s] ? Math.round(((dones[s] || 0) / totals[s]) * 100) : 0,
    }))

    const todayR = await query(
      `SELECT count(*)::int AS n FROM progress
        WHERE account_id = $1 AND status = 'done' AND last_at::date = now()::date`,
      [id]
    )

    // 连续学习天数：从今天（或昨天）往前数连续有记录的天数
    const daysR = await query(
      `SELECT DISTINCT last_at::date AS d FROM progress WHERE account_id = $1 ORDER BY d DESC LIMIT 400`,
      [id]
    )
    const daySet = new Set(daysR.rows.map(r => fmtDate(r.d)))
    const streak = calcStreak(daySet)

    res.json({
      code: 0,
      data: {
        subjects,
        todayDone: todayR.rows[0].n,
        dailyGoal: 3,
        streak,
      },
    })
  } catch (err) { next(err) }
})

function fmtDate(d) {
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function calcStreak(daySet) {
  if (daySet.size === 0) return 0
  const shift = n => {
    const d = new Date()
    d.setDate(d.getDate() + n)
    return fmtDate(d)
  }
  // 今天没学但昨天学了，仍算连续
  let cursor = daySet.has(shift(0)) ? 0 : (daySet.has(shift(-1)) ? -1 : null)
  if (cursor === null) return 0
  let streak = 0
  while (daySet.has(shift(cursor))) {
    streak += 1
    cursor -= 1
  }
  return streak
}

export default router
