import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import './styles/tokens.css'
import './styles/app.css'

// 脚本可用标记：入场动效的隐藏态只在此类存在时生效，静态渲染默认可见
document.documentElement.classList.add('js')
const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')
