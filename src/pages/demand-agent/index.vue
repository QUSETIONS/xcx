<template>
  <view class="page" :style="a11yStyle">
    <!-- 读取项目与历史记录不是 AI 分析：只显示打开状态，不出现小助手处理动画。 -->
    <view v-if="loading" class="state"><view class="loading-dot" /><text>正在打开项目对话…</text></view>
    <template v-else>
      <view class="topbar">
        <view class="topbar-copy"><text class="eyebrow">正在询问的项目</text><text class="page-title">{{ demand.title || '需求对话' }}</text></view>
        <text class="topbar-status">仅依据公开资料</text>
      </view>

      <view class="context-card" @tap="contextOpen = !contextOpen">
        <text v-if="isShowcaseDemand(demand)" class="context-notice">示例需求 · 智能助理仅基于项目资料回答，不代表真实企业，不作实际合作承诺。</text>
        <view class="context-card-head"><text>公开需求上下文</text><text>{{ context.region || '地区待沟通' }}</text></view>
        <text class="context-category">{{ context.category_name || context.category || '合作需求' }}</text>
        <text class="context-description" :class="{ open: contextOpen }">{{ context.description || '甲方正在整理这条需求，欢迎先问合作范围、推进城市和交付边界。' }}</text>
        <view class="context-meta"><text>{{ demand.company_name || '需求方' }}<text v-if="context.quote_type"> · {{ quoteLabel(context.quote_type) }}</text></text><text class="context-toggle">{{ contextOpen ? '收起' : '展开' }}</text></view>
      </view>

      <AgentMemoryPanel v-if="userStore.userInfo?.workflow_role === 'service_provider'" />
      <scroll-view class="message-scroll" scroll-y :scroll-into-view="scrollIntoView">
        <view class="message-list">
          <view v-for="message in messages" :id="`message_${message.id}`" :key="message.id" class="message-row" :class="[message.role, { failed: message.failed }]">
            <view v-if="message.role === 'assistant'" class="message-avatar">A</view>
            <view class="message-content">
              <text class="message-author">{{ message.role === 'assistant' ? '项目 AI' : '我' }}</text>
              <view class="bubble">{{ message.content }}</view>
              <text v-if="message.failed" class="message-failed-note">这条还没有收到完整回复</text>
            </view>
            <view v-if="message.role === 'user'" class="message-avatar user-avatar">我</view>
          </view>

          <!-- 本轮状态：跟随正在生成的那条回复，只由真实流式事件切换。 -->
          <view v-if="aiState !== 'idle'" id="message_ai_turn" class="message-row assistant ai-turn">
            <view class="message-content ai-turn-content">
              <AiHelperStatus
                :state="aiState"
                :stage="aiStage"
                scene="demand"
                :error-kind="aiErrorKind"
                :error-message="aiErrorMessage"
                :actions="aiActions"
                @action="handleAiAction"
              />
              <view v-if="streamingReply" class="bubble pending">{{ streamingReply }}</view>
              <view v-else-if="aiState === 'error' && partialReply" class="partial-reply">
                <text class="partial-reply-label">已收到的部分内容</text>
                <view class="bubble pending">{{ partialReply }}</view>
              </view>
            </view>
          </view>
        </view>
      </scroll-view>

      <view v-if="!sending" class="quick-prompts">
        <text v-for="prompt in quickPrompts" :key="prompt" @tap="usePrompt(prompt)">{{ prompt }}</text>
      </view>
      <view class="composer">
        <textarea v-model="draft" auto-height maxlength="500" class="composer-input" confirm-type="send" :focus="inputFocused" placeholder="继续问这个项目…" placeholder-class="composer-placeholder" @blur="inputFocused = false" @confirm="send" />
        <view class="send-button" :class="{ disabled: sending || !draft.trim() }" @tap="send">发送 <text class="mm-chevron"></text></view>
      </view>
      <view class="footer-note">这是基于公开信息的前置交流；联系方式和未公开资料需在建立联系后进一步确认。</view>
    </template>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onUnload } from '@dcloudio/uni-app'
