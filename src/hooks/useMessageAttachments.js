/**
 * 聊天类输入框的附件（每条消息最多 3 个）：选择后立即上传，上传中禁止发送。
 * 依次尝试 chooseImage / chooseFile / chooseMessageFile，兼容 H5 与各小程序端。
 * AI 助手和私聊/客服页共用；各页的提示文案和文件名解析通过参数区分。
 *
 * @param {{
 *   sending: import('vue').Ref<boolean>,
 *   limitMessage: string,              达到上限时的提示
 *   fileNameFromPath: (path: string) => string,
 *   logPrefix?: string                 有值时把失败原因写到 console.warn（例如 '[agent]'）
 * }} options
 */
import { ref } from 'vue'
import { bridge } from '@/api/bridge'
import { toastError } from '@/utils/feedback'

const MAX_ATTACHMENTS = 3

export function useMessageAttachments({ sending, limitMessage, fileNameFromPath, logPrefix = '' }) {
  const attachments = ref([])
  const attachmentBusy = ref(false)
  const warn = (message, error) => { if (logPrefix) console.warn(`${logPrefix} ${message}`, error) }

  function removeAttachment(attachment) {
    attachments.value = attachments.value.filter((item) => item !== attachment && item.id !== attachment?.id)
  }

  async function uploadFiles(kind, remaining, files = [], paths = []) {
    const list = Array.isArray(files) && files.length
      ? files.slice(0, remaining).map((file, index) => ({ path: file.path || file.tempFilePath || paths[index], name: file.name, size: file.size, type: file.type || file.mimeType }))
      : paths.slice(0, remaining).map((path) => ({ path, name: fileNameFromPath(path) }))
    const valid = list.filter((file) => file.path)
    if (!valid.length) return
    attachmentBusy.value = true
    try {
      for (const file of valid) {
        const uploaded = await bridge.attachments.upload(file.path, {
          kind,
          name: file.name || fileNameFromPath(file.path),
          mime_type: file.type || (kind === 'image' ? 'image/*' : 'application/octet-stream'),
          size: file.size || 0
        })
        attachments.value.push({ ...uploaded, name: uploaded.name || file.name || fileNameFromPath(file.path), kind, preview: kind === 'image' ? file.path : '' })
      }
      uni.showToast({ title: `已添加 ${valid.length} 个附件`, icon: 'none' })
    } catch (error) {
      warn('attachment upload failed:', error)
      toastError(error?.message || '附件上传失败')
    } finally {
      attachmentBusy.value = false
    }
  }

  async function chooseAttachment(kind = 'file') {
    if (attachmentBusy.value || sending.value) return
    const remaining = Math.max(0, MAX_ATTACHMENTS - attachments.value.length)
    if (!remaining) {
      uni.showToast({ title: limitMessage, icon: 'none' })
      return
    }
    const success = (result = {}) => uploadFiles(kind, remaining, result.tempFiles || [], result.tempFilePaths || [])
    try {
      if (kind === 'image' && typeof uni.chooseImage === 'function') {
        uni.chooseImage({ count: remaining, sizeType: ['original', 'compressed'], sourceType: ['album', 'camera'], success })
        return
      }
      if (typeof uni.chooseFile === 'function') {
        uni.chooseFile({ count: remaining, type: 'all', success })
        return
      }
      if (typeof uni.chooseMessageFile === 'function') {
        uni.chooseMessageFile({ count: remaining, type: 'all', success })
        return
      }
      uni.showToast({ title: '当前端暂不支持文件选择', icon: 'none' })
    } catch (error) {
      warn('choose attachment failed:', error)
      toastError('打开文件选择器失败')
    }
  }

  return { attachments, attachmentBusy, removeAttachment, chooseAttachment }
}
