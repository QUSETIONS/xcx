import { shallowRef } from 'vue'
import { bridge } from '@/api/bridge'
import { LEGAL_DOCUMENTS, LEGAL_DOCUMENT_VERSION } from '@/config/legal'

// 注册页的授权版本与阅读页正文共享同一来源，避免已勾选却提交了旧版本。
export const legalBundle = shallowRef({ version: LEGAL_DOCUMENT_VERSION, documents: LEGAL_DOCUMENTS })
let pending
export function refreshLegalBundle() {
  if (pending) return pending
  pending = Promise.resolve().then(() => bridge.config.legal()).then(bundle => {
    if (!bundle?.version || !['agreement', 'privacy'].every(type => {
      const document = bundle.documents?.[type]
      return document?.version === bundle.version && document.title && Array.isArray(document.sections) && document.sections.length > 0
        && document.sections.every(section => typeof section.title === 'string' && typeof section.body === 'string')
    })) throw new Error('协议内容暂时无法读取')
    legalBundle.value = bundle
    return bundle
  }).finally(() => { pending = null })
  return pending
}
