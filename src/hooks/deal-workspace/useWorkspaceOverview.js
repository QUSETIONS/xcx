/**
 * 协作室概览的派生数据：状态、近期提醒、会议与待办排序、启动清单、当前阶段、成员/里程碑选项。
 * 全部由 workspace 计算而来，不发请求。
 */
import { computed } from 'vue'
import {
  PROJECT_STAGES,
  currentSessionUserId,
  meetingDueCopy,
  meetingReminder,
  meetingStartMs,
  taskDueCopy,
  taskReminder
} from '@/utils/deal-workspace'

const FOCUS_RANK = { overdue: 0, soon: 1, today: 2, tomorrow: 3 }
const TASK_RANK = { overdue: 0, today: 1, tomorrow: 2, later: 3 }

export function useWorkspaceOverview(workspace) {
  const dealStatus = computed(() => ({ in_progress: '协作中', completed: '已完成', cancelled: '已结束' })[workspace.value?.status] || '项目')
  const completedMilestones = computed(() => (workspace.value?.milestones || []).filter((item) => item.status === 'completed').length)
  const milestoneProgress = computed(() => Number(workspace.value?.milestone_summary?.progress || 0))
  const memberChoices = computed(() => [{ id: '', label: '暂不指定负责人' }, ...(workspace.value?.members || []).map((member) => ({ id: member.user_id || member.id, label: member.display_name || '项目成员' }))])
  const milestoneChoices = computed(() => [{ id: '', label: '不关联里程碑' }, ...(workspace.value?.milestones || []).map((item) => ({ id: item._id || item.id, label: item.title || '项目节点' }))])
  const currentUserId = computed(() => currentSessionUserId())
  const grantableMembers = computed(() => (workspace.value?.members || []).filter((member) => (member.user_id || member.id) !== currentUserId.value))

  /** 需要马上处理的事项：逾期/今明两天截止的待办，24 小时内开始的会议。 */
  const focusItems = computed(() => {
    const tasks = (workspace.value?.tasks || [])
      .filter((item) => item.status !== 'done')
      .map((item) => ({ key: `task-${item._id}`, kind: 'task', title: item.title || '项目待办', tone: taskReminder(item), meta: taskDueCopy(item) }))
      .filter((item) => ['overdue', 'today', 'tomorrow'].includes(item.tone))
    const meetings = (workspace.value?.meetings || [])
      .filter((item) => item.status === 'scheduled')
      .map((item) => ({ key: `meeting-${item._id}`, kind: 'meeting', title: item.title || '项目会议', tone: meetingReminder(item), meta: meetingDueCopy(item) }))
      .filter((item) => ['soon', 'today'].includes(item.tone))
    return [...tasks, ...meetings].sort((left, right) => (FOCUS_RANK[left.tone] ?? 9) - (FOCUS_RANK[right.tone] ?? 9))
  })
  const scheduledMeetings = computed(() => (workspace.value?.meetings || [])
    .filter((item) => item.status === 'scheduled' && meetingStartMs(item) >= Date.now())
    .slice()
    .sort((left, right) => meetingStartMs(left) - meetingStartMs(right)))
  const nextMeeting = computed(() => scheduledMeetings.value[0] || null)
  const followUpMeetings = computed(() => scheduledMeetings.value.slice(1))
  const meetingHistory = computed(() => (workspace.value?.meetings || [])
    .filter((item) => item.status !== 'scheduled' || meetingStartMs(item) < Date.now())
    .slice()
    .sort((left, right) => meetingStartMs(right) - meetingStartMs(left)))
  const openTasks = computed(() => (workspace.value?.tasks || []).filter((item) => item.status !== 'done'))
  const nextOpenTask = computed(() => openTasks.value.slice().sort((left, right) => (TASK_RANK[taskReminder(left)] ?? 9) - (TASK_RANK[taskReminder(right)] ?? 9))[0] || null)
  const pendingDeliverables = computed(() => (workspace.value?.deliverables || []).filter((item) => item.status !== 'accepted'))
  const latestActivity = computed(() => (workspace.value?.activities || [])[0] || null)

  /** 启动清单四步：成员、启动会、首个待办、交付节点。 */
  const kickoffChecks = computed(() => {
    const members = workspace.value?.members || []
    const milestones = workspace.value?.milestones || []
    const hasCoreMembers = members.length >= 2
    const hasMeeting = scheduledMeetings.value.length > 0
    const hasTask = openTasks.value.length > 0
    const hasMilestone = milestones.length > 0
    return [
      {
        id: 'members', index: '01', title: '确认协作成员',
        copy: hasCoreMembers ? `已有 ${members.length} 位成员进入协作室` : '至少确认项目方和合作方进入协作室',
        complete: hasCoreMembers, action: '添加成员', tab: 'overview', trigger: 'member'
      },
      {
        id: 'meeting', index: '02', title: '安排启动会',
        copy: hasMeeting ? `下一场：${nextMeeting.value?.title || '项目会议'}` : '先约一次对齐会，确认范围、负责人和协作节奏',
        complete: hasMeeting, action: '安排会议', tab: 'schedule', trigger: 'meeting'
      },
      {
        id: 'task', index: '03', title: '明确首个推进动作',
        copy: hasTask ? `当前待办：${nextOpenTask.value?.title || '项目待办'}` : '把最需要推进的一件事写成待办，并指定截止时间',
        complete: hasTask, action: '新增待办', tab: 'tasks', trigger: 'task'
      },
      {
        id: 'milestone', index: '04', title: '确认交付节点',
        copy: hasMilestone ? `已同步 ${milestones.length} 个可追踪的阶段节点` : '补充双方认可的阶段成果与验收节点',
        complete: hasMilestone, action: '查看交付', tab: 'delivery', trigger: 'milestone'
      }
    ]
  })
  const kickoffCompletedCount = computed(() => kickoffChecks.value.filter((item) => item.complete).length)

  /** 阶段：已结束 → 归档；进度 ≥70% 或有待验收交付 → 交付；有推进动作 → 对齐；否则启动。 */
  const projectStageIndex = computed(() => {
    if (workspace.value?.status === 'completed' || workspace.value?.status === 'cancelled') return 3
    if (milestoneProgress.value >= 70 || pendingDeliverables.value.length > 0) return 2
    if (openTasks.value.length || scheduledMeetings.value.length || completedMilestones.value) return 1
    return 0
  })
  const currentProjectStage = computed(() => PROJECT_STAGES[projectStageIndex.value] || PROJECT_STAGES[0])

  return {
    dealStatus,
    completedMilestones,
    milestoneProgress,
    memberChoices,
    milestoneChoices,
    currentUserId,
    grantableMembers,
    focusItems,
    scheduledMeetings,
    nextMeeting,
    followUpMeetings,
    meetingHistory,
    openTasks,
    nextOpenTask,
    pendingDeliverables,
    latestActivity,
    kickoffChecks,
    kickoffCompletedCount,
    projectStageIndex,
    currentProjectStage
  }
}
