import { describe, expect, it } from 'vitest'
import { confirmProjectWithdraw, needsPublicConsent, publicFingerprint } from '../src/utils/project-consent'

describe('项目公开授权', () => {
  const project = { visibility: 'anonymous', title: '产业项目', summary: '项目简介', industry: '制造', city: '上海', goals: ['industry'], consultation_question: '希望交流什么？', company_name: '私有企业', capital_note: '私有资金说明' }

  it('仅修改私有资金资料不要求重新确认公开', () => {
    const saved = publicFingerprint(project)
    expect(needsPublicConsent({ ...project, capital_note: '新的私有资金说明', invested_range: '500_2000w' }, saved)).toBe(false)
    expect(needsPublicConsent({ ...project, company_name: '新的私有企业' }, saved)).toBe(false)
  })

  it('公开内容和实名展示变动要求重新确认', () => {
    const saved = publicFingerprint(project)
    expect(needsPublicConsent({ ...project, summary: '新的项目简介' }, saved)).toBe(true)
    expect(needsPublicConsent({ ...project, visibility: 'named' }, saved)).toBe(true)
    expect(needsPublicConsent(project, '')).toBe(true)
    expect(needsPublicConsent({ ...project, visibility: 'private' }, saved)).toBe(false)
  })

  it('撤回公开前明确确认，取消操作不继续', async () => {
    expect(await confirmProjectWithdraw({ showModal: ({ success }) => success({ confirm: false }) })).toBe(false)
    expect(await confirmProjectWithdraw({ showModal: ({ success }) => success({ confirm: true }) })).toBe(true)
  })
})
