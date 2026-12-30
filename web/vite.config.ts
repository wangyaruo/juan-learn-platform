import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// base 走相对路径：独立端口访问或 /learn/ 子路径均可工作
export default defineConfig({
  base: './',
  plugins: [vue()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8300',
        changeOrigin: true,
      },
    },
  },
})
