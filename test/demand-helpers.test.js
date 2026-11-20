import { describe, it, expect } from 'vitest'
import {
  budgetLabel,
  displayDemandDescription,
  getHeatScore,
  getStars,
  proposalDelivery,
  proposalQuote,
  proposalTrust,
  resolveDecisionStageCopy,
  resolveDecisionStageIndex,
  resolveDecisionStages,
  resolveProposalDecisionCopy
} from '@/hooks/demand/detail-helpers'
import {
  buildSearchPayload,
  categoryNumber,
  formatCount,
  getHeatClass,
  hasSearchCondition,
  savedSearchSummary
} from '@/hooks/demand/list-helpers'

describe('demand detail helpers', () => {
  it('resolves decision stage index and stage copy accurately for owner and service provider', () => {
    const ownerStages = resolveDecisionStages(false)
    const providerStages = resolveDecisionStages(true)

    expect(resolveDecisionStageIndex({ isServiceProvider: false, demand: { status: 'pending' }, acceptedProposal: null, quotedCount: 0 })).toBe(0)
    expect(resolveDecisionStageIndex({ isServiceProvider: false, demand: { status: 'published' }, acceptedProposal: null, quotedCount: 0 })).toBe(1)
    expect(resolveDecisionStageIndex({ isServiceProvider: false, demand: { status: 'published' }, acceptedProposal: null, quotedCount: 2 })).toBe(2)
    expect(resolveDecisionStageIndex({ isServiceProvider: false, demand: { status: 'published' }, acceptedProposal: { _id: 'p1' }, quotedCount: 2 })).toBe(3)

    // Regression: previously detail.vue indexed computed Ref without .value, staying stuck on '需求确认'.
    expect(resolveDecisionStageCopy(ownerStages, 1)).toBe('收集方案')
    expect(resolveDecisionStageCopy(ownerStages, 2)).toBe('选择团队')
    expect(resolveDecisionStageCopy(ownerStages, 3)).toBe('项目协作')
    expect(resolveDecisionStageCopy(providerStages, 1)).toBe('询问 Agent')
    expect(resolveDecisionStageCopy(ownerStages, 99)).toBe('需求确认')
  })

  it('formats budget, stars, heat, and proposal metadata cleanly', () => {
    expect(budgetLabel({ quote_type: 'self', budget_min: 1000000, budget_max: 2000000 })).toBe('¥10,000–20,000')
    expect(budgetLabel({ quote_type: 'self', budget_min: 500000 })).toBe('约 ¥5,000')
    expect(budgetLabel({ quote_type: 'self' })).toBe('预算待沟通')
    expect(getHeatScore({ view_count: 1500 })).toBe(50)
    expect(getHeatScore({ view_count: 99999 })).toBe(100)
    expect(getStars(4.2)).toBe('★★★★☆')
    expect(getStars(8)).toBe('★★★★★')
    expect(displayDemandDescription({ description: '该项目仅用于演示资源对接流程' })).toBe('详情还没补全，先看看已有信息。')
    expect(displayDemandDescription({ description: '需要上海区域供应链合作伙伴' })).toBe('需要上海区域供应链合作伙伴')

    expect(resolveProposalDecisionCopy({ acceptedProposal: { _id: '1' }, quotedCount: 2, pendingCount: 1 })).toBe('已选择团队')
    expect(resolveProposalDecisionCopy({ acceptedProposal: null, quotedCount: 3, pendingCount: 1 })).toBe('3 份可比较')
    expect(resolveProposalDecisionCopy({ acceptedProposal: null, quotedCount: 0, pendingCount: 2 })).toBe('2 个进行中')
    expect(proposalQuote({ quote_amount: 12000 })).toBe('¥12,000')
    expect(proposalQuote({ quote_amount: 0 })).toBe('待沟通')
    expect(proposalTrust({ proposal_score_breakdown: { trust: 88 } })).toBe('88 / 100')
    expect(proposalTrust({ provider: { rating: 4.8 } })).toBe('4.8 分')
    expect(proposalDelivery({ milestones: [{ title: '需求确认' }, { title: '方案交付' }, { title: '复盘' }] })).toBe('需求确认；方案交付')
  })
})

describe('demand list helpers', () => {
  it('formats counts, category numbers, heat classes, and search payloads', () => {
    expect(categoryNumber({ id: 'cat_12' })).toBe(12)
    expect(formatCount(850)).toBe(850)
    expect(formatCount(1500)).toBe('1.5k')
    expect(formatCount(23400)).toBe('2.3w')
    expect(getHeatClass({ view_count: 2500 })).toBe('heat-hot')
    expect(getHeatClass({ view_count: 600 })).toBe('heat-medium')
    expect(getHeatClass({ view_count: 100 })).toBe('heat-normal')

    const emptyPayload = buildSearchPayload({ keyword: '  ', currentCatName: '', currentCat: null, currentRegion: '全国', currentQuoteType: null, currentSort: 'latest' })
    expect(hasSearchCondition(emptyPayload)).toBe(false)

    const validPayload = buildSearchPayload({ keyword: ' 供应链 ', currentCatName: '产业合作', currentCat: 'cat_11', currentRegion: '上海', currentQuoteType: 'self', currentSort: 'hot' })
    expect(hasSearchCondition(validPayload)).toBe(true)
    expect(validPayload.name).toBe('供应链 · 产业合作 · 上海')
    expect(savedSearchSummary({ keyword: '供应链', region: '上海' })).toBe('供应链 · 上海')
  })
})
