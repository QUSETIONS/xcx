import { CIRCLE_TRACKS, CIRCLE_STATUSES } from '../../../Package/Circle/policy.mjs'

export function emptyCircleForm() {
  return { track: 'mature_business', company: '', contact: '', title: '', city: '', industry: '', business: '', evidence: '',
    optional: { institution: '', patent: '', ownership: '', financing_stage: '', research_stage: '', revenue: '', proof_note: '' }, consent: false, public_profile: false }
}

export function circleFormFrom(application) {
  const form = emptyCircleForm()
  if (!application) return form
  for (const field of ['track', 'company', 'contact', 'title', 'city', 'industry', 'business', 'evidence']) {
    if (typeof application[field] === 'string') form[field] = application[field]
  }
  for (const field of Object.keys(form.optional)) {
    if (typeof application.optional?.[field] === 'string') form.optional[field] = application.optional[field]
  }
  form.consent = application.consent === true || application.consent === 1
  form.public_profile = application.public_profile === true || application.public_profile === 1
  return form
}

const valueOf = (form, field) => typeof form?.[field] === 'string' ? form[field].trim() : ''
export function circleStepIssue(form, step) {
  if (step === 0 && !CIRCLE_TRACKS.some(t => t.id === form?.track)) return { step: 0, field: 'track', message: '请先选择适合您的入驻通道。' }
  if (step === 1) {
    for (const [field, name] of [['company', '主体名称'], ['contact', '联系人'], ['title', '职务'], ['city', '所在城市']]) {
      if (!valueOf(form, field)) return { step: 1, field, message: `请补充${name}，便于平台核对真实主体。` }
    }
    if (valueOf(form, 'business').length < 10) return { step: 1, field: 'business', message: '请用至少10个字说明实际业务或合作目标。' }
  }
  if (step === 2 && form?.track !== 'opc' && valueOf(form, 'evidence').length < 10) return { step: 2, field: 'evidence', message: '正式送审需至少10个字的核验线索；金额与商业计划书仍可不填。' }
  if (step === 3 && form?.consent !== true) return { step: 3, field: 'consent', message: '请确认本次资料用于平台内部审核，公开展示仍需另行授权。' }
  return null
}

export function circleSubmitIssue(form) {
  for (const step of [0, 1, 2, 3]) {
    const issue = circleStepIssue(form, step)
    if (issue) return issue
  }
  return null
}

export function circleExpiryText(badge, now = Date.now()) {
  const time = Date.parse(badge?.expires_at || '')
  if (!Number.isFinite(time)) return ''
  const date = badge.expires_at.slice(0, 10)
  return time <= now ? `赠送礼遇已于 ${date} 到期，当前权益以账户状态为准。` : `赠送礼遇有效至 ${date}`
}

export function isCircleAccount(result) {
  return !!result && typeof result.admitted === 'boolean' && Object.prototype.hasOwnProperty.call(CIRCLE_STATUSES, result.status)
    && !!result.badge && [null, 'gold', 'diamond', 'black'].includes(result.badge.tier)
    && (result.badge.tier === null || result.admitted === true)
}
export function isCirclePolicy(result) {
  return !!result && ['tracks', 'levels', 'services'].every(key => Array.isArray(result[key]) && result[key].length > 0)
    && result.levels.every(item => typeof item.id === 'string' && typeof item.name === 'string' && Array.isArray(item.benefits))
}
