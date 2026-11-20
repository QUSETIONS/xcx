/**
 * 项目协作室（pages/deals/workspace）的选项、状态文案和日期/提醒计算。纯函数，单独测试。
 * 日期一律按 Asia/Shanghai 计算「今天/明天」，与服务端的截止日期口径一致。
 */
import { baseURL } from '@/config/env'
import { getStoredSession } from '@/utils/session'

export const WORKSPACE_TABS = [
  { id: 'overview', label: '概览' },
  { id: 'conversation', label: '讨论' },
  { id: 'tasks', label: '待办' },
  { id: 'delivery', label: '交付' },
  { id: 'schedule', label: '日程' },
  { id: 'files', label: '文件' },
  { id: 'activity', label: '动态' }
]
export const MEMBER_ROLE_OPTIONS = [
  { value: 'participant', label: '协作成员' }, { value: 'investment', label: '投资方' },
  { value: 'channel', label: '渠道方' }, { value: 'technology', label: '技术团队' },
  { value: 'supplier', label: '供应商' }, { value: 'advisor', label: '顾问' },
  { value: 'observer', label: '观察成员' }
]
export const MEMBER_ACCESS_OPTIONS = [{ value: 'editor', label: '可编辑' }, { value: 'viewer', label: '仅查看' }]
export const VISIBILITY_OPTIONS = [
  { value: 'private', label: '仅项目方' },
  { value: 'circle', label: '圈内可见' },
  { value: 'invited', label: '受邀可见' },
  { value: 'confidential', label: '严格保密' }
]
export const CONFIDENTIALITY_OPTIONS = [
  { value: 'standard', label: '一般保密' },
  { value: 'sensitive', label: '敏感项目' },
  { value: 'nda', label: '保密协议' }
]
export const DEFAULT_FILE_OPTIONS = [{ value: 'view', label: '仅查看' }, { value: 'download', label: '可下载' }]
export const FILE_SCOPE_OPTIONS = [{ value: 'workspace', label: '全体成员' }, { value: 'restricted', label: '指定成员' }]
export const MEETING_TYPE_OPTIONS = [{ value: 'online', label: '线上会议' }, { value: 'offline', label: '线下会面' }, { value: 'hybrid', label: '线上线下' }]
export const PROJECT_STAGES = [
  { id: 'kickoff', index: 0, title: '合作启动', copy: '范围、成员与权限确认' },
  { id: 'alignment', index: 1, title: '对齐推进', copy: '会议、待办与方案展开' },
  { id: 'delivery', index: 2, title: '交付验收', copy: '节点、交付物与确认推进' },
  { id: 'review', index: 3, title: '归档复盘', copy: '成果沉淀与后续协作' }
]

const DAY_MS = 24 * 60 * 60 * 1000

export function initial(value) { return String(value || '协').trim().slice(0, 1) }
export function money(value) { return `¥${Number(value || 0).toLocaleString('zh-CN')}` }
export function roleLabel(role) { return ({ requester: '需求方', provider: '合作方', advisor: '顾问', member: '协作成员' })[role] || '协作成员' }
export function collaborationRoleLabel(role, fallback) { return ({ project_owner: '项目负责人', delivery_lead: '交付负责人', investment: '投资方', channel: '渠道方', technology: '技术团队', supplier: '供应商', advisor: '顾问', observer: '观察成员', participant: roleLabel(fallback) })[role] || roleLabel(fallback) }
export function accessLabel(level) { return ({ manager: '可管理', editor: '可编辑', viewer: '仅查看' })[level] || '可编辑' }
export function confidentialityLabel(value) { return ({ standard: '一般保密', sensitive: '敏感项目', nda: '保密项目' })[value] || '一般保密' }
export function visibilityLabel(value) { return ({ private: '仅项目方', circle: '圈内可见', invited: '受邀成员可见', confidential: '严格保密' })[value] || '受邀成员可见' }
export function milestoneLabel(status) { return ({ pending: '待开始', in_progress: '进行中', completed: '已完成' })[status] || '待确认' }
// accepted 由模板直接渲染 mm-check 字形，这里只返回文字状态。
export function deliverableMark(status) { return ({ submitted: '待', revision_requested: '改' })[status] || '待' }
export function deliverableStatusLabel(status) { return ({ submitted: '待验收', accepted: '已确认', revision_requested: '待修改' })[status] || '待确认' }
export function meetingTypeLabel(value) { return ({ online: '线上会议', offline: '线下会面', hybrid: '线上线下结合' })[value] || '项目会议' }
export function meetingStatusLabel(value) { return ({ scheduled: '已安排', completed: '已完成', cancelled: '已取消' })[value] || '待确认' }
export function meetingDate(value) { return String(value || '').slice(5, 10).replace('-', '/') || '待定' }
export function meetingTime(value) { return String(value || '').replace('T', ' ').slice(11, 16) || '时间待定' }
/** 无效时间排到最后。 */
export function meetingStartMs(meeting) { const timestamp = new Date(meeting?.starts_at || '').getTime(); return Number.isFinite(timestamp) ? timestamp : Number.MAX_SAFE_INTEGER }
export function meetingLocationPlaceholder(meeting) { return meeting?.meeting_type === 'offline' ? '地点待补充' : '会议链接待补充' }
export function meetingLinkActionLabel(meeting) { return meeting?.meeting_type === 'offline' ? '复制地点' : '复制链接' }
export function simpleDate(value) { return String(value || '').replace('T', ' ').slice(0, 10) || '待确认' }
export function simpleDateTime(value) { return String(value || '').replace('T', ' ').slice(0, 16) || '刚刚' }

