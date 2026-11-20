/**
 * 聊天页的消息工具：乐观消息、头像文字、URL 参数解码。纯函数，单独测试。
 */

const randomSuffix = (length) => Math.random().toString(36).slice(2, 2 + length)
const pad2 = (number) => String(number).padStart(2, '0')

/**
 * 发送前先插入列表的本地消息（pending）。client_message_id 用于服务端去重：
 * 重试失败消息时传入原来的编号，避免对方收到两条。
 */
export function createOptimisticMessage(text, outgoingAttachments, clientMessageId = '') {
  const now = new Date()
  return {
    id: `local_${Date.now()}_${randomSuffix(5)}`,
    client_message_id: clientMessageId || `message_${Date.now()}_${randomSuffix(8)}`,
    from: 'user',
    is_mine: true,
    content: text,
    attachments: outgoingAttachments.map((item) => ({ ...item })),
    time: `${pad2(now.getHours())}:${pad2(now.getMinutes())}`,
    pending: true
  }
}

/** 名字去掉空白后取前两个字（按字符，兼容 emoji）；为空时用 fallback。 */
export function shortName(value, fallback) {
  const name = String(value || fallback).replace(/\s+/g, '').trim()
  return Array.from(name).slice(0, 2).join('') || fallback
}

/** 分享链接里的参数可能被编码了两次，最多解两层；解码失败保留当前结果。 */
export function decodeQueryValue(value) {
  let decoded = String(value || '')
  for (let i = 0; i < 2 && /%[0-9a-f]{2}/i.test(decoded); i += 1) {
    try {
      const next = decodeURIComponent(decoded)
      if (next === decoded) break
      decoded = next
    } catch {
      break
    }
  }
  return decoded
}

/** 上传前从临时路径取文件名（兼容 / 和 \ 分隔）。 */
export function chatFileNameFromPath(path) {
  return String(path || '').split(/[\\/]/).pop() || '附件'
}
