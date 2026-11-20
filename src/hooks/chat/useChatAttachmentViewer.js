/**
 * 聊天页查看附件：图片消息自动取回缩略图；点击图片预览，点击文件在 H5 下载、在小程序打开文档。
 * 附件接口需要登录凭证，统一带 Authorization 头。
 */
import { toastError } from '@/utils/feedback'
import { attachmentAuthHeader, attachmentUrl } from '@/utils/attachment-access'

const canFetch = () => typeof window !== 'undefined' && typeof window.fetch === 'function'

async function hydrateAttachmentPreview(attachment) {
  if (!attachment || attachment.kind !== 'image' || attachment.preview || !attachment.id) return
  const url = attachmentUrl(attachment)
  try {
    if (canFetch()) {
      const response = await window.fetch(url, { headers: attachmentAuthHeader() })
      if (!response.ok) return
      const blob = await response.blob()
      attachment.preview = URL.createObjectURL(blob)
      return
    }
    if (typeof uni.downloadFile !== 'function') return
    uni.downloadFile({ url, header: attachmentAuthHeader(), success: (result) => { if (result?.statusCode === 200) attachment.preview = result.tempFilePath } })
  } catch {
    // 缩略图失败不影响消息正文和文件卡片展示。
  }
}

export function hydrateAttachmentPreviews(list = []) {
  list.flatMap((message) => message?.attachments || []).forEach((attachment) => { hydrateAttachmentPreview(attachment) })
}

export async function openAttachment(attachment) {
  if (!attachment?.id) return
  if (attachment.kind === 'image') {
    await hydrateAttachmentPreview(attachment)
    if (attachment.preview && typeof uni.previewImage === 'function') {
      uni.previewImage({ urls: [attachment.preview], current: attachment.preview })
      return
    }
  }
  const url = attachmentUrl(attachment)
  if (canFetch()) {
    try {
      const response = await window.fetch(url, { headers: attachmentAuthHeader() })
      if (!response.ok) throw new Error('附件读取失败')
      const blobUrl = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = attachment.name || '附件'
      link.click()
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
    } catch {
      toastError('附件读取失败，请稍后重试')
    }
    return
  }
  if (typeof uni.downloadFile === 'function') {
    uni.downloadFile({
      url,
      header: attachmentAuthHeader(),
      success: (result) => {
        if (result?.statusCode !== 200) return uni.showToast({ title: '附件读取失败', icon: 'none' })
        if (typeof uni.openDocument === 'function') uni.openDocument({ filePath: result.tempFilePath, showMenu: true })
      },
      fail: () => uni.showToast({ title: '附件读取失败', icon: 'none' })
    })
  }
}
