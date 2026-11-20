/**
 * 档案页的邀请卡：选择邀请人权益、复制邀请链接/邀请码、预览邀请二维码。
 */
import { computed, ref } from 'vue'
import { bridge } from '@/api/bridge'
import { REFERRAL_REWARD_OPTIONS } from '@/utils/intake'

export function useIntakeInvite({ invite, validationMessage, applyResponse }) {
  const inviteRewardSaving = ref(false)
  const inviterRewardType = computed(() => invite.value?.inviter_reward_type || REFERRAL_REWARD_OPTIONS[0].value)

  async function setInviteReward(value) {
    if (inviteRewardSaving.value || !invite.value?.code || value === inviterRewardType.value) return
    inviteRewardSaving.value = true
    validationMessage.value = ''
    try {
      const result = await bridge.intake.setInviteReward(value)
      applyResponse(result)
      uni.showToast({ title: '邀请权益已保存', icon: 'success' })
    } catch (error) {
      validationMessage.value = error?.message || '邀请权益保存失败，请重试'
    } finally {
      inviteRewardSaving.value = false
    }
  }

  /** 优先用服务端给的分享链接；H5 退回当前域名下的注册页，小程序复制页面路径。 */
  function copyInvite() {
    const code = invite.value?.code || ''
    const path = invite.value?.register_path || `/pages/user/login?invite_code=${encodeURIComponent(code)}`
    const value = invite.value?.share_url || invite.value?.register_url || (typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}/#${path}`
      : path)
    uni.setClipboardData({ data: value, success: () => uni.showToast({ title: '邀请链接已复制', icon: 'success' }) })
  }

  function copyInviteCode() {
    if (!invite.value?.code) return
    uni.setClipboardData({ data: invite.value.code, success: () => uni.showToast({ title: '邀请码已复制', icon: 'success' }) })
  }

  function previewInviteQr() {
    if (!invite.value?.qr_url || typeof uni.previewImage !== 'function') return
    uni.previewImage({ urls: [invite.value.qr_url] })
  }

  return { inviteRewardSaving, inviterRewardType, setInviteReward, copyInvite, copyInviteCode, previewInviteQr }
}
