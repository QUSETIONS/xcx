<template>
  <view class="page network-page directory-v2" :style="a11yStyle">
    <view v-if="!userStore.isLoggedIn" class="guest-access">
      <text class="guest-kicker">人脉与社群</text><text class="guest-title">先认识彼此，再开始合作</text>
      <text class="guest-copy">登录后按行业、城市和合作方向查找伙伴。成员资料与交流内容仅向获授权的账号开放。</text>
      <button class="guest-primary" @tap="goLogin">登录 / 注册</button>
      <button class="guest-secondary" @tap="browseDemands">先浏览公开需求</button>
      <text class="guest-note">未登录时不读取人脉名单，也不展示个人统计。</text>
    </view>
    <template v-else>
    <view class="topbar">
      <view>
        <text class="eyebrow">RELATIONSHIP DIRECTORY</text>
        <text class="page-title">人脉名录</text>
      </view>
      <view class="topbar-actions">
        <view class="top-action" @tap="goCreate"><image src="/static/icons/plus.svg" mode="aspectFit" /><text>建社群</text></view>
        <view class="top-action" @tap="goFriends"><image src="/static/icons/users.svg" mode="aspectFit" /><text>通讯录</text></view>
        <view class="top-action" @tap="goMessage"><image src="/static/icons/chat.svg" mode="aspectFit" /><text>消息</text></view>
      </view>
    </view>

    <!-- #ifndef MP-WEIXIN -->
    <scroll-view class="network-scroll" scroll-y>
    <!-- #endif -->
      <view class="network-content">
    <view class="directory-desk">
      <view class="directory-switch">
        <button :class="{ selected: activeTab === 'people' }" :aria-pressed="activeTab === 'people'" @tap="switchTab('people')">找人</button>
        <button :class="{ selected: activeTab === 'groups' }" :aria-pressed="activeTab === 'groups'" @tap="switchTab('groups')">找社群</button>
      </view>
      <view class="directory-search">
        <image src="/static/icons/search.svg" mode="aspectFit" />
        <input v-model="keyword" class="directory-input" confirm-type="search" :placeholder="activeTab === 'people' ? '搜索姓名或企业' : '搜索社群或分会'" placeholder-class="directory-placeholder" @confirm="reload" />
        <button v-if="keyword" class="directory-erase" aria-label="清除搜索词" @tap="clearKeyword">×</button>
        <button class="directory-submit" @tap="reload">搜索</button>
      </view>
      <view v-if="activeTab === 'people'" class="directory-filters">
        <picker class="directory-filter" :range="peopleCities" :value="peopleCityIndex" @change="setPeopleCity"><view class="directory-filter-value" :class="{ chosen: peopleCityIndex > 0 }"><text>{{ peopleCities[peopleCityIndex] }}</text><text class="mm-caret"></text></view></picker>
        <picker class="directory-filter" :range="directoryIndustries" range-key="name" :value="peopleIndustryIndex" @change="setPeopleIndustry"><view class="directory-filter-value" :class="{ chosen: peopleIndustryIndex > 0 }"><text>{{ directoryIndustries[peopleIndustryIndex].name }}</text><text class="mm-caret"></text></view></picker>
        <picker class="directory-filter" :range="identityFilters" range-key="label" :value="peopleIdentityIndex" @change="setPeopleIdentity"><view class="directory-filter-value" :class="{ chosen: peopleIdentityIndex > 0 }"><text>{{ identityFilters[peopleIdentityIndex].label }}</text><text class="mm-caret"></text></view></picker>
      </view>
    </view>

    <view v-if="activeTab === 'people'" class="content-section">
      <view class="directory-results">
        <view class="directory-results-caption"><text>合作伙伴</text><button v-if="hasPeopleFilters" @tap="clearSearch">重置筛选</button></view>
        <view class="directory-results-links"><button class="directory-assistant" @tap="openDirectoryAssistant">AI 助手</button><button class="directory-follow" @tap="goFollow">我的关注<text class="mm-chevron"></text></button></view>
      </view>

      <view v-if="loading && !people.length" class="state-card"><view class="loading-dot" /><text>正在加载名单…</text></view>
      <view v-else-if="networkError" class="state-card"><text>{{ networkError }}</text><button @tap="reload">重新加载</button></view>
      <view v-else-if="!loading && !people.length" class="state-card"><image src="/static/icons/users.svg" mode="aspectFit" /><text>暂时没有找到匹配的人</text><text class="state-action" @tap="clearSearch">清除筛选</text></view>
      <view v-if="loading && people.length" class="inline-refresh" aria-live="polite"><view class="loading-dot small" /><text>正在更新名单…</text></view>
      <text v-if="people.some(isShowcaseProfile)" class="showcase-notice">带“示例资料”标识的档案仅供演示，非真实用户。</text>
      <view v-if="people.length" class="people-list">
        <view class="person-card card-press" v-for="person in people" :key="person.id" @tap="goProfile(person.id)">
          <view class="person-avatar"><image v-if="person.avatar" class="person-avatar-image" :src="person.avatar" mode="aspectFill" /><image v-else class="person-avatar-placeholder" src="/static/icons/user.svg" mode="aspectFit" /></view>
          <view class="person-main">
            <view class="person-name-line"><text class="person-name">{{ person.nickname }}</text><text v-if="isShowcaseProfile(person)" class="showcase-label">示例资料</text><text v-else-if="person.kind === 'provider'" class="verified-label">已认证</text></view>
            <text class="person-company">{{ [person.company, person.title, person.city].filter(Boolean).join(' · ') || '平台成员' }}</text>
            <view v-if="person.identity_label || Number(person.followers) > 0" class="reference-meta">
              <text v-if="person.identity_label" class="identity-tag">{{ person.identity_label }}</text>
              <text v-if="Number(person.followers) > 0" class="person-followers">{{ formatCount(person.followers) }} 位关注</text>
            </view>
          </view>
          <text class="card-arrow mm-chevron" aria-hidden="true"></text>
        </view>
      </view>
      <view v-if="peopleHasMore" class="people-load-more" :class="{ disabled: peopleLoadingMore }" @tap="loadMorePeople">
        <text>{{ peopleLoadingMore ? '正在加载…' : '加载更多成员' }}</text><text class="load-more-arrow mm-chevron"></text>
      </view>
      <text v-else-if="people.length" class="people-list-end">已经看到全部成员</text>
    </view>

    <view v-else class="content-section">
      <view class="founder-entry"><view><text class="founder-title">我是群主 / 地方负责人</text><text class="founder-desc">已有成熟社群？先为你的组织建档，再邀请成员。</text></view><button @tap="goCreate">创建我的社群 ›</button></view>
      <view class="section-heading">
        <view><text class="section-eyebrow">INDUSTRY CHAPTERS</text><text class="section-title">选择已核验社群，申请加入</text></view>
        <text class="section-link" @tap="goJoinedGroups">已加入 {{ stats.joined_groups ?? 0 }} 个</text>
      </view>
      <scroll-view class="industry-scroll" scroll-x show-scrollbar="false">
        <view class="industry-row">
          <view v-for="item in industryFilters" :key="item.value" class="industry-chip" :class="{ active: industryFilter === item.value }" @tap="setIndustryFilter(item.value)">
            <text class="industry-code">{{ item.code }}</text><text>{{ item.label }}</text>
          </view>
        </view>
      </scroll-view>
      <text class="section-link">合作诉求与行业分开选择；关注不等于认证或入群。</text>
      <scroll-view class="chip-scroll" scroll-x show-scrollbar="false"><view class="chip-row"><text class="chip" :class="{active:cooperationFilter==='all'}" @tap="setCooperation('all')">全部合作诉求</text><text v-for="item in INTENTS" :key="item.id" class="chip" :class="{active:cooperationFilter===item.id}" @tap="setCooperation(item.id)">{{item.label}}</text></view></scroll-view>
      <scroll-view class="chip-scroll" scroll-x show-scrollbar="false"><view class="chip-row"><text class="chip" @tap="setCity('all')">全部城市</text><text v-for="city in directoryCities" :key="city" class="chip" :class="{active:cityFilter===city}" @tap="setCity(city)">{{city}}</text></view></scroll-view>
      <scroll-view class="chip-scroll" scroll-x show-scrollbar="false">
        <view class="chip-row">
          <text class="chip" :class="{ active: groupFilter === 'all' }" @tap="setGroupFilter('all')">全部</text>
          <text class="chip" :class="{ active: joinedOnly }" @tap="setJoinedFilter">已加入</text>
          <text class="chip" :class="{ active: groupFilter === 'circle' }" @tap="setGroupFilter('circle')">人脉圈</text>
          <text class="chip" :class="{ active: groupFilter === 'community' }" @tap="setGroupFilter('community')">社群</text>
          <text class="chip" :class="{ active: groupFilter === 'branch' }" @tap="setGroupFilter('branch')">分会</text>
          <view class="chip chip-outline chip-sort" @tap="setActiveSort"><text>{{ sortActive ? '活跃优先' : '综合排序' }}</text><text class="mm-caret"></text></view>
        </view>
      </scroll-view>

      <view v-if="loading && !groups.length" class="state-card"><view class="loading-dot" /><text>正在加载社群…</text></view>
      <view v-else-if="networkError" class="state-card"><text>{{ networkError }}</text><button @tap="reload">重新加载</button></view>
      <view v-else-if="!loading && !groups.length" class="state-card"><image src="/static/icons/users.svg" mode="aspectFit" /><text>{{availability==='inviting'?selectedIndustryName+'社群正在邀请入驻':'当前条件下暂无可展示的已核验社群'}}</text><text v-if="availability==='inviting'">你是已有成熟社群的群主或地方负责人吗？可先提交组织资料建档。</text><button @tap="goCreate">创建我的社群</button><text class="state-action" @tap="clearSearch">清除全部筛选</text></view>
      <view v-if="loading && groups.length" class="inline-refresh" aria-live="polite"><view class="loading-dot small" /><text>正在更新社群…</text></view>
      <view v-if="groups.length" class="group-grid">
        <view class="group-card card-press" v-for="(group, index) in groups" :key="group._id || group.id" @tap="goGroup(group._id || group.id)">
          <view class="group-cover" :style="groupCoverStyle(group, index)">
            <view class="cover-top"><text>{{ groupTypeLabel(group.group_type || group.type) }}</text><text class="cover-index">0{{ index + 1 }}</text></view>
            <image class="cover-icon" src="/static/icons/users.svg" mode="aspectFit" />
            <text class="cover-short">{{ groupShortName(group) }}</text>
            <view class="cover-activity"><view class="activity-pulse" /><text>{{ formatCount(group.active_member_count ?? group.member_count ?? group.memberCount) }} 位成员</text></view>
          </view>
          <view class="group-body">
            <view class="group-title-line"><text class="group-name">{{ group.name }}</text><text v-if="group.joined" class="joined-badge">已加入</text></view>
            <text class="group-desc">{{ group.description }}</text>
            <view class="group-meta"><view class="meta-item"><image src="/static/icons/users.svg" mode="aspectFit" /><text>{{ formatCount(group.active_member_count ?? group.member_count ?? group.memberCount) }} 人</text></view><text class="meta-dot">·</text><text>{{ group.branch_count ?? group.branchCount ?? 0 }} 个分会</text><text class="meta-dot">·</text><text>{{ formatCount(group.activity_count ?? group.activityCount ?? 0) }} 动态</text></view>
            <view class="group-action" :class="{ joined: group.joined, pending: joiningId === (group._id || group.id) || group.join_pending }" @tap.stop="joinOrOpen(group)"><text>{{ joiningId === (group._id || group.id) ? '加入中…' : (group.join_pending ? '申请中' : (group.joined ? '进入社群' : '申请加入')) }}</text><text class="mm-chevron"></text></view>
          </view>
        </view>
      </view>

      <view class="interaction-note">
        <view class="note-icon"><image src="/static/icons/chat.svg" mode="aspectFit" /></view>
        <view class="note-copy"><text class="note-title">社群先核验，成员再申请</text><text class="note-desc">申请通过后可交流合作；群主建档与成员加入分别办理</text></view>
        <text class="note-arrow mm-chevron"></text>
      </view>
    </view>

    <view style="height: 48rpx;" />
      </view>
    <!-- #ifndef MP-WEIXIN -->
    </scroll-view>
    <!-- #endif -->
    </template>
  <AiFloatingEntry v-if="activeTab === 'groups'" compact-by-default />
  </view>
