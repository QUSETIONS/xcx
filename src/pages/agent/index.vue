<template>
  <view class="agent-page brief-page">
    <view class="agent-header">
      <text class="agent-document-index">MediaMatch · 需求梳理 01</text>
      <view class="agent-header-copy">
        <text class="agent-eyebrow">{{ agentEyebrow }}</text>
        <text class="agent-title">{{ agentTitle }}</text>
        <text class="agent-subtitle">{{ agentSubtitle }}</text>
      </view>
      <view class="agent-header-actions"><view class="agent-session-state"><text class="agent-session-dot">•</text><text>SESSION OPEN</text></view><view class="clear-button" @tap="clearConversation">清空记录</view></view>
    </view>

    <AgentMemoryPanel v-if="isServiceProvider" ref="memoryPanel" />
    <scroll-view class="message-scroll" scroll-y :scroll-into-view="scrollAnchor" :scroll-with-animation="false">
      <view class="conversation">
        <view
          v-for="message in visibleMessages"
          :key="message.id"
          class="message-row"
          :class="message.role"
        >
          <view class="message-avatar" v-if="message.role === 'assistant'">栖</view>
          <view class="message-content">
            <text class="message-label">{{ message.role === 'assistant' ? 'AI 助手' : '我' }}</text>
            <!-- 本轮小助手状态只挂在正在处理的那条回复上，由真实流式事件切换。 -->
            <view v-if="message.role === 'assistant' && message.id === aiMessageId && aiState !== 'idle'" class="message-ai-status">
              <AiHelperStatus
                :state="aiState"
                :stage="aiStage"
                :scene="aiScene"
                :error-kind="aiErrorKind"
                :error-message="aiErrorMessage"
                :actions="aiActions"
                @action="handleAiAction($event, message)"
              />
            </view>
            <view v-if="message.attachments?.length" class="message-attachments">
              <view v-for="attachment in message.attachments" :key="attachment.id || attachment.name" class="message-attachment">
                <image v-if="attachment.kind === 'image' && attachment.preview" class="message-attachment-image" :src="attachment.preview" mode="aspectFill" />
                <view v-else class="message-attachment-icon"><image :src="attachment.kind === 'image' ? '/static/icons/eye.svg' : '/static/icons/file.svg'" mode="aspectFit" /></view>
                <view class="message-attachment-copy"><text class="message-attachment-name">{{ attachment.name }}</text><text class="message-attachment-meta">{{ attachment.kind === 'image' ? '图片' : '文件' }}</text></view>
              </view>
            </view>
            <view v-if="message.content || !message.streaming || message.id !== aiMessageId" class="message-bubble" :class="{ error: message.error }">
              <text selectable>{{ message.content || (message.streaming ? '正在整理…' : '') }}</text>
            </view>
      <view v-if="isResultReady(message)" class="result-ready-action">
        <view class="result-ready-copy"><text class="result-ready-label">NEXT STEP</text><text class="result-ready-title">{{ resultActionTitle(message.result) }}</text><text class="result-ready-desc">{{ resultActionDescription(message.result) }}</text></view>
        <view class="result-ready-actions"><text class="result-ready-detail" @tap="toggleResultDetails(message)">{{ shouldShowResultCard(message) ? '收起详情' : '查看已整理内容' }}</text><view class="result-ready-primary" @tap="handleResultPrimary(message)"><text>{{ resultPrimaryLabel(message) }}</text><text class="mm-chevron"></text></view></view>
      </view>
      <view v-if="message.result && shouldShowResultCard(message)" class="result-card">
              <view class="result-card-head">
                <view><text class="result-label">{{ isServiceProvider ? '能力与找单条件' : '需求简报' }}</text><text v-if="message.result.fallback" class="fallback-label">按当前内容</text></view>
                <text class="result-confidence">{{ message.quality.score }}% 信息完整度</text>
              </view>
              <view class="result-meter"><view class="result-meter-fill" :style="{ width: message.quality.score + '%' }" /></view>
              <view v-if="message.result.usage_credit?.consumed" class="usage-credit-note"><text>本次内测体验 -1 次</text><text>剩余 {{ message.result.usage_credit.balance }} 次</text></view>
              <text class="result-summary">{{ message.result.summary }}</text>
              <view class="quality-summary" :class="'quality-' + message.quality.level">
                <view class="quality-head"><text class="quality-label">{{ message.quality.label }}</text><text class="quality-score">{{ message.quality.score }}/100</text></view>
                <text class="quality-next">{{ message.quality.next_step }}</text>
                <view v-if="message.quality.gaps?.length" class="quality-gaps"><text v-for="gap in message.quality.gaps" :key="gap">补充{{ gap }}</text></view>
              </view>
              <view class="conversation-state" :class="{ ready: message.result.recommendation_ready }">
                <view class="conversation-state-mark"><text :class="message.result.recommendation_ready ? 'mm-check' : 'mm-mark'"></text></view>
                <view class="conversation-state-copy">
                  <text class="conversation-state-title">{{ conversationStateTitle(message.result) }}</text>
                  <text class="conversation-state-desc">{{ conversationStateDescription(message.result) }}</text>
                </view>
              </view>
              <view v-if="!isServiceProvider && message.result.project_phase && message.result.project_phase !== '待判断'" class="phase-note"><text class="phase-label">当前阶段</text><view><text class="phase-value">{{ message.result.project_phase }}</text><text v-if="message.result.phase_reason" class="phase-reason">{{ message.result.phase_reason }}</text></view></view>
              <view class="result-facts">
                <view><text>{{ isServiceProvider ? '擅长方向' : '找什么' }}</text><text>{{ displayValue(message.result.category) }}</text></view>
                <view><text>{{ isServiceProvider ? '目标城市' : '在哪儿' }}</text><text>{{ displayValue(message.result.region) }}</text></view>
                <view><text>{{ isServiceProvider ? '项目预算偏好' : '预算' }}</text><text>{{ displayValue(message.result.budget) }}</text></view>
                <view><text>{{ isServiceProvider ? '可承接时间' : '什么时候' }}</text><text>{{ displayValue(message.result.start_time) }}</text></view>
              </view>
              <view v-if="message.result.tags?.length" class="result-tags">
                <text v-for="tag in message.result.tags" :key="tag">{{ tag }}</text>
              </view>
                <view v-if="message.result.missing?.length" class="result-missing">
                <text class="missing-title">还缺这些</text>
                <text class="missing-copy">{{ message.result.missing.join('、') }}</text>
              </view>
              <view v-if="message.result.questions?.length" class="result-questions">
                <text class="questions-title">可以补这些</text>
                <text v-for="question in message.result.questions.slice(0, 2)" :key="question" class="question-chip" @tap="openEditor(message)">{{ question }}</text>
              </view>
                <view v-if="editingMessageId === message.id" class="result-editor">
                  <view class="editor-heading"><view><text class="editor-title">修改这版内容</text><text class="editor-desc">保存后会重新计算匹配结果。</text></view><text class="editor-close" @tap="closeEditor">收起</text></view>
                <view class="editor-grid">
                  <view class="editor-field editor-field-full"><text>{{ isServiceProvider ? '能力简介' : '需求主题' }}</text><input v-model="editDraft.summary" maxlength="60" :placeholder="isServiceProvider ? '例如：擅长上海线下活动全案执行' : '例如：上海线下活动执行'" placeholder-class="editor-placeholder" /></view>
                  <view class="editor-field"><text>{{ isServiceProvider ? '擅长服务' : '想找什么' }}</text><input v-model="editDraft.category" maxlength="30" placeholder="例如：活动执行" placeholder-class="editor-placeholder" /></view>
                  <view class="editor-field"><text>{{ isServiceProvider ? '目标城市' : '地区' }}</text><input v-model="editDraft.region" maxlength="20" placeholder="例如：上海" placeholder-class="editor-placeholder" /></view>
                  <view class="editor-field"><text>{{ isServiceProvider ? '项目预算偏好（选填）' : '预算' }}</text><input v-model="editDraft.budget" maxlength="30" :placeholder="isServiceProvider ? '例如：不限或 5 万以上' : '例如：5 万'" placeholder-class="editor-placeholder" /></view>
                  <view class="editor-field editor-field-full"><text>{{ isServiceProvider ? '可承接时间（选填）' : '启动时间' }}</text><input v-model="editDraft.startTime" maxlength="30" :placeholder="isServiceProvider ? '例如：本月可启动' : '例如：6 月中旬'" placeholder-class="editor-placeholder" /></view>
                </view>
                <textarea v-model="editDraft.detail" class="editor-detail" auto-height maxlength="300" :placeholder="isServiceProvider ? '补充行业经验、案例资源或希望承接的项目类型…' : '补充交付内容、项目规模或特别要求…'" placeholder-class="editor-placeholder" />
                <view class="editor-actions"><text class="editor-cancel" @tap="closeEditor">暂不修改</text><view class="editor-submit" @tap="submitEdits(message)">保存并重新匹配</view></view>
              </view>
              <view v-if="!isServiceProvider && message.result.recommendation_ready && message.result.matches?.teams?.length" class="match-section">
                <view class="match-section-heading"><view><text class="match-section-kicker">符合条件的团队</text><text class="match-section-title">可以先看这几支团队</text></view><text class="match-section-count">{{ message.result.matches.teams.length }} 个结果</text></view>
                <text v-if="message.result.matches.meta?.strategy" class="match-strategy">按服务类型、地区、预算和近期响应排列</text>
                  <view v-for="team in message.result.matches.teams" :key="team._id" class="team-match-card" @tap="viewTeam(team)">
                  <view class="team-avatar"><text>{{ initial(team.name) }}</text></view>
                  <view class="team-main"><view class="team-name-line"><view class="team-name-wrap"><text class="team-name">{{ team.name }}</text><text v-if="team.is_ai_team" class="ai-team-badge">自动回执</text></view><text class="team-score">{{ team.match_percent }}</text></view><text class="team-meta">{{ team.category_name }} · {{ team.region }} · {{ Number(team.rating || 0).toFixed(1) }} 分</text><view v-if="team.is_ai_team" class="ai-team-hint">用于验证联系流程，发送后会立即回复</view><view v-if="team.match_reasons?.length" class="match-reasons"><text v-for="reason in team.match_reasons.slice(0, 2)" :key="reason">{{ reason }}</text></view><view class="match-feedback"><text class="feedback-label">这条结果</text><text class="feedback-action" :class="{ selected: team.feedback_action === 'shortlisted' }" @tap="handleMatchFeedbackTap($event, message, 'team', team, 'shortlisted')">有用</text><text class="feedback-action" :class="{ selected: team.feedback_action === 'not_relevant' }" @tap="handleMatchFeedbackTap($event, message, 'team', team, 'not_relevant')">不合适</text></view></view>
                  <view class="team-contact" :class="{ pending: teamContactBusy(team) }" @tap.stop="handleContactTap($event, team)"><text class="team-contact-label">{{ teamContactBusy(team) ? '发送中…' : (teamContactLabel(team) || '申请联系') }}</text></view>
                </view>
              </view>
              <view v-if="!isServiceProvider && message.result.recommendation_ready && message.result.outreach_brief?.opening" class="outreach-note"><text class="outreach-label">FIRST OUTREACH</text><text class="outreach-title">首次沟通可以这样开始</text><text class="outreach-opening">{{ message.result.outreach_brief.opening }}</text><text v-if="message.result.outreach_brief.context" class="outreach-context">{{ message.result.outreach_brief.context }}</text><view v-if="message.result.outreach_brief.questions?.length" class="outreach-questions"><text v-for="question in message.result.outreach_brief.questions" :key="question">{{ question }}</text></view></view>
              <view v-if="isServiceProvider && message.result.recommendation_ready && message.result.matches?.demands?.length" class="match-section demand-match-section">
                <view class="match-section-heading"><view><text class="match-section-kicker">匹配项目</text><text class="match-section-title">这些项目正在寻找相关服务</text></view><text class="match-section-count">{{ message.result.matches.demands.length }} 条</text></view>
                <view v-for="demand in message.result.matches.demands" :key="demand._id" class="demand-match-card" @tap="goMatchedDemand(demand)"><view class="demand-match-copy"><text class="demand-match-title">{{ demand.title }}</text><text class="demand-match-meta">{{ demand.company_name || '项目方' }} · {{ demand.region }} · {{ demand.match_percent }} 相近</text><view class="match-feedback"><text class="feedback-label">这条结果</text><text class="feedback-action" :class="{ selected: demand.feedback_action === 'shortlisted' }" @tap.stop="recordMatchFeedback(message, 'demand', demand, 'shortlisted')">有用</text><text class="feedback-action" :class="{ selected: demand.feedback_action === 'not_relevant' }" @tap.stop="recordMatchFeedback(message, 'demand', demand, 'not_relevant')">不合适</text></view></view><text class="demand-match-arrow mm-chevron"></text></view>
              </view>
              <view class="result-actions">
                <view v-if="!isServiceProvider && message.result.recommendation_ready" class="apply-button" @tap="applyResult(message.result)">发布这条需求 <text class="mm-chevron"></text></view>
                <text class="continue-button" @tap="openEditor(message)">{{ isServiceProvider ? '调整找单条件' : '补充或修改' }}</text>
              </view>
              <view v-if="linkedDemandId" class="linked-demand-action">
                <view class="linked-demand-copy">
                  <text class="linked-demand-label">这版内容对应一条已发布需求</text>
                  <text class="linked-demand-name">{{ linkedDemandLoading ? '正在读取需求…' : linkedDemandTitle }}</text>
                  <text class="linked-demand-hint">平台会按当前结果邀请几支团队，收到回复后再比较。</text>
                </view>
                <view class="invite-button" :class="{ disabled: invitingMessageId === message.id }" @tap="inviteMatchedTeams(message)">
                  <text>{{ invitingMessageId === message.id ? '邀请中…' : '邀请匹配团队' }}</text>
                </view>
              </view>
              <view v-if="message.proposalInvite" class="invite-result">
                <text>已邀请 {{ message.proposalInvite.created || 0 }} 支团队</text><text v-if="message.proposalInvite.reopened">，重新联系 {{ message.proposalInvite.reopened }} 支</text><text>，可以去需求详情查看回复。</text>
              </view>
            </view>
            <view v-if="message.error && !(message.id === aiMessageId && aiState === 'error')" class="retry-line" @tap="retryMessage(message)">重试这条</view>
          </view>
          <view class="message-avatar user-avatar" v-if="message.role === 'user'">我</view>
        </view>

        <view v-if="sending && !messages.some((message) => message.streaming)" class="message-row assistant">
          <view class="message-avatar">栖</view>
          <view class="message-content">
            <text class="message-label">AI 助手</text>
            <view class="message-ai-status"><AiHelperStatus state="pending" :stage="aiStage" :scene="aiScene" /></view>
          </view>
        </view>
      <view id="agent-tail-a" class="conversation-tail" /><view id="agent-tail-b" class="conversation-tail" />
      </view>
    </scroll-view>

    <scroll-view v-show="!hasUserMessage && !sending" class="quick-prompts" scroll-x>
      <view v-for="prompt in quickPrompts" :key="prompt" class="quick-prompt" @tap="sendPrompt(prompt)"><text>{{ prompt }}</text></view>
    </scroll-view>

    <view v-if="runtimeMenuOpen" class="runtime-menu-mask" @tap="closeRuntimeMenu" />

    <view class="composer">
      <view v-if="attachments.length" class="composer-attachments">
        <view v-for="attachment in attachments" :key="attachment.id || attachment.name" class="composer-attachment">
          <image v-if="attachment.kind === 'image' && attachment.preview" class="composer-attachment-preview" :src="attachment.preview" mode="aspectFill" />
          <view v-else class="composer-attachment-icon"><image :src="attachment.kind === 'image' ? '/static/icons/eye.svg' : '/static/icons/file.svg'" mode="aspectFit" /></view>
          <text class="composer-attachment-name">{{ attachment.name }}</text>
          <text class="composer-attachment-remove" @tap="removeAttachment(attachment)">×</text>
        </view>
      </view>
      <view class="composer-tools">
        <view class="attach-trigger" :class="{ disabled: attachmentBusy || sending }" @tap="chooseAttachment('image')"><image class="attach-trigger-icon" src="/static/icons/eye.svg" mode="aspectFit" /><text>图片</text></view>
        <view class="attach-trigger" :class="{ disabled: attachmentBusy || sending }" @tap="chooseAttachment('file')"><image class="attach-trigger-icon" src="/static/icons/plus.svg" mode="aspectFit" /><text>文件</text></view>
        <text class="attachment-hint">{{ attachmentBusy ? '正在上传…' : `最多 ${capabilities.attachments.max_files} 个，单个不超过 ${capabilities.attachments.max_size_mb}MB` }}</text>
      </view>
      <textarea
        ref="composerInput"
        v-model="inputText"
        class="composer-input"
        auto-height
        maxlength="500"
        :disabled="sending"
        :focus="inputFocused"
        :placeholder="composerPlaceholder"
        placeholder-class="composer-placeholder"
        @blur="inputFocused = false"
        :confirm-type="composerKeyType"
        :confirm-hold="true"
        @confirm="onComposerConfirm"
      />
      <view class="composer-bottom">
        <text class="composer-hint">{{ inputText.length }}/500<text class="desktop-key-hint"> · 回车发送，Shift + 回车换行</text></text>
        <view class="composer-actions">
          <view class="runtime-select" :class="{ open: runtimeMenuOpen, disabled: sending }" @tap="toggleRuntimeMenu">
            <image class="runtime-select-icon" src="/static/icons/chat.svg" mode="aspectFit" />
            <text class="runtime-select-model">{{ selectedModel?.label || '正在读取' }}</text>
            <text class="runtime-select-effort">{{ selectedReasoningLabel }}</text>
            <text class="runtime-select-caret mm-caret"></text>
          </view>
          <view class="send-button" :class="{ active: (inputText.trim() || attachments.length) && !sending, disabled: sending }" @tap="send">
          <text>{{ sending ? '处理中…' : '发送' }}</text><text class="send-arrow mm-chevron"></text>
          </view>
          <view v-if="runtimeMenuOpen" class="runtime-menu">
            <text class="runtime-menu-group">模型</text>
            <view v-for="(model, index) in capabilities.models" :key="model.id" class="runtime-model-option" :class="{ selected: selectedModelId === model.id, unavailable: !model.available, 'is-last': index === capabilities.models.length - 1 }" @tap.stop="selectModel(model)">
              <view class="runtime-model-copy"><text class="runtime-model-name">{{ model.label }}</text><text class="runtime-model-provider">{{ model.provider }}</text></view>
              <text v-if="!model.available" class="runtime-model-status">{{ model.status_label || '待配置' }}</text>
              <text v-else-if="selectedModelId === model.id" class="runtime-model-status active">使用中</text>
            </view>
            <text class="runtime-menu-group runtime-menu-group--divided">思考</text>
            <view class="runtime-menu-efforts">
              <view v-for="option in reasoningOptions" :key="option.id" class="runtime-option" :class="{ selected: selectedReasoning === option.id }" @tap.stop="selectReasoning(option.id)"><text>{{ option.label }}</text></view>
            </view>
            <text class="runtime-menu-note">模型密钥只保留在服务端；本次选择会随请求记录。</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
