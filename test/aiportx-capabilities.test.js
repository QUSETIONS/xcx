import { describe, it, expect } from 'vitest'
import { mergeAgentCapabilities } from '../src/data/agent-capabilities.js'

describe('服务端新增 HY 模型在原有前端菜单中显示', () => {
  it('保留旧默认与Kimi占位，追加HY3可用项和HY4受控占位', () => {
    const capabilities = mergeAgentCapabilities({ default_model: 'glm-5', models: [
      { id: 'glm-5', available: true },
      { id: 'hy3', label: 'HY3', provider: 'AIportX', available: true, reasoning: [{ id: 'none', label: '自动思考' }] },
      { id: 'hy4-preview', label: 'HY4 Preview', available: false, status_label: '稳定性验证中' }
    ] })
    expect(capabilities.default_model).toBe('glm-5')
    expect(capabilities.models.find(x => x.id === 'hy3').available).toBe(true)
    expect(capabilities.models.find(x => x.id === 'hy4-preview').status_label).toBe('稳定性验证中')
    expect(capabilities.models.find(x => x.id === 'kimi-k3').available).toBe(false)
    expect(new Set(capabilities.models.map(x => x.id)).size).toBe(capabilities.models.length)
  })
})
