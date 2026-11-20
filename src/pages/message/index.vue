<template>
  <view class="page message-page">
    <view v-if="loadState === 'loading'" class="page-state">
      <text>{{ t('common.loading') }}</text>
    </view>
    <view v-else-if="loadState === 'error'" class="page-state error-state" @tap="reload">
      <image class="page-state-icon" src="/static/icons/alert.svg" mode="aspectFit" />
      <text>{{ t('common.loadFailed') }}</text>
      <text class="page-state-action">{{ t('common.retry') }}</text>
    </view>
    <view v-else class="message-content">
    <view class="header">
      <view><text class="header-kicker">ACTION INBOX</text><text class="header-title">{{ t('user.message') }}</text><text class="header-copy">先处理会影响项目推进的事，其余记录留在时间线里。</text></view>
      <view class="header-actions">
        <text class="subscribe-btn" @tap="enableSubscribe" v-if="subscribeTemplateIds.length">开启重要提醒</text>
        <text class="read-all-btn" @tap="readAll" v-if="unreadCount > 0">{{ t('message.readAll') }}</text>
      </view>
    </view>

    <view v-if="actionItems.length" class="action-desk">
      <view class="action-desk-head"><view><text class="reminder-kicker">ACTION REQUIRED</text><text class="reminder-title">{{ actionTitle }}</text></view><text class="reminder-count">{{ actionItems.length }} 项待处理</text></view>
      <view v-for="(item, index) in actionItems.slice(0, 3)" :key="item.key" class="action-row" :class="`action-${item.tone}`" @tap="handleActionItem(item)">
        <view class="action-index-cell"><image class="action-icon" :src="actionIcon(item)" mode="aspectFit" /><text class="action-index">0{{ index + 1 }}</text></view><view class="action-copy"><text>{{ item.title }}</text><text>{{ item.context }}<text v-if="item.meta"> · {{ item.meta }}</text></text></view><text class="action-label">{{ item.action }}</text>
      </view>
    </view>

    <view class="tab-bar">
      <text class="tab-item" :class="{ active: tab === 'all' }" @tap="tab = 'all'">{{ t('common.all') }}<text v-if="unreadCount" class="tab-count">{{ unreadCount }}</text></text>
      <text class="tab-item" :class="{ active: tab === 'system' }" @tap="tab = 'system'">{{ t('message.tabSystem') }}<text v-if="unreadFor('system')" class="tab-count">{{ unreadFor('system') }}</text></text>
      <text class="tab-item" :class="{ active: tab === 'lead' }" @tap="tab = 'lead'">{{ t('message.tabLead') }}<text v-if="unreadFor('lead')" class="tab-count">{{ unreadFor('lead') }}</text></text>
      <text class="tab-item" :class="{ active: tab === 'deal' }" @tap="tab = 'deal'">{{ t('message.tabDeal') }}<text v-if="unreadFor('deal')" class="tab-count">{{ unreadFor('deal') }}</text></text>
      <text class="tab-item" :class="{ active: tab === 'proposal' }" @tap="tab = 'proposal'">项目提案<text v-if="unreadFor('proposal')" class="tab-count">{{ unreadFor('proposal') }}</text></text>
      <text class="tab-item" :class="{ active: tab === 'interact' }" @tap="tab = 'interact'">{{ t('message.tabInteract') }}<text v-if="unreadFor('interact')" class="tab-count">{{ unreadFor('interact') }}</text></text>
    </view>

    <scroll-view class="list-scroll" :class="{ 'with-actions': actionItems.length }" scroll-y :refresher-enabled="true" :refresher-triggered="refreshing" @refresherrefresh="onRefresh">
      <view class="timeline-head"><text>ALL RECORDS</text><text>{{ timelineList.length }} 条记录</text></view>
      <view class="msg-list">
        <view class="msg-item card-press" v-for="item in timelineList" :key="item._id"
          :class="{ unread: !item.read }" @tap="readMsg(item)">
          <view class="msg-icon-box" :class="'type-' + item.type">
            <image class="msg-icon" :src="getIcon(item.type)" mode="aspectFit" />
          </view>
          <view class="msg-content">
            <view class="msg-top">
              <text class="msg-title">{{ item.title }}</text>
              <text class="msg-time">{{ item.time }}</text>
            </view>
            <text class="msg-desc">{{ item.desc }}</text>
          </view>
          <view class="msg-dot" v-if="!item.read"></view>
        </view>
      </view>
      <view v-if="!timelineList.length" class="empty">
        <image class="empty-icon" src="/static/icons/chat.svg" mode="aspectFit" />
        <text class="empty-text">{{ actionItems.length ? '待处理事项已置顶，其余记录会在这里沉淀。' : t('message.empty') }}</text>
      </view>
    </scroll-view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onHide, onShow, onUnload } from '@dcloudio/uni-app'
