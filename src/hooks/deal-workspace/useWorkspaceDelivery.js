/**
 * 协作室交付物：提交（可关联里程碑并附一个文件）、验收或要求修改。
 */
import { computed, ref } from 'vue'
import { bridge } from '@/api/bridge'
import { toastError } from '@/utils/feedback'
import { chooseAttachment, uploadAttachment } from './attachments'

const emptyDeliverable = () => ({ title: '', description: '', milestone_id: '' })

export function useWorkspaceDelivery({ runAction, milestoneChoices }) {
  const showDeliverableSheet = ref(false)
  const deliverableSaving = ref(false)
  const deliverableForm = ref(emptyDeliverable())
  const deliverableAttachment = ref(null)

  const selectedDeliverableMilestone = computed(() => milestoneChoices.value.find((item) => item.id === deliverableForm.value.milestone_id)?.label || '不关联里程碑')

  function openDeliverableSheet() {
    deliverableForm.value = emptyDeliverable()
    deliverableAttachment.value = null
    showDeliverableSheet.value = true
  }

  function onDeliverableMilestoneChange(event) {
    deliverableForm.value.milestone_id = milestoneChoices.value[Number(event?.detail?.value || 0)]?.id || ''
  }

  function chooseDeliverableAttachment() {
    chooseAttachment(async (files) => {
      try { deliverableAttachment.value = await uploadAttachment(files) } catch (error) { toastError(error?.message || '附件上传失败') }
    })
  }

  async function submitDeliverable() {
    const title = deliverableForm.value.title.trim()
    if (!title || deliverableSaving.value) return uni.showToast({ title: '请填写交付物名称', icon: 'none' })
    await runAction(
      (dealId) => bridge.deal.addDeliverable(dealId, { ...deliverableForm.value, title, attachment_id: deliverableAttachment.value?.id || '', attachment: deliverableAttachment.value }),
      { busy: deliverableSaving, failure: '交付物提交失败', success: '交付物已提交', onSuccess: () => { showDeliverableSheet.value = false } }
    )
  }

  /** status: accepted（确认验收）/ revision_requested（要求修改）。 */
  async function updateDeliverable(item, status) {
    await runAction((dealId) => bridge.deal.updateDeliverable(dealId, item._id, { status }), { failure: '交付状态更新失败' })
  }

  return {
    showDeliverableSheet,
    deliverableSaving,
    deliverableForm,
    deliverableAttachment,
    selectedDeliverableMilestone,
    openDeliverableSheet,
    onDeliverableMilestoneChange,
    chooseDeliverableAttachment,
    submitDeliverable,
    updateDeliverable
  }
}
