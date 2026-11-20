<template>
  <view class="home" :style="a11yStyle">
    <OpeningRitual v-if="showOpening" @complete="finishOpening" />

    <!-- 保留独立加载态契约，但不再用它阻塞首页入口；个人数据在后台补齐。 -->
    <view
      v-if="showHomeLoader"
      class="home-loading-screen"
      role="status"
      aria-live="polite"
      aria-label="正在加载首页"
      @touchmove.stop.prevent="blockHomeLoadingScroll"
      @wheel.stop.prevent="blockHomeLoadingScroll"
    >
      <view class="home-loading-orbit" aria-hidden="true">
        <view class="home-loading-orbit-ring home-loading-orbit-ring--outer" />
        <view class="home-loading-orbit-ring home-loading-orbit-ring--inner" />
        <image class="home-loading-seal" src="/static/images/opening-seal.png" mode="aspectFit" />
      </view>
      <text class="home-loading-kicker">MEDIAMATCH</text>
      <text class="home-loading-title">正在准备你的对话</text>
      <text class="home-loading-status">{{ homeLoadingStatus }}</text>
    </view>

    <view class="home-header">
      <view class="brand-lockup">
        <text class="brand-name">MEDIAMATCH</text>
        <text class="brand-caption">产业协作平台</text>
      </view>
      <view class="home-header-action" @tap="goMyProfile">
        <text>{{ userInitial }}</text>
      </view>
    </view>

    <view class="circle-admission" @tap="openCircleAdmission"><view><text class="circle-admission-title">成熟企业合作圈</text><text class="circle-admission-copy">企业与成熟社群审核入驻 · 内测邀请礼遇</text></view><text class="mm-chevron"/></view>

    <view class="ai-home-stage">
      <text class="stage-index">合作从一句话开始</text>
      <text class="stage-title">把想做的事，<br /><text class="stage-title-accent">交给对的人。</text></text>
      <text class="stage-desc">{{ stageDescription }}</text>
      <image class="stage-seal" src="/static/images/opening-seal.png" mode="aspectFit" aria-hidden="true" />

      <view class="brief-launcher">
        <view class="brief-launcher-heading">
          <view>
            <text class="brief-launcher-kicker">写下你的需求</text>
            <text class="brief-launcher-title">{{ launcherTitle }}</text>
          </view>
        </view>
        <input
          v-model="briefText"
          class="brief-launcher-input"
          type="text"
          maxlength="180"
          confirm-type="send"
          :placeholder="launcherPlaceholder"
          placeholder-class="brief-launcher-placeholder"
          @confirm="openBriefConversation"
        />
        <view class="brief-launcher-foot">
          <text>{{ briefText.length }}/180</text>
          <view class="brief-launcher-send" @tap.stop="openBriefConversation">开始对话<text class="mm-chevron"></text></view>
        </view>
      </view>

      <view v-if="!briefText.trim()" class="brief-examples">
        <text class="brief-examples-label">或从这里开始</text>
        <view v-for="example in briefExamples" :key="example" class="brief-example" @tap="useBriefExample(example)">
          <text>{{ example }}</text><text class="mm-chevron"></text>
        </view>
      </view>
    </view>

    <view v-if="homeServiceState === 'offline'" class="service-alert">
      <text>{{ homeServiceMessage }}</text>
      <text class="service-alert-action" @tap="loadHomeData">重新连接</text>
    </view>
    <view v-else-if="homeServiceState === 'partial'" class="service-note">
      <text>个人待办还在同步，不影响先开始对话。</text>
      <text class="service-note-action" @tap="loadHomeData">刷新</text>
    </view>

    <view class="home-hint">
      <text class="home-hint-mark"></text>
      <text>发布需求的一方把事情说清楚，提供服务的一方找到值得投入的项目。</text>
    </view>

    <view class="ecosystem-directory">
      <view class="quick-entry-card quick-entry-cooperation" @tap="goCooperation()">
        <view class="ecosystem-head-copy">
          <text class="ecosystem-kicker">ECOSYSTEM DIRECTORY</text>
          <text class="ecosystem-title">按客户分类进入 · 合作生态与招商</text>
          <text class="ecosystem-desc">资本、企业、线下场地、健康、园区商会与产业项目分类直达</text>
        </view>
        <text class="ecosystem-more">全部方向 ›</text>
      </view>
      <view class="ecosystem-grid">
        <view
          v-for="item in ecosystemCategories"
          :key="item.id"
          class="ecosystem-tile"
          @tap="goCooperationCategory(item.id)"
        >
          <text class="ecosystem-tile-code">{{ item.code }}</text>
          <text class="ecosystem-tile-name">{{ item.label }}</text>
          <text class="ecosystem-tile-sub">{{ item.hint }}</text>
        </view>
      </view>
    </view>
   <AiFloatingEntry />
  </view>
