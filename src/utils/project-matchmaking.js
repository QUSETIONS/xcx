/** 项目对接状态的展示文案（会员端与顾问后台共用）。 */
export function introductionLabel(intro) {
  if (!intro) return ''
  if (intro.status === 'connected') return '已建立对接，可在上方查看联系方式'
  if (intro.status === 'declined') return '本次对接已结束'
  return intro.my_response === 'accepted' ? '已申请，等待对方确认' : '有一条对接待你确认，见上方'
}

const RESPONSE = { pending: '待确认', accepted: '已同意', declined: '已婉拒' }
const STATUS = { pending: '进行中', connected: '已建立', declined: '已结束' }

/** 顾问后台一行对接记录的状态说明，例如「进行中 · A 已同意 / B 待确认」。 */
export function adminIntroductionLine(row) {
  if (!row) return ''
  const status = STATUS[row.status] || row.status
  if (row.status !== 'pending') return status
  return `${status} · ${row.a_owner || 'A'} ${RESPONSE[row.a_response] || ''} / ${row.b_owner || 'B'} ${RESPONSE[row.b_response] || ''}`
}

/** 综合分的来源说明，例如「综合 86% = 规则 80 · AI 92 各占一半」。 */
export function scoreBreakdown(item) {
  if (!item || item.ai_score === null || item.ai_score === undefined) return ''
  return `综合 ${item.score}% = 规则 ${item.rule_score} · AI ${item.ai_score} 各占一半`
}

/** AI 推断的交易条件，例如「交易类型：业务合作 · 营收：年营收 2 亿以上」。 */
export function inferredLine(inferred) {
  return (inferred?.fields || []).map((field) => `${field.label}：${field.value_label}`).join(' · ')
}
