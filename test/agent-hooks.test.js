import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive, ref } from 'vue'

const api = vi.hoisted(() => ({
  chatStream: vi.fn(),
  capabilities: vi.fn(),
  history: vi.fn(),
  feedback: vi.fn(),
  telemetry: vi.fn(),
  invite: vi.fn(),
  sendFriendRequest: vi.fn()
}))
vi.mock('@/api/bridge', () => ({
  bridge: {
    agent: { chatStream: api.chatStream, capabilities: api.capabilities, history: api.history, feedback: api.feedback, telemetry: api.telemetry },
    proposal: { invite: api.invite },
    network: { sendFriendRequest: api.sendFriendRequest }
  }
}))
const session = vi.hoisted(() => ({ hasToken: true }))
vi.mock('@/utils/session', () => ({
  hasStoredAccessToken: () => session.hasToken,
  scopedStorageKey: (key, userId) => `${key}:${userId || 'guest'}`
}))

const { useAgentMode } = await import('@/hooks/agent/useAgentMode')
const { useAgentRuntime } = await import('@/hooks/agent/useAgentRuntime')
const { useAgentConversation } = await import('@/hooks/agent/useAgentConversation')
const { useAgentMatches } = await import('@/hooks/agent/useAgentMatches')
const { fileNameFromPath } = await import('@/hooks/agent/useAgentAttachments')

function setup({ role = '' } = {}) {
  const userStore = reactive({ userId: 'u1', isLoggedIn: true, userInfo: { workflow_role: role } })
  const sending = ref(false)
  const mode = useAgentMode(userStore)
  const runtime = useAgentRuntime({ userStore, sending })
  const attachmentState = { attachments: ref([]), attachmentBusy: ref(false) }
  const memoryPanel = ref({ refresh: vi.fn() })
  const conversation = useAgentConversation({ userStore, mode, runtime, attachmentState, sending, scrollToBottom: vi.fn(), memoryPanel })
  return { userStore, sending, mode, runtime, conversation, memoryPanel }
}

const assistantMessages = (conversation) => conversation.messages.value.filter((message) => message.role === 'assistant' && !message.intro)

beforeEach(() => {
  vi.clearAllMocks()
  session.hasToken = true
  // 失败路径会按设计打印 console.warn，这里静音以保持测试输出干净。
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  uni.clearStorageSync()
  api.telemetry.mockResolvedValue({})
})

describe('AI 助手：模式', () => {
  it('服务方看匹配需求，需求方看匹配团队', () => {
    const result = { matches: { demands: [1, 2], teams: [1] } }
    expect(setup({ role: 'service_provider' }).mode.resultActionTitle(result)).toBe('已找到 2 个可继续了解的项目')
    expect(setup().mode.resultActionTitle(result)).toBe('已找到 1 个可继续了解的合作方')
    expect(setup().mode.fallbackReply({ missing: ['预算', '地区', '时间'] })).toContain('再补充预算、地区')
  })
})

describe('AI 助手：模型选择', () => {
  it('保存的模型不可用时回到默认模型，思考强度取新模型的第一项', async () => {
    const { runtime } = setup()
    uni.setStorageSync('u1', { model_id: 'missing-model', reasoning_effort: 'deep' })
    api.capabilities.mockResolvedValue({
      default_model: 'm1',
      models: [{ id: 'm1', label: 'M1', available: true, reasoning: [{ id: 'fast', label: '快速' }] }]
    })
    await runtime.loadAgentCapabilities()
    expect(runtime.selectedModelId.value).toBe('m1')
    expect(runtime.selectedReasoning.value).toBe('fast')
  })

  it('回复进行中不能打开模型菜单', () => {
    const { runtime, sending } = setup()
    sending.value = true
    runtime.toggleRuntimeMenu()
    expect(runtime.runtimeMenuOpen.value).toBe(false)
  })
})

