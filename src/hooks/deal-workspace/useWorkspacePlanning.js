/**
 * 协作室的推进类操作：待办（新增、推进状态）、里程碑推进、会议（安排、完成、复制链接/地点）。
 * 只有进行中的项目可以推进待办和里程碑。
 */
import { computed, ref } from 'vue'
import { bridge } from '@/api/bridge'
import { meetingLinkActionLabel } from '@/utils/deal-workspace'

const DAY_MS = 24 * 60 * 60 * 1000
const emptyTask = () => ({ title: '', description: '', assignee_id: '', due_at: '' })

export function useWorkspacePlanning({ workspace, runAction, memberChoices }) {
  const showTaskSheet = ref(false)
  const taskSaving = ref(false)
  const taskForm = ref(emptyTask())
  const showMeetingSheet = ref(false)
  const meetingSaving = ref(false)
  const meetingForm = ref({ title: '', date: '', time: '', location: '', agenda: '', meeting_type: 'online' })

  const selectedAssigneeLabel = computed(() => memberChoices.value.find((item) => item.id === taskForm.value.assignee_id)?.label || '暂不指定负责人')
  const inProgress = () => workspace.value && workspace.value.status === 'in_progress'

  // ---- 待办 ----
  function openTaskSheet() {
    taskForm.value = emptyTask()
    showTaskSheet.value = true
  }
  function onAssigneeChange(event) { taskForm.value.assignee_id = memberChoices.value[Number(event?.detail?.value || 0)]?.id || '' }
  function onDueDateChange(event) { taskForm.value.due_at = String(event?.detail?.value || '').slice(0, 10) }

  async function submitTask() {
    const title = taskForm.value.title.trim()
    if (!title || taskSaving.value) return uni.showToast({ title: '请填写待办事项', icon: 'none' })
    await runAction((dealId) => bridge.deal.addTask(dealId, { ...taskForm.value, title }), {
      busy: taskSaving,
      failure: '待办保存失败',
      success: '待办已添加',
      onSuccess: () => { showTaskSheet.value = false }
    })
  }

  /** todo → in_progress → done。 */
  async function advanceTask(task) {
    if (!inProgress() || task.status === 'done') return
    const status = task.status === 'todo' ? 'in_progress' : 'done'
    await runAction((dealId) => bridge.deal.updateTask(dealId, task._id, { status }), { failure: '待办更新失败' })
  }

  /** pending → in_progress → completed。 */
  async function advanceMilestone(item) {
    if (!inProgress() || item.status === 'completed') return
    const status = item.status === 'pending' ? 'in_progress' : 'completed'
    await runAction((dealId) => bridge.deal.updateMilestone(dealId, item._id, status), { failure: '里程碑更新失败' })
  }

  // ---- 会议 ----
  /** 默认明天上午 10 点的线上会议。 */
  function openMeetingSheet() {
    const tomorrow = new Date(Date.now() + DAY_MS)
    meetingForm.value = { title: '', date: tomorrow.toISOString().slice(0, 10), time: '10:00', location: '', agenda: '', meeting_type: 'online' }
    showMeetingSheet.value = true
  }
  function onMeetingDateChange(event) { meetingForm.value.date = String(event?.detail?.value || '') }
  function onMeetingTimeChange(event) { meetingForm.value.time = String(event?.detail?.value || '') }

  async function submitMeeting() {
    if (meetingSaving.value) return
    const form = meetingForm.value
    const title = form.title.trim()
    const startsAt = form.date && form.time ? `${form.date}T${form.time}:00` : ''
    if (!title || !startsAt) return uni.showToast({ title: '请填写会议主题和时间', icon: 'none' })
    await runAction(
      (dealId) => bridge.deal.addMeeting(dealId, { title, starts_at: startsAt, location: form.location.trim(), agenda: form.agenda.trim(), meeting_type: form.meeting_type }),
      { busy: meetingSaving, failure: '会议安排失败', success: '会议已安排', onSuccess: () => { showMeetingSheet.value = false } }
    )
  }

  async function completeMeeting(meeting) {
    await runAction((dealId) => bridge.deal.updateMeeting(dealId, meeting._id, { status: 'completed' }), { failure: '会议状态更新失败' })
  }

  function copyMeetingLocation(meeting) {
    const location = String(meeting?.location || '').trim()
    if (!location) { uni.showToast({ title: '还没有填写会议链接或地点', icon: 'none' }); return }
    uni.setClipboardData({ data: location, success: () => uni.showToast({ title: meetingLinkActionLabel(meeting) === '复制链接' ? '会议链接已复制' : '会议地点已复制', icon: 'none' }) })
  }

  return {
    showTaskSheet,
    taskSaving,
    taskForm,
    selectedAssigneeLabel,
    openTaskSheet,
    onAssigneeChange,
    onDueDateChange,
    submitTask,
    advanceTask,
    advanceMilestone,
    showMeetingSheet,
    meetingSaving,
    meetingForm,
    openMeetingSheet,
    onMeetingDateChange,
    onMeetingTimeChange,
    submitMeeting,
    completeMeeting,
    copyMeetingLocation
  }
}