</template>

<script setup>
import { INTENTS, INDUSTRIES, industryLabel } from '@/config/community-taxonomy.mjs'
import AiFloatingEntry from '@/components/AiFloatingEntry.vue'
import { computed, ref } from 'vue'
import { onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { bridge } from '@/api/bridge'
import { a11yStyle } from '@/utils/accessibility'
import { useNavTitle } from '@/hooks/useNavTitle'
import { toastError } from '@/utils/feedback'
import { useUserStore } from '@/stores/user'
import { requirePageLogin } from '@/utils/require-login'
import { displayProfile, isShowcaseProfile } from '@/utils/showcase-profile'
import { DEMAND_CATEGORIES, REGIONS } from '@/config/constants'
useNavTitle('titles.network')

const activeTab = ref('people')
const groupFilter = ref('all')
const industryFilter = ref('all')
const cooperationFilter = ref('all')
const availability = ref('unknown')
const selectedIndustryName = computed(() => industryFilter.value === 'all' ? '' : industryLabel(industryFilter.value))
const cityFilter = ref('all')
const identityFilter = ref('all')
const keyword = ref('')
const directoryCities = REGIONS.filter(city => city !== '全国')
const directoryIndustries = [{ id: '', name: '全部行业' }, ...DEMAND_CATEGORIES.slice(10), ...DEMAND_CATEGORIES.slice(0, 10)]
const peopleIndustryIndex = ref(0)
function setPeopleIndustry(e) { peopleIndustryIndex.value = Number(e.detail.value); scheduleReload({ immediate: true }) }
const sortActive = ref(false)
const joinedOnly = ref(false)
const joiningId = ref('')
const loading = ref(false)
const peoplePage = ref(1)
const peopleHasMore = ref(false)
const peopleLoadingMore = ref(false)
const people = ref([])
const groups = ref([])
const stats = ref({ following: 0, joined_groups: 0, branches: 0 })
let reloadSequence = 0
let reloadTimer = null
let reloadInFlight = false
let reloadPending = false
let lastShownAt = 0
let lastOverviewAt = 0
const userStore = useUserStore()

const coverPalettes = [
  '#5E6264',
  '#9E3B3B',
  '#526153',
  '#A47B42',
  '#526153'
]
const industryFilters = [{value:'all',code:'00',label:'全部行业'},...INDUSTRIES.map((item,index)=>({value:item.id,code:String(index+1).padStart(2,'0'),label:item.label}))]
const identityFilters = [
  { value: 'all', label: '全部身份' },
  { value: 'demand_owner', label: '甲方·需求方' },
  { value: 'service_provider', label: '乙方·服务方' },
  { value: 'capital', label: '资金方' },
  { value: 'project', label: '项目方' }
]

const peopleCities = ['全部城市', ...directoryCities]
const peopleCityIndex = computed(() => Math.max(0, directoryCities.indexOf(cityFilter.value) + 1))
const peopleIdentityIndex = computed(() => Math.max(0, identityFilters.findIndex(item => item.value === identityFilter.value)))
const hasPeopleFilters = computed(() => Boolean(keyword.value || peopleCityIndex.value || peopleIndustryIndex.value || peopleIdentityIndex.value))
function setPeopleCity(e) { setCity(directoryCities[Number(e.detail.value) - 1] || 'all') }
function setPeopleIdentity(e) { setIdentity(identityFilters[Number(e.detail.value)]?.value || 'all') }
function clearKeyword() { keyword.value = ''; scheduleReload({ immediate: true }) }
const networkError = ref('')
const currentPeopleParams = computed(() => ({
  category_id: directoryIndustries[peopleIndustryIndex.value].id,
  keyword: keyword.value,
  city: cityFilter.value === 'all' ? '' : cityFilter.value,
  identity: identityFilter.value === 'all' ? '' : identityFilter.value,
  page: peoplePage.value,
  pageSize: 24
}))

async function reload() {
  if (reloadTimer) clearTimeout(reloadTimer)
  reloadTimer = null
  if (reloadInFlight) {
    reloadPending = true
    return
  }
  reloadInFlight = true
  if (!userStore.isLoggedIn) {
    people.value = []; groups.value = []; loading.value = false
    reloadInFlight = false
    return
  }
  if (!(await requirePageLogin(userStore, '登录后才能查看人脉圈'))) {
    reloadInFlight = false
    return
  }
  const requestId = ++reloadSequence
  const requestedTab = activeTab.value
  loading.value = true
  networkError.value = ''
  peoplePage.value = 1
  peopleHasMore.value = false
  try {
    const overviewRequest = Date.now() - lastOverviewAt > 30000
      ? Promise.resolve().then(() => bridge.network.overview()).catch(() => null)
      : Promise.resolve({ stats: stats.value })
    const peopleRequest = requestedTab === 'people'
      ? bridge.network.people(currentPeopleParams.value)
      : Promise.resolve(null)
    const groupsRequest = requestedTab === 'groups'
      ? bridge.network.groups({ keyword: keyword.value, type: groupFilter.value, industry: industryFilter.value === 'all' ? '' : industryFilter.value, cooperation_ids: cooperationFilter.value === 'all' ? '' : cooperationFilter.value, city:cityFilter.value === 'all' ? '' : cityFilter.value, verified_only: joinedOnly.value ? 0 : 1, joined: joinedOnly.value ? 1 : '', sort: sortActive.value ? 'active' : 'default' })
      : Promise.resolve(null)
    void overviewRequest.then(overview => {
      if (requestId !== reloadSequence || !userStore.isLoggedIn || !overview?.stats) return
      stats.value = overview.stats
      lastOverviewAt = Date.now()
    })
    const [peopleResult, groupsResult] = await Promise.all([peopleRequest, groupsRequest])
    if (requestId !== reloadSequence) return
    if (requestedTab === 'people') {
      people.value = Array.isArray(peopleResult?.list) ? peopleResult.list.map(displayProfile) : []
      peopleHasMore.value = Boolean(peopleResult?.has_more ?? peopleResult?.hasMore)
    } else {
      groups.value = Array.isArray(groupsResult?.list) ? groupsResult.list : []; availability.value = groupsResult?.availability || 'unknown'
    }
  } catch (error) {
    if (requestId !== reloadSequence) return
    networkError.value = error?.message || '人脉暂时加载失败'
    console.warn('[network] load failed:', error)
    toastError('人脉圈加载失败，请稍后重试')
  } finally {
    if (requestId === reloadSequence) loading.value = false
    reloadInFlight = false
    if (reloadPending) {
      reloadPending = false
      scheduleReload({ immediate: true })
    }
  }
}

function scheduleReload({ immediate = false } = {}) {
  if (reloadTimer) clearTimeout(reloadTimer)
  reloadTimer = null
  if (immediate) {
    void reload()
    return
  }
  reloadTimer = setTimeout(() => {
    reloadTimer = null
    void reload()
  }, 160)
}

async function loadMorePeople() {
  if (loading.value || peopleLoadingMore.value || !peopleHasMore.value) return
  const nextPage = peoplePage.value + 1
  const requestId = reloadSequence
  const params = { ...currentPeopleParams.value, page: nextPage }
  peopleLoadingMore.value = true
  try {
    const result = await bridge.network.people(params)
    if (activeTab.value !== 'people' || requestId !== reloadSequence ||
        JSON.stringify(params) !== JSON.stringify({ ...currentPeopleParams.value, page: nextPage })) return
    const nextList = Array.isArray(result?.list) ? result.list : []
    const existingIds = new Set(people.value.map((item) => String(item?.id || '')).filter(Boolean))
    const uniqueNextList = nextList.filter((item) => {
      const id = String(item?.id || '')
      if (!id || existingIds.has(id)) return false
      existingIds.add(id)
      return true
    })
    people.value = [...people.value, ...uniqueNextList.map(displayProfile)]
    peoplePage.value = nextPage
    peopleHasMore.value = Boolean(result?.has_more ?? result?.hasMore)
  } catch (error) {
    console.warn('[network] load more people failed:', error)
    toastError('更多成员暂时没加载出来，请再试一次')
  } finally {
    peopleLoadingMore.value = false
  }
}

function switchTab(tab) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  scheduleReload({ immediate: true })
}
function setCity(city) { cityFilter.value = city; scheduleReload() }
function setIdentity(identity) { identityFilter.value = identity; scheduleReload() }
function setGroupFilter(type) { groupFilter.value = type; joinedOnly.value = false; activeTab.value = 'groups'; scheduleReload() }
function setCooperation(value) { cooperationFilter.value=value; activeTab.value='groups'; scheduleReload() }
function setIndustryFilter(industry) { industryFilter.value = industry; joinedOnly.value = false; activeTab.value = 'groups'; scheduleReload() }
function setJoinedFilter() { joinedOnly.value = !joinedOnly.value; groupFilter.value = 'all'; activeTab.value = 'groups'; scheduleReload() }
function setActiveSort() { sortActive.value = !sortActive.value; scheduleReload() }
function clearSearch() { industryFilter.value = 'all'; cooperationFilter.value = 'all'; sortActive.value=false; peoplePage.value=1; keyword.value = ''; cityFilter.value = 'all'; identityFilter.value = 'all'; peopleIndustryIndex.value = 0; groupFilter.value = 'all'; joinedOnly.value = false; scheduleReload() }
function formatCount(value) {
  const normalized = typeof value === 'string' ? value.replace(/[，,\s]/g, '') : value
  const count = Number(normalized)
  if (!Number.isFinite(count) || count <= 0) return '0'
  const compact = (number, unit) => `${number.toFixed(1).replace(/\.0$/, '')}${unit}`
  if (count >= 10000) return compact(count / 10000, '万')
  if (count >= 1000) return compact(count / 1000, '千')
  return String(Math.floor(count))
}
function groupTypeLabel(type) { return ({ circle: '人脉圈', community: '社群', branch: '分会' })[type] || '社群' }
function groupShortName(group) {
  const shortName = String(group?.short_name || '').trim()
  return ({
    'FOUNDER CIRCLE': '创始人圈',
    'CONTROLLER BRANCH': '实控人分会',
    'GROWTH COMMUNITY': '增长同业',
    'BRAND BRANCH': '市场与品牌',
    'PRIVATE DOMAIN': '私域运营'
  })[shortName] || shortName || '社群'
}
function groupCoverStyle(group, index) {
  const seed = String(group?.id || group?._id || group?.name || index)
  const hash = [...seed].reduce((sum, char) => sum + char.charCodeAt(0), 0)
  return { background: coverPalettes[hash % coverPalettes.length] }
}

