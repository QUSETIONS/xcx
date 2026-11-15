/**
 * 活动中心列表的展示逻辑（纯函数，便于测试）。
 *
 * 线上活动数据里 cover 可能是 emoji、color 是旧色板、end 只是「3天后」这类文本，
 * 这里统一做防御：封面只认 http(s) 或站内绝对路径，底色按类型映射到品牌色板，
 * 倒计时只根据真实的 ends_at 计算，没有有效截止时间就不显示。
 */

export function isValidCoverUrl(url) {
  return /^(https?:\/\/|\/(?!\/))\S+$/i.test(String(url || '').trim())
}

// 品牌色板：墨 / 酒红 / 金 / 灰绿，按活动类型稳定映射，不采用数据里的旧色值。
const PALETTE = ['#5A2530', '#16191B', '#A88A58', '#5E6264']
const TYPE_TONE = { coupon: 0, discount: 0, member: 2, invite: 1, task: 3, rank: 1 }

export function campaignTone(item = {}) {
  const type = String(item.type || '')
  if (type in TYPE_TONE) return PALETTE[TYPE_TONE[type]]
  const key = String(item.id || item._id || item.title || '')
  let hash = 0
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return PALETTE[hash % PALETTE.length]
}

/** 封面缺失时显示的单字标记：取标题第一个非空白、非符号字符。 */
export function campaignMonogram(item = {}) {
  const match = String(item.title || '').match(/[\p{L}\p{N}]/u)
  return match ? match[0].toUpperCase() : '活'
}

export function parseTime(value) {
  if (value === null || value === undefined || value === '') return NaN
  if (typeof value === 'number') return value
  const raw = String(value).trim()
  // iOS / 小程序不认 "2026-10-01 18:00"，补成 ISO 形式。
  const normalized = /^\d{4}-\d{2}-\d{2} \d/.test(raw) ? raw.replace(' ', 'T') : raw
  return new Date(normalized).getTime()
}

/** 在列表中找出最近一个尚未结束、且有有效 ends_at 的活动。 */
export function pickCountdownCampaign(list = [], now = Date.now()) {
  let best = null
  let bestEnd = Infinity
  for (const item of list || []) {
    const end = parseTime(item?.ends_at)
    if (!Number.isFinite(end) || end <= now) continue
    const start = parseTime(item?.starts_at)
    if (Number.isFinite(start) && start > now) continue
    if (end < bestEnd) {
      best = item
      bestEnd = end
    }
  }
  return best ? { campaign: best, endsAt: bestEnd } : null
}

/** 把剩余毫秒数拆成 天 / 时 / 分 / 秒（两位补零），已结束返回 null。 */
export function splitRemaining(ms) {
  const total = Math.floor(Number(ms) / 1000)
  if (!(total > 0)) return null
  const pad = (n) => String(n).padStart(2, '0')
  return {
    d: Math.floor(total / 86400),
    h: pad(Math.floor((total % 86400) / 3600)),
    m: pad(Math.floor((total % 3600) / 60)),
    s: pad(total % 60)
  }
}

export function campaignDetailUrl(item = {}) {
  const id = String(item.id || item._id || '').trim()
  return id ? `/pages/campaign/detail?id=${encodeURIComponent(id)}` : ''
}

/** 卡片底部的时间说明：优先真实 ends_at，其次后台填写的 end 文本。 */
export function campaignEndText(item = {}, now = Date.now()) {
  const end = parseTime(item.ends_at)
  if (Number.isFinite(end)) {
    if (end <= now) return '已结束'
    const date = new Date(end)
    return `${date.getMonth() + 1}月${date.getDate()}日截止`
  }
  return String(item.end || item.end_text || '').trim() || '时间待更新'
}
