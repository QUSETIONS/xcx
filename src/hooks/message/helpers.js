/**
 * 消息收件箱的纯数据转换、优先级排序与跳转路由映射。
 */

const ACTIONABLE_LINK_TYPES = new Set([
  'lead', 'deal', 'deal_task', 'deal_meeting', 'proposal',
  'referral', 'friends', 'demand', 'order',
  'project', 'project_intro', 'project_matches'
])

const CONTEXT_MAP = {
  proposal: '有新的方案或报价等待确认',
  referral: '有人请求通过你建立引荐关系',
  friends: '有新的合作关系申请',
  lead: '有新的项目对接进展',
  deal_task: '项目中有待完成的协作事项',
  deal_meeting: '项目会议需要查看或确认',
  deal: '项目协作室有新的动态',
  demand: '需求状态发生了变化',
  order: '订单状态发生了变化',
  project: '有与你项目相关的新动态',
  project_intro: '有项目对接等待你确认',
  project_matches: '平台为你的项目找到了匹配项目'
}

const ICON_MAP = {
  system: '/static/icons/bell.svg',
  lead: '/static/icons/handshake.svg',
  deal: '/static/icons/shield.svg',
  interact: '/static/icons/chat.svg',
  proposal: '/static/icons/file.svg'
}

export function notificationLinkType(item) {
  return String(item?.link_type || item?.linkType || '').trim()
}

export function isActionableMessage(item) {
  const linkType = notificationLinkType(item)
  return ACTIONABLE_LINK_TYPES.has(linkType) || ['lead', 'deal', 'proposal'].includes(item?.type)
}

export function messageActionTone(item) {
  const linkType = notificationLinkType(item)
  if (['proposal', 'lead', 'referral', 'friends'].includes(linkType) || item?.type === 'proposal') return 'urgent'
  if (['deal', 'deal_task', 'deal_meeting'].includes(linkType) || item?.type === 'deal') return 'today'
  return 'soon'
}

export function messageActionLabel(item) {
  const linkType = notificationLinkType(item)
  if (linkType === 'proposal' || item?.type === 'proposal') return '处理提案'
  if (linkType === 'referral' || linkType === 'friends') return '查看申请'
  if (linkType === 'lead' || item?.type === 'lead') return '查看对接'
  if (linkType === 'project_intro' || linkType === 'project_matches') return '查看对接'
  if (linkType === 'project') return '查看项目'
  if (linkType === 'deal_task') return '处理待办'
  if (linkType === 'deal_meeting') return '查看日程'
  if (linkType === 'deal' || item?.type === 'deal') return '进入项目'
  if (linkType === 'demand') return '查看需求'
  if (linkType === 'order') return '查看订单'
  return '查看详情'
}

export function notificationContext(linkType) {
  return CONTEXT_MAP[linkType] || '有新的合作动态等待查看'
}

export function actionRank(item) {
  const toneRank = { urgent: 0, today: 1, soon: 2 }
  const sourceRank = item.source === 'agenda' ? 0 : 1
  return (toneRank[item.tone] ?? 3) * 10 + sourceRank
}

export function buildReminderItems(agendaItems, agendaMeetings, now = Date.now()) {
  const tasks = (agendaItems || [])
    .filter((item) => ['overdue', 'today', 'tomorrow'].includes(item.reminder))
    .map((item) => ({
      key: `task-${item._id}`,
      kind: 'task',
      dealId: item.deal_id,
      title: item.title || '项目待办',
      project: item.demand_title || '合作项目',
      tone: item.reminder === 'overdue' ? 'urgent' : item.reminder === 'today' ? 'today' : 'soon',
      meta: item.reminder === 'overdue' ? '已逾期' : item.reminder === 'today' ? '今天截止' : '明天截止'
    }))

  const meetings = (agendaMeetings || [])
    .filter((item) => item.status === 'scheduled')
    .map((item) => {
      const startsAt = new Date(item.starts_at).getTime()
      const minutes = Number.isFinite(startsAt) ? Math.round((startsAt - now) / 60000) : Number.POSITIVE_INFINITY
      return {
        key: `meeting-${item._id}`,
        kind: 'meeting',
        dealId: item.deal_id,
        title: item.title || '项目会议',
        project: item.demand_title || '合作项目',
        tone: minutes <= 60 ? 'urgent' : 'today',
        meta: minutes <= 60 ? '一小时内开始' : (item.starts_at || '').replace('T', ' ').slice(5, 16) || '待确认时间',
        timestamp: startsAt
      }
    })
    .filter((item) => Number.isFinite(item.timestamp) && item.timestamp >= now && item.timestamp <= now + 24 * 60 * 60 * 1000)

  return [...tasks, ...meetings].sort((left, right) => {
    const rank = { urgent: 0, today: 1, soon: 2 }
    return (rank[left.tone] ?? 3) - (rank[right.tone] ?? 3)
  })
}