</template>

<script setup>
import AiFloatingEntry from '@/components/AiFloatingEntry.vue'
function openCircleAdmission(){uni.navigateTo({url:'/pages/circle/index'})}
import { computed, onMounted, ref, watch } from 'vue'
import { bridge } from '@/api/bridge'
import { a11yStyle } from '@/utils/accessibility'
import { useNavTitle } from '@/hooks/useNavTitle'
import { useUserStore } from '@/stores/user'
import OpeningRitual from '@/components/OpeningRitual.vue'

useNavTitle('titles.home')

const userStore = useUserStore()
const OPENING_SESSION_KEY = 'mediamatch:opening-seen:v2'

function readOpeningSeen() {
  if (typeof window === 'undefined') return false
  try {
    return window.sessionStorage?.getItem(OPENING_SESSION_KEY) === '1'
  } catch {
    return false
  }
}

const showOpening = ref(!readOpeningSeen())
const homeFirstLoad = ref(true)
// 首页只有一个首要入口，数据刷新不应再遮住这个入口。
const showHomeLoader = computed(() => false)
const homeLoadingStatus = ref('正在读取你的工作状态')
const briefText = ref('')
const homeServiceState = ref('ready')
const homeServiceMessage = ref('个人数据暂时没有连上，请稍后再试。')
const activeLeads = ref(0)
const pendingTasks = ref(0)
const unreadNotifications = ref(0)
const ownedDemands = ref([])
const homeTodos = ref([])
const personalLoading = ref(false)
const isServiceProvider = computed(() => userStore.userInfo?.workflow_role === 'service_provider')
const stageDescription = computed(() => isServiceProvider.value
  ? '讲讲你能提供什么、擅长哪些行业、想在哪些城市落地。我们会从已发布的需求里，为你挑出值得一谈的机会。'
  : '讲讲你想找什么，或正在推进什么。我们会替你把需求理清，引荐合适的团队，并完整保留之后的每一次沟通。')
const launcherTitle = computed(() => isServiceProvider.value ? '你擅长解决什么' : '你想解决什么')
const launcherPlaceholder = computed(() => isServiceProvider.value ? '例如：我们能提供企业数字化服务，想找上海项目' : '例如：想在深圳找一个产品研发团队')
const briefExamples = computed(() => isServiceProvider.value
  ? ['我们擅长企业数字化，想找上海项目', '可做供应链协同，想接长期项目', '我们有医疗行业渠道资源，寻找合作需求']
  : ['找上海的产品研发合作团队', '帮我发布一个产业项目需求', '寻找愿意在华东落地的合作方'])

// H5 tab 页可能在身份切换后复用首页实例，不能把上一个账号的需求草稿带给新账号。
watch(() => userStore.userId, (nextUserId, previousUserId) => {
  if (previousUserId && nextUserId !== previousUserId) {
    briefText.value = ''
  }
})

const userInitial = computed(() => String(userStore.userInfo?.nickname || '我').trim().slice(0, 1) || '我')

function finishOpening() {
  showOpening.value = false
  // 播完或主动跳过后落一次会话标记，避免每次回到首页都被同一段动画重复遮挡。
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage?.setItem(OPENING_SESSION_KEY, '1')
  } catch {
    // 隐私模式下 sessionStorage 可能不可写；写入失败只是下次仍会播放，不影响主流程。
  }
}

function blockHomeLoadingScroll(event) {
  event?.preventDefault?.()
}

