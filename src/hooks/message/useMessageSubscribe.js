import { ref } from 'vue'
import { bridge } from '@/api/bridge'

/**
 * 微信小程序订阅消息模板拉取与授权上报。
 */
export function useMessageSubscribe() {
  const subscribeTemplateIds = ref([])

  async function loadSubscribeTemplates() {
    try {
      const config = await bridge.config.public()
      subscribeTemplateIds.value = Object.entries(config?.wechat_subscribe_templates || {})
        .map(([purpose, templateId]) => ({ purpose, template_id: String(templateId || '').trim() }))
        .filter((item) => item.template_id)
    } catch {
      subscribeTemplateIds.value = []
    }
  }

  function enableSubscribe() {
    if (typeof uni.requestSubscribeMessage !== 'function') {
      uni.showToast({ title: '请在微信小程序中开启提醒', icon: 'none' })
      return
    }
    const templateIds = subscribeTemplateIds.value.map((item) => item.template_id)
    uni.requestSubscribeMessage({
      tmplIds: templateIds,
      success: async (result = {}) => {
        const subscriptions = subscribeTemplateIds.value.map((item) => ({
          ...item,
          status: result[item.template_id] || 'reject'
        }))
        try {
          const saved = await bridge.notify.subscriptions(subscriptions)
          uni.showToast({ title: saved?.saved ? '提醒已开启' : '没有新增提醒', icon: 'none' })
        } catch (error) {
          uni.showToast({ title: error?.message || '提醒设置失败', icon: 'none' })
        }
      },
      fail: () => uni.showToast({ title: '未完成提醒授权', icon: 'none' })
    })
  }

  return { subscribeTemplateIds, loadSubscribeTemplates, enableSubscribe }
}
