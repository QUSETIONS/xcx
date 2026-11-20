import { quoteLabel } from '@/utils/i18n-maps'
import { ENV } from '@/utils/env'

export const PROPOSAL_STATUS_MAP = {
  invited: '已邀约',
  viewed: '已查看',
  quoted: '已报价',
  accepted: '已选中',
  declined: '已婉拒',
  closed: '已关闭',
  expired: '已过期',
  withdrawn: '已撤回'
}

export const DEMAND_OWNER_DECISION_STAGES = [
  { id: 'brief', index: 0, title: '需求确认', copy: '范围与合作条件明确' },
  { id: 'proposal', index: 1, title: '收集方案', copy: '邀请合适团队提交回应' },
  { id: 'selection', index: 2, title: '选择团队', copy: '并排比较报价与交付' },
  { id: 'workspace', index: 3, title: '项目协作', copy: '进入协作室持续推进' }
]

export const SERVICE_PROVIDER_DECISION_STAGES = [
  { id: 'brief', index: 0, title: '了解需求', copy: '确认项目范围与公开条件' },
  { id: 'agent', index: 1, title: '询问 Agent', copy: '先确认合作城市与边界' },
  { id: 'contact', index: 2, title: '申请联系', copy: '双方确认是否继续对接' },
  { id: 'workspace', index: 3, title: '推进合作', copy: '进入协作室持续沟通' }
]

export function resolveDecisionStages(isServiceProvider) {
  return isServiceProvider ? SERVICE_PROVIDER_DECISION_STAGES : DEMAND_OWNER_DECISION_STAGES
}

export function resolveDecisionStageIndex({ isServiceProvider, demand, acceptedProposal, quotedCount }) {
  if (isServiceProvider) return demand?.status === 'published' ? 1 : 0
  if (acceptedProposal) return 3
  if (quotedCount > 0) return 2
  if (demand?.status === 'published') return 1
  return 0
}

export function resolveDecisionStageCopy(stages, stageIndex) {
  return stages?.[stageIndex]?.title || '需求确认'
}

export function resolveProposalDecisionCopy({ acceptedProposal, quotedCount, pendingCount }) {
  if (acceptedProposal) return '已选择团队'
  if (quotedCount > 0) return `${quotedCount} 份可比较`
  const pending = Number(pendingCount || 0)
  return pending ? `${pending} 个进行中` : '等待回应'
}

export function formatQuote(type) {
  return quoteLabel(type)
}

export function formatDate(timestamp) {
  if (!timestamp) return ''
  const d = new Date(timestamp)
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`
}

export function budgetLabel(item) {
  if (item?.quote_type !== 'self') return formatQuote(item?.quote_type)
  const min = Number(item?.budget_min || 0) / 100
  const max = Number(item?.budget_max || 0) / 100
  if (min && max) return `¥${min.toLocaleString('zh-CN')}–${max.toLocaleString('zh-CN')}`
  return min || max ? `约 ¥${(min || max).toLocaleString('zh-CN')}` : '预算待沟通'
}

export function getHeatScore(demand) {
  return demand ? Math.min(100, Math.round((Number(demand.view_count || 0) / 3000) * 100)) : 0
}

export function getStars(rating) {
  const r = Math.max(0, Math.min(5, Math.round(Number(rating || 0))))
  return '★'.repeat(r) + '☆'.repeat(5 - r)
}

export function displayDemandDescription(item) {
  const description = String(item?.description || '').trim()
  if (
    !description ||
    description.includes('该项目仅用于演示资源对接流程') ||
    description.includes('包含具体要求、时间节点和交付物标准')
  ) {
    return '详情还没补全，先看看已有信息。'
  }
  return description
}

export function resolveCurrentUserId(userStore) {
  if (userStore?.userId) return String(userStore.userId)
  try {
    const stored = uni.getStorageSync('user') || uni.getStorageSync('user_store')
    const state = typeof stored === 'string' ? JSON.parse(stored) : stored
    const id = state?.userInfo?.id || state?.userInfo?.openid || state?.id
    if (id) return String(id)
  } catch {
    // 真实接口会在未登录时返回登录提示；Mock 环境保留本地演示收藏。
  }
  return ENV.USE_MOCK ? 'demo_user_001' : ''
}

export function proposalStatusLabel(status) {
  return PROPOSAL_STATUS_MAP[status] || status || '待处理'
}

export function proposalInitial(name) {
  return String(name || '团').trim().slice(0, 1) || '团'
}

export function proposalQuote(item) {
  return Number(item?.quote_amount) > 0 ? `¥${Number(item.quote_amount).toLocaleString('zh-CN')}` : '待沟通'
}

export function proposalTrust(item) {
  const trust = Number(item?.proposal_score_breakdown?.trust)
  if (trust > 0) return `${trust} / 100`
  const rating = Number(item?.provider?.rating || 0)
  return rating > 0 ? `${rating.toFixed(1)} 分` : '资料待补充'
}

export function proposalDelivery(item) {
  const milestones = Array.isArray(item?.milestones) ? item.milestones : []
  return milestones.length
    ? milestones.slice(0, 2).map((part) => part.title).filter(Boolean).join('；') || `${milestones.length} 个节点`
    : '待补充交付节点'
}
