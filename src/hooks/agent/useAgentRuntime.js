/**
 * AI 助手页：可用模型与思考强度。能力列表登录后从后端拉取（失败用本地兜底），
 * 用户的选择按账号保存在本地；回复进行中不允许切换。
 */
import { computed, ref } from 'vue'
import { bridge } from '@/api/bridge'
import { hasStoredAccessToken, scopedStorageKey } from '@/utils/session'
import { FALLBACK_AGENT_CAPABILITIES, mergeAgentCapabilities } from '@/data/agent-capabilities'

export function useAgentRuntime({ userStore, sending }) {
  const capabilities = ref(FALLBACK_AGENT_CAPABILITIES)
  const selectedModelId = ref(FALLBACK_AGENT_CAPABILITIES.default_model)
  const selectedReasoning = ref('none')
  // 模型与思考强度收进一个下拉菜单，触发条常驻输入区底部。
  const runtimeMenuOpen = ref(false)

  const selectedModel = computed(() => capabilities.value.models.find((model) => model.id === selectedModelId.value) || capabilities.value.models[0])
  const reasoningOptions = computed(() => selectedModel.value?.reasoning || [])
  const selectedReasoningLabel = computed(() => reasoningOptions.value.find((option) => option.id === selectedReasoning.value)?.label || '快速')

  function agentPreferencesKey() {
    return scopedStorageKey('agent-runtime', userStore.userId).split(':').pop()
  }

  function persistAgentPreferences() {
    try {
      uni.setStorageSync(agentPreferencesKey(), { model_id: selectedModelId.value, reasoning_effort: selectedReasoning.value })
    } catch {}
  }

  /** 保存的模型不可用时回到默认模型；思考强度不在新模型的选项里时取第一项。 */
  function applyAgentPreferences() {
    // 按保存的 id 查找，而不是用 selectedModel（它在找不到时会显示第一个模型）：
    // 否则目录里已下线的模型 id 会继续随请求发送，界面上却显示成另一个模型。
    const model = capabilities.value.models.find((item) => item.id === selectedModelId.value)
    if (!model?.available) selectedModelId.value = capabilities.value.default_model
    const options = selectedModel.value?.reasoning || []
    if (!options.some((option) => option.id === selectedReasoning.value)) selectedReasoning.value = options[0]?.id || 'none'
    persistAgentPreferences()
  }

  async function loadAgentCapabilities() {
    try {
      // Guests may open the assistant introduction. Only a deliberate send asks them to log in.
      // Fetching this protected endpoint on mount used to race navigation with a 401 redirect.
      if (userStore.isLoggedIn || hasStoredAccessToken()) {
        const remote = await bridge.agent.capabilities()
        if (remote?.models?.length) capabilities.value = mergeAgentCapabilities(remote)
      }
    } catch (error) {
      console.warn('[agent] capabilities unavailable, using local fallback:', error)
    }
    try {
      const stored = uni.getStorageSync(agentPreferencesKey())
      if (stored?.model_id) selectedModelId.value = String(stored.model_id)
      if (stored?.reasoning_effort) selectedReasoning.value = String(stored.reasoning_effort)
    } catch {}
    applyAgentPreferences()
  }

  function toggleRuntimeMenu() {
    if (sending.value) return
    runtimeMenuOpen.value = !runtimeMenuOpen.value
  }

  function closeRuntimeMenu() {
    runtimeMenuOpen.value = false
  }

  function selectModel(model) {
    if (!model?.available || sending.value) {
      if (model && !model.available) uni.showToast({ title: model.unavailable_message || `${model.label} 尚未配置`, icon: 'none' })
      return
    }
    selectedModelId.value = model.id
    applyAgentPreferences()
    // 换模型会换掉思考强度选项，选完就收起，避免停在过期列表上。
    closeRuntimeMenu()
  }

  function selectReasoning(value) {
    if (sending.value || !reasoningOptions.value.some((option) => option.id === value)) return
    selectedReasoning.value = value
    persistAgentPreferences()
  }

  return {
    capabilities,
    selectedModelId,
    selectedReasoning,
    runtimeMenuOpen,
    selectedModel,
    reasoningOptions,
    selectedReasoningLabel,
    loadAgentCapabilities,
    toggleRuntimeMenu,
    closeRuntimeMenu,
    selectModel,
    selectReasoning
  }
}
