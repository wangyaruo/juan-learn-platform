import { Router } from 'express'
import { query } from '../db.js'
import { requireSession } from '../auth.js'
import { SUBJECTS, TYPES } from '../catalog.js'

const router = Router()
router.use(requireSession)

/* 学科与分类清单 */
router.get('/subjects', async (req, res, next) => {
  try {
    const r = await query('SELECT subject, category, count(*)::int AS n FROM contents GROUP BY subject, category')
    const counts = new Map(r.rows.map(x => [`${x.subject}|${x.category}`, x.n]))
    const total = new Map()
    for (const row of r.rows) total.set(row.subject, (total.get(row.subject) || 0) + row.n)
    res.json({
      code: 0,
      data: {
        subjects: SUBJECTS.map(s => ({
          ...s,
          count: total.get(s.key) || 0,
          categories: s.categories.map(c => ({ name: c, count: counts.get(`${s.key}|${c}`) || 0 })),
        })),
        types: TYPES,
      },
    })
  } catch (err) { next(err) }
})

/* 内容列表：多条件筛选 + 分页 */
router.get('/contents', async (req, res, next) => {
  try {
    const { subject, category, type, difficulty, tag, q } = req.query
    const page = Math.max(1, parseInt(req.query.page, 10) || 1)
    const pageSize = Math.min(50, Math.max(1, parseInt(req.query.pageSize, 10) || 20))
    const where = []
    const params = []
    const push = (sql, val) => { params.push(val); where.push(sql.replace('$?', `$${params.length}`)) }

    if (subject) push('subject = $?', String(subject))
    if (category) push('category = $?', String(category))
    if (type) push('type = $?', String(type))
    if (difficulty) push('difficulty = $?', Number(difficulty))
    if (tag) push('EXISTS (SELECT 1 FROM jsonb_array_elements_text(tags) t WHERE t = $?)', String(tag))
    if (q && String(q).trim()) {
      const like = `%${String(q).trim().replace(/[\\%_]/g, m => '\\' + m)}%`
      params.push(like)
      const i = params.length
      where.push(`(title ILIKE $${i} ESCAPE '\\' OR summary ILIKE $${i} ESCAPE '\\' OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(tags) t WHERE t ILIKE $${i} ESCAPE '\\'))`)
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''

    const totalR = await query(`SELECT count(*)::int AS n FROM contents ${whereSql}`, params)
    const rowsR = await query(
      `SELECT id, subject, category, title, type, difficulty, minutes, summary, tags
         FROM contents ${whereSql}
        ORDER BY sort_order ASC, id ASC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, pageSize, (page - 1) * pageSize]
    )
    res.json({
      code: 0,
      data: {
        total: totalR.rows[0].n,
        page, pageSize,
        items: rowsR.rows,
      },
    })
  } catch (err) { next(err) }
})

/* 全部标签（用于筛选区） */
router.get('/tags', async (req, res, next) => {
  try {
    const r = await query(
      `SELECT t AS tag, count(*)::int AS n
         FROM contents, jsonb_array_elements_text(tags) t
        GROUP BY t ORDER BY n DESC, tag ASC LIMIT 60`
    )
    res.json({ code: 0, data: r.rows })
  } catch (err) { next(err) }
})

/* 内容详情（含正文 Markdown） */
router.get('/contents/:id', async (req, res, next) => {
  try {
    const r = await query(
      `SELECT id, subject, category, title, type, difficulty, minutes, summary, tags, source, body
         FROM contents WHERE id = $1`,
      [req.params.id]
    )
    if (r.rowCount === 0) return res.status(404).json({ code: 404, message: '内容不存在' })
    res.json({ code: 0, data: r.rows[0] })
  } catch (err) { next(err) }
})

/* 某条内容下的题目（不含答案与解析） */
router.get('/contents/:id/questions', async (req, res, next) => {
  try {
    const r = await query(
      `SELECT id, subject, category, difficulty, stem, options
         FROM questions WHERE content_id = $1 ORDER BY id ASC`,
      [req.params.id]
    )
    res.json({ code: 0, data: r.rows })
  } catch (err) { next(err) }
})

export default router
