/**
 * 档案填写向导。两段步骤：
 *   基础档案  role → contact → matching → consent（匹配线索可跳过）
 *   自愿补充  details-business → details-private → details-circle（每页都可跳过）
 * 另有 summary（已提交后的概览）。从「自愿补充」进入授权页时记下来源，返回时回到补充页。
 */
import { computed, nextTick, ref } from 'vue'

const QUICK_STEPS = ['role', 'contact', 'matching', 'consent']
const DETAIL_STEPS = ['details-business', 'details-private', 'details-circle']

export function useIntakeWizard({ form, validationMessage, saveDraft, hasUnsavedChanges, enterPlatform }) {
  const wizardStep = ref('role')
  const consentFromDetails = ref(false)
  const scrollIntoView = ref('')

  const isDetailStep = computed(() => DETAIL_STEPS.includes(wizardStep.value))
  const isSkippableStep = computed(() => wizardStep.value === 'matching' || isDetailStep.value)
  const currentSteps = () => (isDetailStep.value ? DETAIL_STEPS : QUICK_STEPS)
  const wizardProgress = computed(() => {
    const quickIndex = QUICK_STEPS.indexOf(wizardStep.value)
    if (quickIndex >= 0) return `基础档案 ${quickIndex + 1} / ${QUICK_STEPS.length}`
    return `自愿补充 ${DETAIL_STEPS.indexOf(wizardStep.value) + 1} / ${DETAIL_STEPS.length}`
  })
  const wizardProgressWidth = computed(() => {
    const steps = currentSteps()
    return `${Math.round((steps.indexOf(wizardStep.value) + 1) / steps.length * 100)}%`
  })

  /** 切换步骤并滚回向导顶部（先清空再设置，保证重复滚动生效）。 */
  function showWizardStep(value) {
    validationMessage.value = ''
    wizardStep.value = value
    scrollIntoView.value = ''
    nextTick(() => { scrollIntoView.value = 'wizard-top' })
  }

  function nextWizardStep() {
    if (wizardStep.value === 'role' && !form.value.role) { validationMessage.value = '请先选择资料类型'; return }
    if (wizardStep.value === 'contact' && (!String(form.value.company_name || '').trim() || !String(form.value.contact_name || '').trim() || !String(form.value.contact_title || '').trim())) {
      validationMessage.value = '请填写企业 / 机构、姓名和职位'; return
    }
    const steps = currentSteps()
    const next = steps[steps.indexOf(wizardStep.value) + 1]
    if (next === 'consent') consentFromDetails.value = false
    if (next) showWizardStep(next)
  }

  function previousWizardStep() {
    if (wizardStep.value === 'role') { enterPlatform(); return }
    if (wizardStep.value === 'consent' && consentFromDetails.value) { showWizardStep('details-circle'); return }
    const steps = currentSteps()
    const previous = steps[steps.indexOf(wizardStep.value) - 1]
    showWizardStep(previous || 'summary')
  }

  /** 补充完毕：有未保存的修改先存草稿（失败则停留），再进入授权页。 */
  async function finishDetails() {
    if (hasUnsavedChanges() && !(await saveDraft())) return
    consentFromDetails.value = true
    showWizardStep('consent')
  }

  async function skipWizardStep() {
    if (wizardStep.value === 'matching') { showWizardStep('consent'); return }
    if (wizardStep.value === 'details-circle') { await finishDetails(); return }
    nextWizardStep()
  }

  function continueEditing() {
    consentFromDetails.value = false
    showWizardStep('details-business')
  }

  return {
    wizardStep,
    consentFromDetails,
    scrollIntoView,
    isDetailStep,
    isSkippableStep,
    wizardProgress,
    wizardProgressWidth,
    showWizardStep,
    nextWizardStep,
    previousWizardStep,
    skipWizardStep,
    finishDetails,
    continueEditing
  }
}
