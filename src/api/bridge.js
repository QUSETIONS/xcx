/**
 * API 桥接层：Mock / 真实后端无缝切换
 *
 * 当 ENV.USE_MOCK = true（默认）时，所有接口走本地 mock 服务（带 200ms 模拟延迟）；
 * 设为 false 后自动走真实 HTTP（utils/request.js）。
 *
 * 业务页面统一通过 bridge 调用，切换后端只需改一处 ENV.USE_MOCK。
 *
 *   import { bridge } from '@/api/bridge'
 *   const list = await bridge.demand.list({ page: 1 })
 *
 * 注：realFn 的 URL/方法 = 真实后端 REST 契约；本地配套后端位于 ../server，
 * USE_MOCK=false 时可直接进行真实 HTTP 联调。生产环境仍需配置正式 BASE_URL、鉴权和 Agent 凭证。
 */
import { ENV } from '@/utils/env'
import http from '@/utils/request'
import * as mock from '@/mock/service'
import { projectMock } from '@/mock/projects'
import { proposalService as proposalMock } from '@/mock/proposal'
import { normalizeAgentResult, normalizeProviderMatches } from '@/api/contracts'
import { normalizeProposal, normalizeProposalAction, normalizeProposalPool } from '@/api/contracts'
import { FALLBACK_AGENT_CAPABILITIES } from '@/data/agent-capabilities'
import * as smartEngine from '@/utils/smart-engine'
import { getStoredPublicIntakeSession, hasStoredAccessToken, persistPublicIntakeSession, persistSession } from '@/utils/session'
import { streamAgentChat, streamEvents, streamEventsByUniRequest, streamMockText } from './bridge/streaming'
import { createNetworkBridges } from './bridge/network'
import { createDealAndAccountBridges } from './bridge/deal'
import { createAdminBridge } from './bridge/admin'
const useMock = () => ENV.USE_MOCK

// Agent 的请求路由是前端桥接层的本地控制流，不应依赖仓库外的 Web Main。
async function runAgentRequest({ useMock: mockMode = false, mockRequest, realRequest, delay: wait, ensureLogin: login, skipEnsureLogin = false } = {}) {
  if (mockMode) {
    if (typeof wait === 'function') await wait()
    if (typeof mockRequest !== 'function') throw new TypeError('mockRequest is required')
    return mockRequest()
  }
  if (!skipEnsureLogin && typeof login === 'function') await login()
  if (typeof realRequest !== 'function') throw new TypeError('realRequest is required')
  return realRequest()
}

// mock 只保留极短的网络感知，避免本地演示把等待误认为接口卡顿。
const delay = (ms = 80) => new Promise(r => setTimeout(r, ms))

function createClientMessageId(prefix = 'message') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

// 登录就绪 gate：HTTP 模式下首次请求前确保已登录。
// 这里只读写持久化会话，不反向依赖 Pinia user store；响应式状态由 store 自己维护。
let _loginGate = null
function ensureLogin() {
  if (_loginGate) return _loginGate
  _loginGate = Promise.resolve().then(async () => {
    if (hasStoredAccessToken()) return

    // 正式环境未接入微信授权时保持游客态，让公开接口仍可浏览；
    // 需要登录的接口会由后端返回 401，再引导用户进入正式登录页。
    if (!ENV.ALLOW_DEMO_LOGIN) return

    // 不能调用 userStore.demoLogin：它会回到 bridge.user.demoLogin，重新进入本 gate。
    // 这里直接请求认证端点，再同步持久化会话，避免真实模式首请求死锁。
    const result = await http.post('/auth/demo-login', { role: 'user' })
    persistSession(result)
  })
    .catch((e) => {
      _loginGate = null
      console.warn('[bridge] ensureLogin failed', e)
      throw e
    })
  return _loginGate
}

function adapt(mockFn, realFn, options = {}) {
  return async function (...args) {
    if (useMock()) {
      await delay()
      return mockFn(...args)
    }
    if (!options.skipEnsureLogin) await ensureLogin()
    return realFn(...args)
  }
}