import { bridge } from '@/api/bridge'
import { a11yStyle } from '@/utils/accessibility'
import { useNavTitle } from '@/hooks/useNavTitle'
import { useUserStore } from '@/stores/user'
import { requirePageLogin } from '@/utils/require-login'
import { quoteLabel } from '@/utils/i18n-maps'
import AgentMemoryPanel from '@/components/AgentMemoryPanel.vue'
import AiHelperStatus from '@/components/AiHelperStatus.vue'
import { isShowcaseDemand } from '@/utils/showcase-demand'
import { createStreamBuffer } from '@/utils/stream-buffer'
import { classifyAiError, createAiRequestGate, resolveResultState } from '@/utils/ai-status'

useNavTitle('titles.demandAgent')
const userStore = useUserStore()
const demandId = ref('')
const loading = ref(true)
const sending = ref(false)
const streamingReply = ref('')
const partialReply = ref('')
const draft = ref('')
const inputFocused = ref(false)
const contextOpen = ref(false)
const demand = ref({})
const context = ref({})
const messages = ref([])
const agentSessionId = ref('')
const scrollIntoView = ref('')
// 小助手状态：idle / pending / streaming / complete / fallback / error。
const aiState = ref('idle')
const aiStage = ref('')
const aiErrorKind = ref('')
const aiErrorMessage = ref('')
// 失败的一轮：重试时沿用同一 client_message_id，服务端历史与额度按既有幂等规则处理。
const failedTurn = ref(null)
const requestGate = createAiRequestGate()
const quickPrompts = ['结合我的能力适合这个项目吗？', '这个项目最看重什么？', '预计在哪些城市推进？']

const aiActions = computed(() => {
  if (aiState.value === 'error') {
    if (aiErrorKind.value === 'auth') return [{ id: 'login', label: '去登录', primary: true }]
    if (aiErrorKind.value === 'not_found') return [{ id: 'detail', label: '返回项目' }]
    if (aiErrorKind.value === 'invalid') return [{ id: 'edit', label: '修改后再发', primary: true }]
    return [{ id: 'retry', label: '重新发送', primary: true }, { id: 'edit', label: '修改后再发' }]
  }
  if (aiState.value === 'complete' || aiState.value === 'fallback') {
    return [{ id: 'ask', label: '继续提问' }, { id: 'detail', label: '查看项目' }]
  }
  return []
})

function storageKey() {
  const owner = String(userStore.userId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) || 'guest'
  return `mediamatch:demand-agent:${owner}:${demandId.value}`
}
function initialMessage() {
  return `你好，我是这条需求的 Agent。你可以问项目背景、合作城市、预算方式和交付边界，也可以让我结合你的能力档案判断适配性。甲方信息以公开资料为准，未公开的条件需要进一步确认。`
}
function restoreMessages() {
  try {
    const saved = uni.getStorageSync(storageKey())
    if (Array.isArray(saved) && saved.length) return saved.filter((item) => !item?.failed)
  } catch {
    // 存储不可用时从欢迎语开始，不影响对话。
  }
  return [{ id: `welcome_${demandId.value}`, role: 'assistant', content: initialMessage() }]
}
function persistMessages() {
  // 未完成回复的提问不写入本地缓存，避免下次打开看到没有回答的问题。
  try { uni.setStorageSync(storageKey(), messages.value.filter((item) => !item.failed).slice(-40)) } catch { /* ignore local storage failures */ }
}
function scrollToLatest() {
  // scroll-into-view 只在值变化时滚动，先清空再设置，保证流式输出时持续贴底。
  const target = aiState.value !== 'idle' ? 'message_ai_turn' : `message_${messages.value.at(-1)?.id || ''}`
  scrollIntoView.value = ''
  nextTick(() => { scrollIntoView.value = target })
}
function usePrompt(prompt) { draft.value = prompt; void send() }
function patchMessage(id, patch) {
  messages.value = messages.value.map((item) => (item.id === id ? { ...item, ...patch } : item))
}
function resetAiStatus() {
  aiState.value = 'idle'
  aiStage.value = ''
  aiErrorKind.value = ''
  aiErrorMessage.value = ''
  partialReply.value = ''
}