function joinOrOpen(group) { return goGroup(group._id || group.id) }

function goLogin() { uni.navigateTo({ url: '/pages/user/login' }) }
function browseDemands() { uni.switchTab({ url: '/pages/demand/list' }) }

function goGroup(id) { uni.navigateTo({ url: `/pages/network/detail?id=${id}` }) }
function goProfile(id) { uni.navigateTo({ url: `/pages/profile/index?id=${encodeURIComponent(id)}` }) }
function openDirectoryAssistant() { uni.navigateTo({ url: '/pages/agent/index' }) }
function goFollow() { uni.navigateTo({ url: '/pages/follow/index' }) }
function goFriends() { uni.navigateTo({ url: '/pages/network/friends' }) }
function goJoinedGroups() { joinedOnly.value = true; groupFilter.value = 'all'; activeTab.value = 'groups'; scheduleReload() }
function goMessage() { uni.navigateTo({ url: '/pages/message/index' }) }
onLoad(query => { if (query?.tab === 'groups') activeTab.value = 'groups' })
function goCreate() { uni.navigateTo({ url: '/pages/network/create' }) }

onShow(() => {
  const now = Date.now()
  if (!userStore.isLoggedIn) {
    lastShownAt = 0
    scheduleReload({ immediate: true })
    return
  }
  if (now - lastShownAt < 5000 && !networkError.value) return
  lastShownAt = now
  scheduleReload({ immediate: true })
})
onUnload(() => {
  if (reloadTimer) clearTimeout(reloadTimer)
  reloadTimer = null
  reloadSequence += 1
})
</script>

<style scoped lang="scss">
.showcase-notice { display: block; padding: 12px; margin: 12px 0; background: var(--surface-muted); color: var(--warning); font-size: 13px; line-height: 1.6; }.showcase-label { font-size: 12px; color: var(--warning); margin-left: 8px; }.directory-industry-picker { padding: 12px; margin: 10px 0; border: 1px solid var(--surface-muted); border-radius: 3px; color: var(--brand); font-size: 14px; }
.page { display: flex; flex-direction: column; width: 100%; height: 100vh; min-height: 0; overflow: hidden; color: var(--ink); background: var(--page-bg); box-sizing: border-box; }
/* #ifdef H5 */
.page { height: calc(100vh - 44px); }
/* #endif */
.topbar { position: relative; z-index: 3; display: flex; flex: 0 0 auto; justify-content: space-between; align-items: flex-end; padding: 24rpx 24rpx 18rpx; background: var(--page-bg); }
.topbar > view:first-child { min-width: 0; flex: 1; overflow: hidden; }
.network-scroll { flex: 1; min-height: 0; }
.network-content { padding: 0 24rpx 120rpx; box-sizing: border-box; }
.eyebrow, .section-eyebrow { display: block; color: var(--ink-muted); font-family: monospace; font-size: 17rpx; font-weight: 700; letter-spacing: .1em; }
.page-title { display: block; margin-top: 7rpx; color: var(--ink); font-size: 42rpx; font-weight: 600; letter-spacing: -.04em; }
.topbar-actions { display: flex; gap: 14rpx; }
.top-action { display: flex; align-items: center; justify-content: center; width: 58rpx; height: 58rpx; border: 1rpx solid var(--surface-muted); border-radius: 6rpx; background: var(--surface); }
.top-action image { display: block; width: 33rpx; height: 33rpx; flex: 0 0 33rpx; object-fit: contain; opacity: .78; }

