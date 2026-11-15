<template>
  <view v-if="!userStore.isLoggedIn" class="page account-page">
    <view class="guest-access">
      <text class="guest-kicker">我的账户</text><text class="guest-title">让每一次合作，都有迹可循</text>
      <text class="guest-copy">登录后管理自己的项目、资料、会员权益和对接记录。这里不会提前生成你的身份或企业画像。</text>
      <button class="guest-primary" @tap="goLogin">登录 / 注册</button>
      <button class="guest-secondary" @tap="browseDemands">先看看公开需求</button>
      <text class="guest-note">企业资料可以登录后逐步补充。</text>
    </view>
  </view>
  <view v-else-if="loadState === 'loading' && !userInfo.nickname && !userInfo.id" class="page-state">
    <view class="state-spinner" /><text>{{ t('common.loading') }}</text>
  </view>
  <view v-else-if="loadState === 'error'" class="page-state error-state" @tap="reload">
    <view class="page-state-icon"><text class="mm-mark"></text></view><text>{{ t('common.loadFailed') }}</text><text class="page-state-action">{{ t('common.retry') }}</text>
  </view>
  <view v-else class="page account-page" :style="a11yStyle">
    <view class="header">
      <view>
        <text class="account-index">账户</text>
        <text class="page-kicker">我的档案</text>
        <text class="page-title">{{ userInfo.nickname || t('user.defaultNickname') }}</text>
        <view @tap="goMember"><CircleBadge :badge="circleProfile?.badge"/><text v-if="!circleProfile?.admitted" class="page-subtitle">合作圈准入待审核 · 查看申请</text></view>
        <text class="page-subtitle">{{ userInfo.company || '先补全资料，再开始匹配' }}</text>
      </view>
      <view class="avatar-box"><text>{{ userInitial }}</text></view>
    </view>

    <view v-if="partialOverview" class="account-sync-note"><text>部分数据还未同步，已保留你的基本资料。</text><button @tap="reload">重试</button></view>
    <view class="identity-summary">
      <view class="identity-summary-main">
        <text class="identity-summary-label">当前工作身份</text>
        <text class="identity-summary-title">{{ workflowRoleLabel }}</text>
        <text class="identity-summary-desc">{{ organizationTypeLabel }} · {{ userInfo.title || '职位待补充' }} · {{ userInfo.city || '城市待补充' }}</text>
      </view>
      <text class="identity-summary-action" @tap="goProfile">编辑</text>
    </view>

    <view class="profile-completion card-press" @tap="goProfile">
      <view class="completion-ring"><text>{{ profileCompletion }}%</text></view>
      <view class="completion-copy"><text class="completion-title">{{ profileCompletion >= 100 ? '资料已完整' : '把资料补完整，匹配会更准' }}</text><text class="completion-desc">{{ profileCompletion >= 100 ? '档案已具备基础匹配条件' : '补充公司、职位、城市和身份信息' }}</text></view>
      <text class="completion-arrow mm-chevron"></text>
    </view>

    <view class="access-card card-press" @tap="goMember">
      <view class="access-card-top"><text class="access-kicker">会员与合作圈准入</text><text class="access-arrow mm-chevron"></text></view>
      <view class="access-card-main"><text class="access-tier">{{ circleProfile?.badge?.name || '申请成熟企业合作圈' }}</text><text class="access-copy">{{ circleProfile?.admitted ? '已通过准入，会员与真实身份核验分别管理' : '先提交资料，审核通过后开放核心合作权限' }}</text></view>
      <view class="access-card-stats">
        <view><text>{{ credit.score || 0 }}</text><text>信用分</text></view>
        <view><text>{{ memberExpiry }}</text><text>身份有效期</text></view>
        <view><text>{{ memberLevel.level }}</text><text>历史权益档位</text></view>
      </view>
    </view>

    <view class="ai-plan-entry" @tap="goAgentPlans"><view><text class="entry-title">额度服务包</text><text class="entry-desc">基础 ¥0 · Lite ¥199 · Pro ¥599，不同档位对应不同使用额度</text></view><text>查看</text></view>

    <view class="intake-entry card-press" @tap="goCircle"><view class="entry-copy"><text class="entry-title">成熟企业合作圈入驻</text><text class="entry-desc">企业、机构与成熟社群审核 · 科研成果专项通道</text></view><text class="entry-action">申请</text></view>
    <view class="intake-entry card-press" @tap="goIntake">
      <view class="entry-mark"><text class="mm-mark"></text></view>
      <view class="entry-copy"><text class="entry-title">{{ intakeProfile ? '继续完善内测档案' : '填写内测档案' }}</text><text class="entry-desc">{{ intakeStatusText }}</text></view>
      <text class="entry-action">{{ intakeProfile ? '查看' : '开始' }}</text>
    </view>

    <view class="service-promotion" @tap="goServices"><text class="promotion-kicker">{{ isPartyB ? '个人 OPC · 服务分身' : '企业专属 Agent · 投资 / 产业' }}</text><text class="promotion-title">{{ isPartyB ? '让你的能力，被更多合适的机会看见。' : '让每一次合作，都从理解你的企业开始。' }}</text><text class="promotion-desc">{{ isPartyB ? '从经历、案例和合作偏好开始，了解你的 OPC 服务分身。' : '投资、产业 Agent 按需定制，企业伙伴也可申请 OPC 服务分身。' }}</text><text class="promotion-action">了解服务 · 加群咨询</text></view>

    <view class="work-entry network-entry card-press" @tap="goNetwork">
      <view class="work-entry-icon"><image src="/static/icons/users.svg" mode="aspectFit" /></view>
      <view class="work-entry-copy"><text class="work-entry-title">人脉圈</text><text class="work-entry-desc">按城市和身份找到值得交流的人</text></view>
      <text class="work-entry-action">{{ networkJoinedCount }} 个社群</text>
    </view>

    <view class="work-entry provider-entry card-press" @tap="goProviderOnboard">
      <view class="work-entry-icon"><image src="/static/icons/handshake.svg" mode="aspectFit" /></view>
      <view class="work-entry-copy"><text class="work-entry-title">{{ isProvider ? '管理服务方档案' : '成为服务商' }}</text><text class="work-entry-desc">{{ isProvider ? providerStatusText : '提交服务能力，让合适的需求找到你' }}</text></view>
      <text class="work-entry-action">{{ isProvider ? '进入' : '申请' }}</text>
    </view>

    <view class="dashboard-entry card-press" @tap="goDashboard">
      <view class="dashboard-copy"><text class="entry-kicker">经营数据</text><text class="dashboard-title">数据看板</text><text class="dashboard-desc">查看需求、对接和平台使用情况</text></view>
      <image src="/static/icons/dashboard.svg" mode="aspectFit" /><text class="dashboard-arrow mm-chevron"></text>
    </view>

    <view v-if="referralRewards.length || Number(userInfo.usage_credits || 0) > 0" class="invite-entry" @tap="goIntake">
      <text class="invite-mark">礼</text><view><text class="invite-title">邀请权益</text><text class="invite-desc">{{ referralRewardText }}</text></view><text class="invite-arrow mm-chevron"></text>
    </view>

    <view v-if="isAdmin" class="admin-entry" @tap="goAdmin"><text>运营后台</text><text>进入</text></view>
    <view class="account-actions">
      <view class="settings-entry card-press" @tap="goSettings"><text>设置</text><text>账号、安全与偏好</text></view>
      <view class="logout-entry" @tap="logout"><text>退出登录</text></view>
    </view>
    <view style="height: 130rpx" />
  <AiFloatingEntry />
  </view>
