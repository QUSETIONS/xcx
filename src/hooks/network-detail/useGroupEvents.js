/**
 * 社群详情：活动报名、取消报名与候补。未入群时先引导入群（openJoinSheet）。
 */
import { ref } from 'vue'
import { bridge } from '@/api/bridge'
import { toastError } from '@/utils/feedback'
import { addPending, eventKey, removePending } from '@/utils/network-detail'

function signupToastTitle(result, event, wasWaitlisted) {
  if (result?.waitlisted) {
    return `已加入候补${result.waitlist_position ? `，当前第 ${result.waitlist_position} 位` : ''}`
  }
  if (event.signed_up) return '已报名活动'
  return wasWaitlisted ? '已退出候补' : '已取消报名'
}

export function useGroupEvents({ group, groupId, openJoinSheet }) {
  const eventPendingIds = ref(new Set())

  function eventBusy(event) {
    return !!eventKey(event) && eventPendingIds.value.has(eventKey(event))
  }

  /** 已报名或候补中 → 取消；否则报名（满员时后端会转为候补）。接口没返回的计数在本地修正。 */
  async function toggleEventSignup(event) {
    const eventId = eventKey(event)
    if (!event || !eventId || event.status !== 'upcoming' || eventBusy(event)) return
    if (!group.value?.joined) return openJoinSheet()
    if (!event.signed_up && !event.waitlisted && event.can_signup === false && event.can_waitlist === false) {
      uni.showToast({ title: '活动名额已满', icon: 'none' })
      return
    }
    addPending(eventPendingIds, eventId)
    try {
      const wasSignedUp = !!event.signed_up
      const wasWaitlisted = !!event.waitlisted
      const result =
        wasSignedUp || wasWaitlisted
          ? await bridge.network.cancelEventSignup(groupId.value, eventId)
          : await bridge.network.signupEvent(groupId.value, eventId)
      if (result) Object.assign(event, result)
      if (result?.signed_up === false) {
        event.signed_up = false
        event.waitlisted = result.waitlisted === true
        if (result.signup_count === undefined && wasSignedUp) {
          event.signup_count = Math.max(0, Number(event.signup_count || 0) - 1)
        }
        if (result.waitlist_count === undefined && wasWaitlisted) {
          event.waitlist_count = Math.max(0, Number(event.waitlist_count || 0) - 1)
        }
        if (result.can_signup !== undefined) event.can_signup = result.can_signup
        if (result.can_waitlist !== undefined) event.can_waitlist = result.can_waitlist
      }
      uni.showToast({ title: signupToastTitle(result, event, wasWaitlisted), icon: 'none' })
    } catch {
      toastError('报名状态更新失败，请稍后重试')
    } finally {
      removePending(eventPendingIds, eventId)
    }
  }

  return { eventBusy, toggleEventSignup }
}