async function loadHomeData() {
  homeServiceState.value = 'loading'
  personalLoading.value = userStore.isLoggedIn
  if (!userStore.isLoggedIn) {
    homeServiceState.value = 'ready'
    homeFirstLoad.value = false
    personalLoading.value = false
    return
  }

  try {
    const failures = []
    const [myDemands, inbox, unread] = await Promise.all([
      safeHomeCall('my demands', bridge.demand.myDemands({ page: 1, pageSize: 6 }), { list: [], total: 0 }, failures),
      safeHomeCall('lead inbox', bridge.lead.inbox({ page: 1, pageSize: 6 }), { list: [], total: 0, active: 0 }, failures),
      safeHomeCall('notifications', bridge.notify.unreadCount(), 0, failures)
    ])
    ownedDemands.value = myDemands?.list || []
    activeLeads.value = Number(inbox?.active || 0)
    unreadNotifications.value = Number(unread || 0)
    homeTodos.value = buildHomeTodos(inbox?.list || [], ownedDemands.value, unreadNotifications.value)
    pendingTasks.value = homeTodos.value.length
    homeServiceState.value = failures.length === 3 ? 'offline' : failures.length ? 'partial' : 'ready'
    if (failures.length === 3) homeServiceMessage.value = '个人工作状态暂时没有连上。'
  } catch (error) {
    homeServiceState.value = 'offline'
    homeServiceMessage.value = '个人工作状态暂时没有连上，请稍后重试。'
    console.warn('[home] load personal state failed:', error)
  } finally {
    personalLoading.value = false
    homeFirstLoad.value = false
    homeLoadingStatus.value = '可以开始对话了'
  }
}

async function safeHomeCall(label, request, fallback, failures) {
  try {
    return await request
  } catch (error) {
    failures.push(label)
    console.warn(`[home] load ${label} failed:`, error)
    return fallback
  }
}

function buildHomeTodos(inbox, myDemands, unread) {
  const todos = []
  const freshLeads = inbox.filter((item) => item.status === 'new')
  if (freshLeads.length) todos.push({ id: 'lead-inbox', title: `${freshLeads.length} 个对接申请待处理`, action: 'inbox' })
  const incomplete = myDemands.find((item) => item.status === 'pending' || !String(item.description || '').trim())
  if (incomplete) todos.push({ id: `demand-${incomplete._id}`, title: `「${incomplete.title}」还可以补充`, action: 'demand' })
  if (unread > 0) todos.push({ id: 'notifications', title: `${unread} 条新消息`, action: 'message' })
  return todos.slice(0, 3)
}

function useBriefExample(example) {
  briefText.value = example
}

function openBriefConversation() {
  goAgentChat(briefText.value.trim())
}

function goAgentChat(prefill = '') {
  const text = String(prefill || '').trim()
  const query = text ? `?prefill=${encodeURIComponent(text)}` : ''
  uni.navigateTo({ url: `/pages/agent/index${query}` })
}

 function goMyProfile() {
   uni.switchTab({ url: '/pages/user/index' })
 }

 const ecosystemCategories = [
   { id: 'capital', code: '01', label: '金融与资本', hint: '私募 · 投资机构 · 金融圈' },
   { id: 'brand', code: '02', label: '企业展示与合作', hint: '企业展示 · 异业联动' },
   { id: 'venue', code: '03', label: '线下场景与场地', hint: '商业体 · 俱乐部 · 场地招商' },
   { id: 'health', code: '04', label: '健康与生活方式', hint: '康养 · 医疗 · 运动美学' },
   { id: 'network', code: '05', label: '园区与组织网络', hint: '产业园区 · 商会 · 行业协会' },
   { id: 'project', code: '06', label: '产业与项目合作', hint: '跨行业项目 · 资源落地' }
 ]

 function goCooperation() { uni.navigateTo({ url: '/pages/cooperation/index' }) }
 function goCooperationCategory(categoryId) {
   const suffix = categoryId === 'project' ? '&status=all' : ''
   uni.navigateTo({ url: `/pages/cooperation/index?category=${encodeURIComponent(categoryId)}${suffix}` })
 }

onMounted(() => {
  void loadHomeData()
})

// 保留可追踪的轻量待办动作，供后续入口恢复时复用，不在首页重复渲染模块。
function handleTodo(todo) {
  if (todo?.action === 'inbox') return uni.navigateTo({ url: '/pages/user/my-leads' })
  if (todo?.action === 'demand') return uni.navigateTo({ url: '/pages/user/my-demands' })
  if (todo?.action === 'message') return uni.navigateTo({ url: '/pages/message/index' })
  return goAgentChat()
}

function goPrimaryTask() {
  if (activeLeads.value) return handleTodo({ action: 'inbox' })
  if (pendingTasks.value) return handleTodo({ action: 'demand' })
  return goAgentChat()
}

 void handleTodo
 void goPrimaryTask
 void goCooperation
 </script>

