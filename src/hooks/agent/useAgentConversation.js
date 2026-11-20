/**
 * AI 助手页的对话核心：消息列表与本地/远端历史、输入框、发送与流式回复、失败重试、
 * 小助手状态（AiHelperStatus）、结果卡片与编辑面板、带入发布页。
 *
 * 发送流程：先插入用户消息和一条 streaming 的助手占位消息 → chatStream 逐段推送 delta
 * （经 32ms 缓冲合并后写入占位消息）→ result 到达时刷完缓冲、写入结构化结果和质量分。
 * 重试复用原用户消息的 client_message_id，后端据此去重，不会重复计费。
 */
import { computed, nextTick, ref } from 'vue'
import { bridge } from '@/api/bridge'
import { STORAGE_KEYS } from '@/config/constants'
import { buildAgentDraft } from '@/utils/agent'
import { hasStoredAccessToken, scopedStorageKey } from '@/utils/session'
import { createStreamBuffer } from '@/utils/stream-buffer'
import { collapseRetriedFailures, getRetryPayload } from '@/utils/agent-conversation'
import { classifyAiError, resolveResultState } from '@/utils/ai-status'

// 保留最近 20 条给 Agent 作为上下文，但页面只渲染最近 12 条，避免历史结果
// 卡片越来越多时拖慢滚动和输入响应。
const HISTORY_LIMIT = 20
const VISIBLE_LIMIT = 12
const EMPTY_EDIT_DRAFT = () => ({ summary: '', category: '', region: '', budget: '', startTime: '', detail: '' })
const randomSuffix = (length) => Math.random().toString(36).slice(2, 2 + length)
const newClientMessageId = () => `agent_req_${Date.now()}_${randomSuffix(6)}`

export function editableValue(value) {
  const text = String(value || '').trim()
  return !text || text === '未指定' || text === '未识别' ? '' : text
}

export function displayValue(value) {
  const text = String(value || '').trim()
  return !text || text === '未指定' || text === '未识别' ? '待补充' : text
}

export function isResultReady(message) {
  const result = message?.result
  if (!result || message?.intro) return false
  return result.recommendation_ready === true || result.conversation_complete === true
}

export function shouldShowResultCard(message) {
  return isResultReady(message) && message?.show_result_card === true
}

