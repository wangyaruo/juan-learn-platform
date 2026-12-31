import { Router } from 'express'
import { query } from '../db.js'
import { validate, nicknameSchema, passwordSchema } from '../validate.js'
import { hashPassword, verifyPassword, readSessionToken, tokenHash } from '../auth.js'

const router = Router()

/* 当前账号信息 */
router.get('/me', (req, res) => {
  res.json({ code: 0, data: req.account })
})

/* 仅允许修改昵称 */
router.patch('/account', validate(nicknameSchema), async (req, res, next) => {
  try {
    const { nickname } = req.validatedBody
    const r = await query(
      'UPDATE accounts SET nickname = $1 WHERE id = $2 RETURNING id, username, nickname, created_at',
      [nickname, req.account.id]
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

/* 修改密码：需验证当前密码 */
router.patch('/account/password', validate(passwordSchema), async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.validatedBody
    const r = await query('SELECT password_hash FROM accounts WHERE id = $1', [req.account.id])
    if (r.rowCount === 0 || !verifyPassword(currentPassword, r.rows[0].password_hash)) {
      return res.status(400).json({ code: 400, message: '当前密码不正确' })
    }
    await query('UPDATE accounts SET password_hash = $1 WHERE id = $2', [hashPassword(newPassword), req.account.id])
    // 改密后使其他会话失效，只保留当前会话
    await query('DELETE FROM sessions WHERE account_id = $1 AND token_hash <> $2', [req.account.id, tokenHash(readSessionToken(req) || '')])
    res.json({ code: 0, data: { ok: true } })
  } catch (err) { next(err) }
})
