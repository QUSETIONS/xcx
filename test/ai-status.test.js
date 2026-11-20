import { readAgentSource } from './helpers/agent-source.js'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  AI_SLOW_AFTER_MS,
  aiStatusCopy,
  classifyAiError,
  createAiRequestGate,
  normalizeAiScene,
  resolveResultState
} from '@/utils/ai-status'

const read = (file) => readFileSync(resolve(process.cwd(), file), 'utf8')

describe('AI 小助手状态文案', () => {
  it('处理中按真实阶段切换文案，重试沿用原问题', () => {
    expect(aiStatusCopy({ state: 'pending' }).title).toBe('正在等待 AI 回复')
    expect(aiStatusCopy({ state: 'pending', stage: 'thinking' }).title).toBe('AI 正在处理你的问题')
    expect(aiStatusCopy({ state: 'pending', stage: 'thinking', scene: 'demand' }).detail).toBe('会参考这个项目的公开资料')
    expect(aiStatusCopy({ state: 'pending', stage: 'retrying' })).toEqual({ title: '正在重新尝试连接', detail: '沿用刚才的问题，不用再点发送' })
  })

  it('筛选阶段只属于主对话，需求对话不显示“筛选”', () => {
    expect(aiStatusCopy({ state: 'pending', stage: 'matching', scene: 'owner' }).title).toBe('正在筛选合适的团队')
    expect(aiStatusCopy({ state: 'pending', stage: 'matching', scene: 'provider' }).title).toBe('正在筛选匹配项目')
    expect(aiStatusCopy({ state: 'pending', stage: 'matching', scene: 'demand' }).title).toBe('AI 正在处理你的问题')
  })

  it('长等待只追加说明，不改变状态标题', () => {
    const copy = aiStatusCopy({ state: 'pending', stage: 'thinking', slow: true })
    expect(copy.title).toBe('AI 正在处理你的问题')
    expect(copy.detail).toBe('等待时间比平时长，内容不会丢失')
    expect(AI_SLOW_AFTER_MS).toBe(20000)
  })

  it('完成与降级分开表达，降级不能说成完整成功', () => {
    expect(aiStatusCopy({ state: 'complete', scene: 'demand' }).detail).toBe('依据项目公开资料，合作条件以甲方确认为准')
    expect(aiStatusCopy({ state: 'complete', scene: 'provider' }).detail).toContain('是否合作由项目方决定')
    expect(aiStatusCopy({ state: 'fallback' }).title).toBe('已返回基础整理，请核对')
    expect(resolveResultState({ fallback: true, source: 'local-fallback' })).toBe('fallback')
    expect(resolveResultState({ fallback: false })).toBe('complete')
    expect(resolveResultState({})).toBe('complete')
  })

  it('失败按原因给出说明；只有校验失败才透出服务端原因', () => {
    expect(aiStatusCopy({ state: 'error', errorKind: 'unavailable' }).detail).toBe('AI 服务暂时不可用，稍后可以再试')
    expect(aiStatusCopy({ state: 'error', errorKind: 'invalid', errorMessage: '本轮内容不能超过 2000 个字符' }).detail).toBe('本轮内容不能超过 2000 个字符')
    expect(aiStatusCopy({ state: 'error', errorKind: 'unavailable', errorMessage: 'upstream 503 detail' }).detail).toBe('AI 服务暂时不可用，稍后可以再试')
    expect(aiStatusCopy({ state: 'error', errorKind: 'unknown' }).detail).toBe('连接中断了，刚才的内容还在')
  })

  it('文案不承诺未实现的能力，也不使用被守卫禁止的符号', () => {
    const states = ['idle', 'pending', 'streaming', 'complete', 'fallback', 'error']
    const stages = ['', 'thinking', 'retrying', 'matching']
    const scenes = ['demand', 'owner', 'provider']
    const text = states.flatMap((state) => stages.flatMap((stage) => scenes.map((scene) => {
      const copy = aiStatusCopy({ state, stage, scene })
      return `${copy.title}${copy.detail}`
    }))).join('\n')
    expect(text).not.toMatch(/已核验|已尽调|投资已确认|已成交|已同意合作|在线|%/)
    expect(text).not.toMatch(/[▾✕↻✓→←⌄○●⏳]/)
  })

  it('未知场景回落到需求对话口径', () => {
    expect(normalizeAiScene('whatever')).toBe('demand')
    expect(aiStatusCopy({ state: 'idle', scene: 'whatever' }).title).toBe('围绕这个项目，先聊清合作边界')
  })
})