.hero-card { position: relative; overflow: hidden; padding: 26rpx 24rpx 20rpx; border-radius: 8rpx; color: #fff; background: var(--ink); box-shadow: none; }
.hero-card::after { position: absolute; right: -100rpx; bottom: -160rpx; width: 390rpx; height: 390rpx; border: 1rpx solid rgba(255,255,255,.14); border-radius: 50%; content: ''; box-shadow: 0 0 0 35rpx rgba(255,255,255,.04), 0 0 0 74rpx rgba(255,255,255,.03); }
.hero-orb { position: absolute; border-radius: 50%; background: rgba(255,255,255,.08); }
.hero-orb-one { top: -70rpx; right: 60rpx; width: 190rpx; height: 190rpx; }
.hero-orb-two { top: 150rpx; right: 300rpx; width: 60rpx; height: 60rpx; background: rgba(213, 189, 138, .16); }
.hero-copy, .search-box, .hero-stats { position: relative; z-index: 1; }
.hero-label { display: flex; align-items: center; gap: 8rpx; color: var(--ink-faint); font-size: 20rpx; }
.hero-label image { display: block; width: 30rpx; height: 30rpx; flex: 0 0 30rpx; object-fit: contain; filter: brightness(0) invert(1); opacity: .9; }
.hero-title { display: block; margin-top: 16rpx; color: #fff; font-size: 39rpx; font-weight: 600; letter-spacing: -.06em; line-height: 1.22; }
.hero-desc { display: block; margin-top: 9rpx; color: rgba(255,255,255,.65); font-size: 22rpx; line-height: 1.5; }
.search-box { display: flex; align-items: center; height: 72rpx; margin-top: 22rpx; padding: 0 18rpx; border: 1rpx solid rgba(255,255,255,.17); border-radius: 6rpx; background: rgba(22, 25, 27, .32); box-sizing: border-box; }
.search-icon { display: block; width: 34rpx; height: 34rpx; flex: 0 0 34rpx; margin-right: 12rpx; object-fit: contain; filter: brightness(0) invert(1); opacity: .82; }
.search-input { flex: 1; min-width: 0; color: #fff; font-size: 23rpx; }
.search-placeholder { color: rgba(255,255,255,.45); }
.search-clear { display: flex; align-items: center; justify-content: center; width: 34rpx; height: 34rpx; border-radius: 50%; color: var(--ink-soft); background: rgba(255,255,255,.8); font-size: 28rpx; line-height: 1; }
.hero-stats { display: flex; align-items: center; margin-top: 22rpx; }
.hero-stat { display: flex; flex: 1; flex-direction: column; align-items: center; }
.stat-num { color: #fff; font-size: 30rpx; font-weight: 600; }
.stat-label { margin-top: 4rpx; color: rgba(255,255,255,.58); font-size: 19rpx; }
.stat-line { width: 1rpx; height: 38rpx; background: rgba(255,255,255,.18); }

.main-tabs { display: flex; gap: 12rpx; margin: 18rpx 0 24rpx; }
.main-tab { display: flex; align-items: center; flex: 1; gap: 12rpx; min-width: 0; padding: 15rpx 14rpx; border: 1rpx solid var(--surface-muted); border-radius: 6rpx; background: var(--surface); box-sizing: border-box; transition: all .2s; }
.main-tab.active { border-color: rgba(90, 37, 48, .35); background: var(--surface); box-shadow: none; }
.tab-mark { display: flex; align-items: center; justify-content: center; width: 56rpx; height: 56rpx; flex: 0 0 auto; border-radius: 6rpx; }
.tab-mark image { display: block; width: 32rpx; height: 32rpx; object-fit: contain; }
.tab-mark-people { background: rgba(158,59,59,.08); }.tab-mark-groups { background: var(--page-bg); }
.tab-title, .tab-desc { display: block; }.tab-title { color: var(--ink-soft); font-size: 24rpx; font-weight: 600; }.tab-desc { margin-top: 4rpx; overflow: hidden; color: var(--ink-muted); font-size: 17rpx; text-overflow: ellipsis; white-space: nowrap; }
.content-section { min-width: 0; }
.section-heading { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 14rpx; }
.section-title { display: block; margin-top: 7rpx; color: var(--ink); font-size: 31rpx; font-weight: 600; letter-spacing: -.04em; }
.section-link { color: var(--ink-subtle); font-size: 20rpx; }
.chip-scroll { margin: 0 -24rpx 14rpx; padding: 0 24rpx; white-space: nowrap; }
.chip-row { display: inline-flex; gap: 10rpx; }
.chip { padding: 10rpx 22rpx; border: 1rpx solid var(--surface-muted); border-radius: 8rpx; color: var(--ink-muted); background: var(--surface); font-size: 21rpx; }
.chip.active { border-color: var(--brand); color: var(--brand); background: var(--paper-warm); font-weight: 700; }.chip-outline { color: var(--brand); }
.identity-filter-scroll { margin-bottom: 18rpx; }

.people-list { display: flex; flex-direction: column; gap: 12rpx; }
.person-card { padding: 20rpx; border: 1rpx solid var(--surface-muted); border-radius: 8rpx; background: var(--surface); box-shadow: none; }
.person-top { display: flex; align-items: center; }.person-avatar { display: flex; align-items: center; justify-content: center; width: 76rpx; height: 76rpx; margin-right: 15rpx; border-radius: 8rpx; color: #fff; flex: 0 0 auto; }.person-avatar text { font-size: 31rpx; font-weight: 600; }
.person-main { min-width: 0; flex: 1; }.person-name-line { display: flex; align-items: center; gap: 8rpx; }.person-name { overflow: hidden; color: var(--ink); font-size: 28rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }.verified-label { padding: 4rpx 8rpx; border-radius: 7rpx; color: var(--olive); background: rgba(82,97,83,.10); font-size: 16rpx; white-space: nowrap; }.person-company { display: block; margin-top: 7rpx; overflow: hidden; color: var(--ink-subtle); font-size: 20rpx; text-overflow: ellipsis; white-space: nowrap; }
.follow-button { padding: 11rpx 18rpx; border-radius: 8rpx; color: #fff; background: var(--brand); font-size: 20rpx; white-space: nowrap; }.follow-button.following { color: var(--ink-soft); background: var(--paper-warm); }
.person-bio { display: block; margin: 16rpx 0 13rpx; overflow: hidden; color: var(--ink-soft); font-size: 23rpx; line-height: 1.45; text-overflow: ellipsis; white-space: nowrap; }.person-bottom { display: flex; align-items: center; justify-content: space-between; padding-top: 12rpx; border-top: 1rpx solid var(--surface-muted); }.person-tags { display: flex; gap: 10rpx; min-width: 0; overflow: hidden; }.person-tags text { max-width: 230rpx; overflow: hidden; padding: 5rpx 10rpx; border-radius: 7rpx; color: var(--ink-muted); background: var(--paper-warm); font-size: 17rpx; text-overflow: ellipsis; white-space: nowrap; }.person-tags .identity-tag { color: var(--warning); background: var(--paper-warm); }.person-links { display: flex; align-items: center; gap: 14rpx; flex: 0 0 auto; }.person-link { color: var(--brand); font-size: 19rpx; }.person-link.message { color: var(--olive); }.person-link.pending { color: var(--ink-muted); }.card-arrow { color: var(--ink-muted); font-size: 26rpx; }

.group-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12rpx; }.group-card { min-width: 0; overflow: hidden; border: 1rpx solid var(--surface-muted); border-radius: 8rpx; background: var(--surface); box-shadow: none; }.group-cover { position: relative; height: 180rpx; padding: 15rpx; color: #fff; box-sizing: border-box; }.group-cover::after { position: absolute; right: -40rpx; bottom: -70rpx; width: 180rpx; height: 180rpx; border: 1rpx solid rgba(255,255,255,.22); border-radius: 50%; content: ''; box-shadow: 0 0 0 22rpx rgba(255,255,255,.05); }.cover-top { position: relative; z-index: 1; display: flex; align-items: center; justify-content: space-between; color: rgba(255,255,255,.8); font-size: 16rpx; }.cover-index { font-family: monospace; }.cover-icon { position: absolute; right: 18rpx; bottom: 35rpx; z-index: 1; width: 46rpx; height: 46rpx; filter: brightness(0) invert(1); opacity: .88; }.cover-short { position: absolute; bottom: 15rpx; left: 15rpx; z-index: 1; color: rgba(255,255,255,.65); font-family: monospace; font-size: 14rpx; letter-spacing: .05em; }.group-body { padding: 16rpx; }.group-title-line { display: flex; align-items: center; gap: 6rpx; min-height: 38rpx; }.group-name { overflow: hidden; color: var(--ink); font-size: 25rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }.joined-badge { padding: 4rpx 7rpx; border-radius: 6rpx; color: var(--olive); background: rgba(82,97,83,.10); font-size: 15rpx; white-space: nowrap; }.group-desc { display: -webkit-box; height: 58rpx; margin-top: 8rpx; overflow: hidden; color: var(--ink-muted); font-size: 19rpx; line-height: 1.52; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }.group-meta { display: flex; align-items: center; gap: 6rpx; margin-top: 12rpx; color: var(--ink-muted); font-size: 17rpx; white-space: nowrap; }.meta-item { display: flex; align-items: center; gap: 4rpx; }.meta-item image { width: 20rpx; height: 20rpx; opacity: .52; }.meta-dot { color: var(--ink-faint); }.group-action { display: flex; align-items: center; justify-content: space-between; margin-top: 14rpx; padding-top: 12rpx; border-top: 1rpx solid var(--surface-muted); color: var(--brand); font-size: 20rpx; font-weight: 700; }.group-action.joined { color: var(--olive); }
.interaction-note { display: flex; align-items: center; gap: 13rpx; margin-top: 18rpx; padding: 17rpx; border: 1rpx solid var(--surface-muted); border-radius: 6rpx; background: var(--surface); }.note-icon { display: flex; align-items: center; justify-content: center; width: 48rpx; height: 48rpx; border-radius: 6rpx; background: var(--paper-rose); }.note-icon image { width: 26rpx; height: 26rpx; opacity: .72; }.note-copy { min-width: 0; flex: 1; }.note-title, .note-desc { display: block; }.note-title { color: var(--warning); font-size: 22rpx; font-weight: 700; }.note-desc { margin-top: 4rpx; color: var(--accent); font-size: 18rpx; }.note-arrow { color: var(--accent); font-size: 26rpx; }
.state-card { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 220rpx; border: 1rpx solid var(--surface-muted); border-radius: 8rpx; color: var(--ink-muted); background: var(--surface); font-size: 22rpx; }.state-card image { width: 48rpx; height: 48rpx; margin-bottom: 14rpx; opacity: .35; }.state-action { margin-top: 12rpx; color: var(--brand); font-size: 20rpx; }.loading-dot { width: 38rpx; height: 38rpx; margin-bottom: 14rpx; border: 4rpx solid var(--surface-muted); border-top-color: var(--brand); border-radius: 50%; animation: spin 1s linear infinite; }
.people-load-more { display: flex; align-items: center; justify-content: center; gap: 9rpx; margin-top: 16rpx; padding: 17rpx; border: 1rpx solid var(--surface-muted); border-radius: 6rpx; color: var(--brand); background: var(--surface); font-size: 20rpx; }.people-load-more.disabled { opacity: .55; }.load-more-arrow { font-size: 24rpx; }.people-list-end { display: block; margin-top: 18rpx; color: var(--ink-muted); font-size: 18rpx; text-align: center; }
.cover-icon { width: 48rpx; height: 48rpx; object-fit: contain; }
.meta-item image { display: block; width: 22rpx; height: 22rpx; object-fit: contain; }
.note-icon image { display: block; width: 29rpx; height: 29rpx; object-fit: contain; }
.state-card image { display: block; width: 49rpx; height: 49rpx; object-fit: contain; }
.cover-activity { position: absolute; right: 15rpx; bottom: 13rpx; z-index: 2; display: flex; align-items: center; gap: 5rpx; color: rgba(255,255,255,.82); font-size: 15rpx; }.activity-pulse { width: 9rpx; height: 9rpx; border-radius: 50%; background: var(--surface-muted); box-shadow: 0 0 0 4rpx rgba(82, 97, 83, .14); }.group-action.pending { opacity: .55; pointer-events: none; }
@keyframes spin { to { transform: rotate(360deg); } }

/* 视觉收口：用中性底色承载信息，颜色只承担分类和状态。 */
.page, .topbar { color: var(--ink); background: var(--page-bg); }
.page-title { color: var(--ink); }
.hero-card { border-radius: 6rpx; background: var(--ink); box-shadow: none; }
.hero-orb-one { background: rgba(255,255,255,.09); }
.hero-orb-two { background: rgba(213, 189, 138, .18); }
.search-box { border-color: rgba(255,255,255,.35); border-radius: 8rpx; background: rgba(255,255,255,.12); }
.main-tab, .person-card, .group-card, .state-card, .people-load-more { border-radius: 6rpx; box-shadow: none; }
.main-tab.active { border-color: rgba(82,97,83,.10); background: var(--page-bg); box-shadow: none; }
.chip { border-radius: 8rpx; }
.chip.active { border-color: rgba(82,97,83,.10); color: var(--olive); background: var(--page-bg); }
.follow-button, .group-action { color: var(--olive); }
.follow-button { border: 1rpx solid var(--surface-muted); border-radius: 8rpx; color: var(--brand); background: var(--surface); }
.follow-button.following { border-color: var(--surface-muted); color: var(--ink-soft); background: var(--surface-muted); }
.group-action { border-top-color: var(--surface-muted); }
.interaction-note { border-color: var(--surface-muted); border-radius: 6rpx; background: var(--page-bg); }
.note-title { color: var(--ink-soft); }
.state-action, .section-link, .people-load-more { color: var(--olive); }
.loading-dot { border-color: var(--surface-muted); border-top-color: var(--olive); }

/* Quiet Intelligence v2：把人脉页改成可浏览的关系目录，而不是彩色社交卡片墙。 */
.page,
.topbar { color: var(--ink); background: var(--page-bg); }
.topbar { align-items: flex-end; padding: 30rpx 36rpx 24rpx; border-bottom: 1rpx solid rgba(22, 25, 27, .1); }
.eyebrow,
.section-eyebrow { color: var(--ink-soft); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14rpx; font-weight: 400; letter-spacing: .13em; }
.page-title { margin-top: 10rpx; color: var(--ink); font-family: 'Songti SC', 'Noto Serif CJK SC', 'STSong', serif; font-size: 42rpx; font-weight: 400; }
.topbar-actions { align-items: center; flex: 0 0 auto; gap: 10rpx; }
.top-action { display: flex; align-items: center; justify-content: center; gap: 8rpx; min-width: 96rpx; min-height: 60rpx; padding: 12rpx 14rpx; border: 1rpx solid rgba(22, 25, 27, .12); border-radius: 4rpx; color: var(--brand); background: var(--surface); box-sizing: border-box; font-size: 20rpx; line-height: 1.2; white-space: nowrap; }
.top-action image { display: block; width: 28rpx; height: 28rpx; flex: 0 0 28rpx; object-fit: contain; opacity: .76; }
.network-content { padding: 0 36rpx 140rpx; }

.hero-card { margin-top: 46rpx; padding: 0 0 32rpx; overflow: hidden; border-bottom: 1rpx solid rgba(22, 25, 27, .11); border-radius: 0; color: var(--ink); background: transparent !important; box-shadow: none; }
.hero-card::after { display: none; }
.hero-label { color: var(--ink-soft); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14rpx; letter-spacing: .12em; }
.hero-title { max-width: 620rpx; margin-top: 20rpx; color: var(--ink); font-family: 'Songti SC', 'Noto Serif CJK SC', 'STSong', serif; font-size: 48rpx; font-weight: 400; letter-spacing: -.05em; line-height: 1.18; }
.hero-desc { max-width: 560rpx; margin-top: 18rpx; color: var(--ink-soft); font-size: 21rpx; line-height: 1.68; }
.search-box { height: 76rpx; margin-top: 30rpx; padding: 0 16rpx; border-color: rgba(22, 25, 27, .12); border-radius: 4rpx; background: var(--surface); }
.search-icon { filter: none; opacity: .52; }
.search-input { color: var(--ink); }
.search-placeholder { color: var(--ink-muted); }
.search-clear { border-radius: 3rpx; color: var(--ink-soft); background: var(--paper-warm); }
.hero-stats { margin-top: 32rpx; border-top: 1rpx solid rgba(22, 25, 27, .08); }
.hero-stat { align-items: flex-start; padding: 22rpx 18rpx 0 0; }
.hero-stat + .hero-stat { padding-left: 22rpx; border-left: 1rpx solid rgba(22, 25, 27, .08); }
.stat-line { display: none; }
.stat-num { color: var(--ink); font-family: Georgia, serif; font-size: 34rpx; font-weight: 400; font-variant-numeric: tabular-nums; }
.stat-label { color: var(--ink-soft); font-size: 17rpx; }

.main-tabs { gap: 0; margin: 48rpx 0 42rpx; border-top: 1rpx solid rgba(22, 25, 27, .1); border-bottom: 1rpx solid rgba(22, 25, 27, .1); }
.main-tab { gap: 16rpx; padding: 22rpx 18rpx 20rpx 0; border: 0; border-radius: 0; background: transparent; box-shadow: none; }
.main-tab + .main-tab { padding-left: 24rpx; border-left: 1rpx solid rgba(22, 25, 27, .09); }
.main-tab.active { border: 0; border-bottom: 3rpx solid var(--brand); color: var(--brand); background: transparent; box-shadow: none; }
.tab-index { color: var(--accent); font-family: Georgia, serif; font-size: 18rpx; }
.tab-title { color: var(--ink); font-size: 22rpx; font-weight: 500; }
.tab-desc { color: var(--ink-subtle); }
.section-heading { margin-bottom: 24rpx; padding-bottom: 18rpx; border-bottom: 1rpx solid rgba(22, 25, 27, .09); }
.section-title { margin-top: 8rpx; color: var(--ink); font-family: 'Songti SC', 'STSong', serif; font-size: 34rpx; font-weight: 400; }
.section-link { color: var(--brand); }
.industry-scroll { margin: 0 -36rpx 22rpx; padding: 0 36rpx; white-space: nowrap; }
.industry-row { display: inline-flex; gap: 9rpx; }
.industry-chip { display: inline-flex; align-items: baseline; gap: 9rpx; padding: 12rpx 16rpx; border: 1rpx solid rgba(22, 25, 27, .1); border-radius: 4rpx; color: var(--ink-soft); background: var(--surface); white-space: nowrap; }
.industry-code { color: var(--accent); font-family: Georgia, serif; font-size: 14rpx; }
.industry-chip > text:last-child { font-size: 18rpx; }
.industry-chip.active { border-color: var(--brand); color: var(--brand); background: var(--paper-rose-deep); }
.industry-chip.active .industry-code { color: var(--brand); }
.chip-scroll { margin-bottom: 22rpx; }
.chip { flex: 0 0 auto; white-space: nowrap; padding: 9rpx 17rpx; border-color: rgba(22, 25, 27, .1); border-radius: 3rpx; color: var(--ink-soft); background: var(--surface); }
.chip.active { border-color: var(--brand); color: var(--brand); background: var(--paper-rose-deep); font-weight: 500; }
.chip-outline { color: var(--ink-soft); }
.chip-sort { display: inline-flex; align-items: center; }

.people-list { gap: 16rpx; }
.person-card { padding: 26rpx; border: 1rpx solid rgba(22, 25, 27, .09); border-radius: 8rpx; background: var(--surface); box-shadow: none; }
.person-avatar { width: 68rpx; height: 68rpx; border: 1rpx solid rgba(22, 25, 27, .11); border-radius: 4rpx; color: var(--ink-soft); background: var(--paper-warm) !important; }
.person-avatar text { font-family: 'Songti SC', serif; font-size: 27rpx; font-weight: 400; }
.person-avatar-image { display: block; width: 100%; height: 100%; border-radius: inherit; object-fit: cover; }
.person-top,
.person-main,
.person-name-line,
.person-bottom,
.person-tags,
.person-links,
.group-body,
.group-title-line { min-width: 0; }
.group-meta { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.group-meta > text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.page image { max-width: 100%; box-sizing: border-box; }
.person-name { color: var(--ink); font-size: 25rpx; font-weight: 500; }
.verified-label { border-radius: 3rpx; color: var(--olive); background: rgba(82, 97, 83, .1); }
.person-company,
.person-bio { color: var(--ink-soft); }
.person-bio { margin-left: 83rpx; font-family: 'Songti SC', 'STSong', serif; font-size: 21rpx; }
.person-bottom { margin-left: 83rpx; border-top-color: rgba(22, 25, 27, .07); }
.person-tags text { border-radius: 3rpx; color: var(--ink-soft); background: var(--paper-warm); }
.follow-button { padding: 9rpx 14rpx; border-color: var(--brand); border-radius: 4rpx; color: var(--brand); background: var(--surface); }
.follow-button.following { border-color: rgba(22, 25, 27, .11); color: var(--ink-soft); background: var(--paper-warm); }
.person-link,
.person-link.message { color: var(--brand); }

.group-grid { display: grid; grid-template-columns: 1fr; gap: 0; border-top: 1rpx solid rgba(22, 25, 27, .09); }
.group-card { display: grid; grid-template-columns: 176rpx minmax(0, 1fr); overflow: hidden; border: 0; border-bottom: 1rpx solid rgba(22, 25, 27, .09); border-radius: 0; background: transparent; box-shadow: none; }
.group-cover { min-height: 204rpx; height: auto; padding: 18rpx; color: var(--ink-soft); background: var(--paper-warm) !important; }
.group-cover::after { display: none; }
.cover-top { color: var(--ink-soft); font-family: ui-monospace, monospace; }
.cover-icon { display: none; }
.cover-short { right: 18rpx; bottom: 18rpx; left: 18rpx; color: var(--ink-soft); }
.cover-activity { right: auto; bottom: 48rpx; left: 18rpx; color: var(--ink-soft); }
.activity-pulse { background: var(--olive); box-shadow: none; }
.group-body { padding: 24rpx 0 24rpx 26rpx; }
.group-name { color: var(--ink); font-size: 25rpx; font-weight: 500; }
.joined-badge { border-radius: 3rpx; color: var(--olive); background: rgba(82, 97, 83, .1); }
.group-desc,
.group-meta { color: var(--ink-soft); }
.group-action { border-top-color: rgba(22, 25, 27, .08); color: var(--brand); font-weight: 500; }
.group-action.joined { color: var(--olive); }
.interaction-note { margin-top: 50rpx; padding: 22rpx 0; border: 0; border-top: 1rpx solid rgba(168, 138, 88, .35); border-bottom: 1rpx solid rgba(168, 138, 88, .35); border-radius: 0; background: transparent; }
.note-icon { width: 38rpx; height: 38rpx; border-radius: 3rpx; background: var(--paper-warm); }
.note-title { color: var(--ink-soft); font-weight: 500; }
.note-desc { color: var(--ink-subtle); }
.state-card,
.people-load-more { border-color: rgba(22, 25, 27, .1); border-radius: 4rpx; color: var(--ink-soft); background: var(--surface); box-shadow: none; }
.state-action,
.people-load-more { color: var(--brand); }
.loading-dot { border-color: var(--surface-muted); border-top-color: var(--brand); }
.inline-refresh { display: flex; align-items: center; gap: 10rpx; min-height: 36rpx; padding: 5rpx 0 14rpx; color: var(--ink-soft); font-size: 17rpx; }
.loading-dot.small { width: 20rpx; height: 20rpx; margin: 0; border-width: 2rpx; }
.person-card.card-press:active,
.main-tab:active,
.hero-stat:active,
.chip:active,
.industry-chip:active,
.top-action:active,
.follow-button:active,
.person-link:active,
.group-action:active { opacity: .72; }
.follow-button.busy { border-color: rgba(90, 37, 48, .26); color: var(--ink-soft); background: var(--paper-warm); }
.top-action text { flex: 0 0 auto; white-space: nowrap; }

@media (min-width: 561px) {
  .topbar { padding: 20px 28px 16px; }
  .network-content { padding-right: 28px; padding-left: 28px; }
  .page-title { font-size: 28px; }
  .hero-title { max-width: 560px; }
  .hero-desc { max-width: 620px; font-size: 14px; }
  .person-name, .group-name { font-size: 17px; }
  .person-company, .person-bio, .group-desc { font-size: 14px; }
  .person-tags text, .person-link, .chip, .industry-chip > text:last-child { font-size: 12px; }
  .follow-button { min-height: 36px; padding: 8px 14px; font-size: 13px; }
  .main-tabs { margin: 24px 0; }
  .tab-title { font-size: 16px; }
  .person-card { padding: 20px; }
}

@media (max-width: 420px) {
  .topbar,
  .network-content { padding-right: 28rpx; padding-left: 28rpx; }
  .hero-title { font-size: 42rpx; }
  .topbar-actions { gap: 6rpx; }
  .top-action { min-width: 82rpx; min-height: 56rpx; gap: 5rpx; padding: 10rpx 8rpx; font-size: 18rpx; }
  .top-action image { width: 24rpx; height: 24rpx; flex-basis: 24rpx; }
  .person-bio,
  .person-bottom { margin-left: 0; }
  .group-card { grid-template-columns: 148rpx minmax(0, 1fr); }
}

.topbar { flex-wrap:wrap; gap:20rpx; }.topbar-actions { flex-wrap:wrap; justify-content:flex-start; }.top-action { min-height:88rpx; }.top-action text { font-size:28rpx; font-weight:650; color:var(--brand); }
.founder-entry { padding:24rpx; margin-bottom:28rpx; border:1rpx solid var(--ink-faint); border-radius:8rpx; background:#fff; }.founder-title { display:block; font-size:32rpx; font-weight:700; color:var(--ink); }.founder-desc { display:block; margin-top:12rpx; font-size:28rpx; color:var(--ink-soft); line-height:1.65; }.founder-entry button { margin-top:20rpx; min-height:96rpx; padding:20rpx; line-height:1.6; color:#fff; background:var(--brand); font-size:30rpx; font-weight:700; border-radius:8rpx; }
.group-name, .person-name { font-size:32rpx; font-weight:700; color:var(--ink); }.group-desc, .group-meta, .person-bio, .note-desc, .tab-desc { color:var(--ink-soft); font-size:28rpx; line-height:1.65; }.chip, .industry-chip, .filter-chip, .group-action { font-size:28rpx; min-height:88rpx; box-sizing:border-box; }.industry-chip { display:flex; align-items:center; }.group-action { padding-top:22rpx; }.network-content { padding-bottom:200rpx; }.note-title { font-size:30rpx; color:var(--ink); }

/* 参考卡片：小头像、两层主要文字、清楚的身份标识。示例档案保留独立标识。 */
.page.network-page .hero-card { padding: 18rpx 22rpx; }
.page.network-page .hero-copy { padding: 0; }
.page.network-page .hero-title { font-size: 34rpx; line-height: 1.35; }
.page.network-page .hero-desc { margin-top: 6rpx; color: var(--ink-soft); }
.page.network-page .hero-seal { display: none; }
.page.network-page .hero-label { display: none; }
.page.network-page .main-tabs { margin: 14rpx 0 20rpx; }
.page.network-page .chip { min-height: 68rpx; padding: 12rpx 16rpx; font-size: 25rpx; font-weight: 600; }
.page.network-page .chip:not(.active), .page.network-page .directory-industry-picker { color: var(--brand); border-color: var(--accent-light); background: var(--surface); }
.page.network-page .showcase-notice { display: block; margin: 8rpx 0 14rpx; padding: 10rpx 12rpx; color: var(--brand); background: var(--paper-rose); font-size: 24rpx; line-height: 1.5; }
.page.network-page .people-list { gap: 14rpx; }
.page.network-page .people-list .person-card { display: flex; align-items: flex-start; gap: 14rpx; min-width: 0; padding: 17rpx 15rpx; border: 1px solid var(--surface-muted); border-radius: 12px; background: #FFFFFF; }
.page.network-page .person-card .person-avatar { width: 70rpx; height: 70rpx; flex: 0 0 70rpx; margin: 3rpx 0 0; overflow: hidden; border: 1px solid var(--accent-light); border-radius: 50%; }
.person-avatar-placeholder { width: 42%; height: 42%; opacity: .67; }
.person-card .person-main { min-width: 0; flex: 1; }
.person-card .person-name-line { flex-wrap: wrap; gap: 5rpx 9rpx; }
.person-card .person-name { flex: 0 1 auto; min-width: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; white-space: normal; overflow-wrap: anywhere; line-height: 1.36; font-size: 30rpx; font-weight: 700; }
.person-card .showcase-label, .person-card .verified-label { flex: 0 0 auto; padding: 3rpx 9rpx; border-radius: 5rpx; color: var(--surface); background: var(--brand); font-size: 22rpx; line-height: 1.5; font-weight: 600; }
.person-card .verified-label { color: var(--surface); background: var(--olive); }
.person-card .person-company { margin-top: 4rpx; color: var(--ink-soft); font-size: 25rpx; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; white-space: normal; overflow-wrap: anywhere; }
.person-card .person-bottom { margin: 7rpx 0 0; padding: 0; border: 0; gap: 3rpx 10rpx; flex-wrap: wrap; }
.person-card .person-tags { gap: 6rpx; flex-wrap: wrap; overflow: visible; align-items: center; }
.person-card .person-tags text { max-width: 100%; font-size: 22rpx; line-height: 1.45; padding: 3rpx 8rpx; }
.person-card .person-tags .identity-tag { color: var(--brand-deep); background: var(--accent-soft); font-weight: 600; }
.person-card .person-tags .person-followers { color: var(--ink-soft); background: transparent; padding-left: 0; }
.person-card .person-links { gap: 10rpx; }
.person-card .person-link, .person-card .follow-button { display: inline-flex; align-items: center; justify-content: center; margin: 0; min-height: 64rpx; padding: 0 7rpx; border: 0; line-height: 1.4; font-size: 23rpx; color: var(--brand); background: transparent; font-weight: 600; }
.person-card .follow-button::after { border: 0; }
.person-card .follow-button.following, .person-card .person-link.pending { color: var(--ink-soft); background: transparent; }
.person-card > .card-arrow { flex: 0 0 auto; align-self: center; margin-right: 2rpx; color: var(--ink-soft); }
@media (min-width: 561px) {
 .page.network-page .people-list .person-card { padding: 12px 14px; gap: 12px; }
 .page.network-page .person-card .person-avatar { width: 45px; height: 45px; flex-basis: 45px; }
 .person-card .person-name { font-size: 17px; }
 .person-card .person-company { font-size: 14px; }
 .person-card .person-tags text, .person-card .showcase-label, .person-card .verified-label, .person-card .person-link, .person-card .follow-button { font-size: 13px; }
 .person-card .person-link, .person-card .follow-button { min-height: 34px; }
}

.page.network-page .topbar { display: flex; align-items: center; flex-wrap: wrap; justify-content: space-between; padding: 14rpx 24rpx; gap: 7rpx 12rpx; }
.page.network-page .topbar .eyebrow { display: none; }
.page.network-page .topbar .page-title { margin: 0; font-size: 32rpx; font-weight: 700; color: var(--ink); }
.page.network-page .topbar-actions { margin: 0; gap: 5rpx; }
.page.network-page .topbar .top-action { min-width: 0; width: auto; min-height: 70rpx; padding: 0 8rpx; gap: 4rpx; }
.page.network-page .topbar .top-action text { font-size: 23rpx; }
.page.network-page .topbar .top-action image { width: 21rpx; height: 21rpx; flex-basis: 21rpx; }
.page.network-page .hero-card { margin-top: 14rpx; min-height: 0; border: 1px solid var(--surface-muted); border-radius: 10px; color: var(--ink); background: var(--surface) !important; }
.page.network-page .hero-desc { margin-top: 3rpx; font-size: 24rpx; line-height: 1.4; }
.page.network-page .hero-stats { margin-top: 11rpx; padding-top: 9rpx; }
.page.network-page .hero-stat { flex-direction: row; justify-content: center; align-items: center; gap: 6rpx; }
.page.network-page .hero-stat .stat-num, .page.network-page .hero-stat .stat-label { margin: 0; color: var(--brand); font-size: 23rpx; line-height: 1.4; }
.page.network-page .hero-card .search-box { margin-top: 12rpx; min-height: 66rpx; color: var(--ink); border-color: var(--accent-light); background: var(--page-bg); }
.page.network-page .hero-card .search-input { color: var(--ink); }
.page.network-page .hero-card .search-placeholder { color: var(--ink-soft); }
.page.network-page .main-tab .tab-desc, .page.network-page .section-link { color: var(--ink-soft); }

/* Directory workspace: independent of the shared H5 hero styles. */
.page.directory-v2 .network-content { padding-top: 0; }
.page.directory-v2 .directory-desk { box-sizing: border-box; margin: 14rpx 0 22rpx; padding: 24rpx; border: 1px solid #784052; border-radius: 18px; background: linear-gradient(125deg,#351722 0%,#552635 67%,#683141 100%); color: #fff9f2; }
.directory-desk-heading { display:flex; align-items:center; justify-content:space-between; gap:16rpx; margin-bottom:18rpx; }
.directory-kicker { display:block; color:#edd2a8; font-size:22rpx; font-weight:650; letter-spacing:.12em; }
.directory-title { display:block; margin-top:4rpx; color:#fff9f2; font-size:39rpx; font-weight:730; line-height:1.24; }
.directory-emblem { width:54rpx; height:54rpx; flex:none; padding:10rpx; border:1px solid #a47076; border-radius:12px; background:#fff1da; }
.directory-switch { display:flex; gap:6rpx; padding:5rpx; margin-bottom:14rpx; border:1px solid #a1737e; border-radius:12px; background:#30131e; }
.page.directory-v2 .directory-switch button { display:flex; align-items:center; justify-content:center; flex:1; min-width:0; min-height:42px; padding:5rpx 8rpx; margin:0; border:0; border-radius:9px; color:#faece6; background:transparent; font-size:14px; font-weight:650; line-height:1.3; }
.page.directory-v2 .directory-switch button.selected { color:#3b1724; background:#fff2de; font-weight:750; }
.directory-search { display:flex; align-items:center; gap:8rpx; padding:3px 3px 3px 10px; min-width:0; border-radius:12px; background:#fffdfa; }
.directory-search > image { width:17px; height:17px; flex:none; }
.directory-input { width:0; min-width:0; flex:1; min-height:40px; color:#282024; font-size:14px; }
.directory-placeholder { color:#665b5d; }
.page.directory-v2 .directory-search button { display:flex; align-items:center; justify-content:center; width:auto; min-width:0; min-height:40px; margin:0; padding:0 12px; border:0; border-radius:9px; font-size:14px; font-weight:680; line-height:1.25; }
.page.directory-v2 .directory-search .directory-submit { background:#652b3d; color:#fff; }
.page.directory-v2 .directory-search .directory-erase { padding:0 7px; background:transparent; color:#652b3d; font-size:20px; }
.directory-filters { display:flex; gap:6rpx; margin-top:12rpx; }
.directory-filter { flex:1 1 0; min-width:0; }
.directory-filter-value { display:flex; align-items:center; justify-content:space-between; min-width:0; gap:4px; min-height:42px; padding:0 8px; border:1px solid #af818a; border-radius:9px; color:#fff8ed; background:#5b3040; font-size:12px; font-weight:650; }
.directory-filter-value.chosen { color:#3b1724; border-color:#f2d8b1; background:#f8e5c7; }
.directory-filter-value > text:first-child { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.directory-filter-value .mm-caret { flex:none; }
.directory-results, .directory-results-caption { display:flex; align-items:center; flex-wrap:wrap; gap:4px 8px; }
.directory-results { justify-content:space-between; margin-bottom:5px; color:#282024; }
.directory-results-caption > text { font-size:18px; font-weight:750; }
.page.directory-v2 .directory-results button { width:auto; min-height:42px; margin:0; padding:0 7px; border:0; color:#692e3f; background:transparent; font-size:13px; font-weight:650; }
.page.directory-v2 .directory-follow { display:flex; align-items:center; gap:5px; }
.page.directory-v2 .directory-desk button::after, .page.directory-v2 .directory-results button::after { border:0; }
.page.network-page.directory-v2 .topbar .top-action { border-radius:9px; background:#fffdfa; }
.page.network-page.directory-v2 .showcase-notice { border-left:3px solid #a55e72; border-radius:6px; background:#f3e9e6; }
.page.network-page.directory-v2 .people-list .person-card { align-items:center; padding:10px 11px; gap:9px; border-color:#e7d9ce; border-radius:15px; background:#fffdfa; box-shadow:0 2px 7px rgba(64,29,36,.045); }
.page.network-page.directory-v2 .person-card .person-avatar { width:40px; height:40px; flex-basis:40px; margin:0; border-color:#cfae78; background:#f8e9d8 !important; }
.page.network-page.directory-v2 .person-card .person-name-line { flex-wrap:nowrap; align-items:flex-start; }
.page.network-page.directory-v2 .person-card .person-company { color:#51484c; }
.page.network-page.directory-v2 .person-card .person-tags .identity-tag { border-radius:6px; padding:3px 6px; }
.page.network-page.directory-v2 .person-card .person-link:not(.pending), .page.network-page.directory-v2 .person-card .follow-button { min-height:40px; padding:0 5px; }
.page.network-page.directory-v2 .person-card .follow-button { min-width:48px; border-radius:10px; color:#612a3b; background:#f4e8e7; }
.page.network-page.directory-v2 .person-card .follow-button.following { color:#51484c; background:#eeeae4; }
.page.directory-v2 .founder-entry { border-color:#decac3; border-radius:14px; }
.page.directory-v2 .founder-entry button { border-radius:10px; }
@media (min-width: 760px) {
  .page.directory-v2 .directory-desk { padding: 16px 22px; margin: 8px 0 14px; }
  .directory-desk-heading { margin-bottom:12px; }
  .directory-title { font-size:27px; }
  .directory-kicker { font-size:13px; }
  .directory-switch { max-width:420px; }
  .directory-filters { max-width:550px; gap:10px; }
  .directory-filter-value { font-size:14px; }
  .page.network-page.directory-v2 .people-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
  .page.network-page.directory-v2 .people-list .person-card { padding:12px 14px; }
}

/* Reference directory: white cards, ink typography and muted gold accents. */
.page.network-page.directory-v2 { background:#f4f2ed; }
.page.network-page.directory-v2 .topbar { background:#f4f2ed; }
.page.network-page.directory-v2 .topbar .page-title { font-family:system-ui,sans-serif; font-size:20px; font-weight:730; color:#1f2633; }
.page.network-page.directory-v2 .topbar .top-action text { color:#443b2f; }
.page.network-page.directory-v2 .directory-desk { padding:0; border:0; border-radius:0; background:transparent; color:#232a37; margin:10px 0 8px; }
.directory-v2 .directory-switch { padding:3px; margin-bottom:8px; border:1px solid #ddd8cb; border-radius:14px; background:#eae6de; }
.page.directory-v2 .directory-switch button { color:#494339; }
.page.directory-v2 .directory-switch button.selected { color:#232a37; background:#fff; box-shadow:0 1px 4px rgba(27,24,18,.10); }
.directory-v2 .directory-search { border:1px solid #ddd8cb; background:#fff; }
.page.directory-v2 .directory-search .directory-submit { color:#f6dc9f; background:#202633; }
.page.directory-v2 .directory-search .directory-erase { color:#282f3a; }
.directory-v2 .directory-filters { margin-top:8px; gap:6px; }
.directory-v2 .directory-filter-value { min-height:40px; padding:0 10px; border-color:#d9d1be; border-radius:999px; color:#414957; background:#fff; font-size:13px; }
.directory-v2 .directory-filter-value.chosen { color:#232a37; border-color:#b28b43; background:#f5e8c9; }
.page.network-page.directory-v2 .directory-results button { color:#604719; }
.page.network-page.directory-v2 .showcase-notice { background:#ebe6db; color:#4e4432; border-color:#a4864c; }
.page.network-page.directory-v2 .people-list .person-card { background:#fff; border-color:#eeeae1; border-radius:17px; padding:13px 12px; gap:11px; box-shadow:0 4px 14px rgba(38,32,24,.04); }
.page.network-page.directory-v2 .person-card .person-avatar { width:46px; height:46px; flex-basis:46px; background:#f2f1ee !important; border:1px solid #c3a058; }
.page.network-page.directory-v2 .person-card .person-name { font-size:17px; color:#202735; }
.page.network-page.directory-v2 .person-card .person-company { color:#485261; font-size:14px; }
.page.network-page.directory-v2 .person-card .verified-label { background:#202633; color:#f7dda0; }
.page.network-page.directory-v2 .person-card .showcase-label { color:#453519; background:#eee3ca; }
.directory-results-links { display:flex; align-items:center; gap:2px; }
.reference-meta { display:flex; align-items:center; flex-wrap:wrap; gap:5px 7px; margin-top:6px; }
.reference-meta .identity-tag { color:#f7dda0; background:#202633; border-radius:5px; padding:2px 6px; font-size:11px; line-height:1.5; font-weight:650; }
.reference-meta .person-followers { color:#565044; font-size:12px; line-height:1.5; }
.page.network-page.directory-v2 .person-card > .card-arrow { color:#786035; }
@media (min-width:760px) { .page.network-page.directory-v2 .people-list .person-card { padding:16px; } }
/* #ifdef MP-WEIXIN */
/* Native page scrolling keeps cards in normal flow; no flex-height scroll-view is needed. */
.page.network-page.directory-v2 { display: block; height: auto; min-height: 100vh; overflow: visible; }
.page.network-page.directory-v2 .network-content { padding-bottom: calc(28rpx + env(safe-area-inset-bottom)); }
.page.network-page.directory-v2 .person-card .person-name-line { flex-wrap: wrap; }
.page.network-page.directory-v2 .person-card .person-company { white-space: normal; overflow-wrap: break-word; }
.page.network-page.directory-v2 .people-list .person-card { min-height: 108rpx; box-sizing: border-box; }
/* #endif */
</style>
