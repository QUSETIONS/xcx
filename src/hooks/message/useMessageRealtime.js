import { bridge } from '@/api/bridge'

/**
 * 消息收件箱的长轮询实时通道（带 generation 代际隔离，切页或重连后旧请求自动作废）。
 */
export function useMessageRealtime({ messages, unreadCount }) {
  let realtimeActive = false
  let realtimeRequestActive = false
  let realtimeTimer = null
  let realtimeGeneration = 0
  let notifyCursor = ''

  function setCursor(cursor) {
    notifyCursor = cursor || ''
  }

  function stopRealtime() {
    realtimeActive = false
    realtimeRequestActive = false
    realtimeGeneration += 1
    if (realtimeTimer) clearTimeout(realtimeTimer)
    realtimeTimer = null
  }

  async function pollRealtime(generation = realtimeGeneration) {
    if (!realtimeActive || generation !== realtimeGeneration || realtimeRequestActive) return
    realtimeRequestActive = true
    let nextDelay = 600
    try {
      const result = await bridge.notify.poll(notifyCursor, 20)
      if (!realtimeActive || generation !== realtimeGeneration) return
      const incoming = Array.isArray(result?.list) ? result.list : []
      if (incoming.length) {
        const known = new Set(messages.value.map((item) => item._id || item.id))
        messages.value = [...incoming.filter((item) => !known.has(item._id || item.id)), ...messages.value]
          .sort((left, right) => String(right.created_at || '').localeCompare(String(left.created_at || '')))
        notifyCursor = result.cursor || incoming[incoming.length - 1]?.cursor || incoming[incoming.length - 1]?.created_at || notifyCursor
        nextDelay = 100
      } else if (result?.cursor) {
        notifyCursor = result.cursor
      }
      if (result?.unread !== undefined) unreadCount.value = Number(result.unread) || 0
    } catch {
      // 页面主列表仍可用；实时通道短暂失败时稍后自动重连。
      nextDelay = 3000
    } finally {
      // 只处理当前这一轮轮询；页面切走或重连后旧轮次直接作废（不在 finally 里 return，避免吞掉异常）。
      if (generation === realtimeGeneration) {
        realtimeRequestActive = false
        if (realtimeActive) realtimeTimer = setTimeout(() => pollRealtime(generation), nextDelay)
      }
    }
  }

  function startRealtime() {
    stopRealtime()
    realtimeActive = true
    const generation = realtimeGeneration
    pollRealtime(generation)
  }

  return { setCursor, startRealtime, stopRealtime }
}
