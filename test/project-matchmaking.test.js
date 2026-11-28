import { describe, it, expect } from 'vitest'
import { introductionLabel, adminIntroductionLine } from '../src/utils/project-matchmaking'
import { resolveMessageTargetUrl, notificationContext } from '../src/hooks/message/helpers'

describe('项目对接', () => {
  it('会员端按状态与自己的确认情况给出文案', () => {
    expect(introductionLabel(null)).toBe('')
    expect(introductionLabel({ status: 'connected' })).toContain('已建立对接')
    expect(introductionLabel({ status: 'declined' })).toBe('本次对接已结束')
    expect(introductionLabel({ status: 'pending', my_response: 'accepted' })).toBe('已申请，等待对方确认')
    expect(introductionLabel({ status: 'pending', my_response: 'pending' })).toContain('待你确认')
  })

  it('顾问后台写明双方各自的确认状态', () => {
    expect(adminIntroductionLine({ status: 'pending', a_owner: '收购方', a_response: 'accepted', b_owner: '出让方', b_response: 'pending' }))
      .toBe('进行中 · 收购方 已同意 / 出让方 待确认')
    expect(adminIntroductionLine({ status: 'connected' })).toBe('已建立')
  })

  it('对接与匹配提醒能跳到对应页面', () => {
    expect(resolveMessageTargetUrl({ link_type: 'project', link_id: 'project_1' })).toBe('/pages/projects/detail?id=project_1')
    expect(resolveMessageTargetUrl({ link_type: 'project_intro', link_id: 'pintro_1' })).toBe('/pages/projects/index')
    expect(resolveMessageTargetUrl({ link_type: 'project_matches', link_id: 'project_1' })).toBe('/pages/projects/index')
    expect(notificationContext('project_intro')).toBe('有项目对接等待你确认')
  })
})

import { scoreBreakdown } from '../src/utils/project-matchmaking'
describe('AI 匹配度', () => {
  it('有 AI 分时说明综合分来源，没有时不显示', () => {
    expect(scoreBreakdown({ score: 86, rule_score: 80, ai_score: 92 })).toBe('综合 86% = 规则 80 · AI 92 各占一半')
    expect(scoreBreakdown({ score: 70, rule_score: 70, ai_score: null })).toBe('')
  })
})

import { inferredLine } from '../src/utils/project-matchmaking'
describe('AI 推断的交易条件', () => {
  it('逐项列出推断值，没有推断时为空', () => {
    expect(inferredLine({ fields: [{ label: '交易类型', value_label: '业务合作' }, { label: '营收', value_label: '年营收 2 亿以上' }] })).toBe('交易类型：业务合作 · 营收：年营收 2 亿以上')
    expect(inferredLine(null)).toBe('')
  })
})
