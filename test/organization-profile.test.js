import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  profile: { nickname: '测试用户', phone: '13900000001', company: '测试企业', title: '负责人', city: '上海', workflow_role: 'service_provider', organization_type: 'other', organization_subtype: '行业协会' },
  updateProfile: vi.fn(),
  refreshInfo: vi.fn()
}))
vi.mock('@/hooks/useNavTitle', () => ({ useNavTitle: () => {} }))
vi.mock('@/stores/user', () => ({ useUserStore: () => ({ token: 'test-token', userInfo: mocks.profile, nickname: '测试用户', refreshInfo: mocks.refreshInfo, updateProfile: mocks.updateProfile }) }))
vi.mock('@/api/bridge', () => ({ bridge: { user: {} } }))

import ProfilePage from '@/pages/user/profile.vue'

const wrappers = []
beforeEach(() => {
  vi.clearAllMocks()
  mocks.refreshInfo.mockResolvedValue({ ...mocks.profile })
  mocks.updateProfile.mockImplementation(async (data) => ({ ...mocks.profile, ...data }))
})
afterEach(() => wrappers.splice(0).forEach((wrapper) => wrapper.unmount()))

describe('资料页机构细分回显', () => {
  it('乙方回显社群，不提供私募选项；切换甲方后出现 VC 标签', async () => {
    const wrapper = mount(ProfilePage)
    wrappers.push(wrapper)
    await flushPromises()
    expect(wrapper.text()).toContain('乙方业务类型')
    expect(wrapper.find('.identity-option.active').text()).toContain('行业协会')
    expect(wrapper.text()).not.toContain('私募证券基金')
    await wrapper.findAll('.identity-group')[1].findAll('.identity-option')[0].trigger('tap')
    expect(wrapper.text()).toContain('甲方机构类型')
    expect(wrapper.text()).toContain('VC / 创投机构')
    expect(wrapper.text()).toContain('私募证券基金')
    await wrapper.find('.save-button').trigger('tap')
    expect(wrapper.text()).toContain('切换甲乙方后，请选择对应的机构或业务类型')
    await wrapper.findAll('.identity-group')[0].findAll('.identity-option')[0].trigger('tap')
    await wrapper.find('.save-button').trigger('tap')
    await flushPromises()
    expect(mocks.updateProfile).toHaveBeenCalledWith(expect.objectContaining({ workflow_role: 'demand_owner', organization_type: 'capital', organization_subtype: 'VC / 创投机构' }))
  })
})