</template>

<script setup>
import AiFloatingEntry from '@/components/AiFloatingEntry.vue'
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { circleApi } from '@/api/circle'
import CircleBadge from '@/components/CircleBadge.vue'
import { bridge } from '@/api/bridge'
import { useUserStore } from '@/stores/user'
import { t } from '@/i18n'
import { a11yStyle } from '@/utils/accessibility'
import { useNavTitle } from '@/hooks/useNavTitle'
import { useRequest } from '@/hooks/useRequest'
import { optionalSections } from '@/utils/optional-sections'
import { toastError } from '@/utils/feedback'
import { getMemberLevel } from '../../../../Package/Member/levels.mjs'
import { IDENTITY_OFFERS, serviceParty } from '@/data/service-offers'
import { organizationLabel } from '@/data/organization-options'

useNavTitle('titles.me')

const userStore = useUserStore()
const userInfo = computed(() => userStore.userInfo || {})
const isAdmin = computed(() => userStore.isAdmin || Boolean(userInfo.value.admin_role))
const isProvider = computed(() => userInfo.value.account_type === 'provider' || userInfo.value.role === 'provider' || Boolean(userInfo.value.provider_id))
const workflowRoleLabel = computed(() => userInfo.value.workflow_role === 'service_provider' ? '乙方视角 / 寻找项目' : '甲方视角 / 发布需求')
const organizationTypeLabel = computed(() => organizationLabel(userInfo.value))
const circleProfile = ref(null)
const memberLevel = computed(() => getMemberLevel(userInfo.value))
const identityOffer = computed(() => IDENTITY_OFFERS.find(item => item.id === memberLevel.value.id) || IDENTITY_OFFERS[0])
const memberTierLabel = computed(() => `${memberLevel.value.level} · ${identityOffer.value.name}`)
const isPartyB = computed(() => serviceParty(userInfo.value.workflow_role) === 'b')
const memberExpiry = computed(() => memberLevel.value.id === 'free' ? '长期' : String(userInfo.value.member_expire || '').slice(0, 10))
const accessCopy = computed(() => userInfo.value.workflow_role === 'service_provider' ? '智能匹配项目，管理接单权限' : '智能梳理需求，随时发起合作')
const userInitial = computed(() => String(userInfo.value.nickname || '我').trim().slice(0, 1) || '我')
const profileCompletion = computed(() => {
  const fields = [userInfo.value.nickname, userInfo.value.company, userInfo.value.title, userInfo.value.city, userInfo.value.workflow_role, userInfo.value.organization_type]
  return Math.round(fields.filter((item) => String(item || '').trim()).length / fields.length * 100)
})
const providerStatusText = computed(() => ({ pending: '资料已提交，等待运营审核', verified: '已认证，可接收匹配邀约', rejected: '资料需要补充，点击重新提交' }[userInfo.value.verify_status] || '服务方资料已建立'))
const myDemandsCount = ref(0)
const myLeadsCount = ref(0)
const myFavoritesCount = ref(0)
const credit = ref({ score: 0, level: '', deals: 0, reviews: 0 })
const pointsBalance = ref(0)
const couponCount = ref(0)
const followCount = ref(0)
const networkJoinedCount = ref(0)
const partialOverview = ref(false)
const intakeProfile = ref(null)
const referralRewards = ref([])
const referralRewardText = computed(() => {
  const values = referralRewards.value.map((item) => item.display || item.label).filter(Boolean)
  return values.length ? values.join('、') : `内测体验次数 ${Number(userInfo.value.usage_credits || 0)} 次`
})
const intakeStatusText = computed(() => ({
  draft: '草稿已保存，继续补充项目或资金方信息',
  submitted: '资料已提交，等待平台基础审核',
  reviewing: '运营正在审核，结果会在消息中心通知',
  needs_more: '需要补充资料，打开查看审核说明',
  approved: '已通过审核，可按授权范围参与匹配',
  rejected: '资料需要重新整理，打开查看说明'
}[intakeProfile.value?.status] || '填写机构与合作档案'))

