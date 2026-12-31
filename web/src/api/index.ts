import { http } from './http'

export interface Account {
  id: number
  username: string
  nickname: string
  createdAt: string
}

export interface SubjectInfo {
  key: string
  name: string
  en: string
  color: string
  desc: string
  count: number
  categories: { name: string; count: number }[]
}

export interface ContentItem {
  id: string
  subject: string
  category: string
  title: string
  type: string
  difficulty: number
  minutes: number
  summary: string
  tags: string[]
}

export interface ContentDetail extends ContentItem {
  source: string
  body: string
}

export interface Question {
  id: string
  content_id?: string | null
  subject: string
  category: string
  difficulty: number
  stem: string
  options: string[]
  in_wrong?: number
  fresh?: number
}

export interface AttemptResult {
  questionId: string
  isCorrect: boolean
  answer: string
  explanation: string
  wrongAction: 'none' | 'added' | 'stayed' | 'kept' | 'removed'
}

export const api = {
  /* 账号 */
  authStatus: () => http.get<{ initialized: boolean }>('/auth/status'),
  initAccount: (body: { username: string; password: string; nickname?: string }) =>
    http.post<Account>('/auth/init', body),
  login: (body: { username: string; password: string }) =>
    http.post<Account>('/auth/login', body),
  logout: () => http.post<{ ok: boolean }>('/auth/logout'),
  me: () => http.get<Account>('/me'),
  patchAccount: (body: { nickname: string }) => http.patch<Account>('/account', body),
  changePassword: (body: { currentPassword: string; newPassword: string }) => http.patch<{ ok: boolean }>('/account/password', body),
  accountStats: () =>
    http.get<{ doneCount: number; studiedDays: number; favoriteCount: number; wrongCount: number }>(
      '/account/stats'
    ),

  /* 内容 */
  subjects: () =>
    http.get<{ subjects: SubjectInfo[]; types: { key: string; name: string }[] }>('/subjects'),
  contents: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== null) qs.set(k, String(v))
    })
    return http.get<{ total: number; page: number; pageSize: number; items: ContentItem[] }>(
      `/contents?${qs.toString()}`
    )
  },
  tags: () => http.get<{ tag: string; n: number }[]>('/tags'),
  content: (id: string) => http.get<ContentDetail>(`/contents/${id}`),
  contentQuestions: (id: string) => http.get<Question[]>(`/contents/${id}/questions`),

  /* 学习 */
  reportProgress: (body: { contentId: string; status: 'reading' | 'done'; seconds?: number }) =>
    http.post('/progress', body),
  today: () =>
    http.get<{
      tasks: ContentItem[]
      wrongTask: { question_id: string; stem: string; subject: string } | null
      week: { day: string; count: number }[]
      resume: { id: string; title: string; subject: string; seconds: number; status: string } | null
      recentNotes: { content_id: string; text: string; updated_at: string; title: string }[]
    }>('/today'),
  stats: () =>
    http.get<{
      subjects: { subject: string; total: number; done: number; rate: number }[]
      todayDone: number
      dailyGoal: number
      streak: number
    }>('/stats'),

  /* 练习 */
  practice: (params: { subject?: string; category?: string; difficulty?: number; count?: number }) => {
    const qs = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== null) qs.set(k, String(v))
    })
    return http.get<{ items: Question[] }>(`/practice?${qs.toString()}`)
  },
  submitAttempt: (body: { questionId: string; chosen: string }) =>
    http.post<AttemptResult>('/attempts', body),

  /* 错题 / 收藏 / 笔记 */
  wrongList: () =>
    http.get<(Question & { answer: string; explanation: string; wrong_count: number; correct_streak: number })[]>('/wrong'),
  removeWrong: (questionId: string) => http.del(`/wrong/${questionId}`),
  favorites: () =>
    http.get<(ContentItem & { favorited_at: string })[]>('/favorites'),
  addFavorite: (contentId: string) => http.post(`/favorites/${contentId}`),
  removeFavorite: (contentId: string) => http.del(`/favorites/${contentId}`),
  getNote: (contentId: string) => http.get<{ text: string; updated_at: string | null }>(`/notes/${contentId}`),
  saveNote: (contentId: string, text: string) =>
    http.put<{ text: string; updated_at: string }>(`/notes/${contentId}`, { text }),
  noteList: () =>
    http.get<{ content_id: string; text: string; updated_at: string; title: string; subject: string; category: string }[]>('/notes'),
}
