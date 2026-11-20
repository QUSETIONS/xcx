/**
 * 协作室讨论与动态。
 *
 * 讨论消息发送失败时保留草稿；再次发送同一份草稿（文字和附件都没变）复用同一个
 * client_message_id，服务端据此去重，网络超时后重发不会产生两条消息。草稿一旦改动就换新编号。
 */
import { ref } from 'vue'
import { bridge } from '@/api/bridge'
import { toastError } from '@/utils/feedback'
import { chooseAttachment, uploadAttachment } from './attachments'

export function useWorkspaceDiscussion({ workspace, dealId, runAction }) {
  const messageText = ref('')
  const messageAttachments = ref([])
  const messageSaving = ref(false)
  const messageSendFailed = ref(false)
  const pendingMessageId = ref('')
  const pendingMessageSignature = ref('')
  const activityText = ref('')
  const activitySaving = ref(false)

  function chooseMessageAttachment() {
    if (messageSaving.value) return
    chooseAttachment(async (files) => {
      try {
        const attachment = await uploadAttachment(files)
        if (attachment) {
          messageAttachments.value = [attachment]
          messageSendFailed.value = false
        }
      } catch (error) { toastError(error?.message || '附件上传失败') }
    })
  }

  function messageDraftSignature(content, attachments) {
    return JSON.stringify([
      content,
      attachments.map((item) => String(item?.id || item?.name || item?.path || ''))
    ])
  }

  function workspaceMessageId(content, attachments) {
    const signature = messageDraftSignature(content, attachments)
    if (!pendingMessageId.value || pendingMessageSignature.value !== signature) {
      pendingMessageId.value = `workspace_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
      pendingMessageSignature.value = signature
    }
    return pendingMessageId.value
  }

  /** 按服务端 id 或 client_message_id 替换已有消息，避免重发后出现重复。 */
  function appendWorkspaceMessage(message) {
    if (!message || !workspace.value) return
    const messageId = String(message._id || message.id || '')
    const clientMessageId = String(message.client_message_id || '')
    const list = [...(workspace.value.messages || [])]
    const index = list.findIndex((item) => (
      (messageId && String(item._id || item.id || '') === messageId)
      || (clientMessageId && String(item.client_message_id || '') === clientMessageId)
    ))
    if (index >= 0) list.splice(index, 1, message)
    else list.push(message)
    workspace.value.messages = list
  }

  function onMessageInput() {
    messageSendFailed.value = false
  }

  async function sendMessage() {
    if (messageSaving.value || (!messageText.value.trim() && !messageAttachments.value.length)) return
    const content = messageText.value.trim()
    const attachments = messageAttachments.value.slice()
    const clientMessageId = workspaceMessageId(content, attachments)
    messageSaving.value = true
    messageSendFailed.value = false
    try {
      const result = await bridge.deal.sendMessage(dealId.value, { content, attachment_ids: attachments.map((item) => item.id), attachments, client_message_id: clientMessageId })
      if (!result?.message) throw new Error('消息暂时未保存，请稍后重试')
      appendWorkspaceMessage(result.message)
      messageText.value = ''
      messageAttachments.value = []
      pendingMessageId.value = ''
      pendingMessageSignature.value = ''
    } catch (error) {
      messageSendFailed.value = true
      toastError(error?.message || '消息发送失败，草稿已保留，可再次点击发送')
    } finally { messageSaving.value = false }
  }

  async function postActivity() {
    const content = activityText.value.trim()
    if (!content || activitySaving.value) return
    await runAction((id) => bridge.deal.addActivity(id, { content }), {
      busy: activitySaving,
      failure: '动态发布失败',
      onSuccess: () => { activityText.value = '' }
    })
  }

  return {
    messageText,
    messageAttachments,
    messageSaving,
    messageSendFailed,
    chooseMessageAttachment,
    onMessageInput,
    sendMessage,
    activityText,
    activitySaving,
    postActivity
  }
}
