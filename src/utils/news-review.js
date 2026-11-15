// 后台「资讯管理」的筛选与排序规则。
// 抽出来是因为这套逻辑决定了运营能不能及时看见自动流水线产出的草稿：
// 待审数量、待审是否置顶、自动抓取标记，任何一处静默失效都会让草稿堆在库里没人发现。

export const NEWS_STATUS_TABS = [
  { key: 'draft', label: '待审' },
  { key: 'published', label: '已发布' },
  { key: 'all', label: '全部' },
  { key: 'disabled', label: '已下线' }
]

const STATUS_LABELS = { draft: '待审', published: '已发布', disabled: '已下线' }

export function newsItemKey(item) {
  return String(item?._id || item?.id || '')
}

// 自动流水线写入的 id 形如 news_auto_<sha1 前 20 位>；人工新增的是 news_<时间戳>。
export function isAutoNews(item) {
  return newsItemKey(item).startsWith('news_auto_')
}

export function newsStatusLabel(status) {
  return STATUS_LABELS[status] || status || ''
}

export function countDraftNews(list) {
  return (Array.isArray(list) ? list : []).filter(item => item?.status === 'draft').length
}

// 待审永远排在前面，同状态按发布时间倒序。
// 否则草稿会被已发布内容挤到列表底部，而默认 tab 恰好是待审。
export function selectNewsRows(list, filter) {
  const rows = (Array.isArray(list) ? list : []).filter(item => filter === 'all' || item?.status === filter)
  const weight = item => (item?.status === 'draft' ? 0 : 1)
  return [...rows].sort(
    (a, b) => weight(a) - weight(b) || String(b?.published_at || '').localeCompare(String(a?.published_at || ''))
  )
}
