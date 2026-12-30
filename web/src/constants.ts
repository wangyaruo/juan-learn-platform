export const SUBJECT_META: Record<string, { name: string; en: string; color: string }> = {
  finance: { name: '财务', en: 'Finance', color: '#2f6fed' },
  accounting: { name: '会计', en: 'Accounting', color: '#0e9f6e' },
  trade: { name: '外贸', en: 'Foreign Trade', color: '#d97706' },
}

export const TYPE_NAME: Record<string, string> = {
  concept: '概念', formula: '公式', case: '案例', term: '术语',
}

export const DIFF_NAME: Record<number, string> = { 1: '入门', 2: '进阶', 3: '挑战' }