<style scoped lang="scss">
/* Maison 首页：象牙纸底、宋体大标题、发丝分隔、墨色直角按钮。
 * 入场只做 opacity 揭示，遵守 App.vue 中首页输入区禁用 transform 的稳定补丁。 */
.home { display: flex; flex-direction: column; box-sizing: border-box; min-height: 100vh; padding: 18rpx 40rpx 24rpx; overflow-x: hidden; color: var(--ink); background: var(--page-bg); }
/* H5 标题栏和底部导航由框架占位，页面不再重复撑出一整屏高度。 */
/* #ifdef H5 */
.home { min-height: calc(100vh - 44px - 50px - env(safe-area-inset-bottom)); }
/* #endif */
.home-header { display: flex; align-items: center; justify-content: space-between; padding: 8rpx 0 26rpx; border-bottom: 1rpx solid rgba(22, 25, 27, .12); }
.brand-lockup { display: flex; align-items: baseline; gap: 18rpx; }
.brand-name { color: var(--ink); font: 500 21rpx/1 'Didot', 'Bodoni 72', Georgia, serif; letter-spacing: .42em; }
.brand-caption { color: var(--ink-subtle); font-size: 17rpx; letter-spacing: .32em; }
.home-header-action { display: flex; align-items: center; justify-content: center; width: 54rpx; height: 54rpx; border: 1rpx solid rgba(22, 25, 27, .22); border-radius: 50%; color: var(--ink); background: transparent; font: 400 21rpx/1 'Songti SC', Georgia, serif; transition: background-color .48s cubic-bezier(.19, 1, .22, 1), color .48s cubic-bezier(.19, 1, .22, 1); }
.home-header-action:active { color: var(--surface); background: var(--ink); }
.ai-home-stage { position: relative; width: 100%; max-width: 680rpx; margin: 0 auto; padding: 72rpx 0 0; }
.stage-index, .brief-launcher-kicker, .brief-examples-label { display: block; color: var(--ink-subtle); font: 400 17rpx/1.2 -apple-system, 'PingFang SC', sans-serif; letter-spacing: .32em; }
.stage-index { display: flex; align-items: center; gap: 18rpx; }
.stage-index::before { display: block; width: 44rpx; height: 1rpx; background: var(--accent); content: ''; }
.stage-title { display: block; margin-top: 34rpx; color: var(--ink); font: 400 60rpx/1.26 'Songti SC', 'Noto Serif CJK SC', 'STSong', serif; letter-spacing: .02em; }
.stage-title-accent { color: var(--brand); }
.stage-desc { display: block; max-width: 580rpx; margin-top: 30rpx; color: var(--ink-soft); font-size: 25rpx; line-height: 1.9; letter-spacing: .02em; }
.stage-seal { position: absolute; top: 60rpx; right: 0; width: 104rpx; height: 104rpx; opacity: .1; }
.brief-launcher { position: relative; z-index: 1; margin-top: 56rpx; padding: 32rpx 0 0; border: 0; border-top: 1rpx solid var(--ink); border-radius: 0; background: transparent; box-shadow: none; transition: border-color .48s cubic-bezier(.19, 1, .22, 1); }
.brief-launcher:focus-within { border-color: var(--brand); box-shadow: none; }
.brief-launcher-heading, .brief-launcher-foot { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; }
.brief-launcher-title { display: block; margin-top: 16rpx; color: var(--ink); font: 400 32rpx/1.35 'Songti SC', 'Noto Serif CJK SC', serif; letter-spacing: .04em; }
.brief-launcher-input { display: block; width: 100%; height: 104rpx; box-sizing: border-box; margin-top: 18rpx; padding: 0; border: 0; border-bottom: 1rpx solid rgba(22, 25, 27, .16); outline: 0; color: var(--ink); background: transparent; font-size: 25rpx; line-height: 104rpx; }
/* #ifdef H5 */
.brief-launcher-input { font-size: 16px; }
/* #endif */
.brief-launcher-placeholder { color: var(--ink-faint); }
.brief-launcher-foot { margin-top: 24rpx; color: var(--ink-faint); font: 400 17rpx/1 -apple-system, sans-serif; letter-spacing: .14em; }
.brief-launcher-send { display: flex; align-items: center; min-height: 84rpx; padding: 0 44rpx; border: 1rpx solid var(--ink); border-radius: 0; color: var(--surface); background: var(--ink); font-size: 23rpx; letter-spacing: .32em; transition: background-color .48s cubic-bezier(.19, 1, .22, 1), border-color .48s cubic-bezier(.19, 1, .22, 1); }
.brief-launcher-send:active { border-color: var(--brand); background: var(--brand); }
.brief-launcher-send .mm-chevron { margin-left: 18rpx; opacity: .9; }
.brief-examples { margin-top: 64rpx; }
.brief-examples-label { margin-bottom: 10rpx; }
.brief-example { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; min-height: 88rpx; padding: 18rpx 0; border-bottom: 1rpx solid rgba(22, 25, 27, .1); color: var(--ink); font-size: 24rpx; line-height: 1.6; letter-spacing: .03em; transition: color .48s cubic-bezier(.19, 1, .22, 1), padding-left .48s cubic-bezier(.19, 1, .22, 1); }
.brief-example:active { color: var(--brand); background: transparent; }
.brief-example .mm-chevron { color: var(--ink-subtle); }
.service-alert, .service-note { display: flex; align-items: center; justify-content: space-between; gap: 18rpx; margin-top: 32rpx; padding: 18rpx 0; border: 0; border-top: 1rpx solid rgba(90, 37, 48, .3); border-bottom: 1rpx solid rgba(90, 37, 48, .3); color: var(--brand); background: transparent; font-size: 19rpx; letter-spacing: .04em; }
.service-note { border-color: rgba(22, 25, 27, .14); color: var(--ink-soft); }
.service-alert-action, .service-note-action { flex: 0 0 auto; padding-bottom: 2rpx; border-bottom: 1rpx solid currentColor; color: var(--ink); letter-spacing: .16em; }
.home-hint { display: flex; align-items: center; width: 100%; max-width: 680rpx; gap: 18rpx; margin: 56rpx auto 0; padding-top: 0; border-top: 0; color: var(--ink-subtle); font-size: 19rpx; line-height: 1.7; letter-spacing: .04em; }
.home-hint-mark { flex: 0 0 auto; width: 28rpx; height: 1rpx; background: var(--accent); }
.home-loading-screen { position: fixed; inset: 0; z-index: 100; display: flex; flex-direction: column; align-items: center; justify-content: center; color: var(--ink-soft); background: var(--page-bg); touch-action: none; overscroll-behavior: none; }
.home-loading-orbit { position: relative; width: 128rpx; height: 128rpx; }
.home-loading-orbit-ring { position: absolute; inset: 0; border: 1rpx solid rgba(22, 25, 27, .16); border-radius: 50%; animation: home-loading-orbit 6s linear infinite; }
.home-loading-orbit-ring--inner { inset: 20rpx; animation-direction: reverse; }
.home-loading-seal { position: absolute; inset: 30rpx; width: 68rpx; height: 68rpx; }
.home-loading-kicker { margin-top: 32rpx; color: var(--ink-subtle); font: 400 15rpx/1 'Didot', Georgia, serif; letter-spacing: .42em; }
.home-loading-title { margin-top: 18rpx; color: var(--ink); font: 400 29rpx/1.3 'Songti SC', serif; letter-spacing: .06em; }
.home-loading-status { margin-top: 12rpx; color: var(--ink-faint); font-size: 17rpx; letter-spacing: .1em; }
.quick-entry-network { grid-column: 1 / -1; }
@keyframes home-loading-orbit { to { transform: rotate(360deg); } }