async function load() {
  if (!(await requirePageLogin(userStore, '登录后才能与需求 Agent 对话'))) {
    loading.value = false
    return
  }
  try {
    const result = await bridge.demandAgent.detail(demandId.value)
    demand.value = result?.demand || result || {}
    context.value = result?.context || result?.agent?.context || demand.value || {}
    messages.value = restoreMessages()
    try {
      const history = await bridge.demandAgent.history(demandId.value)
      if (history?.conversation?.id) agentSessionId.value = history.conversation.id
      if (Array.isArray(history?.messages) && history.messages.length) {
        messages.value = history.messages.slice(-40).map((item) => ({
          id: item.id || `history_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          role: item.role === 'user' ? 'user' : 'assistant',
          content: String(item.content || '')
        }))
        persistMessages()
      }
    } catch (error) {
      console.warn('[demand-agent] remote history unavailable, using local cache:', error)
    }
  } catch (error) {
    uni.showToast({ title: error?.message || '需求 Agent 暂时不可用', icon: 'none' })
    setTimeout(() => uni.navigateBack(), 300)
  } finally {
    loading.value = false
    scrollToLatest()
  }
}

async function send({ retry = false } = {}) {
  if (sending.value || !demandId.value) return
  const failed = retry === true ? failedTurn.value : null
  const text = failed ? failed.text : draft.value.trim()
  if (!text) return

  let userMessageId = failed?.userMessageId || ''
  if (failed && messages.value.some((item) => item.id === userMessageId)) {
    patchMessage(userMessageId, { failed: false })
  } else {
    userMessageId = `user_${Date.now()}`
    messages.value = [...messages.value, { id: userMessageId, role: 'user', content: text }]
    draft.value = ''
  }
  const clientMessageId = failed?.clientMessageId || `demand_agent_req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  const requestId = requestGate.begin()
  failedTurn.value = null
  sending.value = true
  streamingReply.value = ''
  resetAiStatus()
  aiState.value = 'pending'
  scrollToLatest()

  // 合并高频增量，避免每个 token 都触发一次列表重排和滚动。
  const buffer = createStreamBuffer({
    delay: 32,
    onFlush: (delta) => {
      if (!requestGate.isCurrent(requestId)) return
      streamingReply.value += delta
      if (aiState.value !== 'streaming') aiState.value = 'streaming'
      scrollToLatest()
    }
  })

  try {
    const result = await bridge.demandAgent.chatStream(demandId.value, {
      text,
      session_id: agentSessionId.value,
      client_message_id: clientMessageId,
      // 本轮 text 已单独提交；历史中排除本条和未完成回复的提问，避免模型收到两遍。
      history: messages.value
        .filter((item) => item.id !== userMessageId && !item.failed)
        .slice(-12)
        .map(({ role, content }) => ({ role, content }))
    }, {
      onStatus: (status) => {
        if (!requestGate.isCurrent(requestId)) return
        if (status === 'thinking' || status === 'retrying') aiStage.value = status
      },
      onRetry: () => {
        if (!requestGate.isCurrent(requestId)) return
        // 服务端会从头重发正文，先清掉半段内容，避免两次结果拼在一起。
        buffer.clear()
        streamingReply.value = ''
        aiState.value = 'pending'
      },
      onDelta: (delta) => { buffer.push(delta) }
    })
    if (!requestGate.isCurrent(requestId)) return
    buffer.flush()
    if (result?.session_id) agentSessionId.value = String(result.session_id)
    // 正文以最终结果为准：流式片段不保证是 reply 的前缀。
    const reply = String(result?.reply || result?.message || '我会继续围绕这条公开需求回答。')
    messages.value = [...messages.value, { id: `assistant_${Date.now()}`, role: 'assistant', content: reply }]
    streamingReply.value = ''
    aiState.value = resolveResultState(result)
    persistMessages()
  } catch (error) {
    if (!requestGate.isCurrent(requestId)) return
    buffer.flush()
    const kind = classifyAiError(error)
    // 提问原位保留并标记未完成；已收到的正文也保留，失败说明常驻而不是只弹一次提示。
    partialReply.value = streamingReply.value
    streamingReply.value = ''
    patchMessage(userMessageId, { failed: true })
    failedTurn.value = { userMessageId, text, clientMessageId }
    aiErrorKind.value = kind
    aiErrorMessage.value = kind === 'invalid' ? String(error?.message || '') : ''
    aiStage.value = ''
    aiState.value = 'error'
  } finally {
    buffer.stop()
    if (requestGate.isCurrent(requestId)) {
      sending.value = false
      scrollToLatest()
    }
  }
}

function editFailedTurn() {
  const failed = failedTurn.value
  if (!failed) return
  messages.value = messages.value.filter((item) => item.id !== failed.userMessageId)
  draft.value = failed.text
  failedTurn.value = null
  resetAiStatus()
  focusComposer()
}

function focusComposer() {
  inputFocused.value = false
  nextTick(() => { inputFocused.value = true })
}

function goDemandDetail() {
  const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
  if (pages[pages.length - 2]?.route === 'pages/demand/detail') {
    uni.navigateBack()
    return
  }
  uni.navigateTo({ url: `/pages/demand/detail?id=${encodeURIComponent(demandId.value)}` })
}

function handleAiAction(id) {
  if (id === 'retry') return void send({ retry: true })
  if (id === 'edit') return editFailedTurn()
  if (id === 'login') return void uni.navigateTo({ url: '/pages/user/login' })
  if (id === 'detail') return goDemandDetail()
  if (id === 'ask') return focusComposer()
}

onLoad((query) => {
  demandId.value = String(query?.id || query?._id || '').trim()
  if (!demandId.value) {
    loading.value = false
    uni.showToast({ title: '需求不存在', icon: 'none' })
    return
  }
  void load()
})

// 离开页面后旧请求的回调全部作废，不会写进另一个项目，也不会再播放完成反馈。
onUnload(() => { requestGate.dispose() })
</script>

<style scoped lang="scss">
/* 对话页正文按 CSS px 设定下限：rpx 在小屏上会缩到 16px 以下，中年访客读起来吃力。 */
.page { display: flex; box-sizing: border-box; height: 100vh; min-height: 0; flex-direction: column; padding: 12px 16px calc(10px + env(safe-area-inset-bottom)); overflow: hidden; color: var(--ink); background: var(--page-bg); }
/* #ifdef H5 */
.page { height: calc(100vh - 44px); }
/* #endif */
.topbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-bottom: 10px; border-bottom: 1px solid rgba(22, 25, 27, .1); }
.topbar-copy { min-width: 0; flex: 1; }
.eyebrow { display: block; color: var(--ink-soft); font-size: 13px; line-height: 1.3; }
.page-title { display: block; margin-top: 3px; overflow: hidden; color: var(--ink); font: 400 17px/1.4 'Songti SC', serif; text-overflow: ellipsis; white-space: nowrap; }
.topbar-status { flex: 0 0 auto; padding: 3px 8px; color: var(--olive); background: var(--paper-rose); font-size: 13px; line-height: 1.4; }
.context-card { flex: 0 0 auto; margin-top: 10px; padding: 10px 12px; border: 1px solid rgba(22, 25, 27, .11); background: var(--surface); }
.context-notice { display: block; margin-bottom: 8px; color: var(--brand); font-size: 13.5px; line-height: 1.5; }
.context-card-head, .context-meta { display: flex; justify-content: space-between; gap: 10px; color: var(--ink-soft); font-size: 13.5px; line-height: 1.45; }
.context-card-head text:last-child { color: var(--brand); }
.context-category { display: block; margin-top: 6px; color: var(--ink); font-size: 15px; font-weight: 600; }
.context-description { display: block; margin-top: 4px; overflow: hidden; color: var(--ink-soft); font-size: 14px; line-height: 1.55; text-overflow: ellipsis; white-space: nowrap; }
.context-description.open { overflow: visible; white-space: normal; }
.context-meta { margin-top: 8px; padding-top: 8px; border-top: 1px solid rgba(22, 25, 27, .08); }
.context-toggle { flex: 0 0 auto; color: var(--brand); }
.message-scroll { min-height: 0; flex: 1; margin-top: 10px; }
.message-list { padding: 0 2px 16px; }
.message-row { display: flex; align-items: flex-start; gap: 8px; margin: 14px 0; }
.message-row.user { justify-content: flex-end; }
.message-avatar { display: flex; width: 30px; height: 30px; flex: 0 0 30px; align-items: center; justify-content: center; border-radius: 50%; color: var(--surface); background: var(--brand); font: 500 14px/1 Georgia, serif; }
.user-avatar { color: var(--surface); background: var(--ink-soft); }
.message-content { max-width: 80%; min-width: 0; }
.message-row.user .message-content { display: flex; flex-direction: column; align-items: flex-end; }
.message-author { display: block; margin: 0 2px 4px; color: var(--ink-soft); font-size: 13px; }
.message-row.user .message-author { text-align: right; }
.bubble { padding: 10px 12px; border: 1px solid rgba(22, 25, 27, .09); color: var(--ink); background: var(--surface); font-size: 16px; line-height: 1.65; word-break: break-word; }
.message-row.user .bubble { color: var(--surface); border-color: var(--brand); background: var(--brand); }
.message-row.user.failed .bubble { opacity: .72; }
.message-failed-note { display: block; margin-top: 4px; color: var(--danger); font-size: 13px; }
.bubble.pending { margin-top: 8px; color: var(--ink); background: var(--paper-warm); }
.ai-turn .ai-turn-content { flex: 1; max-width: 100%; }
.partial-reply-label { display: block; margin: 10px 2px 0; color: var(--ink-soft); font-size: 13px; }
.quick-prompts { display: flex; gap: 8px; padding: 8px 0; overflow-x: auto; white-space: nowrap; }
.quick-prompts text { display: inline-flex; align-items: center; min-height: 36px; padding: 0 12px; border: 1px solid var(--surface-muted); color: var(--ink-soft); background: var(--surface); font-size: 14px; }
.composer { display: flex; align-items: flex-end; gap: 10px; padding-top: 8px; border-top: 1px solid rgba(22, 25, 27, .1); }
.composer-input { min-height: 44px; max-height: 120px; flex: 1; padding: 10px 0; color: var(--ink); font-size: 16px; line-height: 1.5; }
.composer-placeholder { color: var(--ink-muted); }
.send-button { display: flex; flex: 0 0 auto; align-items: center; justify-content: center; min-width: 64px; min-height: 44px; padding: 0 14px; color: var(--surface); background: var(--ink); font-size: 16px; }
.send-button text { margin-left: 6px; color: var(--accent-light); }
.send-button.disabled { opacity: .45; }
.footer-note { flex: 0 0 auto; margin-top: 8px; color: var(--ink-soft); font-size: 13px; line-height: 1.45; }
.state { display: flex; min-height: 100vh; flex-direction: column; align-items: center; justify-content: center; gap: 10px; color: var(--ink-soft); font-size: 15px; }
.loading-dot { width: 9px; height: 9px; border-radius: 50%; background: var(--accent); animation: pulse 1s ease-in-out infinite; }
@keyframes pulse { 50% { opacity: .35; transform: scale(.75); } }
@media (prefers-reduced-motion: reduce) { .loading-dot { animation: none; } }
@media (max-width: 360px) { .page { padding-right: 12px; padding-left: 12px; }.message-content { max-width: 86%; } }
</style>
