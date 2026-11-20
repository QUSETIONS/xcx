/**
 * 档案草稿自动保存。
 *
 * - 「指纹」= 按当前身份裁剪后的表单 JSON；与上次保存的指纹不同才算有修改。
 * - 修改后 1.2 秒自动保存，但只对草稿（或尚未建档）生效：已提交 / 审核中的资料不会被后台
 *   自动降回草稿，只提示「内容有修改」，由用户点击「保存草稿」明确操作。
 * - 保存请求在途时用户继续编辑：请求返回后按需排队下一次保存（queueFollowupSave），不丢修改。
 * - hydrating：把服务端资料写回表单期间不触发自动保存。
 */
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { bridge } from '@/api/bridge'
import { cloneIntake, pruneRoleSpecificFields, shouldQueueDraftSave } from '@/utils/intake'

const AUTOSAVE_DELAY_MS = 1200

export function useIntakeAutosave({ form, profile, invite, loading, saving, validationMessage, payload, usingPrivateSession, syncAccountSnapshot }) {
  const hydrating = ref(true)
  const autoSaving = ref(false)
  const autoSaveState = ref('')
  let autoSaveTimer = null
  let lastSavedFingerprint = ''

  const autoSaveCopy = computed(() => ({
    pending: profile.value && profile.value.status !== 'draft' ? '内容有修改，保存后会重新进入草稿状态' : '内容有修改，等待自动保存',
    saving: '正在自动保存…',
    saved: '草稿已自动保存',
    failed: '自动保存失败，请点击“保存草稿”重试'
  }[autoSaveState.value] || ''))

  function formFingerprint() { return JSON.stringify(pruneRoleSpecificFields(form.value)) }
  const hasUnsavedChanges = () => formFingerprint() !== lastSavedFingerprint

  /** 资料写回表单后调用：记下当前指纹作为「已保存」，下一帧再恢复自动保存。 */
  function finishHydration() {
    lastSavedFingerprint = formFingerprint()
    nextTick(() => { hydrating.value = false })
  }

  /** 至少选了身份并填了一项基本信息才值得自动保存。 */
  function hasDraftContent() {
    return Boolean(form.value.role && (
      String(form.value.company_name || '').trim() || String(form.value.contact_name || '').trim() ||
      String(form.value.contact_title || '').trim() || String(form.value.business_intro || '').trim()
    ))
  }

  function clearAutoSaveTimer() {
    if (autoSaveTimer) clearTimeout(autoSaveTimer)
    autoSaveTimer = null
  }

  /** 保存成功但表单已有更新的本地修改时：只更新资料状态，不覆盖表单。 */
  function applyAutoSaveResponse(result, fingerprint) {
    profile.value = cloneIntake(result?.profile || profile.value)
    invite.value = cloneIntake(result?.invite || result?.profile?.invite || invite.value)
    syncAccountSnapshot(result?.profile)
    lastSavedFingerprint = fingerprint
    validationMessage.value = ''
  }

  function queueFollowupSave(sentFingerprint) {
    const currentFingerprint = formFingerprint()
    const status = profile.value?.status || ''
    if (!shouldQueueDraftSave({ sentFingerprint, currentFingerprint, lastSavedFingerprint, status })) {
      if (currentFingerprint !== lastSavedFingerprint && status && status !== 'draft') autoSaveState.value = 'pending'
      return
    }
    clearAutoSaveTimer()
    autoSaveState.value = 'pending'
    if (hasDraftContent()) autoSaveTimer = setTimeout(autoSaveDraft, AUTOSAVE_DELAY_MS)
  }

  async function autoSaveDraft() {
    autoSaveTimer = null
    if (hydrating.value || loading.value || saving.value || autoSaving.value || !hasDraftContent()) return
    const fingerprint = formFingerprint()
    if (fingerprint === lastSavedFingerprint) return
    // 已提交或已进入审核的资料不会被后台自动降回草稿，用户可明确点击“保存草稿”再修改。
    if (profile.value && profile.value.status !== 'draft') { autoSaveState.value = 'pending'; return }
    autoSaving.value = true
    autoSaveState.value = 'saving'
    const sentFingerprint = fingerprint
    try {
      const result = usingPrivateSession() ? await bridge.intake.save(payload()) : await bridge.intake.publicSave(payload())
      applyAutoSaveResponse(result, fingerprint)
      autoSaveState.value = 'saved'
    } catch {
      autoSaveState.value = 'failed'
    } finally {
      autoSaving.value = false
      queueFollowupSave(sentFingerprint)
    }
  }

  watch(form, () => {
    if (hydrating.value || loading.value || saving.value || autoSaving.value) return
    const fingerprint = formFingerprint()
    if (fingerprint === lastSavedFingerprint) return
    clearAutoSaveTimer()
    if (!hasDraftContent()) { autoSaveState.value = ''; return }
    autoSaveState.value = 'pending'
    if (!profile.value || profile.value.status === 'draft') autoSaveTimer = setTimeout(autoSaveDraft, AUTOSAVE_DELAY_MS)
  }, { deep: true })

  onUnmounted(clearAutoSaveTimer)

  return {
    hydrating,
    autoSaving,
    autoSaveState,
    autoSaveCopy,
    formFingerprint,
    hasUnsavedChanges,
    finishHydration,
    clearAutoSaveTimer,
    applyAutoSaveResponse,
    queueFollowupSave
  }
}