/**
 * AI 助手页。页面只负责组装各个 hooks、生命周期和输入框平台差异：
 *   useAgentMode         需求方 / 服务方两种模式的文案与结果说明
 *   useAgentRuntime      模型与思考强度
 *   useAgentAttachments  本轮附件
 *   useAgentConversation 对话、发送与流式回复、重试、编辑面板、带入发布页
 *   useAgentMatches      匹配结果的反馈、联系团队、邀约，以及关联的需求
 */
import { useBrowserComposer, useChatTail } from '@/utils/chat-composer'
import { nextTick, onMounted, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useNavTitle } from '@/hooks/useNavTitle'
import { useUserStore } from '@/stores/user'
import AgentMemoryPanel from '@/components/AgentMemoryPanel.vue'
import AiHelperStatus from '@/components/AiHelperStatus.vue'
import { useAgentMode } from '@/hooks/agent/useAgentMode'
import { useAgentRuntime } from '@/hooks/agent/useAgentRuntime'
import { useAgentAttachments } from '@/hooks/agent/useAgentAttachments'
import { displayValue, isResultReady, shouldShowResultCard, useAgentConversation } from '@/hooks/agent/useAgentConversation'
import { useAgentMatches } from '@/hooks/agent/useAgentMatches'

useNavTitle('titles.agent')
const userStore = useUserStore()
const memoryPanel = ref(null)
const sending = ref(false)
const { scrollAnchor, scrollToBottom } = useChatTail('agent')
let composerKeyType = 'send'
// #ifdef H5
// uni-h5's send mode consumes Shift+Enter and synthesizes confirm on keyup.
// Use standard textarea semantics on H5; our keydown handler owns submission.
composerKeyType = 'return'
// #endif

