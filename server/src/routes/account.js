import { Router } from 'express'
import { query } from '../db.js'
import { requireSession } from '../auth.js'

const router = Router()
router.use(requireSession)

/* 当前账号信息 */
router.get('/me', (req, res) => {
  res.json({ code: 0, data: req.account })
})

/* 仅允许修改昵称 */
router.patch('/account', async (req, res, next) => {
  try {
    const { nickname } = req.body || {}
    if (typeof nickname !== 'string' || !nickname.trim() || nickname.trim().length > 40) {
      return res.status(400).json({ code: 400, message: '昵称需为 1–40 个字符' })
    }
    const r = await query(
      'UPDATE accounts SET nickname = $1 WHERE id = $2 RETURNING id, username, nickname, created_at',
      [nickname.trim(), req.account.id]
    )
    res.json({ code: 0, data: r.rows[0] })
  } catch (err) { next(err) }
})

/* 账号页展示用统计 */
router.get('/account/stats', async (req, res, next) => {
  try {
    const id = req.account.id
    const [done, days, favs, wrong] = await Promise.all([
      query("SELECT count(*)::int AS n FROM progress WHERE account_id = $1 AND status = 'done'", [id]),
      query("SELECT count(DISTINCT (last_at::date))::int AS n FROM progress WHERE account_id = $1", [id]),
      query('SELECT count(*)::int AS n FROM favorites WHERE account_id = $1', [id]),
      query('SELECT count(*)::int AS n FROM wrong_book WHERE account_id = $1 AND removed_at IS NULL', [id]),
    ])
    res.json({
      code: 0,
      data: {
        doneCount: done.rows[0].n,
        studiedDays: days.rows[0].n,
        favoriteCount: favs.rows[0].n,
        wrongCount: wrong.rows[0].n,
      },
    })
  } catch (err) { next(err) }
})

export default router
