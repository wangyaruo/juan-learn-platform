// 学科与二级分类的权威定义，前端通过 /api/subjects 读取
export const SUBJECTS = [
  {
    key: 'finance',
    name: '财务',
    en: 'Finance',
    color: '#2f6fed',
    desc: '财务管理基础、预算预测、投融资与估值',
    categories: ['财务管理基础', '预算与预测', '投融资决策', '财务分析', '公司金融'],
  },
  {
    key: 'accounting',
    name: '会计',
    en: 'Accounting',
    color: '#0e9f6e',
    desc: '借贷记账、准则应用、税务与成本核算',
    categories: ['会计基础', '企业会计准则', '税务实务', '成本会计', '报表编制'],
  },
  {
    key: 'trade',
    name: '外贸',
    en: 'Foreign Trade',
    color: '#d97706',
    desc: '国际贸易实务、结算单证、关税合规与跨境财务',
    categories: ['国际贸易实务', '结算与支付', '单证与物流', '关税与合规', '跨境电商财务'],
  },
]

export const SUBJECT_KEYS = SUBJECTS.map(s => s.key)

export const TYPES = [
  { key: 'concept', name: '概念' },
  { key: 'formula', name: '公式' },
  { key: 'case', name: '案例' },
  { key: 'term', name: '术语' },
]