import { bridge } from '@/api/bridge'
import { useRequest } from '@/hooks/useRequest'
import { useNavTitle } from '@/hooks/useNavTitle'
import {
  actionIcon,
  actionRank,
  buildActionableMessages,
  buildReminderItems,
  getIcon,
  openAgendaItem,
  openMessageTarget
} from '@/hooks/message/helpers'
import { useMessageRealtime } from '@/hooks/message/useMessageRealtime'
import { useMessageSubscribe } from '@/hooks/message/useMessageSubscribe'
import { t } from '@/i18n'
import { isAuthError, toastError } from '@/utils/feedback'
import { useUserStore } from '@/stores/user'
import { requirePageLogin } from '@/utils/require-login'
useNavTitle('titles.message')

const tab = ref('all')
const refreshing = ref(false)
const userStore = useUserStore()

const messages = ref([])
const unreadCount = ref(0)
const agendaItems = ref([])
const agendaMeetings = ref([])
const agendaSummary = ref({ total: 0, overdue: 0, today: 0, tomorrow: 0, upcoming: 0, unscheduled: 0 })
let reloadInFlight = false
let lastReloadAt = 0

const { subscribeTemplateIds, loadSubscribeTemplates, enableSubscribe } = useMessageSubscribe()
const { setCursor, startRealtime, stopRealtime } = useMessageRealtime({ messages, unreadCount })

const unreadByType = computed(() => messages.value.reduce((result, item) => {
  if (!item.read) result[item.type] = (result[item.type] || 0) + 1
  return result
}, {}))

async function fetchMessages() {
  const [messageResult, agendaResult] = await Promise.all([
    bridge.notify.list(),
    bridge.deal.agenda().catch(() => ({ list: [], meetings: [], summary: {} }))
  ])
  return {
    messages: messageResult?.list || [],
    unreadCount: Number(messageResult?.unread) || 0,
    agenda: agendaResult || { list: [], meetings: [], summary: {} },
    cursor: messageResult?.cursor || ''
  }
}

const { state: loadState, run: loadRequest } = useRequest(fetchMessages)
const { run: refreshRequest } = useRequest(fetchMessages)
const { run: readRequest } = useRequest(async (id) => {
  await bridge.notify.read(id)
  return bridge.notify.unreadCount()
})
const { run: readAllRequest } = useRequest(async () => {
  await bridge.notify.readAll()
  return 0
})

async function applyMessages(data) {
  messages.value = data.messages || []
  unreadCount.value = data.unreadCount || 0
  agendaItems.value = data.agenda?.list || []
  agendaMeetings.value = data.agenda?.meetings || []
  agendaSummary.value = { ...agendaSummary.value, ...(data.agenda?.summary || {}) }
  setCursor(data.cursor || messages.value[0]?.cursor || messages.value[0]?.created_at || '')
}

async function reload() {
  if (reloadInFlight) return
  reloadInFlight = true
  try {
    if (!(await requirePageLogin(userStore, '登录后才能查看消息'))) return
    await loadSubscribeTemplates()
    await applyMessages(await loadRequest())
    startRealtime()
  } catch (error) {
    if (!isAuthError(error)) toastError(t('common.loadFailed'))
  } finally {
    reloadInFlight = false
    lastReloadAt = Date.now()
  }
}

onShow(() => {
  if (Date.now() - lastReloadAt < 5000) return
  void reload()
})
onHide(stopRealtime)
onUnload(stopRealtime)

const filteredList = computed(() => {
  if (tab.value === 'all') return messages.value
  return messages.value.filter(m => m.type === tab.value)
})

const reminderItems = computed(() => buildReminderItems(agendaItems.value, agendaMeetings.value))

const reminderTitle = computed(() => {
  if (agendaSummary.value.overdue) return `有 ${agendaSummary.value.overdue} 项需要尽快处理`
  if (agendaSummary.value.today) return `今天有 ${agendaSummary.value.today} 项待推进`
  return '接下来 24 小时的协作安排'
})

const actionableMessages = computed(() => buildActionableMessages(messages.value))

