import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import AccountAuth from '@/components/AccountAuth.vue'
import MemberPage from '@/pages/member/index.vue'
import InformationPage from '@/pages/information/index.vue'
import ServicesPage from '@/pages/services/index.vue'
import AgentPlansPage from '@/pages/agent-plans/index.vue'
import agentPlansSource from '@/pages/agent-plans/index.vue?raw'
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

  it('三档额度卡的内容行跨卡对齐，不被描述长度差异挤偏', () => {
    // 基础版描述 1 行、Lite/Pro 2 行；卡片等高（grid 拉伸）。
    // 必须由描述块吸收这一行的差额，否则额度数字与明细会整体上移一行
    // （实测 quota top 404/429/429）。用 flex-grow 而非写死 min-height，
    // 这样描述在窄屏换成 3 行时依然对齐。
    expect(agentPlansSource).toMatch(/\.plan-description\s*\{[^}]*flex:\s*1\s+1\s+auto/)
    // 按钮继续贴底，不能因为描述块撑开而变成跟随内容。
    expect(agentPlansSource).toMatch(/\.plan-status\s*\{[^}]*margin-top:\s*auto/)
  })

  it('额度卡入场动效只做增强：静止态即终态，不留下常驻位移', () => {
    // 必须用 backwards 填充。动画被禁用或还没跑完时都停在 from 帧，
    // 而 from 帧只是透明度 + 12px 位移，transform 不参与布局，所以首屏坐标不变
    // （实测桌面 quota top 429 在有无动效时完全一致）。不能用 forwards，
    // 那会让 transform 常驻，压掉后续 hover 的位移。
    expect(agentPlansSource).toMatch(/\.plan-card\s*\{[^}]*animation:\s*plan-enter[^;}]*backwards/)
    expect(agentPlansSource).not.toMatch(/animation:\s*plan-enter[^;}]*forwards/)
    expect(agentPlansSource).toMatch(/@keyframes\s+plan-enter\s*\{[^@]*opacity:\s*0[^@]*opacity:\s*1/)
  })

  it('推荐卡呼吸光晕必须写 backwards 填充', () => {
    // 实测缺陷：不写 backwards 时，1.2s 延迟期内 opacity 取基准值 1，
    // 比呼吸峰值 .88 还亮，动画一启动会先「跳暗一下」再开始呼吸。
    // backwards 让延迟期停在 0% 帧（.34），首屏亮度才是稳定的。
    expect(agentPlansSource).toMatch(/animation:\s*plan-glow[^;}]*backwards/)
  })

  it('呼吸光晕的渐变中心落在卡片内部，否则只露出最外圈尾巴', () => {
    // 实测缺陷：写成 top:-40% / height:160% 时，渐变中心跑到卡片上沿之上 40% 处，
    // 卡内只剩半径外圈的尾巴（alpha 不足峰值的 1/3），峰值通道差只有 6/255，肉眼不可见。
    const glow = agentPlansSource.match(/\.plan-card-featured::before\s*\{([^}]*)\}/)
    expect(glow).toBeTruthy()
    expect(glow[1]).toMatch(/top:\s*0;/)
    expect(glow[1]).toMatch(/height:\s*100%;/)
    expect(glow[1]).toMatch(/radial-gradient\([^)]*at\s+[\d.]+%\s+0%/)
  })

  it('装饰性伪元素压在正文之下，且卡片自身建立层叠上下文', () => {
    // z-index:-1 只有父元素建立层叠上下文时，才落在「父背景之上、正文之下」。
    // 若父元素不是层叠上下文，负 z-index 子层会逃到祖先上下文里，
    // 被卡片自己的不透明背景整个盖住 —— 光晕会彻底消失且无从察觉。
    expect(agentPlansSource).toMatch(/\.plan-card\s*\{[^}]*position:\s*relative;[^}]*z-index:\s*0;/)
    for (const pseudo of ['::before', '::after']) {
      expect(agentPlansSource).toMatch(new RegExp(`\\.plan-card-featured${pseudo}\\s*\\{[^}]*z-index:\\s*-1;`))
    }
  })

  it('悬浮位移只在指针设备生效，触屏保持纯按压反馈', () => {
    // 触屏上 hover 会「粘住」：点过一次后卡片一直保持上浮。用 (hover: hover) 门控，
    // 小程序端该媒体查询永不匹配，天然走 :active 分支。
    expect(agentPlansSource).toMatch(/@media\s*\(hover:\s*hover\)\s*\{[^}]*\.plan-card:hover\s*\{[^}]*transform:\s*translate3d\(0,\s*-2px,\s*0\)/)
    expect(agentPlansSource).toMatch(/\.plan-card:active\s*\{[^}]*transform:\s*none/)
  })

  it('偏好低动效时入场与呼吸光晕都停掉，且动效不引入投影', () => {
    const reduced = agentPlansSource.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)[^\n]*/)
    expect(reduced).toBeTruthy()
    expect(reduced[0]).toMatch(/\.plan-card\s*\{[^}]*animation:\s*none/)
    expect(reduced[0]).toMatch(/\.plan-card-featured::before\s*\{[^}]*animation:\s*none/)
    // 动效写法约束：Maison 全域禁投影；@keyframes 无法插值 var()，
    // 且动效令牌挂在 #app 上（小程序端取不到），所以只能写死字面量。
    const style = agentPlansSource.slice(agentPlansSource.indexOf('<style'))
    // 注意别写成 /box-shadow:\s*(?!none)/：\s* 可以回溯取空，把 "box-shadow: none"
    // 也判成命中。先取出声明值再逐个比较。
    const shadows = [...style.matchAll(/box-shadow\s*:\s*([^;}]*)/g)].map((m) => m[1].trim())
    expect(shadows.every((value) => value === 'none')).toBe(true)
    expect(style).not.toMatch(/@keyframes[^@]*var\(--mm-motion/)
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
