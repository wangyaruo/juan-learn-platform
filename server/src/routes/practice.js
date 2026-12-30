import { Router } from 'express'
import { query } from '../db.js'
import { requireSession } from '../auth.js'

const router = Router()
router.use(requireSession)

/* 抽题：优先未做过，其次错题本，再随机；难度可选 */
router.get('/practice', async (req, res, next) => {
  try {
    const id = req.account.id
    const count = Math.min(20, Math.max(1, parseInt(req.query.count, 10) || 5))
    const { subject, category, difficulty } = req.query
    const where = []
    const params = [id]
    if (subject) { params.push(String(subject)); where.push(`q.subject = $${params.length}`) }
    if (category) { params.push(String(category)); where.push(`q.category = $${params.length}`) }
    if (difficulty) { params.push(Number(difficulty)); where.push(`q.difficulty = $${params.length}`) }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''

    const r = await query(
      `SELECT q.id, q.content_id, q.subject, q.category, q.difficulty, q.stem, q.options,
              CASE WHEN w.question_id IS NOT NULL AND w.removed_at IS NULL THEN 1 ELSE 0 END AS in_wrong,
              CASE WHEN a.question_id IS NULL THEN 1 ELSE 0 END AS fresh
         FROM questions q
         LEFT JOIN wrong_book w ON w.question_id = q.id AND w.account_id = $1
         LEFT JOIN (SELECT DISTINCT question_id FROM attempts WHERE account_id = $1) a ON a.question_id = q.id
         ${whereSql}
        ORDER BY in_wrong DESC, fresh DESC, random()
        LIMIT $${params.length + 1}`,
      [...params, count]
    )
    res.json({ code: 0, data: { items: r.rows } })
  } catch (err) { next(err) }
})

/* 提交单题作答 */
router.post('/attempts', async (req, res, next) => {
  try {
    const id = req.account.id
    const { questionId, chosen } = req.body || {}
    if (!questionId || chosen === undefined || chosen === null) {
      return res.status(400).json({ code: 400, message: '参数不完整' })
    }
    const qR = await query('SELECT answer, explanation FROM questions WHERE id = $1', [questionId])
    if (qR.rowCount === 0) return res.status(404).json({ code: 404, message: '题目不存在' })
    const answer = qR.rows[0].answer
    const isCorrect = String(chosen) === String(answer)

    await query(
      'INSERT INTO attempts (account_id, question_id, chosen, is_correct) VALUES ($1, $2, $3, $4)',
      [id, questionId, String(chosen), isCorrect]
    )

    let wrongAction = 'none' // none | added | stayed | kept | removed
    if (isCorrect) {
      const wR = await query(
        'SELECT wrong_count, correct_streak FROM wrong_book WHERE account_id = $1 AND question_id = $2 AND removed_at IS NULL',
        [id, questionId]
      )
      if (wR.rowCount > 0) {
        const streak = wR.rows[0].correct_streak + 1
        await query(
          'UPDATE wrong_book SET correct_streak = $1 WHERE account_id = $2 AND question_id = $3',
          [streak, id, questionId]
        )
        if (streak >= 2) {
          await query(
            'UPDATE wrong_book SET removed_at = now() WHERE account_id = $1 AND question_id = $2',
            [id, questionId]
          )
          wrongAction = 'removed'
        } else {
          wrongAction = 'stayed'
        }
      }
    } else {
      const existing = await query(
        'SELECT wrong_count FROM wrong_book WHERE account_id = $1 AND question_id = $2',
        [id, questionId]
      )
      if (existing.rowCount > 0) {
        await query(
          `UPDATE wrong_book
              SET wrong_count = wrong_count + 1, correct_streak = 0, last_wrong_at = now(), removed_at = NULL
            WHERE account_id = $1 AND question_id = $2`,
          [id, questionId]
        )
        wrongAction = 'stayed'
      } else {
        await query(
          `INSERT INTO wrong_book (account_id, question_id, wrong_count, correct_streak, last_wrong_at)
           VALUES ($1, $2, 1, 0, now())`,
          [id, questionId]
        )
        wrongAction = 'added'
      }
    }

    res.json({
      code: 0,
      data: { questionId, isCorrect, answer, explanation: qR.rows[0].explanation, wrongAction },
    })
  } catch (err) { next(err) }
})