describe('AI 助手：对话', () => {
  it('流式回复写入占位消息，结果到达后落正式结果并恢复可发送', async () => {
    const { conversation, sending, memoryPanel } = setup()
    await conversation.loadConversation()
    api.chatStream.mockImplementation(async (payload, handlers) => {
      expect(payload.client_message_id).toMatch(/^agent_req_/)
      handlers.onStatus('thinking')
      handlers.onDelta('你好，')
      handlers.onDelta('已整理。')
      return { reply: '你好，已整理。', recommendation_ready: true, session_id: 'server-session' }
    })
    conversation.inputText.value = '上海找研发团队'
    await conversation.send()
    const [reply] = assistantMessages(conversation)
    expect(reply).toMatchObject({ content: '你好，已整理。', streaming: false, error: false })
    expect(reply.result.recommendation_ready).toBe(true)
    expect(conversation.inputText.value).toBe('')
    expect(sending.value).toBe(false)
    expect(memoryPanel.value.refresh).toHaveBeenCalled()
  })

  it('失败后保留原文；重试复用同一个 client_message_id', async () => {
    const { conversation } = setup()
    await conversation.loadConversation()
    api.chatStream.mockRejectedValueOnce(Object.assign(new Error('timeout'), { code: 'TIMEOUT' }))
    conversation.inputText.value = '预算 5 万'
    await conversation.send()
    const failed = assistantMessages(conversation)[0]
    expect(failed.error).toBe(true)
    expect(conversation.aiState.value).toBe('error')
    expect(conversation.aiActions.value[0].id).toBe('retry')
    const firstId = api.chatStream.mock.calls[0][0].client_message_id

    api.chatStream.mockResolvedValueOnce({ reply: '好的' })
    conversation.retryMessage(failed)
    await vi.waitFor(() => expect(assistantMessages(conversation)[0].content).toBe('好的'))
    expect(api.chatStream.mock.calls[1][0].client_message_id).toBe(firstId)
    expect(api.chatStream.mock.calls[1][0].text).toBe('预算 5 万')
    expect(assistantMessages(conversation)).toHaveLength(1)
  })

  it('编辑面板只把改动过的字段拼成补充说明发出', async () => {
    const { conversation } = setup()
    await conversation.loadConversation()
    api.chatStream.mockResolvedValue({ reply: 'ok' })
    const message = { id: 'm1', result: { summary: '研发外包', region: '上海', budget: '未指定' } }
    conversation.openEditor(message)
    expect(conversation.editDraft.value).toMatchObject({ summary: '研发外包', region: '上海', budget: '' })
    conversation.editDraft.value.region = '杭州'
    conversation.editDraft.value.detail = ' 需要驻场 '
    conversation.submitEdits(message)
    await vi.waitFor(() => expect(api.chatStream).toHaveBeenCalled())
    expect(api.chatStream.mock.calls[0][0].text).toBe('地区：杭州；补充要求：需要驻场')
  })

  it('未登录时不发送，引导去登录页', async () => {
    const { conversation, userStore } = setup()
    userStore.isLoggedIn = false
    session.hasToken = false
    conversation.inputText.value = '你好'
    await conversation.send()
    expect(api.chatStream).not.toHaveBeenCalled()
    expect(uni.showToast).toHaveBeenCalledWith({ title: '请先登录后继续对话', icon: 'none' })
  })
})

describe('AI 助手：联系团队', () => {
  it('可直接对话的团队进入私聊；关联需求时发邀约；否则先发人脉申请', async () => {
    api.feedback.mockResolvedValue({})
    const persistConversation = vi.fn()
    const team = { id: 't1', contact_user_id: 'u9', name: '研发团队' }

    const direct = useAgentMatches({ persistConversation })
    await direct.contactTeam({ ...team, contact_ready: true })
    expect(uni.navigateTo).toHaveBeenCalledWith({ url: '/pages/chat/index?userId=u9&name=%E7%A0%94%E5%8F%91%E5%9B%A2%E9%98%9F' })

    const linked = useAgentMatches({ persistConversation })
    linked.linkedDemandId.value = 'd1'
    api.invite.mockResolvedValue({ created: 1 })
    await linked.contactTeam({ ...team })
    expect(api.invite).toHaveBeenCalledWith('d1', expect.objectContaining({ provider_ids: ['u9'] }))
    expect(api.sendFriendRequest).not.toHaveBeenCalled()

    const cold = useAgentMatches({ persistConversation })
    api.sendFriendRequest.mockResolvedValue({ status: 'pending' })
    await cold.contactTeam({ ...team })
    expect(api.sendFriendRequest).toHaveBeenCalledWith(expect.objectContaining({ target_user_id: 'u9' }))
    expect(cold.teamContactLabel(team)).toBe('申请联系')
    expect(linked.teamContactLabel(team)).toBe('发起邀约')
  })

  it('反馈保存失败时还原本地标记', async () => {
    api.feedback.mockRejectedValue(new Error('offline'))
    const { recordMatchFeedback } = useAgentMatches({ persistConversation: vi.fn() })
    const target = { id: 't1', feedback_action: 'viewed' }
    await recordMatchFeedback(null, 'team', target, 'shortlisted')
    expect(target.feedback_action).toBe('viewed')
  })

  it('附件名从路径解析，异常编码时给默认名', () => {
    expect(fileNameFromPath('/tmp/a/%E6%96%B9%E6%A1%88.pdf?x=1')).toBe('方案.pdf')
    expect(fileNameFromPath('%E0%A4%A')).toBe('未命名附件')
  })
})
