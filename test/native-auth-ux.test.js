import { mount, flushPromises } from '@vue/test-utils'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
const state = vi.hoisted(() => ({ user: { loginWithPassword: vi.fn(), loginWithWechat: vi.fn(), loginWithSms: vi.fn() }, status: vi.fn(), send: vi.fn() }))
vi.mock('@/api/bridge', () => ({ bridge: { user: { smsLoginStatus: state.status, requestSmsLoginCode: state.send } } }))
vi.mock('@/stores/user', () => ({ useUserStore: () => state.user }))
vi.mock('@/hooks/useNavTitle', () => ({ useNavTitle: vi.fn() }))
vi.mock('@/utils/legal-bundle', async () => ({ legalBundle: (await import('vue')).ref({ version: 'test-v1' }), refreshLegalBundle: vi.fn().mockResolvedValue({}) }))
import AccountAuth from '@/components/AccountAuth.vue'
let wrapper, oldPages, oldLogin
beforeEach(() => {
 vi.clearAllMocks(); state.status.mockResolvedValue({ enabled: false }); uni.clearStorageSync(); vi.useFakeTimers()
 oldPages = globalThis.getCurrentPages; oldLogin = uni.login
 globalThis.getCurrentPages = () => []
 state.user.loginWithPassword.mockResolvedValue({}); state.user.loginWithWechat.mockResolvedValue(true)
 uni.login = vi.fn(o => o.success({ code: 'synthetic-wx-code' }))
})
afterEach(() => { wrapper?.unmount(); wrapper = null; globalThis.getCurrentPages = oldPages; uni.login = oldLogin; vi.useRealTimers() })
// 密码登录：同一个输入框接受手机号或平台用户名（与线上 2026-11-09 登录模块一致）。
const accountInput = () => wrapper.find('.field-input[maxlength="32"]')
async function signIn() {
 await accountInput().setValue('13800000000')
 await wrapper.find('.password-input').setValue('FixturePass8')
 await wrapper.find('.consent-row').trigger('tap')
 await wrapper.find('.primary-btn').trigger('tap'); await flushPromises(); await vi.advanceTimersByTimeAsync(350)
}
describe('原生认证输入与回跳', () => {
 it('仅在服务开启时显示短信入口，提交验证码而不是密码', async () => {
  state.status.mockResolvedValueOnce({ enabled: true })
  state.send.mockResolvedValueOnce({ retry_after: 60 })
  state.user.loginWithSms.mockResolvedValueOnce({})
  wrapper = mount(AccountAuth); await flushPromises()
  expect(wrapper.find('.sms-method-toggle').text()).toBe('使用短信验证码登录')
  await wrapper.find('.sms-method-toggle').trigger('tap')
  expect(wrapper.find('.password-input').exists()).toBe(false)
  expect(wrapper.find('.sms-method-toggle').text()).toBe('使用密码登录')
  await wrapper.find('input[type="number"]').setValue('13800000000')
  await wrapper.find('.consent-row').trigger('tap')
  await wrapper.find('.code-btn').trigger('tap'); await flushPromises()
  expect(state.send).toHaveBeenCalledWith({ phone: '13800000000' })
  await wrapper.find('.verification-input').setValue('123456')
  await wrapper.find('.primary-btn').trigger('tap'); await flushPromises()
  expect(state.user.loginWithSms).toHaveBeenCalledWith(expect.objectContaining({ phone: '13800000000', code: '123456' }))
  expect(state.user.loginWithPassword).not.toHaveBeenCalled()
 })
 it('短信服务未开启时不显示短信登录切换', async () => {
  wrapper = mount(AccountAuth); await flushPromises()
  expect(wrapper.find('.sms-method-toggle').exists()).toBe(false)
  expect(wrapper.find('.verification-input').exists()).toBe(false)
 })
 it('密码默认通过原生 password 布尔属性遮挡，显示/隐藏切换不清空输入', async () => {
  wrapper = mount(AccountAuth)
  const input = wrapper.find('.password-input'); await input.setValue('FixturePass8')
  expect(input.attributes('type')).toBe('text'); expect(input.attributes('password')).toBe('true')
  await wrapper.find('.password-toggle').trigger('tap')
  expect(wrapper.find('.password-input').attributes('password')).toBe('false'); expect(wrapper.find('.password-input').element.value).toBe('FixturePass8')
  await wrapper.find('.password-toggle').trigger('tap'); expect(wrapper.find('.password-input').attributes('password')).toBe('true')
 })
 it('手机号或用户名同一入口：用户名只发送规范化用户名及密码', async () => {
  wrapper = mount(AccountAuth)
  expect(wrapper.find('.field-label').text()).toBe('手机号或用户名')
  expect(wrapper.find('input[type="number"]').exists()).toBe(false)
  expect(wrapper.find('.forgot-link').exists()).toBe(true)
  await accountInput().setValue(' OPC-Lingjing ')
  await wrapper.find('.password-input').setValue('FixturePass8')
  await wrapper.find('.consent-row').trigger('tap')
  await wrapper.find('.primary-btn').trigger('tap')
  await flushPromises()
  const [payload] = state.user.loginWithPassword.mock.calls[0]
  expect(payload).toMatchObject({ username: 'opc-lingjing', password: 'FixturePass8', agreement_consent: true })
  expect('phone' in payload).toBe(false)
 })
 it('同一入口填写手机号时按手机号登录，不发送用户名', async () => {
  wrapper = mount(AccountAuth); await signIn()
  const [payload] = state.user.loginWithPassword.mock.calls[0]
  expect(payload).toMatchObject({ phone: '13800000000', password: 'FixturePass8' })
  expect('username' in payload).toBe(false)
 })
 it('既不是手机号也不是合法用户名时给出合并提示', async () => {
  wrapper = mount(AccountAuth)
  await accountInput().setValue('12')
  await wrapper.find('.password-input').setValue('FixturePass8')
  await wrapper.find('.consent-row').trigger('tap')
  await wrapper.find('.primary-btn').trigger('tap'); await flushPromises()
  expect(wrapper.text()).toContain('请输入有效手机号或平台用户名')
  expect(state.user.loginWithPassword).not.toHaveBeenCalled()
 })
 it('重置密码的两次密码输入都使用原生遮挡属性', async () => {
  wrapper = mount(AccountAuth); await wrapper.find('.forgot-link').trigger('tap')
  const inputs = wrapper.findAll('input[maxlength="72"]'); expect(inputs).toHaveLength(2)
  for(const input of inputs) { expect(input.attributes('password')).toBe('true'); expect(input.attributes('type')).toBe('text') }
 })
 it('独立注册页的确认密码同样默认遮挡', () => {
  wrapper = mount(AccountAuth,{ props:{ fixedParty:'capital' } })
  const inputs = wrapper.findAll('input[maxlength="72"]'); expect(inputs).toHaveLength(2)
  for(const input of inputs) expect(input.attributes('password')).toBe('true')
 })
 it('项目录入触发登录后，成功返回已有项目页而不是丢回首页', async () => {
  globalThis.getCurrentPages = () => [{route:'pages/demand/list'},{route:'pages/projects/index'},{route:'pages/user/login'}]
  wrapper = mount(AccountAuth); await signIn()
  expect(uni.reLaunch).toHaveBeenCalledWith(expect.objectContaining({url:'/pages/projects/index'})); expect(uni.switchTab).not.toHaveBeenCalled()
 })
 it('经过多个登录/注册页返回登录时，一次跳过认证页返回原业务页', async () => {
  globalThis.getCurrentPages = () => [{route:'pages/demand/detail'},{route:'pages/user/login'},{route:'pages/user/register-a'},{route:'pages/user/login'}]
  wrapper = mount(AccountAuth); await signIn()
  expect(uni.reLaunch).toHaveBeenCalledWith(expect.objectContaining({url:'/pages/demand/detail'}))
 })
 it('直接打开登录页时仍回首页，不回到其他认证页', async () => {
  globalThis.getCurrentPages = () => [{route:'pages/user/login'}]
  wrapper = mount(AccountAuth); await signIn()
  expect(uni.switchTab).toHaveBeenCalledWith({url:'/pages/index/index'}); expect(uni.navigateBack).not.toHaveBeenCalled()
 })
 it('返回详情时保留并编码原页面参数，重新触发资料加载', async () => {
  globalThis.getCurrentPages = () => [{route:'pages/demand/detail',options:{id:'fixture&A',from:'列表'}},{route:'pages/user/login'}]
  wrapper = mount(AccountAuth); await signIn()
  expect(uni.reLaunch).toHaveBeenCalledWith(expect.objectContaining({url:'/pages/demand/detail?id=fixture%26A&from=%E5%88%97%E8%A1%A8'}))
 })
 it('微信登录成功也恢复已有业务页面', async () => {
  globalThis.getCurrentPages = () => [{route:'pages/projects/index'},{route:'pages/user/login'}]
  wrapper = mount(AccountAuth); await wrapper.find('.consent-row').trigger('tap'); await wrapper.find('.wechat-btn').trigger('tap'); await flushPromises()
  expect(uni.reLaunch).toHaveBeenCalledWith(expect.objectContaining({url:'/pages/projects/index'}))
 })
})