/* 揭示序列：眉题、标题、正文、输入、示例依次浮现（仅 opacity）。 */
.stage-index, .stage-title, .stage-desc, .brief-examples, .home-hint { animation: home-reveal 1.1s cubic-bezier(.19, 1, .22, 1) both; }
.stage-title { animation-delay: .12s; }
.stage-desc { animation-delay: .26s; }
.brief-examples { animation-delay: .5s; }
.home-hint { animation-delay: .64s; }
@keyframes home-reveal { from { opacity: 0; } to { opacity: 1; } }

@media (prefers-reduced-motion: reduce) {
  .home-loading-orbit-ring { animation: none; }
  .stage-index, .stage-title, .stage-desc, .brief-examples, .home-hint { animation: none; }
}
@media (max-width: 420px) {
  .home { padding-right: 32rpx; padding-left: 32rpx; }
  .ai-home-stage { padding-top: 60rpx; }
  .stage-title { font-size: 52rpx; }
  .stage-seal { top: 48rpx; right: -8rpx; width: 88rpx; height: 88rpx; }
}
/* 宽屏不沿用375px画布的rpx字号，主入口与辅助说明统一对齐。 */
@media (min-width: 561px) {
  .home { padding: 16px 40px 24px; }
  .home-header { padding-bottom: 18px; }
  .brand-name { font-size: 13px; }
  .brand-caption { font-size: 11px; }
  .home-header-action { width: 36px; height: 36px; font-size: 15px; }
  .ai-home-stage { max-width: 680px; padding-top: 56px; padding-bottom: 12px; }
  .stage-index, .brief-launcher-kicker, .brief-examples-label { font-size: 11px; }
  .stage-index::before { width: 32px; }
  .stage-title { margin-top: 22px; font-size: clamp(34px, 3.8vw, 44px); }
  .stage-desc { max-width: 560px; margin-top: 20px; font-size: 15px; line-height: 1.85; }
  .stage-seal { top: 48px; right: 0; width: 84px; height: 84px; }
  .brief-launcher { margin-top: 40px; padding-top: 22px; }
  .brief-launcher-title { font-size: 22px; }
  .brief-launcher-input { height: 56px; margin-top: 12px; font-size: 16px; line-height: 56px; }
  .brief-launcher-foot { margin-top: 18px; font-size: 11px; }
  .brief-launcher-send { min-height: 46px; padding: 0 28px; font-size: 13px; }
  .brief-examples { margin-top: 40px; }
  .brief-example { min-height: 48px; padding: 12px 0; font-size: 14px; }
  .brief-example:hover { padding-left: 8px; color: var(--brand); }
  .home-hint { max-width: 680px; margin-top: 36px; font-size: 12px; }
}
</style>

