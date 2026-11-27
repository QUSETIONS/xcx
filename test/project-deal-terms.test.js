import { describe, it, expect } from 'vitest'
import { dealSummary, optionIndex, REVENUE_OPTIONS } from '../src/utils/project-deal-terms'
import { publicFingerprint } from '../src/utils/project-consent'

describe('项目交易条件', () => {
  it('列表摘要优先用后端标签，缺标签时按键回退', () => {
    expect(dealSummary({ deal_type_label: '寻找收购标的', revenue_label: '年营收 2 亿以上', profit_label: '净利润 2000–5000 万' }))
      .toBe('寻找收购标的 · 年营收 2 亿以上 · 净利润 2000–5000 万')
    expect(dealSummary({ deal_type: 'finance', revenue_band: 'lt_5000w' })).toBe('股权融资 · 年营收 5000 万以下')
    expect(dealSummary({})).toBe('')
  })
  it('未知键回到「暂不填写」', () => {
    expect(optionIndex(REVENUE_OPTIONS, 'nope')).toBe(0)
    expect(optionIndex(REVENUE_OPTIONS, 'ge_2e')).toBe(3)
  })
  it('改变公开范围或交易区间需要重新确认公开', () => {
    const base = { visibility: 'anonymous', title: 't', summary: 's', industry: 'i', city: 'c', goals: [], consultation_question: '' }
    const members = publicFingerprint({ ...base, audience: 'members' })
    expect(publicFingerprint({ ...base, audience: 'public' })).not.toBe(members)
    expect(publicFingerprint({ ...base, audience: 'members', revenue_band: 'ge_2e' })).not.toBe(members)
  })
})
