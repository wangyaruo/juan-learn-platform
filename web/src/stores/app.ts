import { defineStore } from 'pinia'
import { api, type Account } from '../api'
import { ApiError } from '../api/http'

/* ---------------- Toast Stack ---------------- */
export interface ToastItem {
  id: number
  text: string
  kind: 'info' | 'ok' | 'err'
}
let toastSeq = 0

export const useAppStore = defineStore('app', {
  state: () => ({
    account: null as Account | null,
    needInit: false,
    checked: false, // 是否已完成 /auth/me 检查
    toasts: [] as ToastItem[],
    searchKeyword: '',
    favoriteIds: [] as string[],
  }),
  actions: {
    async bootstrap() {
      try {
        this.account = await api.me()
        await this.loadFavorites()
      } catch (e) {
        if (!(e instanceof ApiError) || e.status !== 401) console.error(e)
        this.account = null
      } finally {
        this.checked = true
      }
      if (!this.account) {
        try {
          const s = await api.authStatus()
          this.needInit = !s.initialized
        } catch { this.needInit = false }
      }
    },
    async login(username: string, password: string) {
      this.account = await api.login({ username, password })
      await this.loadFavorites()
    },
    async initAccount(username: string, password: string, nickname?: string) {
      this.account = await api.initAccount({ username, password, nickname })
      this.needInit = false
    },
    async logout() {
      try { await api.logout() } catch { /* 忽略 */ }
      this.account = null
      this.favoriteIds = []
    },
    async loadFavorites() {
      try {
        const rows = await api.favorites()
        this.favoriteIds = rows.map(r => r.id)
      } catch { this.favoriteIds = [] }
    },
    isFavorite(id: string) {
      return this.favoriteIds.includes(id)
    },
    setFavorite(id: string, on: boolean) {
      if (on && !this.favoriteIds.includes(id)) this.favoriteIds.push(id)
      if (!on) this.favoriteIds = this.favoriteIds.filter(x => x !== id)
    },
    toast(text: string, kind: ToastItem['kind'] = 'info') {
      const id = ++toastSeq
      this.toasts.push({ id, text, kind })
      if (this.toasts.length > 3) this.toasts.splice(0, this.toasts.length - 3)
      window.setTimeout(() => this.dismissToast(id), 2600)
    },
    dismissToast(id: number) {
      this.toasts = this.toasts.filter(t => t.id !== id)
    },
  },
})
