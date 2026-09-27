import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import AccountAuth from '@/components/AccountAuth.vue'
import MemberPage from '@/pages/member/index.vue'
import InformationPage from '@/pages/information/index.vue'
import ServicesPage from '@/pages/services/index.vue'
import AgentPlansPage from '@/pages/agent-plans/index.vue'
import { AGENT_PLANS } from '@/data/agent-plans'
import userPageSource from '@/pages/user/index.vue?raw'
import pagesConfig from '@/pages.json'
import { legalBundle } from '@/utils/legal-bundle'
import { LEGAL_DOCUMENTS, LEGAL_DOCUMENT_VERSION } from '@/config/legal'

const mocks = vi.hoisted(() => ({
  register: vi.fn(), requestCode: vi.fn(), preview: vi.fn(), member: vi.fn(), news: vi.fn(), campaigns: vi.fn(), legal: vi.fn(),
  user: { userInfo: { usage_credits: 3 }, isLoggedIn: true }
}))
vi.mock('@/stores/user', () => ({ useUserStore: () => ({ ...mocks.user, register: mocks.register }) }))
vi.mock('@/hooks/useNavTitle', () => ({ useNavTitle: () => {} }))
vi.mock('@dcloudio/uni-app', () => ({ onLoad: () => {} }))
vi.mock('@/utils/require-login', () => ({ requirePageLogin: async () => true }))
vi.mock('@/api/bridge', () => ({ bridge: {
  user: { requestRegisterCode: mocks.requestCode }, intake: { invitePreview: mocks.preview },
  member: { current: mocks.member }, information: { news: mocks.news, activities: mocks.campaigns }, config: { legal: mocks.legal }
} }))

const wrappers = []
function render(component, props = {}) {
  const wrapper = mount(component, { props })
  wrappers.push(wrapper)
  return wrapper
}
beforeEach(() => {
  vi.clearAllMocks()
  mocks.member.mockResolvedValue({ certification_level: 'C', tier: 'pro', name: '优享级', expire: '2999-10-15' })
  mocks.news.mockResolvedValue([])
  mocks.campaigns.mockResolvedValue([])
  legalBundle.value = { version: LEGAL_DOCUMENT_VERSION, documents: LEGAL_DOCUMENTS }
  mocks.legal.mockResolvedValue(legalBundle.value)
})
afterEach(() => { wrappers.splice(0).forEach(wrapper => wrapper.unmount()); vi.useRealTimers() })

