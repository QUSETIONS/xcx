import { computed, ref } from 'vue'
import { bridge } from '@/api/bridge'
import { resolveProposalDecisionCopy } from '@/hooks/demand/detail-helpers'

export function useDemandProposals({ demandId, demand, isDemandOwner }) {
  const proposalPool = ref({ list: [], total: 0, summary: { total: 0, pending: 0 } })
  const proposalLoading = ref(false)
  const invitingMatches = ref(false)
  const showProposalCompare = ref(false)

  const quotedProposals = computed(() => (proposalPool.value.list || [])
    .filter((item) => item.status === 'quoted')
    .slice()
    .sort((a, b) => Number(b.proposal_score || 0) - Number(a.proposal_score || 0)))

  const acceptedProposal = computed(() => (proposalPool.value.list || []).find((item) => item.status === 'accepted') || null)

  const proposalDecisionCopy = computed(() => resolveProposalDecisionCopy({
    acceptedProposal: acceptedProposal.value,
    quotedCount: quotedProposals.value.length,
    pendingCount: proposalPool.value.summary?.pending
  }))

  async function refreshProposalPool() {
    if (!demandId.value || !isDemandOwner.value || demand.value?.status !== 'published') return
    proposalLoading.value = true
    try {
      proposalPool.value = await bridge.proposal.list(demandId.value)
    } catch (error) {
      console.warn('[demand-detail] refresh proposals failed:', error)
    } finally {
      proposalLoading.value = false
    }
  }

  async function inviteMatches() {
    if (invitingMatches.value || !demandId.value) return
    invitingMatches.value = true
    try {
      const result = await bridge.proposal.inviteMatches(demandId.value, {
        limit: 6,
        message: '已按你的需求筛选，请提交方案、报价和预计周期。'
      })
      await refreshProposalPool()
      uni.showToast({
        title: result.created || result.reopened ? `已邀请 ${result.created + result.reopened} 支团队` : '这些团队已在申请列表里',
        icon: 'success'
      })
    } catch (error) {
      uni.showToast({ title: error?.message || '暂时没有找到合适团队', icon: 'none' })
    } finally {
      invitingMatches.value = false
    }
  }

  function acceptProposal(item) {
    uni.showModal({
      title: '确认选择这支团队？',
      content: '确认后会锁定该方案、生成项目协作室，并关闭其他未选中的提案。',
      success: async ({ confirm }) => {
        if (!confirm) return
        try {
          const result = await bridge.proposal.decide(item._id, 'accepted')
          await refreshProposalPool()
          const dealId = result?.deal_id || result?.proposal?.deal_id || item.deal_id
          if (!dealId) {
            uni.showToast({ title: '方案已选定，协作室正在建立', icon: 'none' })
            return
          }
          uni.showToast({ title: '协作室已建立', icon: 'success' })
          setTimeout(() => uni.navigateTo({ url: `/pages/deals/workspace?id=${encodeURIComponent(dealId)}&tab=overview` }), 350)
        } catch (error) {
          uni.showToast({ title: error?.message || '选择失败，请稍后再试', icon: 'none' })
        }
      }
    })
  }

  function openProposalWorkspace(item) {
    const dealId = String(item?.deal_id || '').trim()
    if (!dealId) return
    uni.navigateTo({ url: `/pages/deals/workspace?id=${encodeURIComponent(dealId)}&tab=overview` })
  }

  function closeProposal(item) {
    uni.showModal({
      title: '暂不考虑这支团队？',
      content: '提案会从当前比较池关闭，之后仍可再次邀约。',
      success: async ({ confirm }) => {
        if (!confirm) return
        try {
          await bridge.proposal.decide(item._id, 'closed')
          await refreshProposalPool()
          uni.showToast({ title: '已关闭提案', icon: 'none' })
        } catch (error) {
          uni.showToast({ title: error?.message || '操作失败', icon: 'none' })
        }
      }
    })
  }

  return {
    proposalPool,
    proposalLoading,
    invitingMatches,
    showProposalCompare,
    quotedProposals,
    acceptedProposal,
    proposalDecisionCopy,
    refreshProposalPool,
    inviteMatches,
    acceptProposal,
    openProposalWorkspace,
    closeProposal
  }
}