async function fetchOverview() {
  if (!userStore.isLoggedIn) return { failed: [] }
  await userStore.refreshInfo()
  return optionalSections({
    demands: () => bridge.demand.myDemands(), leads: () => bridge.lead.myLeads(),
    inbox: () => bridge.lead.inbox(), favorites: () => bridge.favorite.list(),
    creditScore: () => bridge.review.userCreditScore(), points: () => bridge.points.getInfo(),
    coupon: () => bridge.coupon.available(), follow: () => bridge.follow.count(),
    network: () => bridge.network.overview(), intake: () => bridge.intake.mine()
  })
}

const { state: loadState, run: loadRequest } = useRequest(fetchOverview)

async function reload() {
  if (!userStore.isLoggedIn) { partialOverview.value = false; return }
  try {
    const data = await loadRequest()
    partialOverview.value = Boolean(data.failed?.length)
    circleProfile.value = await circleApi.mine().catch(() => null)
    myDemandsCount.value = data.demands?.total || 0
    myLeadsCount.value = data.inbox?.total || data.leads?.total || 0
    myFavoritesCount.value = data.favorites?.total || 0
    credit.value = data.creditScore || { score: 0, level: '', deals: 0, reviews: 0 }
    pointsBalance.value = data.points?.balance || 0
    couponCount.value = data.coupon || 0
    followCount.value = data.follow || 0
    networkJoinedCount.value = data.network?.stats?.joined_groups || 0
    intakeProfile.value = data.intake?.profile || null
    referralRewards.value = data.intake?.referral_rewards || []
  } catch (error) {
    toastError(error?.message || t('common.loadFailed'))
  }
}

