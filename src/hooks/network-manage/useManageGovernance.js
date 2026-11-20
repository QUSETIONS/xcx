/**
 * 社群运营台：入群申请审核、群主交接和解散社群。
 * 审核和交接会改变成员数、分会人数等服务端聚合值，完成后整体重新加载（reload），不在前端手动加减。
 */
import { computed, ref } from 'vue'
import { bridge } from '@/api/bridge'
import { toastError } from '@/utils/feedback'

export function useManageGovernance({ groupId, group, members, applications, reload }) {
  const transferringUserId = ref('')
  const dissolving = ref(false)

  const transferCandidates = computed(() => members.value.filter((member) => member?.status !== 'left' && member.role !== 'owner'))
  const applicationId = (item) => item.member_id || item.id

  /** status: active（通过）/ left（不通过）。 */
  async function review(item, status) {
    try {
      await bridge.network.reviewApplication(groupId.value, applicationId(item), status, status === 'left' ? '当前阶段暂不开放' : '欢迎加入')
      applications.value = applications.value.filter((row) => applicationId(row) !== applicationId(item))
      await reload()
      uni.showToast({ title: status === 'active' ? '已通过申请' : '已标记为不通过', icon: 'none' })
    } catch {
      toastError('申请处理失败')
    }
  }

  function transferOwnership(member) {
    if (!member?.id || transferringUserId.value) return
    uni.showModal({
      title: '交接群主？',
      content: `确认把「${group.value?.name || '这个社群'}」交给 ${member.nickname || '这位成员'} 吗？交接后你仍是管理员。`,
      confirmText: '确认交接',
      confirmColor: '#5a2530',
      success: async ({ confirm }) => {
        if (!confirm) return
        transferringUserId.value = member.id
        try {
          await bridge.network.transferOwnership(groupId.value, member.id)
          await reload()
          uni.showToast({ title: '群主已交接', icon: 'success' })
        } catch {
          toastError('群主交接失败，请确认对方仍在社群中')
        } finally {
          transferringUserId.value = ''
        }
      }
    })
  }

  function dissolveGroup() {
    if (dissolving.value) return
    uni.showModal({
      title: '解散社群？',
      content: '解散后将不能继续发动态、发消息或报名活动；历史内容会保留，但社群不会再出现在公开列表。',
      confirmText: '确认解散',
      confirmColor: '#9E3B3B',
      success: async ({ confirm }) => {
        if (!confirm) return
        dissolving.value = true
        try {
          await bridge.network.dissolveGroup(groupId.value, '群主主动解散')
          uni.showToast({ title: '社群已解散', icon: 'success' })
          setTimeout(() => uni.reLaunch({ url: '/pages/network/index' }), 350)
        } catch {
          toastError('解散失败，请稍后重试')
        } finally {
          dissolving.value = false
        }
      }
    })
  }

  return { transferringUserId, dissolving, transferCandidates, review, transferOwnership, dissolveGroup }
}
