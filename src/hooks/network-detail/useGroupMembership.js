/**
 * 社群详情：入群申请（含分会选择、合作说明、信息授权）与退出社群。
 * group / groupId 是页面持有的 ref，这里直接修改 group.value 上的状态字段。
 */
import { ref } from 'vue'
import { bridge } from '@/api/bridge'
import { toastError } from '@/utils/feedback'
import { DEFAULT_JOIN_INTENT, memberCountOf, setMemberCount } from '@/utils/network-detail'

export function useGroupMembership({ group, groupId }) {
  const joining = ref(false)
  const showJoinSheet = ref(false)
  const showBranchSheet = ref(false)
  const selectedBranch = ref(null)
  const selectedBranchId = ref('')
  const joinIntent = ref(DEFAULT_JOIN_INTENT)
  const joinDescription = ref('')
  const joinConsent = ref(false)

  /** 打开入群面板；指定的分会有效时预选它，否则保留之前的有效选择或默认第一个分会。 */
  function openJoinSheet(branchId = '') {
    if (!group.value || group.value.joined) return
    const branchIds = (group.value.branches || []).map((branch) => branch.id)
    if (branchId && branchIds.includes(branchId)) selectedBranchId.value = branchId
    else if (!selectedBranchId.value || !branchIds.includes(selectedBranchId.value)) selectedBranchId.value = branchIds[0] || ''
    joinIntent.value = DEFAULT_JOIN_INTENT
    joinConsent.value = false
    showJoinSheet.value = true
  }

  function closeJoinSheet() {
    if (!joining.value) showJoinSheet.value = false
  }

  /** 已入群时查看分会详情；未入群时直接以该分会发起申请。 */
  function selectBranch(branch) {
    if (!branch) return
    selectedBranch.value = branch
    if (group.value?.joined) showBranchSheet.value = true
    else openJoinSheet(branch.id)
  }

  function openJoinFromBranch() {
    showBranchSheet.value = false
    openJoinSheet(selectedBranch.value?.id || '')
  }

  async function toggleJoin() {
    if (!group.value) return
    if (!group.value.joined) return openJoinSheet()
    uni.showModal({
      title: '退出社群？',
      content: '退出后将无法继续发布动态，也会离开当前分会。',
      confirmText: '确认退出',
      confirmColor: '#9E3B3B',
      success: async ({ confirm }) => {
        if (!confirm) return
        try {
          const result = await bridge.network.leaveGroup(groupId.value)
          group.value.joined = false
          group.value.joined_branch_id = ''
          group.value.joinedBranchId = ''
          if (result?.group) Object.assign(group.value, result.group)
          else setMemberCount(group.value, memberCountOf(group.value) - 1)
          uni.showToast({ title: '已退出社群', icon: 'none' })
        } catch {
          toastError('操作失败，请稍后重试')
        }
      }
    })
  }

  async function confirmJoin() {
    if (!group.value || joining.value) return
    if (!joinDescription.value.trim() || !joinConsent.value) {
      toastError('请填写合作说明，并确认发送必要信息')
      return
    }
    joining.value = true
    try {
      const result = await bridge.network.joinGroup(groupId.value, {
        branch_id: selectedBranchId.value,
        join_intent: joinIntent.value + '：' + joinDescription.value.trim(),
        data_share_consent: joinConsent.value
      })
      group.value.joined = !!result?.joined
      group.value.join_pending = !!result?.pending
      if (result?.group) Object.assign(group.value, result.group)
      showJoinSheet.value = false
      uni.showToast({
        title: result?.pending ? '申请已提交' : '已加入社群',
        icon: result?.pending ? 'none' : 'success'
      })
    } catch {
      toastError('申请暂未确认成功，请检查准入状态后重试；未通过审核前不会入群。')
    } finally {
      joining.value = false
    }
  }

  function leaveGroup() {
    toggleJoin()
  }

  /** 顶部主按钮：审核中不响应，已入群则退出，否则打开申请面板。 */
  function handleJoinAction() {
    if (group.value?.join_pending) return
    if (group.value?.joined) return toggleJoin()
    return openJoinSheet()
  }

  return {
    joining,
    showJoinSheet,
    showBranchSheet,
    selectedBranch,
    selectedBranchId,
    joinIntent,
    joinDescription,
    joinConsent,
    openJoinSheet,
    closeJoinSheet,
    selectBranch,
    openJoinFromBranch,
    toggleJoin,
    confirmJoin,
    leaveGroup,
    handleJoinAction
  }
}
