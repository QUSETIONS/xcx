/**
 * 社群详情：成员相关操作——关注、屏蔽/举报，以及管理员的成员管理面板（设/撤管理员、移出社群）。
 */
import { ref } from 'vue'
import { bridge } from '@/api/bridge'
import { toastError } from '@/utils/feedback'
import { addPending, memberCountOf, removePending, setMemberCount } from '@/utils/network-detail'

export function useGroupMembers({ group, groupId }) {
  const followingMemberIds = ref(new Set())
  const showManageSheet = ref(false)
  const manageLoading = ref(false)
  const managedMembers = ref([])

  function memberBusy(member) {
    return !!member?.id && followingMemberIds.value.has(member.id)
  }

  async function toggleMemberFollow(member) {
    if (!member?.id || memberBusy(member)) return
    addPending(followingMemberIds, member.id)
    try {
      const result = await bridge.follow.toggle(member.id)
      member.followed = !!result?.followed
      uni.showToast({ title: member.followed ? '已关注成员' : '已取消关注', icon: 'none' })
    } catch {
      toastError('关注失败，请稍后重试')
    } finally {
      removePending(followingMemberIds, member.id)
    }
  }

  function showMemberMenu(member) {
    if (!member?.id || member.role === 'owner') return
    uni.showActionSheet({
      itemList: ['屏蔽此人', '举报此人'],
      success: async ({ tapIndex }) => {
        try {
          if (tapIndex === 0) {
            await bridge.governance.block(member.id, '暂不希望看到对方内容')
            uni.showToast({ title: '已屏蔽此人', icon: 'none' })
          }
          if (tapIndex === 1) {
            await bridge.governance.report({
              target_type: 'user',
              target_id: member.id,
              reason: 'other',
              detail: '用户从成员菜单发起举报'
            })
            uni.showToast({ title: '已提交举报', icon: 'none' })
          }
        } catch {
          toastError('操作失败，请稍后重试')
        }
      }
    })
  }

  async function openManage() {
    if (!group.value?.can_manage) return
    showManageSheet.value = true
    manageLoading.value = true
    try {
      const result = await bridge.network.manageGroup(groupId.value)
      managedMembers.value = result?.members || []
    } catch {
      toastError('成员列表加载失败，请稍后重试')
    } finally {
      manageLoading.value = false
    }
  }

  function closeManage() {
    if (!manageLoading.value) showManageSheet.value = false
  }

  async function toggleMemberRole(member) {
    if (!member?.id || member.role === 'owner') return
    try {
      const nextRole = member.role === 'admin' ? 'member' : 'admin'
      const result = await bridge.network.updateMemberRole(groupId.value, member.id, nextRole)
      if (result) Object.assign(member, result)
      else member.role = nextRole
      uni.showToast({ title: nextRole === 'admin' ? '已设为管理员' : '已撤销管理员', icon: 'none' })
    } catch {
      toastError('角色调整失败，请稍后重试')
    }
  }

  function removeMember(member) {
    if (!member?.id || member.role === 'owner') return
    uni.showModal({
      title: '移出社群？',
      content: `确定将${member.nickname || '该成员'}移出当前社群吗？`,
      confirmText: '确认移出',
      confirmColor: '#9E3B3B',
      success: async ({ confirm }) => {
        if (!confirm) return
        try {
          const result = await bridge.network.removeMember(groupId.value, member.id)
          managedMembers.value = managedMembers.value.filter((item) => item.id !== member.id)
          if (result?.group) Object.assign(group.value, result.group)
          else setMemberCount(group.value, memberCountOf(group.value) - 1)
          uni.showToast({ title: '已移出社群', icon: 'none' })
        } catch {
          toastError('移出失败，请稍后重试')
        }
      }
    })
  }

  return {
    showManageSheet,
    manageLoading,
    managedMembers,
    memberBusy,
    toggleMemberFollow,
    showMemberMenu,
    openManage,
    closeManage,
    toggleMemberRole,
    removeMember
  }
}