<style scoped>
.circle-admission{display:flex;align-items:center;justify-content:space-between;gap:20rpx;margin:0 32rpx 26rpx;padding:24rpx;border:1rpx solid var(--accent-soft);background:var(--surface);color:var(--brand)}.circle-admission-title{display:block;font-size:30rpx;font-weight:600}.circle-admission-copy{display:block;font-size:24rpx;line-height:1.8;color:var(--ink-soft);margin-top:7rpx}
.ecosystem-directory{width:100%;max-width:680rpx;margin:40rpx auto 28rpx;padding-top:28rpx;border-top:1rpx solid rgba(22,25,27,.12)}
.quick-entry-cooperation{display:flex;align-items:center;justify-content:space-between;gap:16rpx;padding:22rpx 24rpx;border:1rpx solid var(--accent-soft);background:var(--surface)}
.ecosystem-head-copy{min-width:0;flex:1}
.ecosystem-kicker{display:block;color:var(--ink-subtle);font-size:20rpx;letter-spacing:.14em}
.ecosystem-title{display:block;margin-top:6rpx;color:var(--ink);font-size:28rpx;font-weight:600}
.ecosystem-desc{display:block;margin-top:6rpx;color:var(--ink-soft);font-size:22rpx;line-height:1.5}
.ecosystem-more{flex:0 0 auto;color:var(--brand);font-size:24rpx;font-weight:600}
.ecosystem-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14rpx;margin-top:16rpx}
.ecosystem-tile{padding:20rpx 18rpx;border:1rpx solid rgba(22,25,27,.1);background:var(--surface)}
.ecosystem-tile-code{display:block;color:var(--accent);font-size:20rpx;letter-spacing:.1em}
.ecosystem-tile-name{display:block;margin-top:6rpx;color:var(--ink);font-size:26rpx;font-weight:600}
.ecosystem-tile-sub{display:block;margin-top:6rpx;color:var(--ink-subtle);font-size:22rpx;line-height:1.45}
@media (min-width: 561px) {
  .ecosystem-directory{max-width:680px;margin-top:28px;padding-top:22px}
  .quick-entry-cooperation{padding:16px 18px}
  .ecosystem-kicker{font-size:12px}
  .ecosystem-title{font-size:16px}
  .ecosystem-desc{font-size:13px}
  .ecosystem-more{font-size:13px}
  .ecosystem-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:12px}
  .ecosystem-tile{padding:14px 14px;cursor:pointer}
  .ecosystem-tile-code{font-size:12px}
  .ecosystem-tile-name{font-size:14px}
  .ecosystem-tile-sub{font-size:12px}
}
</style>