function goLogin() { uni.navigateTo({ url: '/pages/user/login' }) }
function browseDemands() { uni.switchTab({ url: '/pages/demand/list' }) }

function goProfile() { uni.navigateTo({ url: '/pages/user/profile' }) }
function goCircle() { uni.navigateTo({ url: '/pages/circle/index' }) }
function goIntake() { uni.navigateTo({ url: '/pages/intake/index' }) }
function goMember() { uni.navigateTo({ url: '/pages/circle/index?tab=member' }) }
function goAgentPlans() { uni.navigateTo({ url: '/pages/agent-plans/index' }) }
function goServices() { uni.navigateTo({ url: `/pages/services/index?party=${serviceParty(userInfo.value.workflow_role)}` }) }
function goNetwork() { uni.switchTab({ url: '/pages/network/index' }) }
function goProviderOnboard() { uni.navigateTo({ url: '/pages/provider/onboard' }) }
function goDashboard() { uni.navigateTo({ url: '/pages/dashboard/index' }) }
function goAdmin() { uni.navigateTo({ url: '/pages/admin/index' }) }
function goSettings() { uni.navigateTo({ url: '/pages/settings/index' }) }
function logout() {
  uni.showModal({
    title: '退出登录',
    content: '确定退出当前账号？',
    success: ({ confirm }) => {
      if (!confirm) return
      userStore.logout()
      try { uni.clearStorageSync() } catch {}
      uni.showToast({ title: '已退出', icon: 'none' })
      setTimeout(() => uni.reLaunch({ url: '/pages/index/index' }), 800)
    }
  })
}

onShow(reload)

// 这些状态仍由后端读取，供看板与后续账户子页继续使用，不在“我的”重复堆叠入口。
void myDemandsCount
void myLeadsCount
void myFavoritesCount
void pointsBalance
void couponCount
void followCount
</script>

