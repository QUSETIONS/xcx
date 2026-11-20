/**
 * 聊天页的流式回复占位：接口逐段推送 delta，经 32ms 缓冲合并后写进一条 streaming 消息；
 * 最终结果到达时先 flush 再由调用方替换，失败时整条移除。页面卸载时停止缓冲计时器。
 */
import { onUnmounted, ref } from 'vue'
import { createStreamBuffer } from '@/utils/stream-buffer'

export function useStreamingReply({ messages, scrollToBottom }) {
  const streamingReply = ref(null)
  let buffer = null

  function applyStreamingDelta(delta) {
    const text = String(delta || '')
    if (!text) return
    if (!streamingReply.value) {
      streamingReply.value = {
        id: `stream_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        from: 'service',
        is_mine: false,
        content: '',
        attachments: [],
        streaming: true
      }
    }
    streamingReply.value = { ...streamingReply.value, content: `${streamingReply.value.content || ''}${text}`, streaming: true }
    const current = streamingReply.value
    messages.value = [...messages.value.filter((item) => item.id !== current.id), current]
    scrollToBottom()
  }

  function appendStreamingReply(delta) {
    if (!buffer) buffer = createStreamBuffer({ delay: 32, onFlush: applyStreamingDelta })
    buffer.push(delta)
  }

  function flushStreamingReply() {
    buffer?.flush()
  }

  function removeStreamingReply() {
    buffer?.clear()
    const id = streamingReply.value?.id
    if (id) messages.value = messages.value.filter((item) => item.id !== id)
    streamingReply.value = null
  }

  onUnmounted(() => {
    buffer?.stop()
  })

  return { streamingReply, appendStreamingReply, flushStreamingReply, removeStreamingReply }
}