/* 错题列表 */
router.get('/wrong', async (req, res, next) => {
  try {
    const id = req.account.id
    const r = await query(
      `SELECT q.id, q.content_id, q.subject, q.category, q.difficulty, q.stem, q.options,
              q.answer, q.explanation, w.wrong_count, w.correct_streak, w.last_wrong_at
         FROM wrong_book w JOIN questions q ON q.id = w.question_id
        WHERE w.account_id = $1 AND w.removed_at IS NULL
        ORDER BY w.last_wrong_at DESC`,
      [id]
    )
    res.json({ code: 0, data: r.rows })
  } catch (err) { next(err) }
})

/* 手动移除错题（软删除） */
router.delete('/wrong/:questionId', async (req, res, next) => {
  try {
    const r = await query(
      `UPDATE wrong_book SET removed_at = now()
        WHERE account_id = $1 AND question_id = $2 AND removed_at IS NULL`,
      [req.account.id, req.params.questionId]
    )
    res.json({ code: 0, data: { removed: r.rowCount > 0 } })
  } catch (err) { next(err) }
})

/* 收藏列表 */
router.get('/favorites', async (req, res, next) => {
  try {
    const r = await query(
      `SELECT c.id, c.subject, c.category, c.title, c.type, c.difficulty, c.minutes, c.summary, c.tags,
              f.created_at AS favorited_at
         FROM favorites f JOIN contents c ON c.id = f.content_id
        WHERE f.account_id = $1
        ORDER BY f.created_at DESC`,
      [req.account.id]
    )
    res.json({ code: 0, data: r.rows })
  } catch (err) { next(err) }
})

router.post('/favorites/:contentId', async (req, res, next) => {
  try {
    const r = await query(
      `INSERT INTO favorites (account_id, content_id) VALUES ($1, $2)
       ON CONFLICT (account_id, content_id) DO NOTHING RETURNING content_id`,
      [req.account.id, req.params.contentId]
    )
    res.json({ code: 0, data: { favorited: true, created: r.rowCount > 0 } })
  } catch (err) { next(err) }
})

router.delete('/favorites/:contentId', async (req, res, next) => {
  try {
    await query('DELETE FROM favorites WHERE account_id = $1 AND content_id = $2',
      [req.account.id, req.params.contentId])
    res.json({ code: 0, data: { favorited: false } })
  } catch (err) { next(err) }
})

/* 笔记 */
router.get('/notes/:contentId', async (req, res, next) => {
  try {
    const r = await query(
      'SELECT text, updated_at FROM notes WHERE account_id = $1 AND content_id = $2',
      [req.account.id, req.params.contentId]
    )
    res.json({ code: 0, data: r.rows[0] || { text: '', updated_at: null } })
  } catch (err) { next(err) }
})

router.put('/notes/:contentId', async (req, res, next) => {
  try {
    const { text } = req.body || {}
    if (typeof text !== 'string') {
      return res.status(400).json({ code: 400, message: '笔记内容格式不正确' })
    }
    if (text.length > 20000) {
      return res.status(413).json({ code: 413, message: '笔记过长，请控制在 20000 字以内' })
    }
    const r = await query(
      `INSERT INTO notes (account_id, content_id, text, updated_at)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (account_id, content_id)
       DO UPDATE SET text = EXCLUDED.text, updated_at = now()
       RETURNING text, updated_at`,
      [req.account.id, req.params.contentId, text]
    )
    res.json({ code: 0, data: r.rows[0] })
  } catch (err) { next(err) }
})

/* 笔记列表（错题与收藏页的「笔记」标签页用） */
router.get('/notes', async (req, res, next) => {
  try {
    const r = await query(
      `SELECT n.content_id, n.text, n.updated_at, c.title, c.subject, c.category
         FROM notes n JOIN contents c ON c.id = n.content_id
        WHERE n.account_id = $1 AND length(trim(n.text)) > 0
        ORDER BY n.updated_at DESC`,
      [req.account.id]
    )
    res.json({ code: 0, data: r.rows })
  } catch (err) { next(err) }
})

export default router
