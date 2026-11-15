/**
 * 通用工具函数
 */

/**
 * 防抖：延迟执行，期间再次调用则重新计时
 * @param {Function} fn 目标函数
 * @param {number} delay 延迟毫秒
 * @returns {Function} 防抖后的函数（带 .cancel 方法）
 */
export function debounce(fn, delay = 300) {
  let timer = null
  const debounced = function (...args) {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => { fn.apply(this, args); timer = null }, delay)
  }
  debounced.cancel = function () { if (timer) { clearTimeout(timer); timer = null } }
  return debounced
}

/**
 * 节流：固定时间间隔内最多执行一次
 */
export function throttle(fn, interval = 300) {
  let last = 0
  return function (...args) {
    const now = Date.now()
    if (now - last >= interval) { last = now; fn.apply(this, args) }
  }
}

/**
 * 金额格式化：分 → 元
 */
export function formatYuan(fen) {
  if (fen == null) return '0'
  return (fen / 100).toFixed(2).replace(/\.00$/, '')
}

/**
 * 简单深拷贝（JSON 安全对象）
 */
export function deepClone(obj) {
  return obj == null ? obj : JSON.parse(JSON.stringify(obj))
}

// ============ 日期格式化（统一实现，消除页面重复）============

/**
 * 统一解析时间，避免各端 Date 解析差异：
 * - 纯日期 YYYY-MM-DD 按本地日期解析（new Date('2026-06-16') 会按 UTC 零点解析，负时区下少一天）；
 * - 不带时区的 YYYY-MM-DD HH:mm[:ss] 按本地时间逐段解析（iOS / 小程序 JSC 不认空格写法，会得到 Invalid Date）；
 * - 其余（时间戳、Date、带时区的 ISO）交给 Date。
 * 解析失败返回 null。
 */
export function toDate(t) {
  if (t === null || t === undefined || t === '') return null
  if (t instanceof Date) return Number.isNaN(t.getTime()) ? null : t
  const raw = String(t).trim()
  const local = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(raw)
  const d = local
    ? new Date(+local[1], +local[2] - 1, +local[3], +(local[4] || 0), +(local[5] || 0), +(local[6] || 0))
    : new Date(typeof t === 'number' ? t : raw)
  return Number.isNaN(d.getTime()) ? null : d
}

const pad2 = (n) => String(n).padStart(2, '0')

/**
 * 短日期：M/D （如 6/16）
 */
export function formatDate(t) {
  const d = toDate(t)
  return d ? `${d.getMonth() + 1}/${d.getDate()}` : ''
}

/**
 * 完整日期时间：Y-M-D HH:mm （如 2026-06-16 10:30）
 */
export function formatDateTime(t) {
  const d = toDate(t)
  return d ? `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}` : ''
}

/**
 * 完整日期：Y-M-D （如 2026-06-16）
 */
export function formatDateFull(t) {
  const d = toDate(t)
  return d ? `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}` : ''
}

/**
 * 相对时间：刚刚 / X小时前 / X天前 / M/D
 */
export function formatRelativeTime(t) {
  const d = toDate(t)
  if (!d) return ''
  const diff = (Date.now() - d.getTime()) / 3600000
  if (diff < 1) return '刚刚'
  if (diff < 24) return Math.floor(diff) + '小时前'
  if (diff < 168) return Math.floor(diff / 24) + '天前'
  return `${d.getMonth() + 1}/${d.getDate()}`
}