export function useAgentConversation({ userStore, mode, runtime, attachmentState, sending, scrollToBottom, memoryPanel }) {
  const { attachments, attachmentBusy } = attachmentState
  const { assistantModeKey } = mode
  const messages = ref([])
  const agentSessionId = ref('')
  const inputText = ref('')
  const composerInput = ref(null)
  const inputFocused = ref(false)
  const lastFailedText = ref('')
  const lastFailedAttachments = ref([])
  const editingMessageId = ref('')
  const editDraft = ref(EMPTY_EDIT_DRAFT())
  // 小助手状态：只跟随当前这一轮回复，由 thinking / retrying / matching / delta / result / error 驱动。
  const aiMessageId = ref('')
  const aiState = ref('idle')
  const aiStage = ref('')
  const aiErrorKind = ref('')
  const aiErrorMessage = ref('')

  const hasUserMessage = computed(() => messages.value.some((message) => message.role === 'user'))
  const visibleMessages = computed(() => messages.value.length > VISIBLE_LIMIT ? messages.value.slice(-VISIBLE_LIMIT) : messages.value)
  const userText = computed(() => messages.value.filter((message) => message.role === 'user').map((message) => message.content).join('；'))
  // 完成后的下一步已由结果区承担；这里只给失败时的恢复方式。
  const aiActions = computed(() => {
    if (aiState.value !== 'error') return []
    if (aiErrorKind.value === 'auth') return [{ id: 'login', label: '去登录', primary: true }]
    if (aiErrorKind.value === 'invalid') return [{ id: 'edit', label: '修改后再发', primary: true }]
    return [{ id: 'retry', label: '重试这条', primary: true }]
  })

  // ---- 本地存储：按账号和模式分开保存会话 id 与最近消息 ----
  function conversationOwnerKey() { return scopedStorageKey('agent-owner', userStore.userId).split(':').pop() }
  function agentSessionStorageKey() { return `${STORAGE_KEYS.AGENT_SESSION}:${conversationOwnerKey()}:${assistantModeKey.value}` }
  function agentConversationStorageKey() { return `${STORAGE_KEYS.AGENT_CONVERSATION}:${conversationOwnerKey()}:${assistantModeKey.value}` }

  function persistConversation() {
    try { uni.setStorageSync(agentConversationStorageKey(), messages.value.slice(-HISTORY_LIMIT)) } catch (error) { console.warn('[agent] save conversation failed:', error) }
  }

  function resetAgentSession() {
    agentSessionId.value = `agent_${Date.now()}_${randomSuffix(6)}`
    try { uni.setStorageSync(agentSessionStorageKey(), agentSessionId.value) } catch (error) { console.warn('[agent] save session failed:', error) }
  }

  function introMessageEntry(id) {
    return { id, role: 'assistant', content: mode.introMessage.value, intro: true }
  }

  function resetMessages() {
    resetAgentSession()
    messages.value = [introMessageEntry(`agent_intro_${Date.now()}`)]
  }

  // 质量分数只需在结果写入时计算一次。模板每次输入、滚动或上传附件触发
  // 更新时不再重复执行评分逻辑，尤其能减轻低端小程序设备的重排。
  function hydrateMessage(message) {
    if (!message?.result) return message
    return { ...message, quality: message.quality || mode.qualityFor(message.result) }
  }

  /** 先用本地缓存立即显示，登录后再用服务端历史覆盖（服务端失败时保留本地）。 */
  async function loadConversation() {
    try {
      agentSessionId.value = String(uni.getStorageSync(agentSessionStorageKey()) || '').trim()
      if (!agentSessionId.value) resetAgentSession()
      const stored = uni.getStorageSync(agentConversationStorageKey())
      if (Array.isArray(stored) && stored.length) {
        messages.value = collapseRetriedFailures(stored.slice(-HISTORY_LIMIT).map(hydrateMessage))
        if (messages.value.length !== stored.slice(-HISTORY_LIMIT).length) persistConversation()
      } else {
        resetMessages()
      }
    } catch {
      resetMessages()
    }
    if (userStore.isLoggedIn || hasStoredAccessToken()) {
      try {
        const remote = await bridge.agent.history({ scope: 'main', scope_id: mode.serverScopeId.value })
        if (remote?.conversation?.id) {
          agentSessionId.value = remote.conversation.id
          uni.setStorageSync(agentSessionStorageKey(), agentSessionId.value)
        }
        if (Array.isArray(remote?.messages) && remote.messages.length) {
          messages.value = [
            introMessageEntry(`agent_intro_remote_${Date.now()}`),
            ...remote.messages.slice(-HISTORY_LIMIT).map(hydrateMessage)
          ]
          persistConversation()
        }
      } catch (error) {
        console.warn('[agent] remote history unavailable, using local cache:', error)
      }
    }
    scrollToBottom()
  }

  function patchMessage(id, patch) {
    const messageId = String(id || '')
    if (!messageId) return
    messages.value = messages.value.map((message) => (
      message.id === messageId ? { ...message, ...patch } : message
    ))
  }

  /** 非流式接口一次返回全文时，按每 6 个字符渐进显示。 */
  async function revealReply(messageId, reply) {
    const text = String(reply || '')
    if (!text) return
    let content = ''
    for (let index = 0; index < text.length; index += 6) {
      content += text.slice(index, index + 6)
      patchMessage(messageId, { content, streaming: true })
      await new Promise((resolve) => setTimeout(resolve, 18))
      scrollToBottom()
    }
  }

  function latestResult() {
    for (let index = messages.value.length - 1; index >= 0; index -= 1) {
      if (messages.value[index]?.result) return messages.value[index].result
    }
    return null
  }

  // ---- 输入框 ----
  function focusInput(prefill = '') {
    if (prefill) inputText.value = prefill
    inputFocused.value = false
    nextTick(() => {
      inputFocused.value = true
      const target = composerInput.value?.$el || composerInput.value
      target?.focus?.()
      target?.querySelector?.('textarea')?.focus?.()
      scrollToBottom()
    })
  }

  async function sendPrompt(prompt) {
    inputText.value = prompt
    await send()
  }

  // ---- 发送 ----
  /** 发送前的准备：新消息插入用户消息和助手占位；重试则复用原消息并清空助手回复。返回本轮的 id。 */
  function prepareTurn(retry, text, outgoingAttachments) {
    if (retry) {
      let clientMessageId = retry.clientMessageId || ''
      if (!clientMessageId) {
        clientMessageId = newClientMessageId()
        patchMessage(messages.value[retry.userIndex]?.id, { client_message_id: clientMessageId, clientMessageId })
      }
      patchMessage(retry.assistantId, { content: '', result: null, quality: null, streaming: true, error: false })
      return { assistantMessageId: retry.assistantId, clientMessageId }
    }
    const clientMessageId = newClientMessageId()
    messages.value.push({
      id: `agent_user_${Date.now()}`,
      role: 'user',
      content: text || `已上传 ${outgoingAttachments.length} 个附件`,
      requestText: text,
      attachments: outgoingAttachments,
      client_message_id: clientMessageId,
      clientMessageId
    })
    const assistantMessageId = `agent_assistant_${Date.now()}_${randomSuffix(5)}`
    messages.value = [...messages.value, { id: assistantMessageId, role: 'assistant', content: '', streaming: true }]
    return { assistantMessageId, clientMessageId }
  }

  async function send({ retryAssistantId = '' } = {}) {
    if (sending.value || attachmentBusy.value) return
    runtime.closeRuntimeMenu()
    const retry = retryAssistantId
      ? getRetryPayload(messages.value, retryAssistantId, {
        text: lastFailedText.value,
        attachments: lastFailedAttachments.value
      })
      : null
    const text = retry ? retry.text : inputText.value.trim()
    const outgoingAttachments = retry ? retry.attachments : attachments.value.slice()
    if ((!text && !outgoingAttachments.length) || (retryAssistantId && !retry)) return
    if (!userStore.isLoggedIn && !hasStoredAccessToken()) {
      uni.showToast({ title: '请先登录后继续对话', icon: 'none' })
      setTimeout(() => uni.navigateTo({ url: '/pages/user/login' }), 250)
      return
    }

    const history = (retry ? messages.value.slice(0, retry.userIndex) : messages.value)
      .filter((message) => !message.intro && !message.error && !message.streaming && (message.role === 'user' || message.role === 'assistant'))
      .map((message) => ({ role: message.role, content: message.content, attachments: message.attachments || [] }))

    const { assistantMessageId, clientMessageId } = prepareTurn(retry, text, outgoingAttachments)
    inputText.value = ''
    attachments.value = []
    inputFocused.value = false
    closeEditor()
    lastFailedText.value = ''
    sending.value = true
    aiMessageId.value = assistantMessageId
    aiState.value = 'pending'
    aiStage.value = ''
    aiErrorKind.value = ''
    aiErrorMessage.value = ''
    persistConversation()
    scrollToBottom()

    let streamed = false
    let streamedContent = ''
    let deltaBuffer = null
    try {
      deltaBuffer = createStreamBuffer({
        delay: 32,
        onFlush: (delta) => {
          streamed = true
          streamedContent += delta
          if (aiMessageId.value === assistantMessageId) aiState.value = 'streaming'
          patchMessage(assistantMessageId, { content: streamedContent, streaming: true })
          scrollToBottom()
        }
      })
      const result = await bridge.agent.chatStream(
        { text, attachments: outgoingAttachments, history, result: latestResult(), session_id: agentSessionId.value, client_message_id: clientMessageId, model_id: runtime.selectedModelId.value, reasoning_effort: runtime.selectedReasoning.value },
        {
          onStatus: (status) => {
            // 阶段只换小助手的文案，不再把占位文字写进回复正文。
            if (aiMessageId.value !== assistantMessageId) return
            if (['thinking', 'retrying', 'matching'].includes(status)) aiStage.value = status
            scrollToBottom()
          },
          onRetry: () => {
            deltaBuffer.clear()
            streamed = false
            streamedContent = ''
            if (aiMessageId.value === assistantMessageId) aiState.value = 'pending'
            patchMessage(assistantMessageId, { content: '', streaming: true })
            scrollToBottom()
          },
          onDelta: (delta) => {
            deltaBuffer.push(delta)
          }
        }
      )
      if (result?.session_id) {
        agentSessionId.value = String(result.session_id)
        try { uni.setStorageSync(agentSessionStorageKey(), agentSessionId.value) } catch {}
      }
      // result 事件到达时，最后一帧可能还在缓冲区，先刷完再落正式结果。
      deltaBuffer.flush()
      const fullReply = result.reply || mode.fallbackReply(result)
      // 结果已经到达：先切到完成状态，普通接口的渐进显示只是展示过程，不再算“仍在思考”。
      if (aiMessageId.value === assistantMessageId) aiState.value = resolveResultState(result)
      if (!streamed) await revealReply(assistantMessageId, fullReply)
      patchMessage(assistantMessageId, {
        content: fullReply,
        result,
        quality: mode.qualityFor(result),
        streaming: false,
        error: false
      })
      persistConversation()
      lastFailedText.value = ''
      lastFailedAttachments.value = []
    } catch (error) {
      console.warn('[agent] conversation failed:', error)
      deltaBuffer?.flush()
      lastFailedText.value = text
      lastFailedAttachments.value = outgoingAttachments
      if (aiMessageId.value === assistantMessageId) {
        const kind = classifyAiError(error)
        aiErrorKind.value = kind
        aiErrorMessage.value = kind === 'invalid' ? String(error?.message || '') : ''
        aiStage.value = ''
        aiState.value = 'error'
      }
      patchMessage(assistantMessageId, {
        streaming: false,
        error: true,
        content: streamedContent || mode.failureReply.value
      })
      // 失败说明由小助手常驻显示，不再只靠一闪而过的提示。
      persistConversation()
    } finally {
      deltaBuffer?.stop()
      sending.value = false
      memoryPanel.value?.refresh()
      scrollToBottom()
    }
  }

  function retryMessage(message) {
    if (sending.value || !message?.id) return
    void send({ retryAssistantId: message.id })
  }

  // 小助手上的恢复操作只调用页面已有能力：重试沿用原 client_message_id，不另起收费请求。
  function handleAiAction(id, message) {
    if (id === 'retry') return retryMessage(message)
    if (id === 'login') return void uni.navigateTo({ url: '/pages/user/login' })
    if (id === 'edit') return focusInput(lastFailedText.value)
  }

  function resetAiStatus() {
    aiMessageId.value = ''
    aiState.value = 'idle'
    aiStage.value = ''
    aiErrorKind.value = ''
    aiErrorMessage.value = ''
  }

  // ---- 编辑面板：把修改拼成一句补充说明再发一轮 ----
  function openEditor(message) {
    const result = message?.result || {}
    editingMessageId.value = message?.id || ''
    editDraft.value = {
      summary: editableValue(result.summary),
      category: editableValue(result.category),
      region: editableValue(result.region),
      budget: editableValue(result.budget),
      startTime: editableValue(result.start_time),
      detail: ''
    }
    scrollToBottom()
  }

  function closeEditor() {
    editingMessageId.value = ''
    editDraft.value = EMPTY_EDIT_DRAFT()
  }

  function submitEdits(message) {
    if (sending.value) return
    const result = message?.result || {}
    const labels = mode.editFieldLabels.value
    const draft = editDraft.value
    const original = { summary: result.summary, category: result.category, region: result.region, budget: result.budget, startTime: result.start_time }
    const updates = []
    for (const field of ['summary', 'category', 'region', 'budget', 'startTime']) {
      if (draft[field] && draft[field] !== editableValue(original[field])) updates.push(`${labels[field]}：${draft[field]}`)
    }
    if (draft.detail.trim()) updates.push(`${labels.detail}：${draft.detail.trim()}`)

    if (!updates.length) {
      uni.showToast({ title: '先填写或修改一项再更新', icon: 'none' })
      return
    }
    closeEditor()
    inputText.value = updates.join('；')
    send()
  }

  // ---- 结果卡片 ----
  function toggleResultDetails(message) {
    if (!message?.id) return
    patchMessage(message.id, { show_result_card: !message.show_result_card })
    nextTick(scrollToBottom)
  }

  function resultPrimaryLabel(message) {
    const count = mode.resultMatchCount(message?.result)
    if (count && !shouldShowResultCard(message)) return mode.isServiceProvider.value ? `查看 ${count} 个项目` : `查看 ${count} 位合作方`
    return mode.isServiceProvider.value ? '调整找单条件' : '发布需求'
  }

  /** 有匹配且卡片未展开 → 展开查看；服务方 → 回到输入框调整条件；需求方 → 带入发布页。 */
  function handleResultPrimary(message) {
    const count = mode.resultMatchCount(message?.result)
    if (count && !shouldShowResultCard(message)) {
      patchMessage(message.id, { show_result_card: true })
      nextTick(scrollToBottom)
      return
    }
    if (mode.isServiceProvider.value) return focusInput()
    applyResult(message?.result)
  }

  function applyResult(result) {
    const sourceText = userText.value.trim()
    try {
      // Agent 结果代表用户刚刚确认的这一版，不能被上次手动保存的旧草稿覆盖。
      uni.removeStorageSync(scopedStorageKey(STORAGE_KEYS.DEMAND_DRAFT, userStore.userId))
      uni.setStorageSync(scopedStorageKey(STORAGE_KEYS.AGENT_DRAFT, userStore.userId), buildAgentDraft(sourceText, result || {}, agentSessionId.value))
    } catch (error) { console.warn('[agent] save draft failed:', error) }
    void bridge.agent.telemetry({
      event_type: 'draft_applied',
      session_id: agentSessionId.value,
      source: result?.source || 'agent',
      fallback: Boolean(result?.fallback),
      fallback_reason: result?.fallback_reason || '',
      quality: result?.quality || {},
      metadata: { source: result?.source || 'agent' }
    }).catch((error) => console.warn('[agent] draft telemetry failed:', error))
    uni.navigateTo({ url: '/pages/demand/publish' })
  }

  function clearConversation() {
    uni.showModal({
      title: '清空这次对话？',
      content: '清空后不会影响已发布的需求。',
      success: (result) => {
        if (!result.confirm) return
        resetMessages()
        resetAiStatus()
        lastFailedText.value = ''
        lastFailedAttachments.value = []
        attachments.value = []
        closeEditor()
        try { uni.removeStorageSync(agentConversationStorageKey()) } catch {}
        scrollToBottom()
      }
    })
  }

  return {
    messages,
    agentSessionId,
    inputText,
    composerInput,
    inputFocused,
    lastFailedText,
    editingMessageId,
    editDraft,
    aiMessageId,
    aiState,
    aiStage,
    aiErrorKind,
    aiErrorMessage,
    hasUserMessage,
    visibleMessages,
    aiActions,
    loadConversation,
    persistConversation,
    focusInput,
    sendPrompt,
    send,
    retryMessage,
    handleAiAction,
    openEditor,
    closeEditor,
    submitEdits,
    toggleResultDetails,
    resultPrimaryLabel,
    handleResultPrimary,
    applyResult,
    clearConversation
  }
}