const mode = useAgentMode(userStore)
const {
  isServiceProvider,
  agentEyebrow,
  agentTitle,
  agentSubtitle,
  quickPrompts,
  composerPlaceholder,
  aiScene,
  resultActionTitle,
  resultActionDescription,
  conversationStateTitle,
  conversationStateDescription
} = mode
const runtime = useAgentRuntime({ userStore, sending })
const {
  capabilities,
  selectedModelId,
  selectedReasoning,
  runtimeMenuOpen,
  selectedModel,
  reasoningOptions,
  selectedReasoningLabel,
  toggleRuntimeMenu,
  closeRuntimeMenu,
  selectModel,
  selectReasoning
} = runtime
const attachmentState = useAgentAttachments({ sending })
const { attachments, attachmentBusy, removeAttachment, chooseAttachment } = attachmentState
const conversation = useAgentConversation({ userStore, mode, runtime, attachmentState, sending, scrollToBottom, memoryPanel })
const {
  messages,
  inputText,
  composerInput,
  inputFocused,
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
} = conversation
const {
  linkedDemandId,
  linkedDemandLoading,
  linkedDemandTitle,
  invitingMessageId,
  teamContactBusy,
  teamContactLabel,
  recordMatchFeedback,
  handleMatchFeedbackTap,
  handleContactTap,
  viewTeam,
  goMatchedDemand,
  inviteMatchedTeams,
  loadLinkedDemand
} = useAgentMatches({ persistConversation: conversation.persistConversation })

onMounted(() => {
  conversation.loadConversation()
  runtime.loadAgentCapabilities()
})
onLoad(loadDemandContext)

/** ?prefill= 预填输入框；?demandId= 关联一条已发布需求（之后联系团队走提案邀约）。 */
function loadDemandContext(query = {}) {
  const demandId = String(query?.demandId || '').trim()
  const prefill = String(query?.prefill || '').trim().slice(0, 500)
  if (prefill) nextTick(() => focusInput(prefill))
  return loadLinkedDemand(demandId)
}

function onComposerConfirm() {
  // #ifndef H5
  void send()
  // #endif
}
useBrowserComposer(composerInput, () => { void send() })

function initial(value) { return String(value || '团').trim().slice(0, 1) || '团' }
</script>

