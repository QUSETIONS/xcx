/**
 * AI 助手页的两种工作模式：需求方（整理需求、找合作方）与服务方（说明能力、找项目）。
 * 所有随模式变化的文案、结果说明和质量评分都集中在这里，页面和其他 hooks 不再各自判断。
 */
import { computed } from 'vue'
import { scoreAgentQuality } from '@/api/contracts'

export function useAgentMode(userStore) {
  const isServiceProvider = computed(() => userStore.userInfo?.workflow_role === 'service_provider')
  const assistantModeKey = computed(() => isServiceProvider.value ? 'service-provider' : 'demand-owner')
  const serverScopeId = computed(() => isServiceProvider.value ? 'service_provider_search' : 'demand_owner')
  const agentEyebrow = computed(() => isServiceProvider.value ? 'PROJECT SCOUT' : 'CURRENT BRIEF')
  const agentTitle = computed(() => isServiceProvider.value ? '说清你的能力，找到适合参与的项目' : '把合作意图，整理成可以推进的需求')
  const agentSubtitle = computed(() => isServiceProvider.value ? 'AI 会按服务能力、行业和城市，从已发布需求中筛选项目。' : '先聊清目标和交付，再决定什么时候发布、联系谁。')
  const introMessage = computed(() => isServiceProvider.value
    ? '把你能提供的服务、擅长行业和希望承接的项目告诉我。信息不全也没关系，我们边聊边找。'
    : '把想找的项目或服务直接写下来就行。我们先把服务类型、地区、预算和时间列清楚，缺哪项再补。')
  const quickPrompts = computed(() => isServiceProvider.value
    ? ['我们擅长企业数字化，想找上海项目', '可做供应链协同，想接长期项目', '我们有医疗行业渠道资源，找合作需求']
    : ['上海找产品研发团队', '预算 5 万，6 月开始', '想找长期合作的交付团队'])
  const composerPlaceholder = computed(() => isServiceProvider.value ? '补充服务能力、行业、城市或项目偏好…' : '补充预算、地区、时间或交付内容…')
  const aiScene = computed(() => isServiceProvider.value ? 'provider' : 'owner')
  const failureReply = computed(() => isServiceProvider.value
    ? '暂时没收到回复，刚才的内容还在。可以再试一次，也可以先去需求广场浏览项目。'
    : '暂时没收到回复，刚才的内容还在。可以再试一次，也可以去发布页手动填写。')
  /** 编辑面板各字段在两种模式下的名称，用来把修改拼成一句补充说明。 */
  const editFieldLabels = computed(() => isServiceProvider.value
    ? { summary: '能力简介', category: '擅长服务', region: '目标城市', budget: '项目预算偏好', startTime: '可承接时间', detail: '补充能力' }
    : { summary: '需求主题', category: '服务类型', region: '地区', budget: '预算', startTime: '启动时间', detail: '补充要求' })

  /** 接口没有给 reply 时，按缺失项生成一句提示。 */
  function fallbackReply(result) {
    const missing = Array.isArray(result?.missing) ? result.missing.slice(0, 2) : []
    if (isServiceProvider.value) return missing.length ? `已记下目前的能力方向。再补充${missing.join('、')}，找项目会更准。` : '你的能力与找单条件已经整理好，可以查看匹配项目。'
    return missing.length ? `已把目前写到的内容列好了。再补充${missing.join('、')}，找团队时会更方便。` : '这版信息已经比较完整，可以先检查一下，再带入发布页。'
  }

  function qualityFor(result) {
    if (isServiceProvider.value) return scoreAgentQuality(result || {}, { mode: 'service_provider_search' })
    return result?.quality || scoreAgentQuality(result || {})
  }

  /** 服务方看匹配到的需求，需求方看匹配到的团队。 */
  function resultMatchCount(result = {}) {
    const values = isServiceProvider.value ? result?.matches?.demands : result?.matches?.teams
    return Array.isArray(values) ? values.length : 0
  }

  function resultActionTitle(result = {}) {
    const count = resultMatchCount(result)
    if (isServiceProvider.value) return count ? `已找到 ${count} 个可继续了解的项目` : '能力方向已整理，暂未找到完全匹配的项目'
    return count ? `已找到 ${count} 个可继续了解的合作方` : '这版内容已经可以进入发布流程'
  }

  function resultActionDescription(result = {}) {
    const reason = String(result?.recommendation_reason || '').trim()
    if (isServiceProvider.value) return reason || '可以调整行业、城市或合作方向，继续缩小项目范围。'
    if (resultMatchCount(result)) return reason || '先看看合作方向和匹配依据，再决定是否发布这条需求。'
    return reason || '可以先发布需求；需要时再展开查看完整简报。'
  }

  function conversationStateTitle(result = {}) {
    if (!result.recommendation_ready) return '先补一项关键信息'
    return isServiceProvider.value ? '能力已整理，可以查看项目' : '信息已整理，可以发布'
  }

  function conversationStateDescription(result = {}) {
    if (!result.recommendation_ready) return `还差：${result.next_action || '补充一个关键条件'}`
    return result.recommendation_reason || (isServiceProvider.value ? '已按当前条件筛选已发布项目。' : '已按当前条件排好，可以先看团队。')
  }

  return {
    isServiceProvider,
    assistantModeKey,
    serverScopeId,
    agentEyebrow,
    agentTitle,
    agentSubtitle,
    introMessage,
    quickPrompts,
    composerPlaceholder,
    aiScene,
    failureReply,
    editFieldLabels,
    fallbackReply,
    qualityFor,
    resultMatchCount,
    resultActionTitle,
    resultActionDescription,
    conversationStateTitle,
    conversationStateDescription
  }
}
