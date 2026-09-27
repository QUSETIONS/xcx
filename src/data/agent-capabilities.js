export const FALLBACK_AGENT_CAPABILITIES = Object.freeze({
  default_model: 'glm-5',
  models: [
    { id: 'glm-5', label: 'GLM-5', provider: '智谱', available: true, reasoning: [{ id: 'none', label: '快速' }, { id: 'high', label: '深度' }] },
    { id: 'deepseek-v4-flash', label: 'DeepSeek V4 Flash', provider: 'DeepSeek', available: false, status_label: '待配置', reasoning: [{ id: 'none', label: '快速' }, { id: 'low', label: '标准' }, { id: 'high', label: '深度' }] },
    {
      id: 'kimi-k3',
      label: 'Kimi K3',
      provider: '月之暗面',
      available: false,
      status_label: '即将接入',
      unavailable_message: 'Kimi K3 接口接入后即可使用',
      reasoning: [{ id: 'none', label: '快速' }, { id: 'high', label: '深度' }]
    }
  ],
  attachments: {
    max_files: 3,
    max_size_mb: 15,
    accepted: ['图片', 'PDF', 'Word', 'Excel', 'PPT', 'TXT', 'CSV', 'ZIP'],
    readable: ['TXT', 'CSV'],
    note: 'TXT 和 CSV 会读取正文；其他格式先作为附件留存。'
  }
})

export function mergeAgentCapabilities(remote = {}) {
  const remoteModels = Array.isArray(remote.models) ? remote.models : []
  const remoteById = new Map(remoteModels.map((model) => [model.id, model]))
  const fallbackIds = new Set(FALLBACK_AGENT_CAPABILITIES.models.map((model) => model.id))
  const models = FALLBACK_AGENT_CAPABILITIES.models
    .map((fallback) => ({ ...fallback, ...(remoteById.get(fallback.id) || {}) }))
    .concat(remoteModels.filter((model) => !fallbackIds.has(model.id)))

  return {
    ...FALLBACK_AGENT_CAPABILITIES,
    ...remote,
    models,
    attachments: { ...FALLBACK_AGENT_CAPABILITIES.attachments, ...(remote.attachments || {}) }
  }
}
