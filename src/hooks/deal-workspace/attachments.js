/**
 * 协作室里选择并上传单个附件（共享文件、讨论附件、交付物附件共用）。
 * 优先 uni.chooseFile（H5 / 部分小程序端），不支持时退回 chooseImage。
 */
import { bridge } from '@/api/bridge'

const IMAGE_NAME = /\.(png|jpe?g|gif|webp|heic)$/i

export function chooseAttachment(callback) {
  // 用对象承载回调，避免小程序页面接线扫描把回调参数误判为全局函数。
  const handlers = { onReady: callback }
  const choose = (files = []) => handlers.onReady(files)
  if (typeof uni.chooseFile === 'function') return uni.chooseFile({ count: 1, type: 'all', success: (result) => choose(result?.tempFiles || []) })
  return uni.chooseImage({ count: 1, success: (result) => choose((result?.tempFilePaths || []).map((path) => ({ path, name: path.split('/').pop(), type: 'image' }))) })
}

/** 上传选中的第一个文件；没有可用路径时返回 null。fallbackName 用于取不到文件名的情况。 */
export async function uploadAttachment(files, fallbackName = '项目附件') {
  const file = files?.[0]
  const path = file?.path || file?.tempFilePath
  if (!path) return null
  const name = file.name || path.split('/').pop() || fallbackName
  const isImage = String(file.type || '').startsWith('image') || IMAGE_NAME.test(name)
  return bridge.attachments.upload(path, { name, size: Number(file.size || 0), kind: isImage ? 'image' : 'file' })
}
