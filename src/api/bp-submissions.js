import { baseURL } from '@/config/env'
import http from '@/utils/request'
import { getStoredSession } from '@/utils/session'

export const MAX_BP_BYTES = 15 * 1024 * 1024
export const BP_EXTENSIONS = ['pdf', 'ppt', 'pptx']
const path = '/resource/bp'

export function validateBpFile(file) {
  if (!file?.path || !/\.(pdf|ppt|pptx)$/i.test(String(file?.name || ''))) {
    return '请选择 PDF、PPT 或 PPTX 文件'
  }
  if (file.size === 0 || file.size > MAX_BP_BYTES) return '请选择非空且不超过 15MB 的文件'
  return ''
}

export function chooseBpFile() {
  return new Promise((resolve, reject) => {
    const callbacks = {
      count: 1,
      success(result) {
        const file = result?.tempFiles?.[0]
        if (!file) return resolve(null)
        resolve({ path: file.path || file.tempFilePath, name: file.name || file.file?.name, size: file.size })
      },
      fail(error) {
        if (/cancel/i.test(error?.errMsg || '')) resolve(null)
        else reject(new Error('文件选择失败，请重试'))
      }
    }
    // #ifdef MP-WEIXIN
    if (typeof wx !== 'undefined' && typeof wx.chooseMessageFile === 'function') {
      wx.chooseMessageFile({ ...callbacks, type: 'file', extension: BP_EXTENSIONS })
      return
    }
    // #endif
    if (typeof uni.chooseFile === 'function') {
      uni.chooseFile({ ...callbacks, type: 'all', extension: BP_EXTENSIONS.map(ext => '.' + ext) })
      return
    }
    reject(new Error('请在浏览器或微信小程序中选择文件'))
  })
}

export const bpSubmissions = {
  upload(file) { return http.upload('/attachments/upload', file.path, { kind: 'file' }, { timeout: 70000 }) },
  submit(title, attachmentId) { return http.post(path + '/submit', { title, attachment_id: attachmentId }, { retry: 0 }) },
  mine(page = 1) { return http.get(path + '/mine', { page }) },
  review(page = 1) { return http.get(path + '/review', { page }) },
  async open(item) {
    const url = baseURL + path + '/' + encodeURIComponent(item.id) + '/file'
    const token = getStoredSession()?.token
    if (!token) throw new Error('请重新登录后查看文件')
    const header = { Authorization: 'Bearer ' + token }
    // #ifdef H5
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const response = await window.fetch(url, { headers: header, cache: 'no-store' })
      if (!response.ok) throw new Error('文件读取失败')
      const objectUrl = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = item.file_name || 'BP 文件'
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(objectUrl), 5000)
      return
    }
    // #endif
    const filePath = await new Promise((resolve, reject) => uni.downloadFile({
      url, header,
      success: r => r.statusCode === 200 ? resolve(r.tempFilePath) : reject(new Error('文件读取失败')),
      fail: () => reject(new Error('文件下载失败'))
    }))
    const fileType = String(item.file_name || '').toLowerCase().split('.').pop()
    await new Promise((resolve, reject) => uni.openDocument({
      filePath, fileType, showMenu: true, success: resolve, fail: () => reject(new Error('文件打开失败'))
    }))
  }
}