describe('AI 请求错误分类', () => {
  it('按状态码与流中断标记归类', () => {
    expect(classifyAiError({ statusCode: 401 })).toBe('auth')
    expect(classifyAiError({ statusCode: 404 })).toBe('not_found')
    expect(classifyAiError({ statusCode: 400 })).toBe('invalid')
    expect(classifyAiError({ statusCode: 503 })).toBe('unavailable')
    expect(classifyAiError({ statusCode: 500 })).toBe('unavailable')
    expect(classifyAiError({ streamInterrupted: true })).toBe('interrupted')
    expect(classifyAiError(new Error('流式回复未返回完整结果'))).toBe('interrupted')
    expect(classifyAiError(null)).toBe('interrupted')
  })
})

describe('AI 请求轮次闸门', () => {
  it('新一轮开始后旧回调作废，页面卸载后全部作废', () => {
    const gate = createAiRequestGate()
    const first = gate.begin()
    expect(gate.isCurrent(first)).toBe(true)
    const second = gate.begin()
    expect(gate.isCurrent(first)).toBe(false)
    expect(gate.isCurrent(second)).toBe(true)
    gate.dispose()
    expect(gate.isCurrent(second)).toBe(false)
  })
})

describe('AI 小助手组件与页面接线', () => {
  const component = read('src/components/AiHelperStatus.vue')
  const demandAgent = read('src/pages/demand-agent/index.vue')
  const detail = read('src/pages/demand/detail.vue')
  const agent = readAgentSource()

  it('小助手由 view 与样式绘制，没有图片、SVG 或伪造的百分比', () => {
    expect(component).toContain('class="a-core"')
    expect(component).toContain('class="a-orbit a-orbit-outer"')
    expect(component).toContain('class="ai-helper-progress-track"')
    expect(component).not.toMatch(/<image|<svg|\.png|\.webp/)
    expect(component).not.toMatch(/aria-valuenow|progress-percent/)
    expect(component).toContain('role="status"')
    expect(component).toContain('@media (prefers-reduced-motion: reduce)')
  })

  it('样式不使用小程序不支持的通配选择器，颜色只用 App.vue 在 page 上定义的色板变量', () => {
    // 先去掉注释，否则注释结尾的 “ */” 会被误判成通配选择器。
    const style = (component.match(/<style[^>]*>([\s\S]*?)<\/style>/) || [null, ''])[1].replace(/\/\*[\s\S]*?\*\//g, '')
    expect(style).not.toMatch(/(^|[\s,{])\*/m)
    // 色板变量定义在 page 上（H5 编译为 body 与 uni-page-body，小程序为每个页面根节点），
    // CSS 变量会继承进小程序自定义组件（与 Vant Weapp 在 page 上定义主题变量的做法相同）。
    // 只允许引用这些全站变量，不能依赖某个页面或 #app 局部定义的变量。
    const appVue = read('src/App.vue')
    const defined = new Set([...appVue.matchAll(/^\s*--([a-z0-9-]+)\s*:/gm)].map((match) => match[1]))
    for (const [, name] of style.matchAll(/var\(--([a-z0-9-]+)/g)) expect(defined.has(name), name).toBe(true)
  })

  it('长等待计时器在状态变化和卸载时清理', () => {
    expect(component).toContain('onBeforeUnmount(clearSlowTimer)')
    expect(component).toMatch(/watch\(\(\) => props\.state/)
  })

  it('需求对话由真实事件驱动小助手，失败时保留提问并可原位重试', () => {
    expect(demandAgent).toContain('<AiHelperStatus')
    expect(demandAgent).toContain('onStatus: (status) =>')
    expect(demandAgent).toContain('aiState.value = resolveResultState(result)')
    expect(demandAgent).toContain('classifyAiError(error)')
    expect(demandAgent).toContain('patchMessage(userMessageId, { failed: true })')
    expect(demandAgent).toContain('failed?.clientMessageId ||')
    expect(demandAgent).toContain('createStreamBuffer(')
    expect(demandAgent).toContain('onUnload(() => { requestGate.dispose() })')
    expect(demandAgent).not.toContain('messages.value = messages.value.filter((item) => item.id !== userMessage.id)')
    expect(demandAgent).toContain('正在打开项目对话')
    expect(demandAgent).not.toMatch(/>在线</)
  })

  it('项目详情入口放静态小助手，不显示“在线”，打开详情不发起 AI 请求', () => {
    expect(detail).toContain('class="demand-agent-card"')
    expect(detail).toMatch(/<AiHelperStatus\s+state="idle"/)
    expect(detail).not.toMatch(/>在线</)
    expect(detail).not.toContain('demandAgent.chatStream')
  })

  it('主对话用小助手替代占位文字和跳点，完成后不再弹全局提示', () => {
    expect(agent).toContain('<AiHelperStatus')
    expect(agent).toContain("if (['thinking', 'retrying', 'matching'].includes(status)) aiStage.value = status")
    expect(agent).not.toContain("'正在整理你的需求…'")
    expect(agent).not.toContain('class="typing-dot"')
    expect(agent).not.toContain('信息已整理好，可以选择发布或展开查看')
    expect(agent).toContain('aiState.value = resolveResultState(result)')
  })
})
