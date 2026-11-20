/**
 * 档案表单的字段操作：切换身份（清掉另一身份的专属字段）、多选标签、圈层明细、
 * 目标企业（最多 20 家）与目标城市，以及匹配线索预览。
 */
import { computed, ref } from 'vue'
import { INTAKE_OPTIONS, normalizeIndustryInterests, pruneRoleSpecificFields, toggleIndustryInterest } from '@/utils/intake'

const MAX_TARGET_COMPANIES = 20

export function useIntakeFields({ form, validationMessage }) {
  const targetCityDraft = ref('')

  /** 每个可选圈层都要有明细对象，模板才能直接双向绑定。 */
  function ensureCircleDetails() {
    INTAKE_OPTIONS.circles.forEach((item) => {
      if (!form.value.circle_details[item.value]) form.value.circle_details[item.value] = { city: '', count: '', note: '' }
    })
  }

  const matchingPreview = computed(() => {
    const industry = normalizeIndustryInterests(form.value).map((value) => INTAKE_OPTIONS.industries.find((item) => item.value === value)?.label).filter(Boolean).join('、')
    const cities = form.value.target_cities?.length ? form.value.target_cities.join('、') : form.value.city
    const parts = [industry && `行业：${industry}`, cities && `城市：${cities}`, form.value.business_scope && `方向：${String(form.value.business_scope).trim()}`].filter(Boolean)
    return parts.length ? parts.join(' · ') : '还没有填写线索；可以直接跳过，之后在「我的资料」补充。'
  })

  function selectRole(value) {
    if (form.value.role === value) return
    form.value = pruneRoleSpecificFields({ ...form.value, role: value })
    ensureCircleDetails()
    validationMessage.value = ''
  }

  function selectIndustry(value) { form.value = toggleIndustryInterest(form.value, value) }

  function toggleArray(field, value) {
    const values = Array.isArray(form.value[field]) ? [...form.value[field]] : []
    const index = values.indexOf(value)
    if (index > -1) values.splice(index, 1)
    else values.push(value)
    form.value[field] = values
  }

  function toggleCircle(value) {
    toggleArray('circle_ids', value)
    ensureCircleDetails()
  }

  /** 关闭对外展示时，展示范围退回「仅运营可见」。 */
  function toggleDisplayConsent() {
    form.value.display_consent = !form.value.display_consent
    if (!form.value.display_consent) form.value.display_scope = 'operations'
  }

  /** 选了投资规模但没选周期时默认按年。 */
  function selectPlanRange(value) {
    form.value.investment_plan_range = value
    if (value && !form.value.investment_plan_period) form.value.investment_plan_period = 'year'
  }

  function addTarget() {
    if (form.value.target_companies.length >= MAX_TARGET_COMPANIES) return
    form.value.target_companies.push({ company_name: '', industry: '', intent: '', note: '' })
  }

  function removeTarget(index) { form.value.target_companies.splice(index, 1) }

  function addTargetCity() {
    const city = targetCityDraft.value.trim()
    if (!city || form.value.target_cities.includes(city)) return
    form.value.target_cities.push(city.slice(0, 40))
    targetCityDraft.value = ''
  }

  function removeTargetCity(city) { form.value.target_cities = form.value.target_cities.filter((item) => item !== city) }

  return {
    targetCityDraft,
    matchingPreview,
    ensureCircleDetails,
    selectRole,
    selectIndustry,
    toggleArray,
    toggleCircle,
    toggleDisplayConsent,
    selectPlanRange,
    addTarget,
    removeTarget,
    addTargetCity,
    removeTargetCity
  }
}