export function buildActionableMessages(messages) {
  return (messages || [])
    .filter((item) => !item.read && isActionableMessage(item))
    .filter((item) => !['deal_task', 'deal_meeting'].includes(notificationLinkType(item)))
    .map((item) => {
      const linkType = notificationLinkType(item)
      return {
        key: `message-${item._id || item.id}`,
        source: 'message',
        message: item,
        tone: messageActionTone(item),
        title: item.title || '一条待处理通知',
        context: item.desc || notificationContext(linkType),
        meta: item.time || '',
        action: messageActionLabel(item)
      }
    })
}

export function getIcon(type) {
  return ICON_MAP[type] || '/static/icons/chat.svg'
}

export function actionIcon(item) {
  if (item?.kind === 'meeting') return '/static/icons/ticket.svg'
  if (item?.kind === 'task') return '/static/icons/tab/list.svg'
  return getIcon(item?.message?.type)
}

export function workspaceTargetUrl(value, tab = 'overview') {
  const dealId = String(value || '').split('::')[0]
  if (!dealId) return '/pages/deals/index'
  return `/pages/deals/workspace?id=${encodeURIComponent(dealId)}&tab=${tab}`
}

export function resolveMessageTargetUrl(item) {
  const linkType = item?.link_type || item?.linkType || ''
  const linkId = item?.link_id || item?.linkId || ''
  if (linkType === 'friends' || linkType === 'referral') return '/pages/network/friends'
  if (linkType === 'proposal') return '/pages/proposal/inbox'
  if (linkType === 'appeal') {
    const [targetType, targetId] = String(linkId).split('::')
    const query = targetType && targetId
      ? `?target_type=${encodeURIComponent(targetType)}&target_id=${encodeURIComponent(targetId)}`
      : ''
    return `/pages/governance/index${query}`
  }
  if (linkType === 'chat' && linkId) return `/pages/chat/index?userId=${encodeURIComponent(linkId)}`
  if (linkType === 'deal_task' && linkId) return workspaceTargetUrl(linkId, 'tasks')
  if (linkType === 'deal_meeting' && linkId) return workspaceTargetUrl(linkId, 'schedule')
  if (linkType === 'deal' && linkId) return workspaceTargetUrl(linkId)
  if (linkType === 'group' && linkId) return `/pages/network/detail?id=${encodeURIComponent(linkId)}`
  if ((linkType === 'post' || linkType === 'network_post') && linkId) return `/pages/community/detail?id=${encodeURIComponent(linkId)}`
  if (linkType === 'demand' && linkId) return `/pages/demand/detail?id=${encodeURIComponent(linkId)}`
  if (linkType === 'resource' && linkId) return `/pages/resource/detail?id=${encodeURIComponent(linkId)}`
  if (linkType === 'product' && linkId) return `/pages/mall/detail?id=${encodeURIComponent(linkId)}`
  if (linkType === 'order' && linkId) return `/pages/order/index?id=${encodeURIComponent(linkId)}`
  if (linkType === 'lead' && linkId) return '/pages/deals/index'
  if (linkType === 'project' && linkId) return `/pages/projects/detail?id=${encodeURIComponent(linkId)}`
  if (linkType === 'project_intro' || linkType === 'project_matches') return '/pages/projects/index'

  // 兼容旧通知：旧数据没有 link_type，保留原来的可用跳转。
  if (item?.type === 'lead' && linkId) return '/pages/deals/index'
  if (item?.type === 'deal' && linkId) return workspaceTargetUrl(linkId)
  if (item?.type === 'interact' && linkId) return `/pages/network/detail?id=${encodeURIComponent(linkId)}`
  return ''
}

export function openAgendaItem(item) {
  if (!item?.dealId) return
  const tab = item.kind === 'meeting' ? 'schedule' : 'tasks'
  uni.navigateTo({ url: `/pages/deals/workspace?id=${encodeURIComponent(item.dealId)}&tab=${tab}` })
}

export function openMessageTarget(item) {
  const url = resolveMessageTargetUrl(item)
  if (url) return uni.navigateTo({ url })
}
