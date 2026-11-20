import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'

const intake = vi.hoisted(() => ({ save: vi.fn(), publicSave: vi.fn() }))
vi.mock('@/api/bridge', () => ({ bridge: { intake, attachments: { upload: vi.fn() } } }))

const { useIntakeAutosave } = await import('@/hooks/intake/useIntakeAutosave')
const { useIntakeWizard } = await import('@/hooks/intake/useIntakeWizard')
const { signupSummary, eventTime } = await import('@/hooks/network-manage/useManageEvents')
const { decodeQueryValue, shortName, createOptimisticMessage, chatFileNameFromPath } = await import('@/utils/chat-message')
const { useMessageAttachments } = await import('@/hooks/useMessageAttachments')
const { emptyIntakeForm } = await import('@/utils/intake')

let scope
beforeEach(() => {
  vi.clearAllMocks()
  scope = effectScope()
})
afterEach(() => {
  scope.stop()
  vi.useRealTimers()
})

function setupAutosave({ status = 'draft' } = {}) {
  const state = {
    form: ref({ ...emptyIntakeForm('enterprise'), role: 'enterprise' }),
    profile: ref({ status }),
    invite: ref(null),
    loading: ref(false),
    saving: ref(false),
    validationMessage: ref('')
  }
  const autosave = scope.run(() => useIntakeAutosave({
    ...state,
    payload: () => ({ ...state.form.value }),
    usingPrivateSession: () => true,
    syncAccountSnapshot: vi.fn()
  }))
  return { ...state, autosave }
}

describe('档案自动保存', () => {
  it('草稿修改 1.2 秒后自动保存一次，保存后不重复', async () => {
    vi.useFakeTimers()
    const { form, autosave } = setupAutosave()
    autosave.finishHydration()
    await nextTick()
    intake.save.mockResolvedValue({ profile: { status: 'draft' } })
    form.value.company_name = '示例科技'
    await nextTick()
    expect(autosave.autoSaveState.value).toBe('pending')
    await vi.advanceTimersByTimeAsync(1200)
    expect(intake.save).toHaveBeenCalledTimes(1)
    expect(autosave.autoSaveState.value).toBe('saved')
    expect(autosave.hasUnsavedChanges()).toBe(false)
    await vi.advanceTimersByTimeAsync(5000)
    expect(intake.save).toHaveBeenCalledTimes(1)
  })

  it('已提交的资料不会被自动降回草稿，只提示有修改', async () => {
    vi.useFakeTimers()
    const { form, autosave } = setupAutosave({ status: 'submitted' })
    autosave.finishHydration()
    await nextTick()
    form.value.company_name = '示例科技'
    await nextTick()
    await vi.advanceTimersByTimeAsync(3000)
    expect(intake.save).not.toHaveBeenCalled()
    expect(autosave.autoSaveCopy.value).toBe('内容有修改，保存后会重新进入草稿状态')
  })

  it('没选身份或没填任何基本信息时不保存', async () => {
    vi.useFakeTimers()
    const { form, autosave } = setupAutosave()
    form.value.role = ''
    autosave.finishHydration()
    await nextTick()
    form.value.city = '上海'
    await nextTick()
    await vi.advanceTimersByTimeAsync(3000)
    expect(intake.save).not.toHaveBeenCalled()
    expect(autosave.autoSaveState.value).toBe('')
  })
})