function publicIntakeConfig() {
  const token = getStoredPublicIntakeSession()
  return token ? { header: { 'X-Intake-Session': token } } : {}
}

function rememberPublicIntakeSession(result) {
  if (result?.public_token) persistPublicIntakeSession(result.public_token)
  return result
}

async function streamMockAgentChat(payload, callbacks = {}) {
  await delay(40)
  const result = normalizeAgentResult(mock.agentService.chat(payload))
  const reply = String(result.reply || '')
  callbacks.onStatus?.('thinking')
  for (let index = 0; index < reply.length; index += 12) {
    callbacks.onDelta?.(reply.slice(index, index + 12))
    await delay(8)
  }
  callbacks.onResult?.(result)
  return result
}

export const bridge = {
  projects: {
    my: adapt(() => projectMock.my(), () => http.get('/projects/my')),
    detail: adapt((id) => projectMock.detail(id), (id) => http.get(`/projects/${encodeURIComponent(id)}`)),
    create: adapt((data) => projectMock.create(data), (data) => http.post('/projects', data)),
    update: adapt((id, data) => projectMock.update(id, data), (id, data) => http.put(`/projects/${encodeURIComponent(id)}`, data)),
    remove: adapt((id) => projectMock.remove(id), (id) => http.delete(`/projects/${encodeURIComponent(id)}`)),
    recommendations: adapt((id) => projectMock.recommendations(id), (id) => http.get(`/projects/${encodeURIComponent(id)}/recommendations`, { ai: 1 })),
    publicList: adapt(() => projectMock.publicList(), (params) => http.get('/projects/public', params), { skipEnsureLogin: true }),
    publicDetail: adapt((id) => projectMock.publicDetail(id), (id) => http.get(`/projects/public/${encodeURIComponent(id)}`), { skipEnsureLogin: true }),
    ask: adapt((id, data) => projectMock.ask(id, data), (id, data) => http.post(`/projects/public/${encodeURIComponent(id)}/questions`, data)),
    adminPending: adapt(() => ({ list: [] }), () => http.get('/projects/admin/pending')),
    adminDetail: adapt((id) => projectMock.detail(id), (id) => http.get(`/projects/admin/${encodeURIComponent(id)}`)),
    adminReview: adapt(() => ({ review_status: 'approved' }), (id, status) => http.put(`/projects/admin/${encodeURIComponent(id)}/review`, { status })),
    adminVerifyCapital: adapt(() => ({ verified_capital_band: 0 }), (id, band, note) => http.put(`/projects/admin/${encodeURIComponent(id)}/verify-capital`, { verified_capital_band: band, verification_note: note })),
    adminGroupRule: adapt(() => ({ min_verified_band: 0 }), (id, band) => http.put(`/projects/admin/groups/${encodeURIComponent(id)}/rule`, { min_verified_band: band })),
    matches: adapt((id) => projectMock.matches(id), (id) => http.get(`/projects/${encodeURIComponent(id)}/matches`, { ai: 1 })),
    requestIntro: adapt(() => projectMock.requestIntro(), (id, targetId, note) => http.post(`/projects/${encodeURIComponent(id)}/introductions`, { target_project_id: targetId, note })),
    introductions: adapt(() => projectMock.introductions(), () => http.get('/projects/introductions/mine')),
    respondIntro: adapt(() => projectMock.requestIntro(), (id, decision) => http.put(`/projects/introductions/${encodeURIComponent(id)}/respond`, { decision })),
    draftIntro: adapt(() => projectMock.draftIntro(), (id, targetId) => http.post(`/projects/${encodeURIComponent(id)}/introductions/draft`, { target_project_id: targetId })),
    adminDraftIntro: adapt(() => projectMock.draftIntro(), (a, b) => http.post('/projects/admin/introductions/draft', { project_a: a, project_b: b })),
    decideInferred: adapt(() => projectMock.decideInferred(), (id, decision) => http.put(`/projects/${encodeURIComponent(id)}/inferred-terms`, { decision })),
    adminProjects: adapt(() => ({ list: [] }), (q) => http.get('/projects/admin/projects', q ? { q } : {})),
    adminMatches: adapt(() => ({ list: [] }), (id) => http.get(`/projects/admin/${encodeURIComponent(id)}/matches`, { ai: 1 })),
    adminIntroductions: adapt(() => ({ list: [] }), (status) => http.get('/projects/admin/introductions', status ? { status } : {})),
    adminIntroduce: adapt(() => projectMock.requestIntro(), (a, b, note) => http.post('/projects/admin/introductions', { project_a: a, project_b: b, note }))
  },
  // 需求
  demand: {
    list: adapt((p) => mock.demandService.list(p), (p) => http.get('/demand/list', p)),
    detail: adapt((id) => mock.demandService.detail(id), (id) => http.get(`/demand/${id}`)),
    create: adapt((d) => mock.demandService.create(d), (d) => http.post('/demand', d)),
    update: adapt((id, d) => mock.demandService.update(id, d), (id, d) => http.put(`/demand/${id}`, d)),
    delete: adapt((id) => mock.demandService.delete(id), (id) => http.delete(`/demand/${id}`)),
    myDemands: adapt((p) => mock.demandService.myDemands(p), (p) => http.get('/demand/my', p))
  },

  // 已发布需求的对话 Agent：上下文由服务端从需求公开字段重建，客户端不能自带或覆盖甲方上下文。
  demandAgent: {
    detail: adapt((id) => mock.demandService.agent(id), (id) => http.get(`/demand/${encodeURIComponent(id)}/agent`)),
    history: adapt(
      () => ({ conversation: null, messages: [], result: null }),
      (id) => http.get('/agent/history', { scope: 'demand', scope_id: id })
    ),
    chat: adapt(
      (id, payload) => mock.demandService.agentChat(id, payload),
      (id, payload) => http.post(`/agent/demand/${encodeURIComponent(id)}/chat`, payload, { timeout: 70000, retry: 0 })
    ),
    chatStream: (id, payload, callbacks = {}) => runAgentRequest({
      useMock: useMock(),
      delay,
      ensureLogin,
      mockRequest: async () => {
        const result = normalizeAgentResult(mock.demandService.agentChat(id, payload))
        await streamMockText(result.reply || '', callbacks)
        callbacks.onResult?.(result)
        return result
      },
      realRequest: async () => {
        try {
          const streamed = await streamEvents(`/agent/demand/${encodeURIComponent(id)}/chat/stream`, payload, callbacks, normalizeAgentResult)
          if (streamed) return streamed
        } catch (error) {
          if (!error?.streamUnavailable) throw error
        }
        return http.post(`/agent/demand/${encodeURIComponent(id)}/chat`, payload, { timeout: 70000, retry: 0 }).then(normalizeAgentResult)
      }
    })
  },

  // 对接
  lead: {
    create: adapt((d) => mock.leadService.create(d), (d) => http.post('/lead', d)),
    myLeads: adapt((p) => mock.leadService.myLeads(p), (p) => http.get('/lead/my', p)),
    inbox: adapt((p) => mock.leadService.inbox(p), (p) => http.get('/lead/inbox', p)),
    updateStatus: adapt((id, s) => mock.leadService.updateStatus(id, s), (id, s) => http.put(`/lead/${id}/status`, { status: s }))
  },

  // 多团队提案与报价比较池
  proposal: {
    list: adapt(
      (demandId) => normalizeProposalPool(proposalMock.list(demandId)),
      (demandId) => http.get(`/proposal/demand/${demandId}`).then(normalizeProposalPool)
    ),
    invite: adapt(
      (demandId, payload) => normalizeProposalAction(proposalMock.invite(demandId, payload)),
      (demandId, payload) => http.post(`/proposal/demand/${demandId}/invite`, payload).then(normalizeProposalAction)
    ),
    inviteMatches: adapt(
      (demandId, payload) => normalizeProposalAction(proposalMock.inviteMatches(demandId, payload)),
      (demandId, payload) => http.post(`/proposal/demand/${demandId}/invite-matches`, payload).then(normalizeProposalAction)
    ),
    inbox: adapt(
      () => normalizeProposalPool(proposalMock.inbox()),
      () => http.get('/proposal/inbox').then(normalizeProposalPool)
    ),
    view: adapt(
      (id) => normalizeProposal(proposalMock.view(id)),
      (id) => http.post(`/proposal/${id}/view`).then(normalizeProposal)
    ),
    respond: adapt(
      (id, payload) => normalizeProposal(proposalMock.respond(id, payload)),
      (id, payload) => http.put(`/proposal/${id}/respond`, payload).then(normalizeProposal)
    ),
    decide: adapt(
      (id, decision) => normalizeProposalAction(proposalMock.decide(id, decision)),
      (id, decision) => http.put(`/proposal/${id}/decision`, { decision }).then(normalizeProposalAction)
    )
  },

  // 服务商品
  product: {
    list: adapt((p) => mock.productService.list(p), (p) => http.get('/product/list', p)),
    detail: adapt((id) => mock.productService.detail(id), (id) => http.get(`/product/${id}`))
  },

  // 订单
  order: {
    create: adapt((d) => mock.orderService.create(d), (d) => http.post('/order', d)),
    myOrders: adapt((p) => mock.orderService.myOrders(p), (p) => http.get('/order/my', p)),
    detail: adapt((id) => mock.orderService.detail(id), (id) => http.get(`/order/${id}`)),
    updateStatus: adapt((id, s) => mock.orderService.updateStatus(id, s), (id, s) => http.put(`/order/${id}/status`, { status: s })),
    pay: adapt((id) => mock.orderService.pay(id), (id) => http.post(`/order/${id}/pay`))
  },

  // 用户/认证
  user: {
    login: adapt((d) => mock.userService.login(d), (d) => http.post('/auth/login', d), { skipEnsureLogin: true }),
    register: adapt((d) => mock.userService.register(d), (d) => http.post('/auth/register', d), { skipEnsureLogin: true }),
    requestRegisterCode: adapt(
      (d) => mock.userService.requestRegisterCode(d),
      (d) => http.post('/auth/register/request-code', d),
      { skipEnsureLogin: true }
    ),
    loginPassword: adapt((d) => mock.userService.loginPassword(d), (d) => http.post('/auth/login-password', d), { skipEnsureLogin: true }),
    smsLoginStatus: adapt(() => ({ enabled: false }), () => http.get('/auth/login-sms/status'), { skipEnsureLogin: true }),
    requestSmsLoginCode: (d) => http.post('/auth/login-sms/request-code', d),
    loginSms: (d) => http.post('/auth/login-sms', d),
    requestPasswordResetCode: adapt(
      (d) => mock.userService.requestPasswordResetCode(d),
      (d) => http.post('/auth/password-reset/request-code', d),
      { skipEnsureLogin: true }
    ),
    resetPassword: adapt(
      (d) => mock.userService.resetPassword(d),
      (d) => http.post('/auth/password-reset/confirm', d),
      { skipEnsureLogin: true }
    ),
    requestEmailVerificationCode: adapt(
      (d) => mock.userService.requestEmailVerificationCode(d),
      (d) => http.post('/user/email-verification/request-code', d)
    ),
    confirmEmailVerificationCode: adapt(
      (d) => mock.userService.confirmEmailVerificationCode(d),
      (d) => http.post('/user/email-verification/confirm', d)
    ),
    refresh: adapt((token) => mock.userService.refresh(token), (token) => http.post('/auth/refresh', { refresh_token: token }), { skipEnsureLogin: true }),
    logout: adapt(() => ({ revoked: true }), (token) => http.post('/auth/logout', { refresh_token: token }), { skipEnsureLogin: true }),
    demoLogin: adapt((role) => mock.userService.demoLogin(role), (role) => http.post('/auth/demo-login', { role }), { skipEnsureLogin: true }),
    info: adapt(() => mock.userService.getInfo(), () => http.get('/user/info')),
    updateProfile: adapt((d) => mock.userService.updateProfile(d), (d) => http.put('/user/profile', d)),
    consentStatus: adapt(() => mock.userService.consentStatus(), () => http.get('/user/consent-status')),
    saveConsents: adapt((d) => mock.userService.saveConsents(d), (d) => http.post('/user/consents', d)),
    deleteAccount: adapt(() => mock.userService.deleteAccount(), () => http.delete('/user/account', { confirm: true }))
  },

  // App 内置内测资料：提交后进入后台筛选池，邀请码用于邀请更多项目方/资金方填写。
  intake: {
    options: adapt(() => mock.intakeService.options(), () => http.get('/intake/options', undefined, publicIntakeConfig()), { skipEnsureLogin: true }),
    invitePreview: adapt((code) => mock.intakeService.invitePreview(code), (code) => http.get(`/intake/invites/${encodeURIComponent(String(code || '').trim().toUpperCase())}`, undefined, publicIntakeConfig()), { skipEnsureLogin: true }),
    mine: adapt(() => mock.intakeService.mine(), () => http.get('/intake/mine')),
    save: adapt((payload) => mock.intakeService.save(payload), (payload) => http.put('/intake/mine', payload)),
    submit: adapt((payload) => mock.intakeService.submit(payload), (payload) => http.post('/intake/submit', payload)),
    setInviteReward: adapt((value) => mock.intakeService.setInviteReward(value), (value) => http.put('/intake/invite/reward', { inviter_reward_type: value })),
    status: adapt(() => mock.intakeService.status(), () => http.get('/intake/mine/status')),
    publicMine: adapt(() => mock.intakeService.mine(), () => http.get('/intake/public/mine', undefined, publicIntakeConfig()), { skipEnsureLogin: true }),
    publicSave: adapt((payload) => mock.intakeService.save(payload), async (payload) => rememberPublicIntakeSession(await http.put('/intake/public/mine', payload, publicIntakeConfig())), { skipEnsureLogin: true }),
    publicSubmit: adapt((payload) => mock.intakeService.submit(payload), async (payload) => rememberPublicIntakeSession(await http.post('/intake/public/submit', payload, publicIntakeConfig())), { skipEnsureLogin: true })
  },

  // 服务方入驻与档案（正式账号链路）
  provider: {
    me: adapt(
      async () => ({ provider: null, user: await mock.userService.getInfo(), verification: 'none' }),
      () => http.get('/provider/me')
    ),
    onboard: adapt(
      async (payload) => ({ created: true, provider: { ...payload, _id: 'mock_provider' }, user: { ...(await mock.userService.getInfo()), account_type: 'provider', role: 'provider', verify_status: 'pending' }, verification: 'pending' }),
      (payload) => http.post('/provider/onboard', payload)
    ),
    update: adapt(
      async (payload) => ({ created: false, provider: { ...payload, _id: 'mock_provider' }, user: { ...(await mock.userService.getInfo()), account_type: 'provider', role: 'provider', verify_status: 'pending' }, verification: 'pending' }),
      (payload) => http.put('/provider/me', payload)
    )
  },

  // 收藏
  favorite: {
    toggle: adapt((d) => mock.favoriteService.toggle(d), (d) => http.post('/favorite/toggle', d)),
    check: adapt((d) => mock.favoriteService.check(d), (d) => http.get('/favorite/check', d)),
    list: adapt((p) => mock.favoriteService.list(p), (p) => http.get('/favorite', p))
  },

  // 购物车（存储态）
  cart: {
    add: adapt((p) => mock.cartService.add(p), (p) => http.post('/cart', p)),
    updateQty: adapt((id, q) => mock.cartService.updateQty(id, q), (id, q) => http.put(`/cart/${id}`, { quantity: q })),
    remove: adapt((id) => mock.cartService.remove(id), (id) => http.delete(`/cart/${id}`)),
    clear: adapt(() => mock.cartService.clear(), () => http.delete('/cart')),
    list: adapt(() => mock.cartService.list(), () => http.get('/cart')),
    count: adapt(() => mock.cartService.count(), () => http.get('/cart/count'))
  },

  // 资料库
  resource: {
    list: adapt((p) => mock.resourceService.list(p), (p) => http.get('/resource/list', p)),
    overview: adapt(() => mock.resourceService.overview(), () => http.get('/resource/overview')),
    detail: adapt((id) => mock.resourceService.detail(id), (id) => http.get(`/resource/${id}`)),
    my: adapt((p) => mock.resourceService.my(p), (p) => http.get('/resource/my', p)),
    purchase: adapt((id) => mock.resourceService.purchase(id), (id) => http.post(`/resource/${id}/purchase`)),
    download: adapt(
      (id) => mock.resourceService.download(id),
      (id, options = {}) => http.post(`/resource/${id}/download`, undefined, { header: options?.requestKey ? { 'Idempotency-Key': options.requestKey } : {}, retry: 0 })
    )
  },

  // 公开运营位与分类
  banner: {
    list: adapt(() => mock.bannerService.list(), () => http.get('/banner/list'))
  },
  information: {
    news: adapt(() => [], () => http.get('/information/news'), { skipEnsureLogin: true }),
    activities: adapt(() => [], () => http.get('/information/activities'), { skipEnsureLogin: true })
  },
  category: {
    list: adapt((p) => mock.categoryService.list(p), (p) => http.get('/category/list', p))
  },
  config: {
    public: adapt(() => mock.configService.public(), () => http.get('/config/public')),
    legal: adapt(() => mock.configService.legal(), () => http.get('/config/legal'), { skipEnsureLogin: true })
  },

  // 评价
  review: {
    list: adapt((p) => mock.reviewService.list(p), (p) => http.get('/review/list', p)),
    create: adapt((d) => mock.reviewService.create(d), (d) => http.post('/review', d)),
    avgRating: adapt((targetId) => mock.reviewService.avgRating(targetId), (targetId) => http.get('/review/avg', { target_id: targetId })),
    userCreditScore: adapt((userId) => mock.reviewService.userCreditScore(userId), (userId) => http.get('/review/credit', { userId }))
  },

  // AI 匹配
  match: {
    providers: adapt(
      (demand) => normalizeProviderMatches(mock.matchService.matchProviders(demand)),
      (demand) => http.post('/match/providers', demand).then(normalizeProviderMatches)
    )
  },

  // Agent 需求整理
  agent: {
    capabilities: adapt(
      () => FALLBACK_AGENT_CAPABILITIES,
      () => http.get('/agent/capabilities')
    ),
    providerProfile: adapt(() => ({ profile_text: '', preferences_text: '', auto_remember: false, version: 0 }), () => http.get('/agent/provider-profile')),
    saveProviderProfile: adapt(() => { throw new Error('能力记忆需连接真实服务使用') }, (payload) => http.put('/agent/provider-profile', payload)),
    organize: (payload) => runAgentRequest({
      useMock: useMock(),
      delay,
      ensureLogin,
      mockRequest: () => normalizeAgentResult(mock.agentService.organize(payload)),
      // Agent 需要等待上游模型生成结构化结果，允许比普通接口更长的响应时间，
      // 同时关闭自动重试，避免一次输入触发多次模型调用。
      realRequest: () => http.post('/agent/organize', payload, { timeout: 70000, retry: 0 }).then(normalizeAgentResult)
    }),
    chat: (payload) => runAgentRequest({
      useMock: useMock(),
      delay,
      ensureLogin,
      mockRequest: () => normalizeAgentResult(mock.agentService.chat(payload)),
      realRequest: () => http.post('/agent/chat', payload, { timeout: 70000, retry: 0 }).then(normalizeAgentResult)
    }),
    chatStream: (payload, callbacks = {}) => runAgentRequest({
      useMock: useMock(),
      delay,
      ensureLogin,
      mockRequest: () => streamMockAgentChat(payload, callbacks),
      realRequest: async () => {
        try {
          const streamed = await streamAgentChat(payload, callbacks)
          if (streamed) return streamed
        } catch (error) {
          if (!error?.streamUnavailable) throw error
          console.info('[agent] stream endpoint unavailable, using regular response')
        }
        const result = await http.post('/agent/chat', payload, { timeout: 70000, retry: 0 })
        return normalizeAgentResult(result)
      }
    }),
    feedback: adapt(
      (payload) => mock.agentService.feedback(payload),
      (payload) => http.post('/agent/feedback', payload)
    ),
    telemetry: adapt(
      (payload) => mock.agentService.telemetry(payload),
      (payload) => http.post('/agent/events', payload)
    ),
    history: adapt(
      () => ({ conversation: null, messages: [], result: null }),
      (payload = {}) => http.get('/agent/history', payload)
    )
  },

  // 需求对话附件。文件本体先落到后端私有存储，Agent 只接收经过服务端确认的附件引用。
  attachments: {
    upload: adapt(
      (filePath, metadata = {}) => ({
        id: `local_attachment_${Date.now()}`,
        name: metadata.name || '本地附件',
        original_name: metadata.name || '本地附件',
        mime_type: metadata.mime_type || 'application/octet-stream',
        kind: metadata.kind === 'image' ? 'image' : 'file',
        size: Number(metadata.size) || 0,
        url: filePath
      }),
      (filePath, metadata = {}) => http.upload('/attachments/upload', filePath, {
        kind: metadata.kind === 'image' ? 'image' : 'file'
      }, { timeout: 70000 })
    )
  },

  // 智能推荐、价格建议与浏览记录
  smart: {
    trackBrowse: smartEngine.trackBrowse,
    getBrowseHistory: smartEngine.getBrowseHistory,
    clearBrowseHistory: smartEngine.clearBrowseHistory,
    scoreDemandQuality: smartEngine.scoreDemandQuality,
    recommendedDemands: adapt(
      (limit) => smartEngine.getRecommendedDemands(limit, (params) => mock.demandService.list(params)),
      (limit) => http.get('/smart/recommended-demands', { limit })
    ),
    recommendedProducts: adapt(
      (limit) => smartEngine.getRecommendedProducts(limit, (params) => mock.productService.list(params)),
      (limit) => http.get('/smart/recommended-products', { limit })
    ),
    priceSuggestion: adapt(
      (categoryId, quoteType) => smartEngine.getPriceSuggestion(categoryId, quoteType, (params) => mock.demandService.list(params)),
      (categoryId, quoteType) => http.get('/smart/price-suggestion', { category_id: categoryId, quote_type: quoteType })
    )
  },

  // 数据看板
  dashboard: {
    overview: adapt(() => mock.dashboardService.overview(), () => http.get('/dashboard/overview')),
    trend: adapt((days) => mock.dashboardService.trend(days), (days) => http.get('/dashboard/trend', { days })),
    categoryStats: adapt(() => mock.dashboardService.categoryStats(), () => http.get('/dashboard/category-stats')),
    trendChange: adapt((days) => mock.dashboardService.trendChange(days), (days) => http.get('/dashboard/trend-change', { days }))
  },

  ...createNetworkBridges({ adapt, useMock, delay, ensureLogin, createClientMessageId, http, mock }),
  ...createDealAndAccountBridges({ adapt, http, mock }),
  admin: createAdminBridge({ adapt, http, mock })
}

// 供小程序端流式回归测试直接验证 chunk/success 双回调语义；不作为业务 API 暴露给页面。
export { streamEventsByUniRequest }

export default bridge
