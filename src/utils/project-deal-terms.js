// 项目交易条件与公开范围的选项（与后端 services/projects/deal-terms.js 的键一致）。
export const DEAL_TYPE_OPTIONS = [
  { key: '', label: '不填写' },
  { key: 'acquire', label: '寻找收购标的' },
  { key: 'sell', label: '出让 / 寻求被并购' },
  { key: 'finance', label: '股权融资' },
  { key: 'cooperate', label: '业务合作' }
]
export const REVENUE_OPTIONS = [
  { key: '', label: '暂不填写' },
  { key: 'lt_5000w', label: '年营收 5000 万以下' },
  { key: '5000w_2e', label: '年营收 5000 万–2 亿' },
  { key: 'ge_2e', label: '年营收 2 亿以上' }
]
export const PROFIT_OPTIONS = [
  { key: '', label: '暂不填写' },
  { key: 'loss', label: '净利润亏损或持平' },
  { key: 'lt_2000w', label: '净利润 2000 万以下' },
  { key: '2000w_5000w', label: '净利润 2000–5000 万' },
  { key: 'ge_5000w', label: '净利润 5000 万以上' }
]
export const AUDIENCE_OPTIONS = [
  { key: 'members', label: '仅登录会员可见', desc: '推荐。注册登录的会员能看到，未登录访客看不到' },
  { key: 'public', label: '所有人可见', desc: '未登录访客也能在需求大厅看到' }
]

const labelOf = (options, key) => options.find((item) => item.key === key && key)?.label || ''

/** 列表行里的一句交易摘要，例如「寻找收购标的 · 年营收 2 亿以上 · 净利润 2000–5000 万」。 */
export function dealSummary(item = {}) {
  return [
    item.deal_type_label || labelOf(DEAL_TYPE_OPTIONS, item.deal_type),
    item.revenue_label || labelOf(REVENUE_OPTIONS, item.revenue_band),
    item.profit_label || labelOf(PROFIT_OPTIONS, item.profit_band)
  ].filter(Boolean).join(' · ')
}

export function optionIndex(options, key) {
  return Math.max(0, options.findIndex((item) => item.key === (key || '')))
}
