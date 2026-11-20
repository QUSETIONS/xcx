/**
 * 社群详情页（pages/network/detail）的展示用常量与纯函数：计数、日期、类型标签、头像颜色等。
 * 不依赖页面状态，单独测试。
 */
import { formatRelativeTime } from '@/utils/util'

export const AVATAR_COLORS = ['#16191B', '#5A2530', '#526153', '#A88A58', '#16191B']
export const COVER_PALETTES = ['#5E6264', '#9E3B3B', '#526153', '#A47B42', '#526153']

export const POST_TYPES = [
  { value: 'collab', label: '求合作' },
  { value: 'experience', label: '经验分享' },
  { value: 'event', label: '活动公告' },
  { value: 'question', label: '提个问题' }
]
export const POST_FILTERS = [{ value: 'all', label: '全部' }, ...POST_TYPES]
export const OPPORTUNITY_TYPES = [
  { value: 'collaboration', label: '合作伙伴' },
  { value: 'investment', label: '融资引荐' },
  { value: 'procurement', label: '采购供应' },
  { value: 'channel', label: '渠道场景' },
  { value: 'research', label: '联合研发' }
]
export const JOIN_INTENTS = ['项目合作', '资源互换', '经验分享', '参加活动']
export const DEFAULT_JOIN_INTENT = JOIN_INTENTS[0]

const GROUP_TYPE_LABELS = { circle: '人脉圈', community: '社群', branch: '分会' }
const GROUP_SHORT_NAMES = {
  'FOUNDER CIRCLE': '创始人圈',
  'CONTROLLER BRANCH': '实控人分会',
  'GROWTH COMMUNITY': '增长同业',
  'BRAND BRANCH': '市场与品牌',
  'PRIVATE DOMAIN': '私域运营'
}
const POST_TYPE_LABELS = { collab: '求合作', experience: '经验分享', event: '活动公告', question: '提问', general: '动态' }
const POST_TYPE_HINTS = {
  collab: '项目 / 资源 / 合作',
  experience: '方法 / 案例 / 复盘',
  event: '活动 / 见面 / 分会',
  question: '问题 / 投票 / 求建议',
  general: '项目 / 经验 / 合作'
}
const OPPORTUNITY_TYPE_LABELS = {
  collaboration: '合作伙伴',
  investment: '融资引荐',
  procurement: '采购供应',
  channel: '渠道场景',
  talent: '人才协作',
  research: '联合研发'
}

/** 12345 → "1.2万"，1500 → "1.5千"；非法或非正数显示 "0"。允许带千分位逗号的字符串。 */
export function formatCount(value) {
  const normalized = typeof value === 'string' ? value.replace(/[，,\s]/g, '') : value
  const count = Number(normalized)
  if (!Number.isFinite(count) || count <= 0) return '0'
  const compact = (number, unit) => `${number.toFixed(1).replace(/\.0$/, '')}${unit}`
  if (count >= 10000) return compact(count / 10000, '万')
  if (count >= 1000) return compact(count / 1000, '千')
  return String(Math.floor(count))
}

export function getInitial(value) {
  return String(value || '人').trim().slice(0, 1) || '人'
}

export function avatarColor(id) {
  return AVATAR_COLORS[String(id || '').charCodeAt(0) % AVATAR_COLORS.length]
}

/** 按社群 id/名称稳定地挑一种封面底色。 */
export function coverColor(group) {
  const seed = String(group?.id || group?._id || group?.name || 'network')
  const hash = [...seed].reduce((sum, char) => sum + char.charCodeAt(0), 0)
  return COVER_PALETTES[hash % COVER_PALETTES.length]
}

export function formatTime(value) {
  return formatRelativeTime(value)
}

function eventDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const pad2 = (number) => String(number).padStart(2, '0')

export function eventMonth(value) {
  const date = eventDate(value)
  return date ? `${date.getMonth() + 1}月` : '待定'
}

export function eventDay(value) {
  const date = eventDate(value)
  return date ? pad2(date.getDate()) : '--'
}

export function eventTime(value) {
  const date = eventDate(value)
  if (!date) return '时间待定'
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

export function groupTypeLabel(type) {
  return GROUP_TYPE_LABELS[type] || '社群'
}

export function groupShortName(group) {
  const shortName = String(group?.short_name || '').trim()
  return GROUP_SHORT_NAMES[shortName] || shortName || '社群'
}

export function postTypeLabel(type) {
  return POST_TYPE_LABELS[type] || '动态'
}

export function postTypeHint(type) {
  return POST_TYPE_HINTS[type] || '项目 / 经验 / 合作'
}

export function opportunityTypeLabel(type) {
  return OPPORTUNITY_TYPE_LABELS[type] || '合作机会'
}

/** "2026-11-19T08:00:00Z" → "2026-11-19" */
export function simpleDate(value) {
  return String(value || '').replace('T', ' ').slice(0, 10)
}

export function eventKey(event) {
  return event?.id || event?._id || ''
}

/** 后端在不同接口里用过 active_member_count / member_count / memberCount 三种字段名。 */
export function memberCountOf(group) {
  return Number(group?.active_member_count ?? group?.member_count ?? group?.memberCount ?? 0)
}

/** 本地改成员数时四种字段名一起更新，模板读哪一个都一致。 */
export function setMemberCount(group, value) {
  if (!group) return
  const count = Math.max(0, Number(value) || 0)
  group.member_count = count
  group.memberCount = count
  group.active_member_count = count
  group.activeMemberCount = count
}

/** 从一个 Set ref 里加入/移除 id；用新 Set 替换以触发响应式更新。 */
export function addPending(setRef, id) {
  setRef.value = new Set([...setRef.value, id])
}

export function removePending(setRef, id) {
  const next = new Set(setRef.value)
  next.delete(id)
  setRef.value = next
}
