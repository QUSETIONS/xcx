/**
 * 协作室成员：从人脉里搜索并邀请（指定协作身份与权限）、移除成员。
 * 需求方与合作方是项目双方，不能被移除；只有管理者在项目进行中可以移除其他成员。
 */
import { ref } from 'vue'
import { bridge } from '@/api/bridge'
import { toastError } from '@/utils/feedback'

const defaultInvite = () => ({ collaboration_role: 'participant', access_level: 'editor' })

export function useWorkspaceMembers({ workspace, runAction }) {
  const showMemberSheet = ref(false)
  const memberKeyword = ref('')
  const memberCandidates = ref([])
  const memberLoading = ref(false)
  const memberInviteForm = ref(defaultInvite())

  function canRemove(member) {
    return workspace.value?.permissions?.can_manage && !['requester', 'provider'].includes(member.role) && workspace.value.status === 'in_progress'
  }

  async function openMemberPicker() {
    memberInviteForm.value = defaultInvite()
    showMemberSheet.value = true
    await loadPeople()
  }

  /** 搜索人脉，排除已在协作室里的成员，最多显示 20 人。 */
  async function loadPeople() {
    memberLoading.value = true
    try {
      const result = await bridge.network.people({ keyword: memberKeyword.value.trim(), page: 1, pageSize: 30 })
      const existing = new Set((workspace.value?.members || []).map((member) => member.user_id || member.id))
      memberCandidates.value = (result?.list || []).filter((person) => !existing.has(person.id || person._id)).slice(0, 20)
    } catch (error) {
      toastError(error?.message || '成员列表暂时不可用')
    } finally {
      memberLoading.value = false
    }
  }

  async function addMember(person) {
    const userId = person?.id || person?._id
    if (!userId) return
    const collaborationRole = memberInviteForm.value.collaboration_role
    await runAction(
      (dealId) => bridge.deal.addMember(dealId, {
        user_id: userId,
        role: collaborationRole === 'advisor' ? 'advisor' : 'member',
        collaboration_role: collaborationRole,
        access_level: memberInviteForm.value.access_level
      }),
      { failure: '添加成员失败', success: '已加入协作室', onSuccess: () => { showMemberSheet.value = false } }
    )
  }

  function removeMember(member) {
    uni.showModal({
      title: '移除协作成员',
      content: `确认不再让${member.display_name}参与这个项目吗？`,
      success: async (result) => {
        if (!result.confirm) return
        await runAction((dealId) => bridge.deal.removeMember(dealId, member._id), { failure: '移除失败', success: '已移除' })
      }
    })
  }

  return {
    showMemberSheet,
    memberKeyword,
    memberCandidates,
    memberLoading,
    memberInviteForm,
    canRemove,
    openMemberPicker,
    loadPeople,
    addMember,
    removeMember
  }
}