describe('档案向导', () => {
  function setupWizard(form = { role: '' }) {
    const validationMessage = ref('')
    const saveDraft = vi.fn(async () => true)
    const enterPlatform = vi.fn()
    let unsaved = false
    const wizard = useIntakeWizard({ form: ref(form), validationMessage, saveDraft, hasUnsavedChanges: () => unsaved, enterPlatform })
    return { wizard, validationMessage, saveDraft, enterPlatform, markUnsaved: () => { unsaved = true } }
  }

  it('必填项缺失时停在当前步骤并提示', () => {
    const { wizard, validationMessage } = setupWizard()
    wizard.nextWizardStep()
    expect(wizard.wizardStep.value).toBe('role')
    expect(validationMessage.value).toBe('请先选择资料类型')
  })

  it('基础档案按顺序前进，进度条显示当前位置；第一步返回进入平台', () => {
    const { wizard, enterPlatform } = setupWizard({ role: 'enterprise', company_name: '甲', contact_name: '乙', contact_title: '丙' })
    wizard.nextWizardStep()
    expect(wizard.wizardStep.value).toBe('contact')
    wizard.nextWizardStep()
    expect(wizard.wizardProgress.value).toBe('基础档案 3 / 4')
    expect(wizard.wizardProgressWidth.value).toBe('75%')
    wizard.skipWizardStep()
    expect(wizard.wizardStep.value).toBe('consent')
    wizard.showWizardStep('role')
    wizard.previousWizardStep()
    expect(enterPlatform).toHaveBeenCalled()
  })

  it('补充资料最后一页跳过时，有未保存修改先存草稿再进入授权页，返回回到补充页', async () => {
    const { wizard, saveDraft, markUnsaved } = setupWizard({ role: 'enterprise' })
    wizard.continueEditing()
    wizard.showWizardStep('details-circle')
    markUnsaved()
    await wizard.skipWizardStep()
    expect(saveDraft).toHaveBeenCalled()
    expect(wizard.wizardStep.value).toBe('consent')
    wizard.previousWizardStep()
    expect(wizard.wizardStep.value).toBe('details-circle')
  })
})

describe('运营台与聊天的工具函数', () => {
  it('报名名单用文字标注签到状态，超出显示总数', () => {
    const text = signupSummary({ list: [{ nickname: '林珊', checked_in: true }, { nickname: '陈远' }], total: 5, waitlist: [{ position: 1, nickname: '周明' }] })
    expect(text).toBe('已报名：林珊（已签到）、陈远（未签到）（等 5 人）\n候补：1. 周明')
    expect(signupSummary({ list: [{ nickname: '林珊' }], total: 1 })).toBe('已报名：林珊（未签到）（共 1 人）\n候补：暂无')
    expect(signupSummary({})).toBe('已报名：暂时还没有成员\n候补：暂无')
    expect(eventTime('bad')).toBe('时间待定')
  })

  it('URL 参数最多解两层编码；名字取前两个字', () => {
    expect(decodeQueryValue(encodeURIComponent(encodeURIComponent('张 三')))).toBe('张 三')
    expect(decodeQueryValue('%E0%A4%A')).toBe('%E0%A4%A')
    expect(shortName(' 产业 投资人 ', '对方')).toBe('产业')
    expect(shortName('', '对方')).toBe('对方')
    expect(chatFileNameFromPath('C:\\tmp\\方案.pdf')).toBe('方案.pdf')
  })

  it('重试时沿用原 client_message_id', () => {
    const message = createOptimisticMessage('你好', [{ id: 'a1' }], 'message_keep')
    expect(message).toMatchObject({ client_message_id: 'message_keep', pending: true, from: 'user', content: '你好' })
    expect(createOptimisticMessage('x', []).client_message_id).toMatch(/^message_/)
  })

  it('附件达到 3 个时按页面文案提示，不再打开选择器', async () => {
    const { attachments, chooseAttachment } = useMessageAttachments({ sending: ref(false), limitMessage: '一条消息最多 3 个附件', fileNameFromPath: chatFileNameFromPath })
    attachments.value = [{ id: 1 }, { id: 2 }, { id: 3 }]
    uni.chooseImage = vi.fn()
    await chooseAttachment('image')
    expect(uni.showToast).toHaveBeenCalledWith({ title: '一条消息最多 3 个附件', icon: 'none' })
    expect(uni.chooseImage).not.toHaveBeenCalled()
  })
})
