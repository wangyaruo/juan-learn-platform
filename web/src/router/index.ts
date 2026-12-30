import { createRouter, createWebHistory } from 'vue-router'
import { useAppStore } from '../stores/app'

const routes = [
  { path: '/login', name: 'login', component: () => import('../pages/LoginPage.vue'), meta: { public: true, title: '登录' } },
  { path: '/today', name: 'today', component: () => import('../pages/TodayPage.vue'), meta: { title: '今日' } },
  { path: '/subjects', name: 'subjects', component: () => import('../pages/SubjectsPage.vue'), meta: { title: '学科目录' } },
  { path: '/read/:id', name: 'read', component: () => import('../pages/ReadPage.vue'), meta: { title: '内容详情' } },
  { path: '/practice', name: 'practice', component: () => import('../pages/PracticePage.vue'), meta: { title: '练习自测' } },
  { path: '/review', name: 'review', component: () => import('../pages/ReviewPage.vue'), meta: { title: '错题与收藏' } },
  { path: '/account', name: 'account', component: () => import('../pages/AccountPage.vue'), meta: { title: '账号信息' } },
  { path: '/', redirect: '/today' },
  { path: '/:pathMatch(.*)*', redirect: '/today' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() { return { top: 0 } },
})

router.beforeEach(async to => {
  const app = useAppStore()
  if (!app.checked) await app.bootstrap()
  document.title = `${to.meta.title || '卷学'} · 卷学`

  const isPublic = to.meta.public === true
  if (!app.account && !isPublic) return { path: '/login' }
  if (app.account && isPublic) return { path: '/today' }
  return true
})

export default router
