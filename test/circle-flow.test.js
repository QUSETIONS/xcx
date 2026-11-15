import { describe, it, expect } from 'vitest'
import { emptyCircleForm, circleFormFrom, circleStepIssue, circleSubmitIssue, circleExpiryText, isCircleAccount, isCirclePolicy } from '@/utils/circle-flow'
import { CIRCLE_TRACKS, CIRCLE_LEVELS, CIRCLE_SERVICES } from '../../Package/Circle/policy.mjs'
const full = () => ({ ...emptyCircleForm(), company: '成熟企业', contact: '联系人', title: '董事', city: '上海', business: '已有稳定业务并开展长期的客户交付。', evidence: '已有公开的交付案例和真实经营依据。', consent: true })
describe('合作圈表单与展示边界', () => {
 it('表单默认不公开、不确认授权，也不自动携带财务资料', () => { const f = emptyCircleForm(); expect(f.consent).toBe(false); expect(f.public_profile).toBe(false); expect(f).not.toHaveProperty('amount'); expect(f).not.toHaveProperty('bp') })
 it('账户资料转表单只取白名单，不把审核状态或后台说明带入写入', () => { const f = circleFormFrom({ company: '真实企业', status: 'approved', reviewed_by: 'admin', consent: 1, public_profile: 'true', optional: { ownership: '自主研发', revenue: '仅供内部核验的已存资料', injected_status: 'approved' } }); expect(f.company).toBe('真实企业'); expect(f.consent).toBe(true); expect(f.public_profile).toBe(false); expect(f).not.toHaveProperty('status'); expect(f.optional.revenue).toBe('仅供内部核验的已存资料'); expect(f.optional).not.toHaveProperty('injected_status') })
 it('空格不能绕过主体与业务必填，提示含对应步数与字段', () => { expect(circleStepIssue({ ...full(), contact: '   ' }, 1)).toMatchObject({ step: 1, field: 'contact' }); expect(circleStepIssue({ ...full(), business: '太短' }, 1).field).toBe('business') })
 it('正式送审逐步校验；可选财务空值不阻止申请', () => { expect(circleSubmitIssue(full())).toBe(null); expect(circleSubmitIssue({ ...full(), track: 'wrong' }).step).toBe(0); expect(circleSubmitIssue({ ...full(), evidence: '' })).toMatchObject({ step: 2, field: 'evidence' }); expect(circleSubmitIssue({ ...full(), consent: false })).toMatchObject({ step: 3, field: 'consent' }) })
 it('OPC通道不要求成熟经营核验文本，但仍需明确内部授权', () => { expect(circleSubmitIssue({ ...full(), track: 'opc', evidence: '' })).toBe(null) })
 it('过期、有效与异常日期区别展示，不把过期礼遇写成有效', () => { expect(circleExpiryText({ expires_at: '2026-01-01T00:00:00Z' }, Date.parse('2026-02-01'))).toContain('已于'); expect(circleExpiryText({ expires_at: '2027-01-01T00:00:00Z' }, Date.parse('2026-02-01'))).toContain('有效至'); expect(circleExpiryText({ expires_at: 'wrong' })).toBe('') })
 it('缺少实际账户状态、越权徽章或未知等级不作为已确认账户', () => { expect(isCircleAccount({})).toBe(false); expect(isCircleAccount({ admitted: false, status: 'none', badge: { tier: 'black' } })).toBe(false); expect(isCircleAccount({ admitted: true, status: 'approved', badge: { tier: 'diamond' } })).toBe(true) })
 it('畸形等级说明被拒绝，完整只读说明保留', () => { expect(isCirclePolicy({})).toBe(false); expect(isCirclePolicy({ tracks: CIRCLE_TRACKS, levels: CIRCLE_LEVELS, services: CIRCLE_SERVICES })).toBe(true) })
})
