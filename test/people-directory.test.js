import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import PeopleDirectory from '@/components/PeopleDirectory.vue'
import { displayProfile, isShowcaseProfile } from '@/utils/showcase-profile'
import { DEMAND_CATEGORIES } from '@/config/constants'
import { categoryName } from '@/utils/i18n-maps'
import demandSource from '@/pages/demand/list.vue?raw'
const mocks = vi.hoisted(() => ({ people: vi.fn() }))
vi.mock('@/api/bridge', () => ({ bridge: { network: { people: mocks.people } } }))
const raw = { id: 'showcase_matrix_v1_cat_11_e4b88ae6b5b7_1', nickname: '演示·上海负责人11', company: '虚构示例｜上海资本企业', title: '甲方·负责人（展示用）', city: '上海' }
let wrapper
beforeEach(() => { vi.clearAllMocks(); uni.clearStorageSync(); uni.setStorageSync('user', { token: 'test-only' }); mocks.people.mockResolvedValue({ list: [raw], total: 1 }) })
afterEach(() => { wrapper?.unmount(); wrapper = null; uni.clearStorageSync() })
describe('企业联系人发现', () => {
  it('显示独立档案并保留示例说明，点击进入正确详情', async () => {
    wrapper = mount(PeopleDirectory); await flushPromises()
    expect(wrapper.text()).toContain('上海负责人11')
    expect(wrapper.text()).not.toContain('演示·')
    expect(wrapper.text()).not.toContain('虚构示例｜')
    expect(wrapper.text()).toContain('示例资料，非真实用户')
    await wrapper.find('.directory-card').trigger('tap')
    expect(uni.navigateTo).toHaveBeenCalledWith({ url: `/pages/profile/index?id=${raw.id}` })
  })
  it('行业城市身份和关键词一起传给服务端，清除时重置全部条件', async () => {
    wrapper = mount(PeopleDirectory); await flushPromises()
    const pickers = wrapper.findAll('picker')
    await pickers[0].trigger('change', { detail: { value: 1 } })
    await pickers[1].trigger('change', { detail: { value: 2 } })
    await pickers[2].trigger('change', { detail: { value: 2 } })
    await wrapper.find('input').setValue('负责人')
    await wrapper.find('.directory-search button').trigger('tap'); await flushPromises()
    expect(mocks.people).toHaveBeenLastCalledWith(expect.objectContaining({ category_id: 'cat_11', city: '上海', identity: 'service_provider', keyword: '负责人', page: 1 }))
    await wrapper.find('.clear-filters').trigger('tap'); await flushPromises()
    expect(mocks.people).toHaveBeenLastCalledWith(expect.objectContaining({ category_id: '', city: '', identity: '', keyword: '', page: 1 }))
  })
  it('未登录时不请求私有人脉接口', async () => {
    uni.clearStorageSync(); wrapper = mount(PeopleDirectory); await flushPromises()
    expect(mocks.people).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('登录后查看')
    await wrapper.find('scroll-view').trigger('scrolltolower')
    expect(mocks.people).not.toHaveBeenCalled()
  })
  it('接口失败显示重试而非虚假的空名单', async () => {
    mocks.people.mockRejectedValueOnce(new Error('offline'))
    wrapper = mount(PeopleDirectory); await flushPromises()
    expect(wrapper.text()).toContain('名单加载失败')
    expect(wrapper.text()).not.toContain('没有匹配的联系人')
    await wrapper.find('.directory-state button').trigger('tap'); await flushPromises()
    expect(wrapper.findAll('.directory-card')).toHaveLength(1)
  })
  it('所有分类中文名一致；产业分类优先且弹窗支持滚动', () => {
    for (const category of DEMAND_CATEGORIES) expect(categoryName(category.id)).toBe(category.name)
    expect(demandSource.indexOf('v-for="cat in industryCategories"')).toBeLessThan(demandSource.indexOf('v-for="cat in mediaCategories"'))
    expect(demandSource).toContain('max-height: 80vh; overflow-y: auto')
    expect(demandSource).toContain('<PeopleDirectory')
  })
  it('只清理已知示例档案，不改真实用户文本', () => {
    const real = { ...raw, id: 'real_user' }
    expect(isShowcaseProfile(real)).toBe(false)
    expect(displayProfile(real)).toBe(real)
    expect(displayProfile(raw).title).toBe('甲方·负责人')
    expect(displayProfile(raw).bio).toContain('非真实用户')
    expect(raw.nickname).toContain('演示')
  })
})