const actionItems = computed(() => [
  ...reminderItems.value.map((item) => ({
    ...item,
    source: 'agenda',
    context: item.project || '合作项目',
    action: item.kind === 'meeting' ? '查看日程' : '去处理'
  })),
  ...actionableMessages.value
].sort((left, right) => actionRank(left) - actionRank(right)))

const actionTitle = computed(() => {
  if (actionItems.value.some((item) => item.tone === 'urgent')) return '先处理这些紧急事项'
  if (actionItems.value.some((item) => item.source === 'message')) return '有新的协作申请与项目回应'
  return reminderTitle.value
})

const actionMessageIds = computed(() => new Set(actionableMessages.value
  .map((item) => String(item.message?._id || item.message?.id || ''))))

const timelineList = computed(() => filteredList.value
  .filter((item) => !actionMessageIds.value.has(String(item._id || item.id || ''))))

async function readMsg(item) {
  if (!item.read) {
    try {
      unreadCount.value = await readRequest(item._id)
      item.read = true
    } catch (error) {
      if (!isAuthError(error)) toastError(t('common.loadFailed'))
      return
    }
  }
  openMessageTarget(item)
}

function unreadFor(type) { return unreadByType.value[type] || 0 }

function handleActionItem(item) {
  if (item?.source === 'agenda') return openAgendaItem(item)
  if (item?.message) return readMsg(item.message)
}

async function readAll() {
  try {
    await readAllRequest()
    messages.value.forEach(m => { m.read = true })
    unreadCount.value = 0
    uni.showToast({ title: t('message.allRead'), icon: 'success' })
  } catch (error) {
    if (!isAuthError(error)) toastError(t('common.loadFailed'))
  }
}

async function onRefresh() {
  refreshing.value = true
  try {
    await applyMessages(await refreshRequest())
  } catch (error) {
    if (!isAuthError(error)) toastError(t('common.loadFailed'))
  } finally {
    refreshing.value = false
  }
}
</script>

<style scoped>
.page { display: flex; width: 100%; height: 100vh; min-height: 0; flex-direction: column; overflow-x: hidden; padding-bottom: 40rpx; color: var(--ink); background: var(--page-bg); box-sizing: border-box; }
/* #ifdef H5 */
.page { height: calc(100vh - 44px); }
/* #endif */
.message-content { display: flex; min-height: 0; flex: 1; flex-direction: column; }
.page-state { min-height: 0; flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16rpx; color: var(--ink-soft); }
.page-state-icon { width: 72rpx; height: 72rpx; }
.error-state { color: var(--danger); }
.page-state-action { font-size: 24rpx; color: var(--ink-soft); }
.header { display: flex; justify-content: space-between; align-items: flex-start; gap: 20rpx; padding: 30rpx 26rpx 23rpx; }
.header-kicker,.reminder-kicker { display: block; color: var(--ink-soft); font: 600 16rpx/1.2 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .12em; }
.header-title { display: block; margin-top: 8rpx; color: var(--ink); font-family: Georgia, 'Times New Roman', serif; font-size: 43rpx; font-weight: 500; }
.header-copy { display: block; margin-top: 8rpx; color: var(--ink-soft); font-size: 20rpx; line-height: 1.55; }
.header-actions { display: flex; align-items: center; gap: 18rpx; }
.subscribe-btn { padding: 7rpx 10rpx; border: 1rpx solid var(--surface-muted); color: var(--ink-soft); font-size: 19rpx; white-space: nowrap; }
.read-all-btn { padding-top: 7rpx; color: var(--brand); font-size: 20rpx; white-space: nowrap; }

.action-desk { margin: 0 24rpx 21rpx; border-top: 1rpx solid var(--accent-light); border-bottom: 1rpx solid var(--surface-muted); }
.action-desk-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; padding: 18rpx 0 10rpx; }.reminder-title { display: block; margin-top: 7rpx; color: var(--ink); font-size: 25rpx; font-weight: 600; }.reminder-count { padding-top: 8rpx; color: var(--warning); font: 500 21rpx/1 Georgia, 'Times New Roman', serif; white-space: nowrap; }
.action-row { display: grid; grid-template-columns: 34rpx minmax(0, 1fr) auto; align-items: center; column-gap: 12rpx; padding: 15rpx 0; border-top: 1rpx solid rgba(22, 25, 27, .09); }.action-index { color: var(--ink-faint); font: 500 17rpx/1 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .05em; }.action-copy { display: flex; min-width: 0; flex-direction: column; gap: 4rpx; }.action-copy text:first-child { overflow: hidden; color: var(--ink); font-size: 22rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }.action-copy text:last-child { overflow: hidden; color: var(--ink-soft); font-size: 17rpx; text-overflow: ellipsis; white-space: nowrap; }.action-label { padding-left: 10rpx; color: var(--ink-soft); font-size: 18rpx; white-space: nowrap; }.action-urgent .action-label { color: var(--danger); }.action-today .action-index { color: var(--ink-soft); }

