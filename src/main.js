import { createSSRApp } from 'vue'
import { createPinia } from 'pinia'
import { createUnistorage } from 'pinia-plugin-unistorage'
import App from './App.vue'
// #ifdef H5
import './h5/release-enhancements.js'
// #endif

export function createApp() {
  const app = createSSRApp(App)
  const pinia = createPinia()
  // 启用 storage 持久化（stores 里 unistorage:true 才会真正持久化）
  pinia.use(createUnistorage())
  app.use(pinia)

  // 全局渲染与异步异常兜底：避免单组件错误导致企业主界面白屏或无响应。
  let lastErrorToastAt = 0
  app.config.errorHandler = (err, _instance, info) => {
    console.error('[app] unhandled Vue error:', info, err)
    const now = Date.now()
    if (now - lastErrorToastAt > 3000 && typeof uni !== 'undefined' && typeof uni.showToast === 'function') {
      lastErrorToastAt = now
      uni.showToast({ title: '页面状态已保护，请稍后重试', icon: 'none' })
    }
  }

  return { app }
}