<style scoped lang="scss">
.identity-badge { display: inline-block; margin-top: 12rpx; padding: 6rpx 16rpx; border-radius: 6rpx; font-size: 22rpx; background: #EEE7DA; color: #5E6264; }.identity-badge.blue { background: #F7F4EE; color: #5E6264; }.identity-badge.gold { background: #EEE7DA; color: #A47B42; }
.identity-badge { display: inline-flex; align-items: center; gap: 6px; }.identity-emblem { width: 26px; height: 26px; }
.ai-plan-entry { display: flex; justify-content: space-between; align-items: center; gap: 20rpx; padding: 28rpx; margin: 18rpx 0; border: 1rpx solid #EEE7DA; background: #FCFBF8; color: #5a2530; font-size: 24rpx; }
.service-promotion { margin: 24rpx 0; padding: 32rpx; border-radius: 6rpx; background: #3E1922; color: #FCFBF8; }.promotion-kicker,.promotion-title,.promotion-desc,.promotion-action { display: block; }.promotion-kicker { font-size: 22rpx; color: #D5BD8A; }.promotion-title { margin: 18rpx 0; font-size: 34rpx; line-height: 1.5; font-weight: 650; }.promotion-desc { color: #A39E94; font-size: 25rpx; line-height: 1.7; }.promotion-action { margin-top: 26rpx; font-size: 26rpx; color: #D5BD8A; }
.page { box-sizing: border-box; min-height: 100vh; padding: 28rpx 36rpx 0; overflow: hidden; color: #16191B; background: #F7F4EE; }
.page-state { display: flex; min-height: 100vh; flex-direction: column; align-items: center; justify-content: center; gap: 16rpx; color: #5E6264; }
.state-spinner { width: 42rpx; height: 42rpx; border: 3rpx solid #EEE7DA; border-top-color: #5A2530; border-radius: 50%; animation: spin .9s linear infinite; }
.page-state-icon { display: flex; align-items: center; justify-content: center; width: 68rpx; height: 68rpx; border-radius: 50%; color: #9E3B3B; background: #f0e5df; font-size: 28rpx; }
.page-state-action { color: #5A2530; }
.header { display: flex; align-items: flex-end; justify-content: space-between; padding-bottom: 30rpx; border-bottom: 1rpx solid rgba(22, 25, 27, .1); }
.account-index, .page-kicker, .entry-kicker, .access-kicker { display: block; color: #5E6264; font: 500 14rpx/1.2 ui-monospace, monospace; letter-spacing: .12em; }
.page-kicker { margin-top: 20rpx; font-family: inherit; letter-spacing: .04em; }
.page-title { display: block; margin-top: 8rpx; color: #16191B; font: 400 44rpx/1.2 'Songti SC', serif; }
.page-subtitle { display: block; margin-top: 8rpx; color: #5E6264; font-size: 19rpx; }
.avatar-box { display: flex; width: 70rpx; height: 70rpx; align-items: center; justify-content: center; border: 1rpx solid rgba(90, 37, 48, .18); border-radius: 4rpx; color: #FCFBF8; background: #5A2530; font: 400 28rpx/1 Georgia, serif; }
.identity-summary { display: flex; align-items: flex-end; justify-content: space-between; gap: 18rpx; padding: 30rpx 0 24rpx; border-bottom: 1rpx solid rgba(22, 25, 27, .09); }
.identity-summary-main { min-width: 0; }
.identity-summary-label { display: block; color: #5E6264; font-size: 17rpx; }
.identity-summary-title { display: block; margin-top: 9rpx; color: #16191B; font: 500 27rpx/1.3 'Songti SC', serif; }
.identity-summary-desc { display: block; margin-top: 7rpx; overflow: hidden; color: #5E6264; font-size: 18rpx; text-overflow: ellipsis; white-space: nowrap; }
.identity-summary-action { flex: 0 0 auto; color: #5A2530; font-size: 18rpx; }
.profile-completion { display: flex; align-items: center; gap: 16rpx; padding: 24rpx 0; border-bottom: 1rpx solid rgba(22, 25, 27, .09); }
.completion-ring { display: flex; width: 58rpx; height: 58rpx; flex: 0 0 58rpx; align-items: center; justify-content: center; border: 1rpx solid #A88A58; border-radius: 50%; color: #5E6264; font: 500 16rpx/1 Georgia, serif; }
.completion-copy { min-width: 0; flex: 1; }
.completion-title, .completion-desc { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.completion-title { color: #16191B; font-size: 21rpx; }
.completion-desc { margin-top: 6rpx; color: #5E6264; font-size: 17rpx; }
.completion-arrow { color: #5A2530; font-size: 28rpx; }
.access-card { margin: 32rpx 0 0; padding: 32rpx; border: 1rpx solid rgba(168, 138, 88, .28); border-left: 4rpx solid #A88A58; border-radius: 8rpx; color: #fcfbf8; background: #16191B; }
.access-card-top, .access-card-main, .access-card-stats { display: flex; align-items: center; justify-content: space-between; }
.access-card-top, .access-card-main, .access-card-stats, .access-card-stats view { min-width: 0; }
.access-kicker { color: rgba(252, 251, 248, .58); }
.access-arrow { color: #D5BD8A; font-size: 27rpx; }
.access-card-main { align-items: flex-end; margin-top: 22rpx; gap: 14rpx; }
.access-tier { font: 400 30rpx/1.1 'Songti SC', serif; }
.access-copy { min-width: 0; flex: 1; overflow: hidden; color: rgba(252, 251, 248, .62); font-size: 17rpx; text-align: right; text-overflow: ellipsis; white-space: nowrap; }
.access-card-stats { margin-top: 25rpx; padding-top: 17rpx; border-top: 1rpx solid rgba(252, 251, 248, .15); }
.access-card-stats view { display: flex; flex-direction: column; gap: 5rpx; }
.access-card-stats view text:first-child { font: 400 25rpx/1 Georgia, serif; }
.access-card-stats view text:last-child { color: rgba(252, 251, 248, .54); font-size: 16rpx; }
.intake-entry, .work-entry, .dashboard-entry, .invite-entry, .admin-entry { display: flex; align-items: center; gap: 15rpx; border-bottom: 1rpx solid rgba(22, 25, 27, .09); }
.intake-entry { padding: 24rpx 0; }
.entry-mark, .work-entry-icon, .invite-mark { display: flex; width: 54rpx; height: 54rpx; flex: 0 0 54rpx; align-items: center; justify-content: center; border-radius: 4rpx; color: #5A2530; background: #F6F2EA; font: 500 17rpx/1 Georgia, serif; }
.entry-copy, .work-entry-copy { min-width: 0; flex: 1; }
.entry-title, .entry-desc, .work-entry-title, .work-entry-desc, .invite-title, .invite-desc { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.entry-title, .work-entry-title, .invite-title { color: #16191B; font-size: 22rpx; }
.entry-desc, .work-entry-desc, .invite-desc { margin-top: 6rpx; color: #5E6264; font-size: 17rpx; }
.entry-action, .work-entry-action, .invite-arrow { flex: 0 0 auto; color: #5A2530; font-size: 17rpx; }
.work-entry { padding: 22rpx 0; }
.work-entry-icon { background: #F6F2EA; }
.work-entry-icon image { width: 30rpx; height: 30rpx; opacity: .65; }
.dashboard-entry { position: relative; padding: 26rpx 0; }
.dashboard-copy { min-width: 0; flex: 1; }
.dashboard-title { display: block; margin-top: 9rpx; color: #16191B; font: 500 29rpx/1.2 'Songti SC', serif; }
.dashboard-desc { display: block; margin-top: 7rpx; color: #5E6264; font-size: 17rpx; }
.dashboard-entry > image { width: 34rpx; height: 34rpx; opacity: .58; }
.dashboard-arrow { color: #5A2530; font-size: 27rpx; }
.invite-entry { padding: 20rpx 0; }
.invite-mark { color: #A47B42; }
.admin-entry { justify-content: space-between; padding: 22rpx 0; color: #5E6264; font-size: 18rpx; }
.admin-entry text:last-child { color: #5A2530; }
.account-actions { margin-top: 24rpx; border-top: 1rpx solid rgba(22, 25, 27, .09); }
.settings-entry { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; padding: 24rpx 0; border-bottom: 1rpx solid rgba(22, 25, 27, .09); color: #16191B; font-size: 20rpx; }
.settings-entry text:last-child { color: #5E6264; font-size: 17rpx; }
.logout-entry { margin-top: 18rpx; padding: 22rpx; border: 1rpx solid rgba(158, 59, 59, .18); border-radius: 5rpx; color: #9E3B3B; background: #F6F2EA; text-align: center; font-size: 20rpx; }
.account-page .identity-emblem { filter: none; }
.ai-plan-entry { border-radius: 6rpx; }
.account-page .service-promotion { border-radius: 8rpx; }
.completion-title, .entry-title, .work-entry-title, .settings-entry { font-size: 26rpx; }
.page-subtitle, .identity-summary-desc, .completion-desc, .entry-desc, .work-entry-desc, .dashboard-desc { font-size: 22rpx; }
.entry-desc, .work-entry-desc { white-space: normal; line-height: 1.6; }
.ai-plan-entry > view { min-width: 0; flex: 1; }
.ai-plan-entry > text { flex: 0 0 auto; }
.access-card-stats view text:last-child { font-size: 20rpx; }
@media (min-width: 561px) {
  .account-page { padding: 24px 32px 0; }
  .account-page .page-title { font-size: 30px; }
  .identity-summary-title, .dashboard-title { font-size: 20px; }
  .completion-title, .entry-title, .work-entry-title, .settings-entry, .ai-plan-entry { font-size: 15px; }
  .page-subtitle, .identity-summary-desc, .completion-desc, .entry-desc, .work-entry-desc, .dashboard-desc, .settings-entry text:last-child { font-size: 13px; }
  .access-tier { font-size: 26px; }
  .access-copy, .access-card-stats view text:last-child { font-size: 12px; }
  .access-card-stats view text:first-child { font-size: 20px; }
  .promotion-title { font-size: 25px; }
  .promotion-desc { font-size: 15px; }
  .promotion-action { font-size: 14px; }
}
@keyframes spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .state-spinner { animation: none; } }
@media (max-width: 420px) { .page { padding-right: 28rpx; padding-left: 28rpx; }.access-card { padding: 20rpx; }.access-card-main { align-items: flex-start; flex-direction: column; gap: 6rpx; }.access-copy { width: 100%; font-size: 16rpx; text-align: left; }.access-card-stats { margin-top: 18rpx; }.page-title { font-size: 40rpx; } }
</style>
