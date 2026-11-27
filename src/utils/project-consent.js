// 仅对将进入公开咨询快照的字段生成签名；私有资金和合作细节不触发重复授权。
export function publicFingerprint(project) {
  if (!project || project.visibility === 'private') return ''
  return JSON.stringify([
    project.visibility,
    String(project.title || '').trim(),
    String(project.summary || '').trim(),
    String(project.industry || '').trim(),
    String(project.city || '').trim(),
    Array.isArray(project.goals) ? project.goals : [],
    String(project.consultation_question || '').trim(),
    project.visibility === 'named' ? String(project.company_name || '').trim() : '',
    project.audience || 'public',
    project.deal_type || '',
    project.revenue_band || '',
    project.profit_band || ''
  ])
}

export function needsPublicConsent(project, savedFingerprint = '') {
  const fingerprint = publicFingerprint(project)
  return Boolean(fingerprint && fingerprint !== savedFingerprint)
}

export function confirmProjectWithdraw(uniApi) {
  return new Promise((finish) => uniApi.showModal({
    title: '撤回公开咨询？',
    content: '存为草稿后，现有公开咨询将下线；再次公开需要重新确认和审核。',
    success: ({ confirm }) => finish(Boolean(confirm)),
    fail: () => finish(false)
  }))
}
