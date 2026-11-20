/**
 * AI 助手页：本轮消息的附件，基于共用的 useMessageAttachments。
 */
import { useMessageAttachments } from '@/hooks/useMessageAttachments'

export function fileNameFromPath(path) {
  try {
    const value = decodeURIComponent(String(path || '').split('?')[0])
    return value.split('/').pop() || '未命名附件'
  } catch {
    return '未命名附件'
  }
}

export function useAgentAttachments({ sending }) {
  return useMessageAttachments({ sending, limitMessage: '本轮最多上传 3 个附件', fileNameFromPath, logPrefix: '[agent]' })
}
