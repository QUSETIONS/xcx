export function newsTime(value) {
  if (!value) return '时间待更新'
  const raw = String(value).trim()
  // Date-only sources did not disclose a publication time; do not invent 08:00.
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw.replace(/-/g, '/')
  const normalized = raw.replace(' ', 'T')
  const date = new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized) ? normalized : normalized + 'Z')
  if (Number.isNaN(date.getTime())) return '时间待更新'
  // 资讯按北京时间（UTC+8，无夏令时）显示，不随访问设备的时区变化。
  const beijing = new Date(date.getTime() + 8 * 3600 * 1000)
  return `${beijing.getUTCFullYear()}/${beijing.getUTCMonth() + 1}/${beijing.getUTCDate()} ${String(beijing.getUTCHours()).padStart(2, '0')}:${String(beijing.getUTCMinutes()).padStart(2, '0')}`
}

export function isActivityPreview(item) {
  return item?.tag === '主题预览' || String(item?.id || item?._id || '').startsWith('activity_preview_')
}

export function activitySummary(item) {
  const text = item?.desc || item?.subtitle || ''
  return isActivityPreview(item) ? text.split('\n').find(line => line.startsWith('交流方向：'))?.replace(/^交流方向：/, '') || text : text
}
