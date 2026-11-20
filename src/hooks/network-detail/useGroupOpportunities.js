/**
 * 社群详情：机会板——发布合作机会与关闭已完成的机会。未入群时先引导入群。
 */
import { ref } from 'vue'
import { bridge } from '@/api/bridge'
import { toastError } from '@/utils/feedback'

const emptyForm = () => ({ title: '', content: '', opportunity_type: 'collaboration' })

export function useGroupOpportunities({ group, groupId, openJoinSheet }) {
  const showOpportunitySheet = ref(false)
  const opportunitySaving = ref(false)
  const opportunityForm = ref(emptyForm())

  function openOpportunitySheet() {
    if (!group.value?.joined) return openJoinSheet()
    opportunityForm.value = emptyForm()
    showOpportunitySheet.value = true
  }

  async function submitOpportunity() {
    const title = opportunityForm.value.title.trim()
    if (!title || opportunitySaving.value) return uni.showToast({ title: '请说明这次想找什么合作', icon: 'none' })
    opportunitySaving.value = true
    try {
      const item = await bridge.network.createOpportunity(groupId.value, {
        ...opportunityForm.value,
        title,
        content: opportunityForm.value.content.trim()
      })
      if (item) group.value.opportunities = [item, ...(group.value.opportunities || [])]
      showOpportunitySheet.value = false
      uni.showToast({ title: '已发布到机会板', icon: 'success' })
    } catch (error) {
      toastError(error?.message || '机会发布失败，请稍后重试')
    } finally {
      opportunitySaving.value = false
    }
  }

  async function closeOpportunity(item) {
    if (!item?.id && !item?._id) return
    try {
      const updated = await bridge.network.updateOpportunity(groupId.value, item.id || item._id, { status: 'closed' })
      if (updated) Object.assign(item, updated)
    } catch (error) {
      toastError(error?.message || '机会状态更新失败')
    }
  }

  return { showOpportunitySheet, opportunitySaving, opportunityForm, openOpportunitySheet, submitOpportunity, closeOpportunity }
}
