/**
 * 社群运营台：活动的发布/编辑/结束、报名名单、现场签到和活动复盘。
 */
import { reactive, ref } from 'vue'
import { bridge } from '@/api/bridge'
import { toastError } from '@/utils/feedback'

const emptyEvent = () => ({ title: '', intro: '', starts_at: '', location: '', capacity: 0 })
const eventIdOf = (event) => event?.id || event?._id
const pad2 = (number) => String(number).padStart(2, '0')

/** "2026-11-19 14:30"；无效时间显示「时间待定」。 */
export function eventTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '时间待定'
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

/** 报名名单进入原生 showModal 纯文本，无法渲染 CSS 字形，用文字标注签到状态。 */
export function signupSummary(result) {
  const names = (result?.list || [])
    .map((item) => `${item.nickname}（${item.checked_in ? '已签到' : '未签到'}）`)
    .filter(Boolean)
  // 名单被截断时写「等 N 人」，否则写「共 N 人」（原先会拼成「共 等 N 人」）。
  const suffix = result?.total > names.length ? `等 ${result.total} 人` : `共 ${names.length} 人`
  const waitlist = (result?.waitlist || []).map((item) => `${item.position || ''}. ${item.nickname}`).filter(Boolean)
  return [
    names.length ? `已报名：${names.join('、')}（${suffix}）` : '已报名：暂时还没有成员',
    waitlist.length ? `候补：${waitlist.join('、')}` : '候补：暂无'
  ].join('\n')
}

export function useManageEvents({ groupId, events }) {
  const eventSaving = ref(false)
  const editingEventId = ref('')
  const eventForm = reactive(emptyEvent())
  const checkinEventId = ref('')
  const checkinRows = ref([])
  const checkinLoading = ref(false)
  const recapEventId = ref('')
  const recapDraft = ref('')
  const recapSaving = ref(false)

  const replaceEvent = (eventId, next) => {
    events.value = events.value.map((item) => (eventIdOf(item) === eventId ? next : item))
  }
  const checkedInCount = (result) => Number(result?.checkin_count || checkinRows.value.filter((item) => item.checked_in).length)

  // ---- 发布与编辑 ----
  function resetEvent() {
    editingEventId.value = ''
    Object.assign(eventForm, emptyEvent())
  }

  function editEvent(event) {
    editingEventId.value = eventIdOf(event)
    Object.assign(eventForm, {
      title: event.title || '',
      intro: event.intro || '',
      starts_at: event.starts_at ? event.starts_at.replace('T', ' ').slice(0, 16) : '',
      location: event.location || '',
      capacity: event.capacity || 0
    })
  }

  async function saveEvent() {
    if (eventSaving.value || !eventForm.title.trim() || !eventForm.starts_at.trim()) return
    eventSaving.value = true
    try {
      const data = {
        ...eventForm,
        title: eventForm.title.trim(),
        intro: eventForm.intro.trim(),
        starts_at: eventForm.starts_at.trim(),
        location: eventForm.location.trim(),
        capacity: Number(eventForm.capacity) || 0
      }
      const editing = !!editingEventId.value
      const result = editing
        ? await bridge.network.updateEvent(groupId.value, editingEventId.value, data)
        : await bridge.network.createEvent(groupId.value, data)
      if (editing) replaceEvent(editingEventId.value, result)
      else events.value.unshift(result)
      resetEvent()
      uni.showToast({ title: editing ? '活动已保存' : '活动已发布', icon: 'success' })
    } catch {
      toastError('活动保存失败，请检查时间和内容')
    } finally {
      eventSaving.value = false
    }
  }

  function finishEvent(event) {
    uni.showModal({
      title: '结束这场活动？',
      content: '结束后成员不能继续报名，但历史报名记录会保留。',
      confirmText: '确认结束',
      confirmColor: '#9E3B3B',
      success: async ({ confirm }) => {
        if (!confirm) return
        try {
          const result = await bridge.network.updateEvent(groupId.value, eventIdOf(event), { status: 'finished' })
          if (result) replaceEvent(eventIdOf(event), result)
          uni.showToast({ title: '活动已结束', icon: 'none' })
        } catch {
          toastError('活动状态更新失败')
        }
      }
    })
  }

  async function showEventSignups(event) {
    try {
      const result = await bridge.network.eventSignups(groupId.value, eventIdOf(event))
      uni.showModal({ title: '报名名单', content: signupSummary(result), showCancel: false })
    } catch {
      toastError('报名名单加载失败')
    }
  }

  // ---- 签到 ----
  /** 展开/收起某场活动的签到名单（同一时间只展开一场）。 */
  async function toggleCheckins(event) {
    const eventId = eventIdOf(event)
    if (!eventId) return
    if (checkinEventId.value === eventId) {
      checkinEventId.value = ''
      checkinRows.value = []
      return
    }
    checkinEventId.value = eventId
    checkinLoading.value = true
    try {
      const result = await bridge.network.eventSignups(groupId.value, eventId)
      checkinRows.value = result?.list || []
      event.checkin_count = checkedInCount(result)
    } catch {
      checkinRows.value = []
      toastError('签到名单加载失败')
    } finally {
      checkinLoading.value = false
    }
  }

  async function toggleCheckin(event, row) {
    if (!event || !row?.user_id) return
    try {
      const result = await bridge.network.updateEventCheckin(groupId.value, eventIdOf(event), row.user_id, !row.checked_in)
      row.checked_in = !!result?.checked_in
      event.checkin_count = checkedInCount(result)
    } catch {
      toastError('签到状态更新失败')
    }
  }

  // ---- 复盘 ----
  function resetRecap() {
    recapEventId.value = ''
    recapDraft.value = ''
  }

  function editRecap(event) {
    recapEventId.value = eventIdOf(event)
    recapDraft.value = event.recap || ''
  }

  async function saveRecap(event) {
    if (!event || recapSaving.value || !recapDraft.value.trim()) return
    recapSaving.value = true
    try {
      const result = await bridge.network.updateEventRecap(groupId.value, eventIdOf(event), recapDraft.value.trim())
      if (result) Object.assign(event, result)
      resetRecap()
      uni.showToast({ title: '复盘已发布', icon: 'success' })
    } catch {
      toastError('复盘发布失败，请确认活动已结束')
    } finally {
      recapSaving.value = false
    }
  }

  return {
    eventSaving,
    editingEventId,
    eventForm,
    checkinEventId,
    checkinRows,
    checkinLoading,
    recapEventId,
    recapDraft,
    recapSaving,
    resetEvent,
    editEvent,
    saveEvent,
    finishEvent,
    showEventSignups,
    toggleCheckins,
    toggleCheckin,
    resetRecap,
    editRecap,
    saveRecap
  }
}