/** 上海时区的 YYYY-MM-DD。 */
export function shanghaiDate(value = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(value)
  const fields = Object.fromEntries(parts.filter((item) => item.type !== 'literal').map((item) => [item.type, item.value]))
  return `${fields.year}-${fields.month}-${fields.day}`
}

/** 待办提醒档位：overdue / today / tomorrow / later（已完成或无截止日期为 later）。 */
export function taskReminder(task) {
  if (!task?.due_at || task.status === 'done') return 'later'
  const dueAt = String(task.due_at).slice(0, 10)
  const today = shanghaiDate()
  if (dueAt < today) return 'overdue'
  if (dueAt === today) return 'today'
  if (dueAt === shanghaiDate(new Date(Date.now() + DAY_MS))) return 'tomorrow'
  return 'later'
}

export function taskDueCopy(task) {
  const state = taskReminder(task)
  if (state === 'overdue') return '已逾期'
  if (state === 'today') return '今天截止'
  if (state === 'tomorrow') return '明天截止'
  return task?.due_at ? `截至 ${simpleDate(task.due_at)}` : '待安排'
}

/** 会议提醒档位：一小时内 soon，24 小时内 today，其余（含已开始）later。 */
export function meetingReminder(meeting) {
  if (meeting?.status !== 'scheduled') return 'later'
  const timestamp = new Date(meeting.starts_at || '').getTime()
  if (!Number.isFinite(timestamp)) return 'later'
  const minutes = Math.round((timestamp - Date.now()) / 60000)
  if (minutes < 0 || minutes > 24 * 60) return 'later'
  return minutes <= 60 ? 'soon' : 'today'
}

export function meetingDueCopy(meeting) {
  const state = meetingReminder(meeting)
  if (state === 'soon') return '一小时内开始'
  if (state === 'today') return '24 小时内开始'
  return ''
}

export function fileSize(value) { const size = Number(value || 0); return size > 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(size / 1024))} KB` }

export function fileKind(attachment = {}) {
  if (attachment.kind === 'image') return '图'
  const name = String(attachment.name || '').toLowerCase()
  if (name.endsWith('.pdf')) return 'PDF'
  if (/\.docx?$/.test(name)) return 'DOC'
  if (/\.xlsx?$/.test(name)) return 'XLS'
  if (/\.pptx?$/.test(name)) return 'PPT'
  return '文件'
}

/** 附件下载地址：已是完整 URL 时直接用，否则拼到 API 根地址下（需要带登录凭证访问）。 */
export function attachmentUrl(attachment = {}) {
  if (/^https?:\/\//i.test(String(attachment.url || ''))) return attachment.url
  const id = encodeURIComponent(attachment.id || attachment._id || '')
  return `${String(baseURL || '').replace(/\/+$/, '')}/attachments/${id}`
}

export function attachmentHeader() { const token = getStoredSession()?.token || ''; return token ? { Authorization: `Bearer ${token}` } : {} }

export function currentSessionUserId() {
  return String(getStoredSession()?.userInfo?.id || getStoredSession()?.user?.id || '').trim()
}
