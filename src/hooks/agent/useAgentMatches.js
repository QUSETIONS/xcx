/**
 * AI 助手页：匹配结果的后续动作——反馈（收藏/不相关/查看/联系）、联系团队、邀请团队提案，
 * 以及从需求详情进入时关联的那条已发布需求（?demandId=）。
 *
 * 联系团队的三条路径：
 *   1. 团队已可直接对话（contact_ready）→ 进入私聊；
 *   2. 关联了已发布需求 → 发出提案邀约，不直接打开未授权的私聊；
 *   3. 都没有 → 先发人脉申请，对方通过后才能私聊。
 */
import { computed, ref } from 'vue'
import { bridge } from '@/api/bridge'
import { toastError } from '@/utils/feedback'

const chatUrl = (userId, team) =>
  `/pages/chat/index?userId=${encodeURIComponent(userId)}&name=${encodeURIComponent(team.contact_user_name || team.name || '')}`

export function useAgentMatches({ persistConversation }) {
  const linkedDemandId = ref('')
  const linkedDemand = ref(null)
  const linkedDemandLoading = ref(false)
  const invitingMessageId = ref('')
  const contactingTeamId = ref('')
  let demandContextRequest = 0

  const linkedDemandTitle = computed(() => linkedDemand.value?.title || linkedDemand.value?.name || linkedDemandId.value)

  /** 加载关联需求；连续进入时只采用最后一次请求的结果。 */
  async function loadLinkedDemand(demandId) {
    if (!demandId) return
    const requestId = ++demandContextRequest
    linkedDemandId.value = demandId
    linkedDemandLoading.value = true
    try {
      const detail = await bridge.demand.detail(demandId)
      if (requestId === demandContextRequest) linkedDemand.value = detail
    } catch (error) {
      console.warn('[agent] load linked demand failed:', error)
      if (requestId === demandContextRequest) linkedDemand.value = null
    } finally {
      if (requestId === demandContextRequest) linkedDemandLoading.value = false
    }
  }

  function teamContactKey(team) { return String(team?.contact_user_id || '').trim() }
  function teamContactBusy(team) { return Boolean(teamContactKey(team) && contactingTeamId.value === teamContactKey(team)) }
  function teamContactLabel(team) {
    if (team?.contact_ready) return '进入对话'
    return linkedDemandId.value ? '发起邀约' : '申请联系'
  }

  /** 先在本地标记反馈，保存失败再还原。 */
  async function recordMatchFeedback(message, targetType, target, action) {
    const targetId = String(target?.id || target?._id || '').trim()
    if (!targetId) return
    const previousAction = target.feedback_action
    target.feedback_action = action
    try {
      await bridge.agent.feedback({
        target_type: targetType,
        target_id: targetId,
        action,
        context: {
          category_id: message?.result?.category_id || '',
          region: message?.result?.region || '',
          keywords: message?.result?.keywords || []
        }
      })
      persistConversation()
      // “申请联系/发起邀约”也会记录 contacted 行为，但它不是负反馈，不能弹出“已减少类似结果”。
      if (action === 'shortlisted' || action === 'not_relevant') {
        uni.showToast({ title: action === 'shortlisted' ? '已记住这类结果' : '已减少类似结果', icon: 'none' })
      }
    } catch (error) {
      target.feedback_action = previousAction
      console.warn('[agent] feedback failed:', error)
      toastError('反馈暂时没有保存')
    }
  }

  // 结果卡片整体可点击（查看详情），卡片里的按钮要阻止冒泡。
  function handleMatchFeedbackTap(event, ...args) {
    event?.stopPropagation?.()
    event?.preventDefault?.()
    return recordMatchFeedback(...args)
  }
  function handleContactTap(event, team) {
    event?.stopPropagation?.()
    event?.preventDefault?.()
    return contactTeam(team)
  }

  function viewTeam(team) {
    const userId = String(team?.contact_user_id || team?._id || '').trim()
    if (!userId) return
    void recordMatchFeedback(null, 'team', team, 'viewed')
    uni.navigateTo({ url: `/pages/profile/index?id=${encodeURIComponent(userId)}` })
  }

  async function inviteTeamToDemand(team, userId) {
    if (linkedDemand.value?.status && linkedDemand.value.status !== 'published') {
      uni.showToast({ title: '需求审核通过后才能发起邀约', icon: 'none' })
      return
    }
    if (contactingTeamId.value === userId) return
    contactingTeamId.value = userId
    try {
      const result = await bridge.proposal.invite(linkedDemandId.value, {
        provider_ids: [userId],
        message: `平台根据“${linkedDemandTitle.value}”整理出的合作邀约，请查看需求并回复方案。`
      })
      void recordMatchFeedback(null, 'team', team, 'contacted')
      const count = Number(result?.created || 0) + Number(result?.reopened || 0)
      uni.showToast({ title: count ? '邀约已发出，等待团队回复' : '这支团队已在提案池中', icon: 'success' })
    } catch (error) {
      console.warn('[agent] contact team failed:', error)
      toastError(error?.message || '邀约暂时没有发出去')
    } finally {
      contactingTeamId.value = ''
    }
  }

  async function requestFriendship(team, userId) {
    try {
      const result = await bridge.network.sendFriendRequest({
        target_user_id: userId,
        message: '在 MediaMatch 看到你的服务介绍，想进一步聊聊合作。'
      })
      void recordMatchFeedback(null, 'team', team, 'contacted')
      if (result?.friend_status === 'friends' || result?.status === 'accepted') {
        return uni.navigateTo({ url: chatUrl(userId, team) })
      }
      uni.showToast({ title: '联系申请已发出，等对方回复', icon: 'success' })
    } catch (error) {
      console.warn('[agent] friend request failed:', error)
      toastError(error?.message || '联系申请暂时没有发出去')
    }
  }

  async function contactTeam(team) {
    const userId = teamContactKey(team)
    if (!userId) return viewTeam(team)
    if (team?.contact_ready) {
      void recordMatchFeedback(null, 'team', team, 'contacted')
      return uni.navigateTo({ url: chatUrl(userId, team) })
    }
    if (linkedDemandId.value) return inviteTeamToDemand(team, userId)
    return requestFriendship(team, userId)
  }

  function goMatchedDemand(demand) {
    const id = String(demand?._id || demand?.id || '').trim()
    if (id) {
      void recordMatchFeedback(null, 'demand', demand, 'viewed')
      uni.navigateTo({ url: `/pages/demand/detail?id=${encodeURIComponent(id)}` })
    }
  }

  /** 一次邀请本轮结果里最多 6 支团队为关联需求提交方案。 */
  async function inviteMatchedTeams(message) {
    if (!linkedDemandId.value || invitingMessageId.value || !message?.result) return
    if (linkedDemand.value && linkedDemand.value.status && linkedDemand.value.status !== 'published') {
      uni.showToast({ title: '这条需求当前不能邀约', icon: 'none' })
      return
    }
    invitingMessageId.value = message.id
    try {
      const result = await bridge.proposal.inviteMatches(linkedDemandId.value, {
        limit: 6,
        message: `平台根据“${message.result.summary || linkedDemandTitle.value}”整理出的合作邀请。`
      })
      message.proposalInvite = result
      persistConversation()
      const created = Number(result?.created || 0)
      const reopened = Number(result?.reopened || 0)
      uni.showToast({ title: created || reopened ? `已邀请 ${created + reopened} 支团队` : '这支团队已在申请列表中', icon: 'success' })
    } catch (error) {
      console.warn('[agent] invite matched teams failed:', error)
      toastError('团队申请暂时没发出去')
    } finally {
      invitingMessageId.value = ''
    }
  }

  return {
    linkedDemandId,
    linkedDemand,
    linkedDemandLoading,
    linkedDemandTitle,
    invitingMessageId,
    contactingTeamId,
    loadLinkedDemand,
    teamContactBusy,
    teamContactLabel,
    recordMatchFeedback,
    handleMatchFeedbackTap,
    handleContactTap,
    viewTeam,
    contactTeam,
    goMatchedDemand,
    inviteMatchedTeams
  }
}
