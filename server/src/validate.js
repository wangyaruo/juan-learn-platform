// 统一的请求参数校验：所有路由的入参先过 zod，再进业务
import { z } from 'zod'

export const credentialsSchema = z.object({
  username: z.string().trim().min(1, '账号不能为空').max(100, '账号过长'),
  password: z.string().min(1, '密码不能为空').max(100, '密码过长'),
  nickname: z.string().trim().max(40, '昵称不能超过 40 个字符').optional(),
})

export const loginSchema = credentialsSchema.pick({ username: true, password: true })

export const progressSchema = z.object({
  contentId: z.string().min(1),
  status: z.enum(['reading', 'done']),
  seconds: z.number().finite().min(0).max(86400).optional(),
})

export const attemptSchema = z.object({
  questionId: z.string().min(1),
  chosen: z.string().min(1).max(8),
})

export const noteSchema = z.object({
  text: z.string().max(20000, '笔记过长，请控制在 20000 字以内'),
})

export const nicknameSchema = z.object({
  nickname: z.string().trim().min(1, '昵称不能为空').max(40, '昵称不能超过 40 个字符'),
})

export const passwordSchema = z.object({
  currentPassword: z.string().min(1, '请输入当前密码'),
  newPassword: z.string().min(8, '新密码至少 8 位').max(100, '新密码过长'),
})

export const contentQuerySchema = z.object({
  subject: z.string().optional(),
  category: z.string().optional(),
  type: z.string().optional(),
  difficulty: z.coerce.number().int().min(1).max(3).optional(),
  tag: z.string().optional(),
  q: z.string().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
})

export const practiceQuerySchema = z.object({
  subject: z.string().optional(),
  category: z.string().optional(),
  difficulty: z.coerce.number().int().min(1).max(3).optional(),
  count: z.coerce.number().int().min(1).max(20).default(5),
})

/* 统一校验中间件：失败返回 400 与首条错误信息 */
export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const input = source === 'query' ? req.query : req.body
    const result = schema.safeParse(input)
    if (!result.success) {
      const first = result.error.issues[0]
      return res.status(400).json({ code: 400, message: first?.message || '参数不合法', field: first?.path?.join('.') })
    }
    if (source === 'query') req.validatedQuery = result.data
    else req.validatedBody = result.data
    next()
  }
}
