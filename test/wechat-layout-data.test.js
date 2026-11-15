import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { requestFailure } from '@/utils/request-errors'
import { optionalSections } from '@/utils/optional-sections'
const state = vi.hoisted(() => ({
  show: [], store: { token: '', isLoggedIn: false, userInfo: {}, ensureLogin: vi.fn(), refreshInfo: vi.fn() },
  category: vi.fn(), demands: vi.fn(), publicProjects: vi.fn(), people: vi.fn(), overview: vi.fn(), groups: vi.fn()
}))
vi.mock('@dcloudio/uni-app', () => ({ onShow: fn => state.show.push(fn), onLoad: vi.fn(), onUnload: vi.fn(), onHide: vi.fn() }))
vi.mock('@/stores/user', () => ({ useUserStore: () => state.store }))
vi.mock('@/api/bridge', () => ({ bridge: {
  category: { list: state.category }, demand: { list: state.demands }, projects: { publicList: state.publicProjects },
  network: { people: state.people, overview: state.overview, groups: state.groups }, search: { saved: vi.fn().mockResolvedValue([]) }
} }))
import DemandPage from '@/pages/demand/list.vue'
import NetworkPage from '@/pages/network/index.vue'
import AccountPage from '@/pages/user/index.vue'
let wrapper
beforeEach(() => {
  vi.clearAllMocks(); uni.clearStorageSync(); state.show.length = 0
  state.store = reactive(state.store)
  state.store.token = ''; state.store.isLoggedIn = false; state.store.userInfo = {}
  state.category.mockResolvedValue([]); state.demands.mockResolvedValue({ list: [], total: 0 }); state.publicProjects.mockResolvedValue({ list: [] })
})
afterEach(() => { wrapper?.unmount(); wrapper = null; vi.useRealTimers() })
describe('微信布局与正式数据加载回归', () => {
  it('域名配置失败保留原始原因并标记为不可重试', () => {
    const e = requestFailure({ errMsg: 'request:fail url not in domain list' })
    expect(e).toMatchObject({ code: 'DOMAIN_NOT_ALLOWED', isConfigurationError: true, retryable: false })
    expect(e.message).toContain('服务域名'); expect(e.nativeMessage).toContain('url not in domain list')
  })
  it('证书失败不降级为数据库异常或盲目重试', () => {
    expect(requestFailure({ errMsg: 'request:fail ssl certificate verify failed' })).toMatchObject({ code: 'TLS_VALIDATION_FAILED', retryable: false })
  })
  it('暂时断网仍保留网络错误语义和 GET 重试能力', () => {
    expect(requestFailure({ errMsg: 'request:fail timeout' })).toMatchObject({ code: 'NETWORK_ERROR', isNetworkError: true, retryable: true })
  })
  it('GET 遇到域名错误只请求一次并立即给出准确提示', async () => {
    const old = uni.request
    uni.request = vi.fn(o => queueMicrotask(() => o.fail({ errMsg: 'request:fail url not in domain list' })))
    try {
      const { default: http } = await import('@/utils/request')
      await expect(http.get('/category/list')).rejects.toMatchObject({ code: 'DOMAIN_NOT_ALLOWED', retryable: false })
      expect(uni.request).toHaveBeenCalledTimes(1)
      expect(uni.showToast).toHaveBeenCalledWith(expect.objectContaining({ title: expect.stringContaining('服务域名') }))
    } finally { uni.request = old }
  })
  it('GET 未选筛选条件不变成字符串 null，同时保留 0、false 和空字符串', async () => {
    const old = uni.request
    uni.request = vi.fn(o => queueMicrotask(() => o.success({ statusCode: 200, data: { code: 0, data: { list: [] } } })))
    try {
      const { default: http } = await import('@/utils/request')
      await http.get('/demand/list', { category_id: null, region: null, quote_type: undefined, page: 1, pageSize: 10, min: 0, enabled: false, keyword: '' })
      expect(uni.request.mock.calls[0][0].data).toEqual({ page: 1, pageSize: 10, min: 0, enabled: false, keyword: '' })
    } finally { uni.request = old }
  })
  it('POST 的 null 仍能明确清空字段，不被查询规范化误删', async () => {
    const old = uni.request
    uni.request = vi.fn(o => queueMicrotask(() => o.success({ statusCode: 200, data: { code: 0, data: { ok: true } } })))
    try {
      const { default: http } = await import('@/utils/request')
      await http.post('/user/profile', { city: null, visible: false })
      expect(uni.request.mock.calls[0][0].data).toEqual({ city: null, visible: false })
    } finally { uni.request = old }
  })
  it('分类请求尚未返回时，需求主列表已经开始加载', async () => {
    let release; state.category.mockReturnValueOnce(new Promise(resolve => { release = resolve }))
    wrapper = mount(DemandPage); await flushPromises()
    expect(state.demands).toHaveBeenCalledTimes(1)
    release([]); await flushPromises()
  })
  it('重新进入需求页可恢复之前的失败，不需要用户重开小程序', async () => {
    state.demands.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ list: [], total: 0 })
    wrapper = mount(DemandPage); await flushPromises()
    for (const show of state.show) await show()
    await flushPromises(); expect(state.demands).toHaveBeenCalledTimes(2)
  })
  it('未登录的人脉页不读私有接口、不自动跳走、不展示虚假零统计', async () => {
    wrapper = mount(NetworkPage)
    for (const show of state.show) await show()
    await flushPromises()
    expect(wrapper.find('.guest-access').exists()).toBe(true)
    expect(wrapper.find('.hero-stats').exists()).toBe(false)
    expect(state.people).not.toHaveBeenCalled(); expect(state.overview).not.toHaveBeenCalled()
    expect(uni.navigateTo).not.toHaveBeenCalled()
    await wrapper.find('.guest-primary').trigger('tap')
    expect(uni.navigateTo).toHaveBeenCalledWith({ url: '/pages/user/login' })
  })
  it('登录后即使人脉概览接口失败，仍显示真实名单响应对应的卡片', async () => {
    wrapper = mount(NetworkPage)
    for (const show of state.show) await show()
    await flushPromises()
    expect(state.people).not.toHaveBeenCalled()
    state.store.token = 'fixture-session'; state.store.isLoggedIn = true
    state.overview.mockRejectedValueOnce(new Error('overview unavailable'))
    state.people.mockResolvedValueOnce({ list: [{ id: 'fixture-person', nickname: '测试合作方', company: '测试企业' }] })
    for (const show of state.show) await show()
    await flushPromises()
    expect(wrapper.find('.person-card').text()).toContain('测试合作方')
    expect(wrapper.find('.state-card').exists()).toBe(false)
    await wrapper.find('.person-card').trigger('tap')
    expect(uni.navigateTo).toHaveBeenCalledWith({ url: '/pages/profile/index?id=fixture-person' })
  })
  it('有三条公开项目时，需求四个主筛选仍位于项目卡片前面且可打开分类', async () => {
    state.publicProjects.mockResolvedValueOnce({ list: [1,2,3].map(id => ({ id, title: '测试项目' + id })) })
    wrapper = mount(DemandPage); await flushPromises()
    expect(wrapper.findAll('.public-row')).toHaveLength(3)
    const filters = wrapper.find('.filter-bar')
    expect(filters.findAll('.filter-item')).toHaveLength(4)
    expect(filters.element.compareDocumentPosition(wrapper.find('.public-projects').element) & 4).toBe(4)
    await filters.find('.filter-item').trigger('tap')
    expect(wrapper.find('.picker-mask').exists()).toBe(true)
  })
  it('展开公开项目会显示第4、5条，追加页不丢失前页', async () => {
    state.publicProjects.mockResolvedValueOnce({ list: [1,2,3,4,5].map(id => ({ id, title: '测试公开项目' + id })), total: 6, has_more: true })
      .mockResolvedValueOnce({ list: [{ id: 6, title: '测试公开项目6' }], total: 6, has_more: false })
    wrapper = mount(DemandPage); await flushPromises()
    expect(wrapper.findAll('.public-row')).toHaveLength(3)
    await wrapper.find('.public-actions button').trigger('tap')
    expect(wrapper.findAll('.public-row')).toHaveLength(5)
    expect(wrapper.text()).toContain('测试公开项目5')
    await wrapper.findAll('.public-actions button')[1].trigger('tap'); await flushPromises()
    expect(state.publicProjects).toHaveBeenLastCalledWith({ page: 2, pageSize: 30 })
    expect(wrapper.findAll('.public-row')).toHaveLength(6)
    await wrapper.find('.public-actions button').trigger('tap')
    expect(wrapper.findAll('.public-row')).toHaveLength(3)
  })
  it('未登录的我的页不生成企业画像或会员等级', async () => {
    wrapper = mount(AccountPage)
    for (const show of state.show) await show()
    await flushPromises()
    expect(wrapper.text()).toContain('这里不会提前生成你的身份或企业画像')
    expect(wrapper.find('.identity-summary').exists()).toBe(false)
    expect(wrapper.find('.access-card').exists()).toBe(false)
    expect(state.store.refreshInfo).not.toHaveBeenCalled()
    expect(uni.reLaunch).not.toHaveBeenCalled()
  })
  it('账户可选统计的单个错误不吞掉其他已成功的真实结果', async () => {
    const r = await optionalSections({ projects: () => ({ total: 2 }), coupons: () => Promise.reject(new Error('unavailable')), network: () => ({ joined_groups: 1 }) })
    expect(r).toEqual({ projects: { total: 2 }, coupons: null, network: { joined_groups: 1 }, failed: ['coupons'] })
  })
  it('手机默认收起低频筛选，展开和收起不清除已有筛选条件', async () => {
    uni.setStorageSync('demand_list_filters', { keyword: '供应链', currentRegion: '上海' })
    wrapper = mount(DemandPage); await flushPromises()
    expect(wrapper.find('.advanced-filters').exists()).toBe(false)
    expect(wrapper.find('.filter-bar').exists()).toBe(true)
    await wrapper.find('.mp-filter-toggle').trigger('tap')
    expect(wrapper.find('.advanced-filters').exists()).toBe(true)
    expect(wrapper.find('.intent-scroll').exists()).toBe(true)
    expect(wrapper.find('.saved-toolbar').exists()).toBe(true)
    await wrapper.find('.mp-filter-toggle').trigger('tap')
    expect(wrapper.find('.advanced-filters').exists()).toBe(false)
    expect(wrapper.find('input').element.value).toBe('供应链')
    expect(state.demands).toHaveBeenCalledTimes(1)
    expect(state.demands.mock.calls[0][0]).toMatchObject({ keyword: '供应链', region: '上海' })
  })
  it('原生紧凑样式只在 MP-WEIXIN 载入，不降低触摸按钮到 44px 以下', () => {
    const app = readFileSync(resolve('src/App.vue'), 'utf8'), css = readFileSync(resolve('src/styles/mp-layout.scss'), 'utf8')
    expect(app).toContain("/* #ifdef MP-WEIXIN */\n@import './styles/mp-layout.scss';\n/* #endif */")
    expect(css).toContain('.page.demand-page .list-scroll')
    expect(css).toContain('min-height: 88rpx')
    expect(css).not.toMatch(/(?:^|\})\s*\*\s*\{/)
  })
})
