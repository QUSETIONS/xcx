import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

const deal = vi.hoisted(() => ({
  addTask: vi.fn(),
  updateTask: vi.fn(),
  sendMessage: vi.fn(),
  addActivity: vi.fn()
}))
vi.mock('@/api/bridge', () => ({ bridge: { deal } }))

const helpers = await import('@/utils/deal-workspace')
const { useWorkspaceAction } = await import('@/hooks/deal-workspace/useWorkspaceAction')
const { useWorkspaceOverview } = await import('@/hooks/deal-workspace/useWorkspaceOverview')
const { useWorkspacePlanning } = await import('@/hooks/deal-workspace/useWorkspacePlanning')
const { useWorkspaceDiscussion } = await import('@/hooks/deal-workspace/useWorkspaceDiscussion')

// 2026-11-19 10:00（上海时间）
const NOW = new Date('2026-11-19T02:00:00Z')

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})
afterEach(() => {
  vi.useRealTimers()
})

describe('协作室日期与提醒', () => {
  it('待办按上海日期判断逾期/今天/明天', () => {
    expect(helpers.shanghaiDate(new Date('2026-11-19T17:30:00Z'))).toBe('2026-11-20')
    expect(helpers.taskReminder({ due_at: '2026-11-18' })).toBe('overdue')
    expect(helpers.taskReminder({ due_at: '2026-11-19T23:00:00' })).toBe('today')
    expect(helpers.taskReminder({ due_at: '2026-11-20' })).toBe('tomorrow')
    expect(helpers.taskReminder({ due_at: '2026-11-18', status: 'done' })).toBe('later')
    expect(helpers.taskDueCopy({ due_at: '2026-12-01' })).toBe('截至 2026-12-01')
    expect(helpers.taskDueCopy({})).toBe('待安排')
  })

  it('会议一小时内为 soon，24 小时内为 today，已开始不再提醒', () => {
    const at = (minutes) => ({ status: 'scheduled', starts_at: new Date(NOW.getTime() + minutes * 60000).toISOString() })
    expect(helpers.meetingReminder(at(30))).toBe('soon')
    expect(helpers.meetingReminder(at(300))).toBe('today')
    expect(helpers.meetingReminder(at(-5))).toBe('later')
    expect(helpers.meetingReminder({ status: 'scheduled', starts_at: 'bad' })).toBe('later')
    expect(helpers.meetingStartMs({ starts_at: 'bad' })).toBe(Number.MAX_SAFE_INTEGER)
  })

  it('文件类型与大小', () => {
    expect(helpers.fileKind({ name: '方案.PPTX' })).toBe('PPT')
    expect(helpers.fileKind({ kind: 'image', name: 'a.pdf' })).toBe('图')
    expect(helpers.fileSize(3 * 1024 * 1024)).toBe('3.0 MB')
    expect(helpers.fileSize(10)).toBe('1 KB')
    expect(helpers.attachmentUrl({ url: 'https://cdn.example.com/x' })).toBe('https://cdn.example.com/x')
  })
})

describe('协作室概览', () => {
  it('启动清单与阶段随协作进展变化', () => {
    const workspace = ref({ status: 'in_progress', members: [{ id: 'a' }], milestones: [], tasks: [], meetings: [], deliverables: [] })
    const overview = useWorkspaceOverview(workspace)
    expect(overview.kickoffCompletedCount.value).toBe(0)
    expect(overview.currentProjectStage.value.id).toBe('kickoff')

    workspace.value = {
      ...workspace.value,
      members: [{ id: 'a' }, { id: 'b' }],
      tasks: [{ _id: 't1', title: '对齐范围', due_at: '2026-11-18', status: 'todo' }],
      meetings: [{ _id: 'm1', title: '启动会', status: 'scheduled', starts_at: new Date(NOW.getTime() + 30 * 60000).toISOString() }]
    }
    expect(overview.kickoffCompletedCount.value).toBe(3)
    expect(overview.currentProjectStage.value.id).toBe('alignment')
    expect(overview.focusItems.value.map((item) => item.tone)).toEqual(['overdue', 'soon'])
    expect(overview.nextMeeting.value.title).toBe('启动会')
  })
})

describe('协作室写操作', () => {
  it('runAction 成功时刷新数据、关闭面板并提示；失败时用兜底文案提示', async () => {
    const workspace = ref({ status: 'in_progress', tasks: [] })
    const { runAction } = useWorkspaceAction({ dealId: ref('d1'), workspace })
    const busy = ref(false)
    const onSuccess = vi.fn()
    await runAction(async (id) => ({ workspace: { id, status: 'in_progress', tasks: [{ _id: 't1' }] } }), { busy, failure: 'x', success: '已保存', onSuccess })
    expect(workspace.value).toMatchObject({ id: 'd1', tasks: [{ _id: 't1' }] })
    expect(onSuccess).toHaveBeenCalled()
    expect(uni.showToast).toHaveBeenCalledWith({ title: '已保存', icon: 'success' })
    expect(busy.value).toBe(false)

    await runAction(async () => { throw new Error('') }, { busy, failure: '待办保存失败', onSuccess })
    expect(onSuccess).toHaveBeenCalledTimes(1)
    expect(busy.value).toBe(false)
  })

  it('待办只在项目进行中推进：todo → in_progress', async () => {
    const workspace = ref({ status: 'in_progress', members: [] })
    const { runAction } = useWorkspaceAction({ dealId: ref('d1'), workspace })
    const planning = useWorkspacePlanning({ workspace, runAction, memberChoices: ref([]) })
    deal.updateTask.mockResolvedValue({ status: 'in_progress' })
    await planning.advanceTask({ _id: 't1', status: 'todo' })
    expect(deal.updateTask).toHaveBeenCalledWith('d1', 't1', { status: 'in_progress' })
    workspace.value = { status: 'completed' }
    await planning.advanceTask({ _id: 't1', status: 'todo' })
    expect(deal.updateTask).toHaveBeenCalledTimes(1)
  })

  it('讨论消息失败后保留草稿，重发同一份草稿复用 client_message_id', async () => {
    const workspace = ref({ messages: [] })
    const { runAction } = useWorkspaceAction({ dealId: ref('d1'), workspace })
    const discussion = useWorkspaceDiscussion({ workspace, dealId: ref('d1'), runAction })
    discussion.messageText.value = '明天上午对一下方案'
    deal.sendMessage.mockRejectedValueOnce(new Error('timeout'))
    await discussion.sendMessage()
    expect(discussion.messageSendFailed.value).toBe(true)
    expect(discussion.messageText.value).toBe('明天上午对一下方案')
    const firstId = deal.sendMessage.mock.calls[0][1].client_message_id

    deal.sendMessage.mockResolvedValueOnce({ message: { _id: 'msg1', client_message_id: firstId, content: '明天上午对一下方案' } })
    await discussion.sendMessage()
    expect(deal.sendMessage.mock.calls[1][1].client_message_id).toBe(firstId)
    expect(workspace.value.messages).toHaveLength(1)
    expect(discussion.messageText.value).toBe('')
  })
})
