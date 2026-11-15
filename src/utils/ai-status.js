/**
 * AI 小助手状态：把真实的流式事件翻译成界面状态与文案。
 *
 * 状态只由接口事件驱动（thinking / retrying / matching / delta / result / error），
 * 这里不做任何计时成功、不编造进度百分比，也不描述服务端没有报告的步骤。
 * 页面负责接事件、组件负责画小助手，文案集中在这里，便于测试和统一口径。
 */

export const AI_STATES = ['idle', 'pending', 'streaming', 'complete', 'fallback', 'error']

// 超过这个时长仍没有收到正文，只追加一句说明；动画节奏不变，也不改变状态。
export const AI_SLOW_AFTER_MS = 20000

const SCENES = new Set(['demand', 'owner', 'provider'])

const IDLE_COPY = {
  demand: { title: '围绕这个项目，先聊清合作边界', detail: '可以问合作范围、推进城市、预算方式和交付边界' },
  owner: { title: '说说想找什么，我来帮你整理', detail: '服务类型、地区、预算和时间，缺哪项再补' },
  provider: { title: '说说你能提供什么服务', detail: '按能力方向、行业和城市找适合参与的项目' }
}

const PENDING_DETAIL = {
  demand: '会参考这个项目的公开资料',
  owner: '会先理清服务类型、地区、预算和时间',
  provider: '会按你的服务能力和偏好来理解'
}

const COMPLETE_DETAIL = {
  demand: '依据项目公开资料，合作条件以甲方确认为准',
  owner: '需求要点已整理，发布前请核对',
  provider: '已按你的能力方向整理，是否合作由项目方决定'
}

const ERROR_DETAIL = {
  interrupted: '连接中断了，刚才的内容还在',
  unavailable: 'AI 服务暂时不可用，稍后可以再试',
  invalid: '这条内容暂时发不出去，修改后再试',
  auth: '登录已过期，请重新登录后继续',
  not_found: '这个项目暂不开放 AI 交流'
}

const SLOW_DETAIL = '等待时间比平时长，内容不会丢失'

export function normalizeAiScene(scene) {
  return SCENES.has(scene) ? scene : 'demand'
}

/** 根据状态、阶段与场景给出主文案和辅助文案。 */
export function aiStatusCopy({ state = 'idle', stage = '', scene = 'demand', errorKind = '', errorMessage = '', slow = false } = {}) {
  const key = normalizeAiScene(scene)
  switch (state) {
    case 'pending': {
      if (stage === 'retrying') return { title: '正在重新尝试连接', detail: '沿用刚才的问题，不用再点发送' }
      // matching 只有主对话会发出；需求对话即使误传也不显示“筛选”。
      if (stage === 'matching' && key !== 'demand') {
        return { title: key === 'provider' ? '正在筛选匹配项目' : '正在筛选合适的团队', detail: slow ? SLOW_DETAIL : '' }
      }
      return {
        title: stage === 'thinking' || stage === 'matching' ? 'AI 正在处理你的问题' : '正在等待 AI 回复',
        detail: slow ? SLOW_DETAIL : PENDING_DETAIL[key]
      }
    }
    case 'streaming':
      return { title: '正在回复', detail: '' }
    case 'complete':
      return { title: '本轮回复已准备好', detail: COMPLETE_DETAIL[key] }
    case 'fallback':
      return { title: '已返回基础整理，请核对', detail: 'AI 服务暂时不可用，这是按规则整理的初稿' }
    case 'error': {
      const kind = ERROR_DETAIL[errorKind] ? errorKind : 'interrupted'
      const serverMessage = kind === 'invalid' ? String(errorMessage || '').trim().slice(0, 60) : ''
      return { title: '暂时没有完成回复', detail: serverMessage || ERROR_DETAIL[kind] }
    }
    default:
      return { ...IDLE_COPY[key] }
  }
}

/** 把桥接层抛出的错误归成几类，决定说明文案和恢复方式。 */
export function classifyAiError(error) {
  const status = Number(error?.statusCode || error?.status || 0)
  if (status === 401) return 'auth'
  if (status === 404) return 'not_found'
  if (status === 400 || status === 413 || status === 422) return 'invalid'
  if (error?.streamInterrupted || !status) return 'interrupted'
  return 'unavailable'
}

/** 有效结果到达后的状态：明确标记为降级的，不能显示成完整成功。 */
export function resolveResultState(result) {
  return result?.fallback === true ? 'fallback' : 'complete'
}

/**
 * 请求轮次闸门：新一轮开始或页面卸载后，旧请求的回调一律作废，
 * 避免晚到的结果写进另一个项目或覆盖新一轮的状态。
 */
export function createAiRequestGate() {
  let current = 0
  let disposed = false
  return {
    begin() {
      current += 1
      return current
    },
    isCurrent(id) {
      return !disposed && id === current
    },
    dispose() {
      disposed = true
      current += 1
    }
  }
}