describe('参考图改版实际交互', () => {
  it('邀请入口先选择甲乙方，跳转独立页面时保留邀请码', async () => {
    mocks.preview.mockResolvedValue({ reward_options: [] })
    const wrapper = render(AccountAuth, { inviteCode: 'ABC123' })
    await flushPromises()
    expect(wrapper.findAll('.party-choice')).toHaveLength(2)
    expect(wrapper.find('.primary-btn').exists()).toBe(false)
    await wrapper.findAll('.party-choice')[1].trigger('tap')
    expect(uni.navigateTo).toHaveBeenCalledWith({ url: '/pages/user/register-b?invite_code=ABC123' })
  })

  it.each([['capital', '甲方注册', 'demand_owner'], ['project', '乙方注册', 'service_provider']])('%s 注册页面固定身份，验证码和同意门禁有效', async (party, title, workflow) => {
    vi.useFakeTimers()
    mocks.register.mockResolvedValue({})
    const wrapper = render(AccountAuth, { fixedParty: party })
    expect(wrapper.text()).toContain(title)
    expect(wrapper.findAll('.party-choice')).toHaveLength(0)
    expect(wrapper.text()).not.toContain('平台使用方式')
    await wrapper.find('input[placeholder="请输入姓名或常用称呼"]').setValue('测试用户')
    await wrapper.find('input[placeholder="请输入11位手机号"]').setValue('13900000001')
    await wrapper.find('input[placeholder="至少8位，包含字母和数字"]').setValue('TestPass123')
    await wrapper.find('input[placeholder="再输入一次密码"]').setValue('TestPass123')
    await wrapper.find('input[placeholder="请填写实际公司、机构或团队名称"]').setValue('测试机构')
    await wrapper.find('input[placeholder="例如：市场负责人"]').setValue('负责人')
    await wrapper.find('input[placeholder="例如：上海"]').setValue('上海')
    await wrapper.find('.optional-registration').trigger('tap')
    await wrapper.find('input[placeholder="可以单独填写邀请人的姓名"]').setValue('邀请人测试')
    await wrapper.find('.primary-btn').trigger('tap')
    expect(mocks.register).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('请选择你的机构或业务类型')
    expect(wrapper.text()).toContain(party === 'capital' ? 'VC / 创投机构' : '行业协会')
    if (party === 'project') expect(wrapper.text()).not.toContain('私募证券基金')
    await wrapper.findAll('.org-option')[0].trigger('tap')
    await wrapper.find('.primary-btn').trigger('tap')
    expect(mocks.register).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('请先阅读并同意用户协议和隐私政策')
    await wrapper.find('.consent-row').trigger('tap')
    expect(wrapper.find('.form-error').exists()).toBe(false)
    const fieldLabels = wrapper.findAll('.field-label').map(item => item.text())
    expect(fieldLabels.at(-1)).toBe('短信验证码')
    await wrapper.find('.primary-btn').trigger('tap')
    expect(mocks.register).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('请输入6位短信验证码')
    await wrapper.find('input[placeholder="请输入6位验证码"]').setValue('012345')
    await wrapper.find('.primary-btn').trigger('tap')
    await flushPromises()
    expect(mocks.register).toHaveBeenCalledWith(expect.objectContaining({ registration_party: party, organization_type: party === 'capital' ? 'capital' : 'project', organization_subtype: party === 'capital' ? 'VC / 创投机构' : '项目企业', workflow_role: workflow, code: '012345', agreement_consent: true }))
    expect(mocks.register.mock.calls[0][0]).not.toHaveProperty('inviter_name')
    expect(JSON.stringify(mocks.register.mock.calls[0][0])).not.toContain('邀请人测试')
    await vi.advanceTimersByTimeAsync(300)
    expect(uni.reLaunch).toHaveBeenCalledWith({ url: '/pages/intake/index' })
  })

  it('乙方可自行填写其他业务类型，但没有投资机构快捷标签', async () => {
    const wrapper = render(AccountAuth, { fixedParty: 'project' })
    expect(wrapper.findAll('.org-option').map((item) => item.text())).not.toContain('私募证券基金')
    await wrapper.findAll('.org-option').at(-1).trigger('tap')
    expect(wrapper.find('.organization-custom-input').exists()).toBe(true)
    await wrapper.find('input[placeholder="请输入姓名或常用称呼"]').setValue('测试用户')
    await wrapper.find('input[placeholder="请输入11位手机号"]').setValue('13900000001')
    await wrapper.find('input[placeholder="至少8位，包含字母和数字"]').setValue('TestPass123')
    await wrapper.find('input[placeholder="再输入一次密码"]').setValue('TestPass123')
    await wrapper.find('input[placeholder="请填写实际公司、机构或团队名称"]').setValue('测试机构')
    await wrapper.find('input[placeholder="例如：市场负责人"]').setValue('负责人')
    await wrapper.find('.primary-btn').trigger('tap')
    expect(wrapper.text()).toContain('请填写2至40字的机构或业务类型')
    await wrapper.find('.organization-custom-input').setValue('自有项目工作室')
    expect(wrapper.find('.organization-custom-input').element.value).toBe('自有项目工作室')
  })

  it('现有会员映射蓝标，AI服务包单独展示，咨询不会改变当前权益', async () => {
    const wrapper = render(MemberPage)
    await flushPromises()
    expect(wrapper.findAll('.level-card')).toHaveLength(3)
    expect(wrapper.find('.level-card.current').text()).toContain('蓝标会员')
    expect(wrapper.findAll('.level-card.locked')).toHaveLength(1)
    expect(wrapper.text()).toContain('2999-10-15')
    expect(wrapper.text()).toContain('3 次')
    expect(wrapper.findAll('.package-option')).toHaveLength(0)
    expect(wrapper.text()).toContain('¥5999')
    expect(wrapper.text()).toContain('¥9999')
    expect(wrapper.text()).toContain('¥199')
    expect(wrapper.text()).not.toMatch(/路线图|专家/)
    await wrapper.find('.upgrade-button').trigger('tap')
    expect(uni.showModal).toHaveBeenCalledWith(expect.objectContaining({ title: '了解金标会员', content: expect.stringContaining('暂未开放') }))
    expect(wrapper.find('.level-card.current').text()).toContain('蓝标会员')
    await wrapper.find('.ai-packages button').trigger('tap')
    expect(uni.navigateTo).toHaveBeenLastCalledWith({ url: '/pages/agent-plans/index' })
  })

  it('过期会员恢复基础级但仍显示邀请余额，不再显示过期等级特权', async () => {
    mocks.member.mockResolvedValue({ tier: 'enterprise', expire: '2020-01-01' })
    const wrapper = render(MemberPage)
    await flushPromises()
    expect(wrapper.find('.level-card.current').text()).toContain('普通用户')
    expect(wrapper.text()).toContain('原等级已到期')
    expect(wrapper.text()).toContain('3 次')
  })

  it('广告页区分甲乙方，双方保留OPC服务，二维码占位不伪装为可扫码', async () => {
    const wrapper = render(ServicesPage)
    expect(wrapper.text()).toContain('投资 Agent 定制')
    expect(wrapper.text()).toContain('OPC 服务分身')
    expect(wrapper.text()).not.toMatch(/¥|Lite|Pro|服务包/)
    expect(wrapper.findAll('.package-card')).toHaveLength(0)
    await wrapper.findAll('.party-tabs button')[1].trigger('tap')
    expect(wrapper.text()).toContain('个人 OPC')
    expect(wrapper.text()).not.toContain('投资 Agent 定制')
    expect(wrapper.text()).not.toMatch(/¥|Lite|Pro|服务包/)
    await wrapper.find('.service-dock button').trigger('tap')
    expect(wrapper.find('.contact-dialog').text()).toContain('群二维码待补充')
    expect(wrapper.find('.contact-dialog').text()).toContain('暂不能扫码')
    await wrapper.find('.contact-dialog .secondary').trigger('tap')
    expect(wrapper.find('.contact-dialog').exists()).toBe(false)
  })

  it('额度服务包独立显示已确定的点数规则，不提供尚未上线的购买入口', () => {
    const wrapper = render(AgentPlansPage)
    expect(wrapper.findAll('.plan-card')).toHaveLength(3)
    expect(AGENT_PLANS.map(plan => plan.price)).toEqual([0, 199, 599])
    expect(AGENT_PLANS.map(plan => plan.quota)).toEqual([20, 300, 1200])
    expect(AGENT_PLANS.every(plan => plan.unit === 'Agent 点')).toBe(true)
    const cards = wrapper.findAll('.plan-card')
    expect(cards[1].text()).toContain('Lite')
    expect(cards[1].text()).toContain('300 点')
    expect(cards[2].text()).toContain('1200 点')
    expect(wrapper.text()).toContain('普通对话')
    expect(wrapper.text()).toContain('智能匹配')
    expect(wrapper.text()).toContain('文件分析')
    expect(wrapper.text()).toContain('失败、超时和同一次请求的网络重试不重复扣点')
    expect(wrapper.text()).toContain('暂未开放购买')
    expect(wrapper.findAll('button')).toHaveLength(0)
    expect(uni.navigateTo).not.toHaveBeenCalled()
  })

  it('我的页面广告与额度包绑定不同入口，新页面已注册', () => {
    const userPage = userPageSource
    expect(userPage).toContain('class="ai-plan-entry" @tap="goAgentPlans"')
    expect(userPage).toContain('class="service-promotion" @tap="goServices"')
    expect(userPage).toContain("function goAgentPlans() { uni.navigateTo({ url: '/pages/agent-plans/index' }) }")
    expect(pagesConfig.pages.some(page => page.path === 'pages/agent-plans/index')).toBe(true)
  })

  it('协议更新后撤销旧勾选，不沿用旧版本的同意状态', async () => {
    const wrapper = render(AccountAuth, { fixedParty: 'capital' })
    await flushPromises()
    await wrapper.find('.consent-row').trigger('tap')
    expect(wrapper.find('.consent-box.checked').exists()).toBe(true)
    legalBundle.value = { ...legalBundle.value, version: '2026-09-22' }
    await flushPromises()
    expect(wrapper.find('.consent-box.checked').exists()).toBe(false)
    expect(wrapper.find('.form-error').text()).toContain('协议已更新')
    expect(mocks.register).not.toHaveBeenCalled()
  })

  it.each(['capital', 'project'])('%s 注册读取服务端协议版本，428后必须重新同意才可重试', async (party) => {
    vi.useFakeTimers()
    const serverBundle = version => ({ version, documents: Object.fromEntries(Object.entries(LEGAL_DOCUMENTS).map(([key, doc]) => [key, { ...doc, version }])) })
    // 重现线上后端仍使用七月版本、前端随包协议是九月版本的情况。
    mocks.legal.mockResolvedValue(serverBundle('2026-07-19'))
    const wrapper = render(AccountAuth, { fixedParty: party })
    await flushPromises()
    expect(wrapper.find('.legal-version').text()).toContain('2026-07-19')
    const fields = [
      ['请输入姓名或常用称呼', '协议测试'], ['请输入11位手机号', '13900000001'],
      ['至少8位，包含字母和数字', 'TestPass123'], ['再输入一次密码', 'TestPass123'],
      ['请填写实际公司、机构或团队名称', '测试机构'], ['例如：市场负责人', '负责人'],
      ['例如：上海', '上海'], ['请输入6位验证码', '012345']
    ]
    for (const [placeholder, value] of fields) await wrapper.find(`input[placeholder="${placeholder}"]`).setValue(value)
    await wrapper.findAll('.org-option')[1].trigger('tap')
    await wrapper.find('.consent-row').trigger('tap')
    mocks.register.mockRejectedValueOnce(Object.assign(new Error('请先阅读并同意用户协议和隐私政策'), { code: 428 }))
    mocks.legal.mockResolvedValue(serverBundle('2026-09-22'))
    await wrapper.find('.primary-btn').trigger('tap')
    await flushPromises()
    expect(mocks.register).toHaveBeenCalledWith(expect.objectContaining({ legal_version: '2026-07-19', agreement_version: '2026-07-19', privacy_version: '2026-07-19' }))
    expect(wrapper.find('.consent-box.checked').exists()).toBe(false)
    expect(wrapper.find('.form-error').text()).toContain('协议已更新')
    expect(wrapper.find('.legal-version').text()).toContain('2026-09-22')
    await wrapper.find('.primary-btn').trigger('tap')
    expect(mocks.register).toHaveBeenCalledTimes(1)
    mocks.register.mockResolvedValueOnce({})
    await wrapper.find('.consent-row').trigger('tap')
    await wrapper.find('.primary-btn').trigger('tap')
    await flushPromises()
    expect(mocks.register).toHaveBeenLastCalledWith(expect.objectContaining({ legal_version: '2026-09-22', agreement_consent: true, privacy_consent: true }))
  })

  it('快讯失败不会抹掉活动，刷新后可以阅读新闻正文', async () => {
    mocks.news.mockRejectedValueOnce(new Error('offline')).mockResolvedValue([{ id: 'n1', title: '测试快讯', content: '测试正文', source_name: '测试来源', published_at: '2026-09-14T08:00:00Z' }])
    mocks.campaigns.mockResolvedValue([{ id: 'c1', title: '测试活动', type: 'invite' }])
    const wrapper = render(InformationPage)
    await flushPromises()
    expect(wrapper.text()).toContain('快讯暂时加载失败')
    expect(wrapper.text()).toContain('测试活动')
    await wrapper.find('.refresh-button').trigger('tap')
    await flushPromises()
    expect(wrapper.text()).not.toContain('快讯暂时加载失败')
    await wrapper.find('.news-item').trigger('tap')
    expect(wrapper.find('.news-detail').text()).toContain('测试正文')
    await wrapper.find('.close-button').trigger('tap')
    expect(wrapper.find('.news-detail').exists()).toBe(false)
  })
  it('社群活动立即参与直达对应活动，复用已有报名流程', async () => {
    mocks.campaigns.mockResolvedValue([{ id: 'event_1', group_id: 'group_1', title: '社群活动', registration_count: 3 }])
    const wrapper = render(InformationPage)
    await flushPromises()
    expect(wrapper.text()).toContain('已有 3 人报名')
    expect(wrapper.find('.join-button').text()).toBe('立即参与')
    await wrapper.find('.join-button').trigger('tap')
    expect(uni.navigateTo).toHaveBeenCalledWith({ url: '/pages/network/detail?id=group_1&event_id=event_1' })
  })

  it('平台活动点击进入对应活动详情页，不再停留在资讯页弹窗', async () => {
    mocks.campaigns.mockResolvedValue([{ id: 'campaign_1', title: '平台活动', type: 'event', signup_url: 'https://example.com/register' }])
    const wrapper = render(InformationPage)
    await flushPromises()
    await wrapper.find('.join-button').trigger('tap')
    expect(uni.navigateTo).toHaveBeenCalledWith({ url: '/pages/campaign/detail?id=campaign_1' })
    expect(uni.showModal).not.toHaveBeenCalled()
  })
})
