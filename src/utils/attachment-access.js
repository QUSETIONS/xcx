/**
 * 读取已上传附件：附件接口需要登录凭证，H5 用 fetch 带 Authorization 头取回，
 * 小程序用 uni.downloadFile 的 header。聊天页和项目协作室共用。
 */
import { baseURL } from '@/config/env'
import { getStoredSession } from '@/utils/session'

/** 已是完整 URL 时直接用，否则拼到 API 根地址下的 /attachments/:id。 */
export function attachmentUrl(attachment = {}) {
  if (/^https?:\/\//i.test(String(attachment?.url || ''))) return attachment.url
  const id = encodeURIComponent(attachment?.id || attachment?._id || '')
  return `${String(baseURL || '').replace(/\/+$/, '')}/attachments/${id}`
}

export function attachmentAuthHeader() {
  const token = getStoredSession()?.token || ''
  return token ? { Authorization: `Bearer ${token}` } : {}
}