.tab-bar { display: flex; overflow-x: auto; padding: 0 24rpx 16rpx; white-space: nowrap; }.tab-item { display: inline-flex; align-items: center; flex: 0 0 auto; padding: 10rpx 15rpx; border-bottom: 1rpx solid transparent; color: var(--ink-subtle); font-size: 22rpx; }.tab-item.active { border-bottom-color: var(--brand); color: var(--brand); font-weight: 600; }.tab-count { display: inline-block; min-width: 22rpx; margin-left: 5rpx; padding: 1rpx 5rpx; border-radius: 9rpx; color: var(--surface); background: var(--ink-soft); font-size: 15rpx; line-height: 1.25; text-align: center; vertical-align: middle; }

.list-scroll { flex: 1; min-height: 0; height: auto; padding: 0 24rpx; }.list-scroll.with-actions { min-height: 0; height: auto; }
.timeline-head { display: flex; align-items: center; justify-content: space-between; padding: 6rpx 0 13rpx; border-bottom: 1rpx solid rgba(22, 25, 27, .12); color: var(--ink-soft); font: 600 16rpx/1.2 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .12em; }.timeline-head text:last-child { color: var(--ink-muted); font-size: 17rpx; font-weight: 500; letter-spacing: 0; }
.msg-list { display: flex; flex-direction: column; }
.msg-item { display: flex; align-items: flex-start; margin-bottom: 10rpx; padding: 20rpx 14rpx; border-top: 1rpx solid rgba(22, 25, 27, .11); background: var(--surface); }.msg-item.unread { padding-left: 18rpx; border-top-color: var(--accent-light); background: var(--page-bg); }

.msg-icon-box { display: flex; width: 54rpx; height: 54rpx; align-items: center; justify-content: center; flex-shrink: 0; margin-right: 15rpx; background: var(--paper-rose); }.type-system { background: var(--paper-rose); }.type-lead { background: var(--paper-rose); }.type-deal { background: var(--paper-rose); }.type-interact { background: var(--paper-rose); }
.msg-icon { display: inline-flex; align-items: center; justify-content: center; width: 32rpx; height: 32rpx; font-size: 25rpx; line-height: 1; text-align: center; }

.msg-content { flex: 1; }
.msg-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8rpx; }
.msg-title { color: var(--ink); font-size: 25rpx; font-weight: 600; }.msg-time { flex: 0 0 auto; margin-left: 12rpx; color: var(--ink-subtle); font-size: 18rpx; }.msg-desc { color: var(--ink-soft); font-size: 20rpx; line-height: 1.55; }.msg-dot { width: 8rpx; height: 8rpx; flex-shrink: 0; margin-top: 8rpx; margin-left: 8rpx; border-radius: 50%; background: var(--danger); }

.empty { text-align: center; padding: 80rpx; }
.empty-icon { display: inline-flex; align-items: center; justify-content: center; width: 64rpx; height: 64rpx; margin-bottom: 16rpx; font-size: 40rpx; line-height: 1; }
.empty-text { color: var(--ink-subtle); font-size: 24rpx; }

/* 统一消息页的收缩规则，避免窄屏时文字和图标挤出容器。 */
.header > view:first-child,
.header-actions,
.action-copy,
.msg-content,
.msg-top { min-width: 0; }
.header > view:first-child { flex: 1; overflow: hidden; }
.header-actions { flex: 0 0 auto; }
.action-desk-head > view { min-width: 0; }
.msg-content { overflow: hidden; }
.msg-title,
.msg-desc { overflow: hidden; text-overflow: ellipsis; }
.msg-title { min-width: 0; flex: 1; white-space: nowrap; }
.msg-desc { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.msg-icon-box { overflow: hidden; box-sizing: border-box; }
.msg-icon { display: block; max-width: 100%; max-height: 100%; object-fit: contain; }
.page image { max-width: 100%; box-sizing: border-box; }
.list-scroll { flex: 1; min-height: 0; height: auto; }
.list-scroll.with-actions { min-height: 0; height: auto; }
</style>