<style scoped>
.agent-page { display: flex; flex-direction: column; min-height: 100vh; height: 100vh; overflow: hidden; color: var(--ink); background: var(--page-bg); box-sizing: border-box; }
/* #ifdef H5 */
.agent-page { height: calc(100vh - 44px); }
/* #endif */
.agent-header { position:relative; z-index:1; display:flex; align-items:flex-start; justify-content:space-between; padding:22rpx 24rpx 18rpx; background:var(--surface); border-bottom:1rpx solid var(--surface-muted); box-shadow: none; }
.agent-header-copy { display:flex; flex-direction:column; min-width:0; }
.agent-eyebrow { color:var(--brand); font-size:20rpx; font-weight:700; letter-spacing:.08em; }
.agent-title { margin-top:6rpx; color:var(--ink); font-size:34rpx; font-weight: 600; letter-spacing:-.04em; }
.agent-subtitle { margin-top:6rpx; overflow:hidden; color:var(--ink-subtle); font-size:21rpx; text-overflow:ellipsis; white-space:nowrap; }
.clear-button { padding: 10rpx 14rpx; border: 1rpx solid var(--surface-muted); border-radius: 6rpx; color: var(--ink-faint); background: var(--surface); font-size: 21rpx; }
.message-scroll { flex: 1; min-height: 0; }
.conversation { padding:24rpx 20rpx 16rpx; }
.message-row { display:flex; align-items:flex-start; margin-bottom:22rpx; }
.message-row.user { justify-content: flex-end; }
.message-avatar { display: flex; align-items: center; justify-content: center; flex: 0 0 58rpx; width: 58rpx; height: 58rpx; margin-right: 14rpx; border-radius: 6rpx; color: #fff; background: var(--ink); font-size: 24rpx; font-weight: 600; box-shadow: none; }
.message-content { max-width:calc(100% - 72rpx); min-width:0; }
.message-row.user .message-content { max-width:82%; }
.message-row.user .message-content { display: flex; flex-direction: column; align-items: flex-end; }
.message-label { display: block; margin: 0 8rpx 7rpx; color: var(--ink-muted); font-size: 19rpx; }
.message-bubble { padding:16rpx 18rpx; border:1rpx solid var(--surface-muted); border-radius: 6rpx; color:var(--ink); background:var(--surface); font-size:26rpx; line-height:1.52; box-shadow: none; }
.message-row.user .message-bubble { border: 0; border-top-right-radius: 5rpx; color: #fff; background: var(--ink); box-shadow: none; }
.message-bubble.error { border-color: var(--surface-muted); color: var(--danger); background: var(--surface); }
.message-attachments { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8rpx; margin: 0 0 8rpx; }
.message-row.assistant .message-attachments { justify-content: flex-start; }
.message-attachment { display: flex; align-items: center; gap: 7rpx; max-width: 320rpx; padding: 7rpx 9rpx; border: 1rpx solid var(--surface-muted); border-radius: 10rpx; background: var(--surface); }
.message-attachment-image { width: 58rpx; height: 58rpx; border-radius: 8rpx; background: var(--page-bg); }
.message-attachment-icon,.composer-attachment-icon { display: flex; align-items: center; justify-content: center; width: 42rpx; height: 42rpx; flex: 0 0 auto; border-radius: 9rpx; color: var(--brand); background: var(--paper-warm); font-size: 17rpx; font-weight: 600; }
.message-attachment-copy { display: flex; flex-direction: column; min-width: 0; }
.message-attachment-name { max-width: 220rpx; overflow: hidden; color: var(--ink-soft); font-size: 17rpx; text-overflow: ellipsis; white-space: nowrap; }
.message-attachment-meta { margin-top: 3rpx; color: var(--ink-muted); font-size: 14rpx; }
.typing-bubble { display: flex; align-items: center; min-width: 76rpx; height: 62rpx; box-sizing: border-box; }
.typing-dot { width: 11rpx; height: 11rpx; margin: 0 4rpx; border-radius: 50%; background: var(--ink-subtle); opacity: .55; animation: typing 1.2s ease-in-out infinite; }
.typing-dot:nth-child(2) { animation-delay: .15s; }.typing-dot:nth-child(3) { animation-delay: .3s; }
.result-card { margin-top:12rpx; padding:18rpx; border:1rpx solid var(--surface-muted); border-radius: 6rpx; background:var(--surface); }
.result-card-head, .result-actions { display: flex; align-items: center; justify-content: space-between; }
.result-label { color: var(--ink-subtle); font-size: 22rpx; font-weight: 600; }.fallback-label { margin-left: 10rpx; padding: 4rpx 8rpx; border-radius: 7rpx; color: var(--warning); background: var(--paper-warm); font-size: 18rpx; }
	.result-confidence { color: var(--ink-subtle); font-size: 19rpx; }.result-meter { height: 8rpx; margin-top: 12rpx; overflow: hidden; border-radius: 8rpx; background: var(--surface-muted); }.result-meter-fill { height: 100%; border-radius: 8rpx; background: var(--ink); }
	.usage-credit-note { display: flex; align-items: center; justify-content: space-between; gap: 10rpx; margin-top: 10rpx; padding: 8rpx 10rpx; border: 1rpx solid var(--surface-muted); border-radius: 8rpx; color: var(--olive); background: var(--surface); font-size: 16rpx; line-height: 1.35; }
	.quality-summary { margin-top: 12rpx; padding: 12rpx; border-radius: 6rpx; background: var(--surface-muted); }.quality-summary.quality-ready { background: var(--page-bg); }.quality-summary.quality-needs_more { background: var(--page-bg); }.quality-head { display: flex; align-items: center; justify-content: space-between; }.quality-label { color: var(--brand); font-size: 19rpx; font-weight: 600; }.quality-ready .quality-label { color: var(--olive); }.quality-needs_more .quality-label { color: var(--warning); }.quality-score { color: var(--ink-subtle); font-size: 17rpx; }.quality-next { display: block; margin-top: 6rpx; color: var(--ink-muted); font-size: 17rpx; line-height: 1.45; }.quality-gaps { display: flex; flex-wrap: wrap; gap: 6rpx; margin-top: 8rpx; }.quality-gaps text { padding: 4rpx 7rpx; border-radius: 7rpx; color: var(--danger); background: rgba(255,255,255,.72); font-size: 15rpx; }
.result-summary { display: block; margin-top: 16rpx; color: var(--ink-soft); font-size: 25rpx; font-weight: 650; line-height: 1.5; }
.conversation-state { display:flex; align-items:flex-start; gap:10rpx; margin-top:14rpx; padding:12rpx; border:1rpx solid var(--surface-muted); border-radius: 6rpx; background:var(--surface); }.conversation-state.ready { border-color:var(--surface-muted); background:var(--surface); }.conversation-state-mark { display:flex; align-items:center; justify-content:center; width:30rpx; height:30rpx; flex:0 0 auto; border-radius:50%; color:var(--accent); background:var(--surface-muted); font-size:20rpx; font-weight: 600; }.conversation-state.ready .conversation-state-mark { color:var(--olive); background:var(--surface-muted); }.conversation-state-copy { display:flex; flex-direction:column; min-width:0; }.conversation-state-title { color:var(--danger); font-size:18rpx; font-weight: 600; }.conversation-state.ready .conversation-state-title { color:var(--olive); }.conversation-state-desc { margin-top:3rpx; color:var(--ink-muted); font-size:17rpx; line-height:1.4; }
	.result-facts { display: grid; grid-template-columns: 1fr 1fr; gap: 12rpx; margin-top: 16rpx; }.result-facts view { display: flex; flex-direction: column; padding: 12rpx; border-radius: 6rpx; background: var(--surface); }.result-facts view text:first-child { color: var(--ink-subtle); font-size: 18rpx; }.result-facts view text:last-child { margin-top: 4rpx; overflow: hidden; color: var(--ink-soft); font-size: 21rpx; text-overflow: ellipsis; white-space: nowrap; }
	.result-tags { display: flex; flex-wrap: wrap; gap: 8rpx; margin-top: 14rpx; }.result-tags text { padding: 5rpx 10rpx; border-radius: 8rpx; color: var(--ink-subtle); background: var(--paper-warm); font-size: 18rpx; }
	.result-missing { display: flex; align-items: center; gap: 10rpx; margin-top: 14rpx; padding: 12rpx; border-radius: 6rpx; color: var(--danger); background: var(--page-bg); font-size: 19rpx; }.missing-title { font-weight: 700; }.missing-copy { flex: 1; }
	.result-questions { display: flex; flex-wrap: wrap; gap: 8rpx; margin-top: 12rpx; }.questions-title { flex: 0 0 100%; color: var(--ink-muted); font-size: 18rpx; }.question-chip { padding: 7rpx 10rpx; border-radius: 9rpx; color: var(--ink-subtle); background: var(--paper-warm); font-size: 18rpx; }
	.phase-note { display: flex; gap: 12rpx; margin-top: 12rpx; padding: 12rpx 0; border-top: 1rpx solid var(--surface-muted); border-bottom: 1rpx solid var(--surface-muted); }.phase-label,.outreach-label { flex: 0 0 auto; color: var(--ink-faint); font: 700 16rpx/1.4 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .08em; }.phase-value,.phase-reason { display: block; }.phase-value { color: var(--ink-soft); font-size: 20rpx; font-weight: 700; }.phase-reason { margin-top: 4rpx; color: var(--ink-muted); font-size: 18rpx; line-height: 1.45; }.outreach-note { margin-top: 15rpx; padding: 16rpx; border: 1rpx solid var(--surface-muted); border-radius: 10rpx; background: var(--surface); }.outreach-title { display: block; margin-top: 6rpx; color: var(--ink); font-size: 22rpx; font-weight: 700; }.outreach-opening,.outreach-context { display: block; margin-top: 10rpx; color: var(--ink-soft); font-size: 19rpx; line-height: 1.6; }.outreach-context { color: var(--ink-subtle); }.outreach-questions { display: flex; flex-direction: column; gap: 5rpx; margin-top: 11rpx; padding-top: 10rpx; border-top: 1rpx solid var(--surface-muted); color: var(--ink-soft); font-size: 18rpx; line-height: 1.45; }
	.result-editor { margin-top: 15rpx; padding: 15rpx; border: 1rpx solid var(--surface-muted); border-radius: 6rpx; background: var(--surface); }.editor-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 12rpx; }.editor-title,.editor-desc { display: block; }.editor-title { color: var(--ink-soft); font-size: 21rpx; font-weight: 600; }.editor-desc { margin-top: 4rpx; color: var(--ink-faint); font-size: 17rpx; line-height: 1.4; }.editor-close { flex: 0 0 auto; color: var(--ink-subtle); font-size: 18rpx; }.editor-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10rpx; margin-top: 13rpx; }.editor-field { display: flex; flex-direction: column; min-width: 0; gap: 6rpx; padding: 10rpx; border-radius: 11rpx; background: var(--surface); }.editor-field-full { grid-column: 1 / -1; }.editor-field text { color: var(--ink-subtle); font-size: 17rpx; }.editor-field input,.editor-detail { width: 100%; color: var(--ink-soft); font-size: 20rpx; box-sizing: border-box; }.editor-detail { display: block; min-height: 78rpx; margin-top: 10rpx; padding: 11rpx; border: 1rpx solid var(--surface-muted); border-radius: 11rpx; background: var(--surface); line-height: 1.45; }.editor-placeholder { color: var(--ink-faint); }.editor-actions { display: flex; align-items: center; justify-content: space-between; margin-top: 13rpx; }.editor-cancel { color: var(--ink-faint); font-size: 18rpx; }.editor-submit { padding: 10rpx 13rpx; border-radius: 10rpx; color: #fff; background: var(--brand); font-size: 18rpx; font-weight: 700; }
	.match-strategy { display: block; margin-top: 6rpx; color: var(--ink-subtle); font-size: 16rpx; line-height: 1.35; }
  .match-section { margin-top: 16rpx; padding-top: 15rpx; border-top: 1rpx solid var(--surface-muted); }.match-section-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 10rpx; }.match-section-kicker,.match-section-title { display: block; }.match-section-kicker { color: var(--ink-muted); font-size: 16rpx; }.match-section-title { margin-top: 4rpx; color: var(--ink-soft); font-size: 21rpx; font-weight: 600; }.match-section-count { color: var(--brand); font-size: 17rpx; }.team-match-card { display: flex; align-items: flex-start; gap: 10rpx; margin-top: 10rpx; padding: 11rpx; border: 1rpx solid var(--surface-muted); border-radius: 6rpx; background: var(--surface); }.team-avatar { display: flex; align-items: center; justify-content: center; width: 46rpx; height: 46rpx; flex: 0 0 auto; margin-top: 2rpx; border-radius: 6rpx; color: #fff; background: var(--ink); font-size: 20rpx; font-weight: 600; }.team-main { min-width: 0; flex: 1; }.team-name-line { display: flex; align-items: center; justify-content: space-between; gap: 8rpx; }.team-name-wrap { display: flex; align-items: center; min-width: 0; gap: 6rpx; }.team-name { overflow: hidden; color: var(--ink-soft); font-size: 20rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }.ai-team-badge { flex: 0 0 auto; padding: 2rpx 6rpx; border-radius: 5rpx; color: var(--olive); background: rgba(82,97,83,.10); font-size: 13rpx; }.team-score { flex: 0 0 auto; color: var(--olive); font-size: 17rpx; font-weight: 700; }.team-meta { display: block; margin-top: 4rpx; overflow: hidden; color: var(--ink-subtle); font-size: 16rpx; text-overflow: ellipsis; white-space: nowrap; }.ai-team-hint { display: block; margin-top: 4rpx; color: var(--olive); font-size: 14rpx; }.match-reasons { display: flex; gap: 6rpx; margin-top: 6rpx; overflow: hidden; }.match-reasons text { overflow: hidden; padding: 3rpx 6rpx; border-radius: 6rpx; color: var(--ink-subtle); background: var(--surface); font-size: 14rpx; text-overflow: ellipsis; white-space: nowrap; }.team-contact { display: flex; align-items: center; justify-content: center; min-width: 136rpx; min-height: 64rpx; flex: 0 0 auto; padding: 0 12rpx; border-radius: 10rpx; color: #fff; background: var(--brand); font-size: 16rpx; line-height: 1.2; text-align: center; white-space: nowrap; position: relative; z-index: 2; overflow: visible; }.team-contact.pending { opacity: .62; }.team-contact-label { display: block; min-width: 5em; color: #fff !important; font-size: 16rpx; font-weight: 700; line-height: 1.2; text-align: center; white-space: nowrap; visibility: visible; }.demand-match-section { margin-top: 14rpx; }.demand-match-card { display: flex; align-items: center; justify-content: space-between; gap: 10rpx; margin-top: 10rpx; padding: 12rpx; border-radius: 6rpx; background: var(--surface); }.demand-match-title,.demand-match-meta { display: block; }.demand-match-title { overflow: hidden; color: var(--ink-soft); font-size: 20rpx; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }.demand-match-meta { margin-top: 5rpx; overflow: hidden; color: var(--ink-faint); font-size: 16rpx; text-overflow: ellipsis; white-space: nowrap; }.demand-match-arrow { flex: 0 0 auto; color: var(--ink-subtle); font-size: 24rpx; }
	.match-feedback { position: relative; z-index: 2; display: flex; align-items: center; gap: 8rpx; margin-top: 7rpx; }.feedback-label { color: var(--ink-faint); font-size: 15rpx; }.feedback-action { display: inline-flex; align-items: center; justify-content: center; min-height: 44rpx; padding: 3rpx 9rpx; border: 1rpx solid var(--surface-muted); border-radius: 7rpx; color: var(--ink-subtle); background: var(--surface); font-size: 15rpx; line-height: 1.2; }.feedback-action.selected { border-color: var(--surface-muted); color: var(--ink-subtle); background: var(--paper-warm); }.demand-match-copy { min-width: 0; flex: 1; }
	.result-actions { margin-top: 18rpx; }.apply-button { padding: 12rpx 16rpx; border-radius: 6rpx; color: #fff; background: var(--brand); font-size: 21rpx; font-weight: 700; }.apply-button text { margin-left: 6rpx; }.continue-button { color: var(--brand); font-size: 21rpx; }
.linked-demand-action { display:flex; align-items:center; gap:12rpx; margin-top:14rpx; padding:13rpx; border:1rpx solid var(--surface-muted); border-radius: 6rpx; background:var(--surface); }.linked-demand-copy { min-width:0; flex:1; }.linked-demand-label,.linked-demand-name,.linked-demand-hint { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }.linked-demand-label { color:var(--ink-muted); font-size:17rpx; }.linked-demand-name { margin-top:4rpx; color:var(--ink-soft); font-size:20rpx; font-weight: 600; }.linked-demand-hint { margin-top:4rpx; color:var(--ink-faint); font-size:16rpx; }.invite-button { flex:0 0 auto; padding:10rpx 13rpx; border-radius: 10rpx; color:#fff; background:var(--brand); font-size:18rpx; font-weight:700; }.invite-button.disabled { opacity:.6; }.invite-result { margin-top:9rpx; color:var(--olive); font-size:17rpx; line-height:1.45; }
.retry-line { margin-top: 10rpx; color: var(--danger); font-size: 20rpx; text-align: right; }
.quick-prompts { flex:0 0 auto; white-space:nowrap; padding:10rpx 20rpx 12rpx; background:var(--surface); border-top:1rpx solid var(--surface-muted); }.quick-prompt { display: inline-block; margin-right: 10rpx; padding: 11rpx 16rpx; border: 1rpx solid var(--surface-muted); border-radius: 8rpx; color: var(--ink-subtle); background: var(--surface); font-size: 21rpx; }
.composer { flex:0 0 auto; padding:12rpx 20rpx calc(12rpx + env(safe-area-inset-bottom)); background:var(--surface); border-top:1rpx solid var(--surface-muted); }.composer-attachments { display:flex; flex-wrap:wrap; gap:8rpx; margin-bottom:10rpx; }.composer-attachment { display:flex; align-items:center; gap:6rpx; max-width:310rpx; padding:6rpx 8rpx; border:1rpx solid var(--surface-muted); border-radius: 10rpx; background:var(--surface); }.composer-attachment-preview { width:46rpx; height:46rpx; border-radius: 7rpx; background:var(--page-bg); }.composer-attachment-name { max-width:210rpx; overflow:hidden; color:var(--ink-soft); font-size:17rpx; text-overflow:ellipsis; white-space:nowrap; }.composer-attachment-remove { padding:0 4rpx; color:var(--ink-muted); font-size:25rpx; line-height:1; }.composer-tools { display:flex; align-items:center; gap:10rpx; margin-bottom:10rpx; }.attach-trigger { display:flex; align-items:center; gap:3rpx; padding:7rpx 10rpx; border:1rpx solid var(--surface-muted); border-radius: 10rpx; color:var(--brand); background:var(--surface); font-size:18rpx; }.attach-trigger.disabled { opacity:.5; }.attach-trigger-icon { font-size:22rpx; line-height:1; }.attachment-hint { color:var(--ink-muted); font-size:16rpx; }.composer-input { width:100%; min-height:64rpx; max-height:180rpx; padding:14rpx 16rpx; box-sizing:border-box; border:1rpx solid var(--surface-muted); border-radius: 6rpx; color:var(--ink-soft); background:var(--page-bg); font-size:25rpx; line-height:1.45; }.composer-placeholder { color: var(--ink-muted); }.composer-bottom { display: flex; align-items: center; justify-content: space-between; margin-top: 10rpx; }.composer-hint { color: var(--ink-muted); font-size: 18rpx; }.send-button { display: flex; align-items: center; gap: 8rpx; padding: 11rpx 18rpx; border-radius: 6rpx; color: var(--ink-subtle); background: var(--page-bg); font-size: 21rpx; }.send-button.active { color: #fff; background: var(--ink); }.send-button.disabled { opacity: .7; }.send-arrow { font-size: 26rpx; font-weight: 600; }
@keyframes typing { 0%, 60%, 100% { transform: translateY(0); opacity: .45; } 30% { transform: translateY(-5rpx); opacity: 1; } }

/* Enterprise pass: 保留对话结构，收掉装饰性渐变，让“下一步”成为唯一视觉重点。 */
.agent-page { color: var(--ink); background: var(--page-bg); }
.agent-header { border-bottom-color: var(--surface-muted); box-shadow: none; }
.agent-eyebrow { color: var(--brand); }
.agent-title { color: var(--ink); }
.clear-button { border-color: var(--surface-muted); color: var(--ink-soft); background: var(--surface); border-radius: 8rpx; }
.message-avatar { width: 54rpx; height: 54rpx; flex-basis: 54rpx; margin-right: 12rpx; border-radius: 10rpx; background: var(--brand); box-shadow: none; }
.message-row.user .message-avatar { margin-right: 0; margin-left: 12rpx; background: var(--ink-soft); }
.message-bubble { border-color: var(--surface-muted); border-radius: 6rpx; color: var(--ink); box-shadow: none; }
.message-row.user .message-bubble { background: var(--brand); box-shadow: none; }
.message-attachment-icon,.composer-attachment-icon { border-radius: 8rpx; color: var(--brand); background: var(--paper-warm); }
.result-card { border-color: var(--surface-muted); border-top: 3rpx solid var(--brand); border-radius: 6rpx; background: var(--surface); }
.result-label { color: var(--brand); }
.result-meter-fill { background: var(--brand); }
.quality-summary { border: 1rpx solid var(--paper-warm); background: var(--surface); }
.result-tags text, .question-chip { color: var(--brand); background: var(--paper-warm); }
.editor-submit, .apply-button, .invite-button { border-radius: 8rpx; background: var(--brand); }
.team-avatar { border-radius: 10rpx; background: var(--brand); }
.team-contact { border-radius: 8rpx; background: var(--olive); }
.team-contact-label { display: block; min-width: 5em; color: #FFFFFF !important; font-size: 16rpx; font-weight: 700; line-height: 1.2; text-align: center; white-space: nowrap; visibility: visible; }
.match-section-count, .continue-button { color: var(--brand); }
.linked-demand-action { border-color: var(--surface-muted); border-radius: 10rpx; background: var(--surface); }
.linked-demand-name { color: var(--brand); }
.quick-prompts { border-top-color: var(--surface-muted); }
.quick-prompt { border-radius: 8rpx; color: var(--ink-soft); background: var(--surface); }
.composer { border-top-color: var(--surface-muted); }
.attach-trigger { border-radius: 8rpx; color: var(--brand); background: var(--surface); }
.composer-input { border-color: var(--surface-muted); border-radius: 8rpx; background: var(--surface); }
.send-button.active { border-radius: 8rpx; background: var(--brand); }

/* Quiet Intelligence v2：AI 以研究笔记呈现，用户输入只做轻量区分。 */
.agent-page { color: var(--ink); background: var(--page-bg); }
.agent-header {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 18rpx 28rpx;
  padding: 26rpx 36rpx 28rpx;
  border-bottom: 1rpx solid rgba(22, 25, 27, .11);
  background: var(--page-bg);
}
.agent-document-index { grid-column: 1 / -1; color: var(--ink-soft); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14rpx; letter-spacing: .13em; }
.agent-header-copy { min-width: 0; }
.agent-eyebrow { color: var(--ink-soft); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 15rpx; font-weight: 400; letter-spacing: .14em; }
.agent-title { max-width: 500rpx; margin-top: 10rpx; color: var(--ink); font-family: 'Songti SC', 'Noto Serif CJK SC', 'STSong', serif; font-size: 40rpx; font-weight: 400; letter-spacing: -.045em; line-height: 1.18; }
.agent-subtitle { margin-top: 12rpx; color: var(--ink-soft); font-size: 19rpx; font-weight: 400; }
.agent-header-actions { display: flex; flex-direction: column; align-items: flex-end; gap: 12rpx; }
.agent-session-state { color: var(--olive); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13rpx; letter-spacing: .1em; }
.clear-button { padding: 8rpx 0; border: 0; border-bottom: 1rpx solid rgba(90, 37, 48, .3); border-radius: 0; color: var(--brand); background: transparent; font-size: 17rpx; }

.message-scroll { background: var(--page-bg); }
.conversation { max-width: 660rpx; margin: 0 auto; padding: 40rpx 36rpx 28rpx; }
.message-row { margin-bottom: 42rpx; }
.message-row.assistant { display: block; padding-bottom: 34rpx; border-bottom: 1rpx solid rgba(22, 25, 27, .08); }
.message-avatar { display: none; }
.message-row.user .user-avatar { display: flex; width: 44rpx; height: 44rpx; flex: 0 0 44rpx; margin: 0 0 0 12rpx; border: 1rpx solid rgba(90, 37, 48, .18); border-radius: 4rpx; color: var(--brand); background: var(--paper-rose-deep); box-shadow: none; font-family: Georgia, serif; font-size: 17rpx; }
.message-content,
.message-row.assistant .message-content { width: 100%; max-width: 100%; }
.message-row.user .message-content { max-width: 78%; }
.message-label { margin: 0 0 12rpx; color: var(--ink-soft); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14rpx; letter-spacing: .12em; }
.message-bubble { padding: 0; border: 0; border-radius: 0; color: var(--ink); background: transparent; box-shadow: none; font-size: 25rpx; line-height: 1.75; }
.message-row.user .message-bubble { padding: 15rpx 18rpx; border: 1rpx solid rgba(94, 98, 100, .16); border-radius: 5rpx; color: var(--ink); background: var(--paper-warm); box-shadow: none; }
.message-bubble.error { padding: 14rpx; border-left: 3rpx solid var(--danger); color: var(--danger); background: rgba(158, 59, 59, .06); }
.message-attachment { border-color: rgba(22, 25, 27, .1); border-radius: 4rpx; background: var(--surface); }
.message-attachment-icon,
.composer-attachment-icon { border-radius: 3rpx; color: var(--ink-soft); background: var(--paper-warm); }

.result-ready-action { display: flex; align-items: flex-end; justify-content: space-between; gap: 18rpx; margin-top: 26rpx; padding: 18rpx 0; border-top: 1rpx solid rgba(22, 25, 27, .13); border-bottom: 1rpx solid rgba(22, 25, 27, .10); }
.result-ready-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 6rpx; }.result-ready-label { color: var(--ink-soft); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14rpx; letter-spacing: .12em; }.result-ready-title { overflow: hidden; color: var(--ink); font-family: 'Songti SC', 'STSong', serif; font-size: 26rpx; font-weight: 400; line-height: 1.35; text-overflow: ellipsis; white-space: nowrap; }.result-ready-desc { display: -webkit-box; overflow: hidden; color: var(--ink-soft); font-size: 18rpx; line-height: 1.5; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }.result-ready-actions { display: flex; flex: 0 0 auto; flex-direction: column; align-items: flex-end; gap: 12rpx; }.result-ready-detail { padding-bottom: 3rpx; border-bottom: 1rpx solid rgba(94, 98, 100, .28); color: var(--ink-soft); font-size: 17rpx; }.result-ready-primary { display: flex; align-items: center; gap: 9rpx; padding: 11rpx 13rpx; border: 1rpx solid var(--ink); border-radius: 4rpx; color: var(--surface); background: var(--ink); font-size: 18rpx; }.result-ready-primary:active { background: var(--brand); }

.result-card { margin-top: 28rpx; padding: 26rpx 0 10rpx; border: 0; border-top: 1rpx solid rgba(22, 25, 27, .14); border-bottom: 1rpx solid rgba(22, 25, 27, .1); border-radius: 0; background: transparent; }
.result-label,
.result-confidence { color: var(--ink-soft); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14rpx; letter-spacing: .1em; }
.fallback-label { border-radius: 3rpx; color: var(--ink-soft); background: var(--paper-warm); }
.result-meter { height: 3rpx; border-radius: 0; background: var(--surface-muted); }
.result-meter-fill { border-radius: 0; background: var(--brand); }
.result-summary { margin-top: 22rpx; color: var(--ink); font-family: 'Songti SC', 'STSong', serif; font-size: 31rpx; font-weight: 400; line-height: 1.45; }
.quality-summary { padding: 14rpx 0; border: 0; border-bottom: 1rpx solid rgba(22, 25, 27, .08); border-radius: 0; background: transparent; }
.quality-summary.quality-ready,
.quality-summary.quality-needs_more { background: transparent; }
.quality-label,
.quality-ready .quality-label { color: var(--olive); }
.quality-needs_more .quality-label { color: var(--danger); }
.quality-gaps text,
.result-tags text,
.question-chip { border-radius: 3rpx; color: var(--ink-soft); background: var(--paper-warm); }
.conversation-state,
.conversation-state.ready { padding: 14rpx 0; border: 0; border-bottom: 1rpx solid rgba(22, 25, 27, .08); border-radius: 0; background: transparent; }
.conversation-state-mark { border-radius: 3rpx; color: var(--danger); background: var(--paper-rose-deep); }
.conversation-state.ready .conversation-state-mark { color: var(--olive); background: rgba(82, 97, 83, .11); }
.result-facts { gap: 0; border-top: 1rpx solid rgba(22, 25, 27, .08); }
.result-facts view { padding: 16rpx 12rpx 16rpx 0; border-bottom: 1rpx solid rgba(22, 25, 27, .08); border-radius: 0; background: transparent; }
.result-facts view:nth-child(even) { padding-left: 16rpx; border-left: 1rpx solid rgba(22, 25, 27, .08); }
.result-missing { border-radius: 3rpx; color: var(--danger); background: rgba(158, 59, 59, .08); }
.result-editor { border-color: rgba(22, 25, 27, .11); border-radius: 4rpx; background: var(--surface); }
.editor-field { border-radius: 3rpx; background: var(--paper-warm); }
.editor-detail { border-radius: 3rpx; background: var(--surface); }
.editor-submit,
.apply-button,
.invite-button { border-radius: 4rpx; background: var(--brand); }
.continue-button,
.match-section-count { color: var(--brand); }
.match-section { padding-top: 24rpx; border-top-color: rgba(22, 25, 27, .1); }
.match-section-kicker { color: var(--ink-soft); font-family: ui-monospace, monospace; letter-spacing: .1em; }
.match-section-title { color: var(--ink); font-family: 'Songti SC', 'STSong', serif; font-size: 26rpx; font-weight: 400; }
.team-match-card,
.demand-match-card { margin-top: 0; padding: 20rpx 0; border: 0; border-bottom: 1rpx solid rgba(22, 25, 27, .08); border-radius: 0; background: transparent; }
.team-avatar { border-radius: 3rpx; color: var(--surface); background: var(--ink-soft); }
.team-name,
.demand-match-title { color: var(--ink); }
.team-score { color: var(--olive); }
.match-reasons text { border-radius: 3rpx; color: var(--ink-soft); background: var(--paper-warm); }
.team-contact { min-height: 58rpx; border: 1rpx solid var(--brand); border-radius: 4rpx; color: var(--brand); background: transparent; }
.team-contact-label { color: var(--brand) !important; font-weight: 500; }
.linked-demand-action { border-color: rgba(22, 25, 27, .11); border-radius: 4rpx; background: var(--surface); }
.linked-demand-name { color: var(--brand); }

.quick-prompts { padding: 12rpx 36rpx; border-top-color: rgba(22, 25, 27, .09); background: var(--page-bg); }
.quick-prompt { border-color: rgba(22, 25, 27, .12); border-radius: 4rpx; color: var(--ink-soft); background: transparent; }
.composer { padding: 16rpx 36rpx calc(16rpx + env(safe-area-inset-bottom)); border-top-color: rgba(22, 25, 27, .12); background: var(--surface); }
.attach-trigger { border: 0; border-bottom: 1rpx solid rgba(94, 98, 100, .28); border-radius: 0; color: var(--ink-soft); background: transparent; }
.composer-input { min-height: 74rpx; padding: 16rpx 0; border: 0; border-top: 1rpx solid rgba(22, 25, 27, .1); border-bottom: 1rpx solid rgba(22, 25, 27, .12); border-radius: 0; color: var(--ink); background: transparent; font-size: 24rpx; }
.send-button { border-radius: 4rpx; }
.send-button.active { border-radius: 4rpx; background: var(--brand); }

@media (max-width: 420px) {
  .agent-header { padding-right: 28rpx; padding-left: 28rpx; }
  .agent-title { font-size: 35rpx; }
  .agent-session-state { display: none; }
  .conversation { padding-right: 28rpx; padding-left: 28rpx; }
  .composer,
  .quick-prompts { padding-right: 28rpx; padding-left: 28rpx; }
  .result-ready-action { align-items: flex-start; flex-direction: column; }.result-ready-actions { width: 100%; align-items: center; flex-direction: row; justify-content: space-between; }.result-ready-primary { padding-right: 16rpx; padding-left: 16rpx; }
}

/* Agent runtime controls：模型与思考强度收进输入区底部的一个下拉，菜单向上展开。 */
/* 底部行整体抬到遮罩之上，这样菜单展开时触发条和发送按钮仍然可点。 */
.composer-bottom { position: relative; z-index: 70; }
.composer-actions { position: relative; display: flex; align-items: center; gap: 10rpx; }
/* 触发条不带外框：靠图标、分隔线和箭头表达可点，选中态改用酒红文字。 */
.runtime-select { display: flex; align-items: center; gap: 7rpx; max-width: 300rpx; min-height: 52rpx; box-sizing: border-box; padding: 0 4rpx; color: var(--ink-soft); background: transparent; transition: color .32s cubic-bezier(.19, 1, .22, 1); }
.runtime-select.open,
.runtime-select:active { color: var(--brand); }
.runtime-select.disabled { opacity: .5; }
.runtime-select-icon { width: 24rpx; height: 24rpx; flex: 0 0 24rpx; opacity: .7; }
.runtime-select-model { overflow: hidden; max-width: 170rpx; font-size: 19rpx; line-height: 1; text-overflow: ellipsis; white-space: nowrap; }
.runtime-select-effort { flex: 0 0 auto; padding-left: 8rpx; border-left: 1rpx solid rgba(22, 25, 27, .16); color: var(--ink-subtle); font-size: 17rpx; line-height: 1; }
.runtime-select.open .runtime-select-effort { border-left-color: rgba(90, 37, 48, .32); }
/* mm-caret 默认带 -6rpx 上边距给行内文本用，这里在 flex 行里居中对齐。 */
.runtime-select-caret { flex: 0 0 auto; margin: 0 0 0 4rpx; color: var(--ink-subtle); }
.runtime-select.open .runtime-select-caret { color: var(--brand); }

/* 遮罩只负责收起菜单，层级低于菜单，避免盖住触发条与选项的点击。 */
.runtime-menu-mask { position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 60; background: transparent; }
.runtime-menu { position: absolute; right: 0; bottom: calc(100% + 14rpx); z-index: 70; width: 470rpx; max-width: 80vw; box-sizing: border-box; padding: 18rpx 20rpx 16rpx; border: 1rpx solid rgba(22, 25, 27, .14); border-radius: 6rpx; background: var(--surface); }
.runtime-menu-group { display: block; color: var(--ink-subtle); font-size: 15rpx; letter-spacing: .28em; }
.runtime-menu-group--divided { margin-top: 20rpx; padding-top: 16rpx; border-top: 1rpx solid rgba(22, 25, 27, .1); }
.runtime-menu-group + .runtime-model-option,
.runtime-menu-group + .runtime-menu-efforts { margin-top: 10rpx; }
.runtime-model-option { display: flex; min-width: 0; align-items: center; gap: 10rpx; min-height: 62rpx; box-sizing: border-box; padding: 9rpx 0; border-bottom: 1rpx solid rgba(22, 25, 27, .07); }
.runtime-model-option.is-last { border-bottom: 0; }
.runtime-model-option.unavailable { opacity: .52; }
.runtime-model-copy { display: flex; min-width: 0; flex: 1 1 auto; flex-direction: column; gap: 3rpx; }
.runtime-model-name { overflow: hidden; color: var(--ink); font-size: 20rpx; line-height: 1.25; text-overflow: ellipsis; white-space: nowrap; }
.runtime-model-option.selected .runtime-model-name { color: var(--brand); }
.runtime-model-provider { overflow: hidden; color: var(--ink-subtle); font-size: 15rpx; line-height: 1.2; text-overflow: ellipsis; white-space: nowrap; }
.runtime-model-status { flex: 0 0 auto; padding: 3rpx 7rpx; border: 1rpx solid rgba(22, 25, 27, .14); border-radius: 3rpx; color: var(--ink-subtle); font-size: 14rpx; line-height: 1.2; }
.runtime-model-status.active { border-color: var(--brand); color: var(--surface); background: var(--brand); }
.runtime-menu-efforts { display: flex; flex-wrap: wrap; gap: 8rpx; }
.runtime-option { display: inline-flex; align-items: center; justify-content: center; min-width: 84rpx; min-height: 46rpx; box-sizing: border-box; padding: 0 14rpx; border: 1rpx solid rgba(22, 25, 27, .16); border-radius: 4rpx; color: var(--ink-soft); background: transparent; font-size: 18rpx; }
.runtime-option.selected { border-color: var(--brand); color: var(--surface); background: var(--brand); }
.runtime-menu-note { display: block; margin-top: 14rpx; color: var(--ink-faint); font-size: 14rpx; line-height: 1.5; }
.agent-page.brief-page .message-attachment-icon image,
.agent-page.brief-page .composer-attachment-icon image { width: 24rpx; height: 24rpx; opacity: .72; }
.agent-page.brief-page .attach-trigger-icon { width: 22rpx; height: 22rpx; }

/* Agent refinement v4：让对话成为页面主舞台，所有可变内容在自己的边界内收缩。 */
.agent-page.brief-page {
  min-height: 0;
  color: var(--ink);
  background: var(--paper-warm);
}
.agent-page.brief-page .agent-header {
  flex: 0 0 auto;
  box-sizing: border-box;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 16rpx 24rpx;
  padding: 24rpx 32rpx 22rpx;
  border-bottom-color: rgba(22, 25, 27, .13);
  background: var(--paper-warm);
}
.agent-page.brief-page .agent-header-copy,
.agent-page.brief-page .agent-header-actions,
.agent-page.brief-page .message-content,
.agent-page.brief-page .result-ready-copy,
.agent-page.brief-page .team-main { min-width: 0; }
.agent-page.brief-page .agent-title { max-width: 560rpx; }
.agent-page.brief-page .agent-subtitle {
  max-width: 560rpx;
  overflow: hidden;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.agent-page.brief-page .agent-header-actions { min-width: 116rpx; }
.agent-page.brief-page .agent-session-state {
  display: flex;
  align-items: center;
  gap: 6rpx;
  min-height: 28rpx;
  white-space: nowrap;
}
.agent-page.brief-page .agent-session-dot {
  color: var(--olive);
  font-family: Georgia, serif;
  font-size: 22rpx;
  line-height: 1;
}
.agent-page.brief-page .clear-button {
  min-height: 48rpx;
  padding: 8rpx 0 5rpx;
  box-sizing: border-box;
}
.agent-page.brief-page .message-scroll {
  flex: 1 1 auto;
  min-height: 0;
  height: auto;
  box-sizing: border-box;
  background: var(--paper-warm);
}
.agent-page.brief-page .conversation {
  width: 100%;
  max-width: 1120px;
  box-sizing: border-box;
  padding: 34rpx 32rpx 38rpx;
}
.agent-page.brief-page .message-row {
  min-width: 0;
  margin-bottom: 32rpx;
}
.agent-page.brief-page .message-row.assistant {
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
  padding-bottom: 28rpx;
}
.agent-page.brief-page .message-row.assistant .message-avatar {
  display: flex;
  width: 42rpx;
  height: 42rpx;
  flex: 0 0 42rpx;
  margin: 2rpx 0 0;
  border: 1rpx solid rgba(168, 138, 88, .46);
  border-radius: 50%;
  color: var(--brand);
  background: var(--surface-muted);
  box-shadow: none;
  font-family: Georgia, 'Songti SC', serif;
  font-size: 17rpx;
  font-weight: 500;
}
.agent-page.brief-page .message-row.assistant .message-content {
  width: auto;
  max-width: calc(100% - 54rpx);
  flex: 1 1 auto;
}
.agent-page.brief-page .message-row.user .message-content {
  width: auto;
  max-width: 78%;
}
.agent-page.brief-page .message-bubble,
.agent-page.brief-page .result-card,
.agent-page.brief-page .result-ready-action,
.agent-page.brief-page .outreach-note,
.agent-page.brief-page .linked-demand-action {
  max-width: 100%;
  box-sizing: border-box;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.agent-page.brief-page .usage-credit-note { border-color: rgba(82, 97, 83, .2); color: var(--olive); background: var(--page-bg); }
.agent-page.brief-page .message-bubble > text,
.agent-page.brief-page .result-summary,
.agent-page.brief-page .outreach-opening,
.agent-page.brief-page .outreach-context,
.agent-page.brief-page .conversation-state-desc,
.agent-page.brief-page .result-missing,
.agent-page.brief-page .missing-copy { overflow-wrap: anywhere; word-break: break-word; }
.agent-page.brief-page .message-attachments { max-width: 100%; }
.agent-page.brief-page .message-attachment { max-width: 100%; box-sizing: border-box; }
.agent-page.brief-page .message-attachment-copy { min-width: 0; flex: 1 1 auto; }
.agent-page.brief-page .message-attachment-name { max-width: 100%; }
.agent-page.brief-page .result-ready-action { min-width: 0; }
.agent-page.brief-page .result-ready-actions { min-width: 0; }
.agent-page.brief-page .result-ready-primary { max-width: 100%; white-space: nowrap; }
.agent-page.brief-page .team-match-card,
.agent-page.brief-page .demand-match-card { min-width: 0; max-width: 100%; box-sizing: border-box; }
.agent-page.brief-page .team-name-line,
.agent-page.brief-page .team-name-wrap { min-width: 0; }
.agent-page.brief-page .team-contact { min-width: 116rpx; padding-right: 9rpx; padding-left: 9rpx; }
.agent-page.brief-page .retry-line {
  display: inline-flex;
  align-items: center;
  min-height: 52rpx;
  margin-top: 12rpx;
  padding: 0 14rpx;
  border: 1rpx solid rgba(158, 59, 59, .24);
  border-radius: 4rpx;
  color: var(--danger);
  background: rgba(158, 59, 59, .055);
  font-size: 18rpx;
}
.agent-page.brief-page .quick-prompts {
  flex: 0 0 auto;
  width: 100%;
  box-sizing: border-box;
  overflow: hidden;
  padding: 14rpx 32rpx 16rpx;
  border-top-color: rgba(22, 25, 27, .10);
  background: var(--paper-warm);
}
.agent-page.brief-page .quick-prompt {
  max-width: 72%;
  overflow: hidden;
  box-sizing: border-box;
  text-overflow: ellipsis;
  vertical-align: middle;
  border-color: rgba(94, 98, 100, .20);
  color: var(--ink-soft);
  background: var(--surface);
}
.agent-page.brief-page .composer {
  flex: 0 0 auto;
  min-width: 0;
  box-sizing: border-box;
  padding: 18rpx 32rpx calc(18rpx + env(safe-area-inset-bottom));
  border-top-color: rgba(22, 25, 27, .14);
  background: var(--surface);
  box-shadow: none;
}
.agent-page.brief-page .composer-attachments,
.agent-page.brief-page .composer-tools { min-width: 0; }
.agent-page.brief-page .composer-attachment { max-width: 100%; box-sizing: border-box; }
.agent-page.brief-page .composer-attachment-name { min-width: 0; max-width: 240rpx; }
.agent-page.brief-page .composer-tools { flex-wrap: wrap; gap: 8rpx 10rpx; }
.agent-page.brief-page .attachment-hint {
  min-width: 0;
  flex: 1 1 160rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.agent-page.brief-page .composer-input {
  min-height: 84rpx;
  padding: 15rpx 0 13rpx;
  border-top-color: rgba(22, 25, 27, .14);
  border-bottom-color: rgba(22, 25, 27, .16);
  background: transparent;
}
.agent-page.brief-page .composer-bottom { gap: 16rpx; }
.agent-page.brief-page .composer-hint { flex: 0 0 auto; color: var(--ink-muted); }
.agent-page.brief-page .send-button {
  min-width: 128rpx;
  min-height: 68rpx;
  box-sizing: border-box;
  justify-content: center;
  border-radius: 4rpx;
  color: var(--ink-subtle);
  background: var(--surface-muted);
}
.agent-page.brief-page .send-button.active {
  color: var(--surface);
  background: var(--brand);
  box-shadow: none;
}
.agent-page.brief-page .send-button.disabled { box-shadow: none; }

/* 联系操作保持统一对比度，避免全局按钮底色与旧标签颜色叠加。 */
.agent-page.brief-page .team-contact {
  min-width: 132px;
  min-height: 44px;
  padding: 0 16px;
  border: 1px solid rgba(90, 37, 48, .42);
  border-radius: 3px;
  background: var(--paper-rose-deep);
  color: var(--brand);
}
.agent-page.brief-page .team-contact .team-contact-label {
  color: var(--brand) !important;
  font-size: 15px;
  font-weight: 600;
}
.agent-page.brief-page .team-contact:active { background: var(--surface-muted); }
.agent-page.brief-page .team-meta { white-space: normal; line-height: 1.6; }
.agent-page.brief-page .match-reasons { flex-wrap: wrap; }

@media (max-width: 700px) {
  .agent-page.brief-page .message-row.assistant { display: block; }
  .agent-page.brief-page .message-row.assistant .message-avatar { margin-bottom: 12px; }
  .agent-page.brief-page .message-row.assistant .message-content { width: 100%; max-width: 100%; }
  .agent-page.brief-page .team-match-card { flex-wrap: wrap; gap: 12px; }
  .agent-page.brief-page .team-main { flex: 1 1 calc(100% - 70px); }
  .agent-page.brief-page .team-contact { width: 100%; min-width: 0; }
}

@media (max-width: 420px) {
  .agent-page.brief-page .agent-header { gap: 14rpx; padding-right: 28rpx; padding-left: 28rpx; }
  .agent-page.brief-page .agent-header-actions { min-width: 92rpx; }
  .agent-page.brief-page .agent-session-state { display: none; }
  .agent-page.brief-page .agent-title { max-width: 430rpx; font-size: 36rpx; }
  .agent-page.brief-page .agent-subtitle { max-width: 430rpx; }
  .agent-page.brief-page .conversation { padding-right: 28rpx; padding-left: 28rpx; }
  .agent-page.brief-page .message-row.user .message-content { max-width: 82%; }
  .agent-page.brief-page .composer,
  .agent-page.brief-page .quick-prompts { padding-right: 28rpx; padding-left: 28rpx; }
  .agent-page.brief-page .composer-attachment-name { max-width: 190rpx; }
  .agent-page.brief-page .send-button { min-width: 116rpx; }
  .runtime-select { max-width: 236rpx; }
  .runtime-select-model { max-width: 118rpx; }
  .runtime-menu { width: 430rpx; }
}

/* 小助手状态行：贴在正在处理的回复上方，宽度跟随正文，不占页面固定区域。 */
.message-ai-status { max-width: 560px; margin: 0 0 10px; }

.agent-page.brief-page .message-scroll { height: 0; flex: 1 1 0; }
.agent-page.brief-page .message-bubble { padding: 12rpx 15rpx; border: 1px solid var(--surface-muted); border-radius: 10px; background: var(--surface); color: var(--ink); }
.agent-page.brief-page .message-row.user .message-bubble { background: var(--brand); color: var(--surface); }
.agent-page.brief-page .message-bubble.error { color: var(--danger); }
.agent-page.brief-page .message-label { color: var(--ink-soft); }
.agent-page.brief-page .message-row { margin-bottom: 18rpx; }
.agent-page.brief-page .message-row.assistant { padding-bottom: 12rpx; }
.conversation-tail { height: 1px; }
.desktop-key-hint { display: none; }
/* #ifdef H5 */
@media (min-width: 701px) { .desktop-key-hint { display: inline; } }
/* #endif */
</style>
