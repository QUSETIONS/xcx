<template>
  <view class="page demand-page" :style="a11yStyle">
    <view class="header">
      <view>
        <text class="header-eyebrow">找合作</text>
        <text class="header-title">{{ t('demand.hall') }}</text>
      </view>
      <view class="header-actions">
        <!-- #ifdef H5 -->
        <button class="demand-ai-inline" @tap="openDemandAssistant">AI 助手</button>
        <!-- #endif -->
        <view class="header-action" @tap="goPublish"><image class="icon-sm" src="/static/icons/plus.svg" mode="aspectFit"/><text>发布</text></view>
      </view>
    </view>

    <view class="directory-tabs"><button :class="{ selected: browseMode === 'demands' }" @tap="browseMode = 'demands'">找需求</button><button :class="{ selected: browseMode === 'people' }" @tap="browseMode = 'people'">找企业 / 联系人</button></view>
    <PeopleDirectory v-if="browseMode === 'people'" />
    <template v-else>
    <!-- #ifdef MP-WEIXIN -->
    <scroll-view class="native-demand-scroll" scroll-y @scrolltolower="loadMore"
      :refresher-enabled="true" :refresher-triggered="refreshing" @refresherrefresh="onRefresh">
    <!-- #endif -->
    <view class="search-row">
      <view class="search-box" :class="{ focused: searchFocused }">
        <image class="search-icon" src="/static/icons/search.svg" mode="aspectFit"/>
        <input class="search-input" v-model="keyword" :placeholder="t('demand.searchPlaceholder')" @confirm="doSearch" @focus="searchFocused = true" @blur="searchFocused = false" />
        <text class="search-clear mm-close" v-if="keyword" @tap="clearSearch"></text>
      </view>
      <text class="search-btn" @tap="doSearch">{{ t('common.search') }}</text>
    </view>

    <view class="filter-bar">
      <view class="filter-item" :class="{ active: currentCat }" @tap="showCatPicker = true">
        <text>{{ currentCatName || t('demand.category') }}</text>
        <text class="filter-arrow mm-caret"></text>
      </view>
      <view class="filter-item" :class="{ active: currentRegion }" @tap="showRegionPicker = true">
        <text>{{ regionName(currentRegion) || t('demand.region') }}</text>
        <text class="filter-arrow mm-caret"></text>
      </view>
      <view class="filter-item" :class="{ active: currentQuoteType }" @tap="showQuotePicker = true">
        <text>{{ quoteFilterLabel }}</text>
        <text class="filter-arrow mm-caret"></text>
      </view>
      <view class="filter-item" :class="{ active: currentSort !== 'latest' }" @tap="showSortPicker = true">
        <text>{{ sortLabel }}</text>
      </view>
    </view>

    <!-- #ifndef MP-WEIXIN -->
    <scroll-view class="list-scroll" scroll-y @scrolltolower="loadMore"
      :refresher-enabled="true" :refresher-triggered="refreshing" @refresherrefresh="onRefresh">
    <!-- #endif -->
    <!-- #ifdef MP-WEIXIN -->
    <button class="mp-filter-toggle" :aria-expanded="showAdvancedFilters" @tap="showAdvancedFilters = !showAdvancedFilters"><text>{{ showAdvancedFilters ? '收起更多筛选' : '更多筛选 · 合作目的 / 已保存' }}</text><text>{{ showAdvancedFilters ? '−' : '+' }}</text></button>
    <!-- #endif -->
    <!-- #ifdef MP-WEIXIN -->
    <!-- 小程序：主筛选在公开项目之前（2026-11-09 原生列表修复）。H5 版本在公开项目之后，见下方。 -->
    <view v-if="showAdvancedFilters" class="advanced-filters">
    <scroll-view class="intent-scroll" scroll-x show-scrollbar="false">
      <view class="intent-row">
        <text class="intent-label">合作目的</text>
        <text v-for="intent in collaborationIntents" :key="intent.keyword" class="intent-chip" :class="{ active: keyword === intent.keyword }" @tap="selectIntent(intent)">{{ intent.label }}</text>
      </view>
    </scroll-view>

    <!-- 热门标签 -->
    <view class="recommend-tags" v-if="!keyword && demandList.length && hotKeywords.length">
      <text class="recommend-title">合作方向</text>
      <view class="tags-wrap">
        <text class="hot-tag" v-for="t in hotKeywords" :key="t" @tap="searchTag(t)">{{ t }}</text>
      </view>
    </view>

    <view class="saved-toolbar">
      <view class="saved-toolbar-copy"><text class="saved-toolbar-title">保存这组筛选</text><text class="saved-toolbar-desc">下次直接检查有没有新需求</text></view>
      <text class="saved-toolbar-action" @tap="saveCurrentSearch">保存当前</text>
      <text class="saved-toolbar-action muted" @tap="toggleSavedSearches">已保存 {{ savedSearches.length }}</text>
    </view>

    </view>
    <!-- #endif -->

    <view class="list-intro">
      <view><text class="intro-kicker">OPEN BRIEFS</text><text class="intro-title">找到项目下一步需要的资源</text><text class="intro-desc">资金、客户、渠道、供应链和专业服务，都从明确需求开始</text></view>
      <view class="intro-live"><text class="live-dot" />{{ demandList.length ? `本页 ${demandList.length} 条` : '按条件查找' }}</view>
    </view>
    <view class="project-entry" @tap="goProject"><view><text class="project-entry-title">录入合作项目</text><text class="project-entry-sub">分步填写 · 可选公开咨询 · 推荐交流社群</text></view><text>›</text></view>
    <!-- #ifndef MP-WEIXIN -->
    <!-- H5：与线上 2026-11-09 需求大厅一致——公开项目在前，筛选区在后并可独立滚动，展开项目不会把筛选挤走。 -->
    <view v-if="publicProjects.length || publicProjectsError" class="public-projects">
      <text class="public-heading">公开项目咨询{{ publicProjectsTotal ? ' · ' + publicProjectsTotal + ' 条' : '' }}</text>
      <button v-if="publicProjectsError" type="button" class="public-compact-action" @tap="loadPublicProjects(retryPublicProjectsReset)">公开项目加载失败，重试</button>
      <view :class="publicProjectsExpanded ? 'public-project-rows expanded' : 'public-project-rows'">
        <view v-for="item in visiblePublicProjects" :key="item.id" class="public-row" @tap="goPublicProject(item.id)">
          <text>{{ item.title }}</text><text class="public-meta">{{ item.industry }} · {{ item.city }}　›</text>
        </view>
      </view>
      <button v-if="publicProjectsTotal > 3" type="button" class="public-compact-action" :aria-expanded="publicProjectsExpanded" @tap="publicProjectsExpanded = !publicProjectsExpanded">{{ publicProjectsExpanded ? '收起公开项目' : '查看全部公开项目（' + publicProjectsTotal + '）' }}</button>
      <button v-if="publicProjectsExpanded && publicProjectsHasMore" type="button" class="public-compact-action" :disabled="publicProjectsLoading" @tap="loadPublicProjects(false)">{{ publicProjectsLoading ? '加载中…' : '加载更多项目' }}</button>
    </view>
    <scroll-view v-if="showAdvancedFilters" class="advanced-filters" scroll-y>
    <scroll-view class="intent-scroll" scroll-x show-scrollbar="false">
      <view class="intent-row">
        <text class="intent-label">合作目的</text>
        <text v-for="intent in collaborationIntents" :key="intent.keyword" class="intent-chip" :class="{ active: keyword === intent.keyword }" @tap="selectIntent(intent)">{{ intent.label }}</text>
      </view>
    </scroll-view>

    <!-- 热门标签 -->
    <view class="recommend-tags" v-if="!keyword && demandList.length && hotKeywords.length">
      <text class="recommend-title">合作方向</text>
      <view class="tags-wrap">
        <text class="hot-tag" v-for="t in hotKeywords" :key="t" @tap="searchTag(t)">{{ t }}</text>
      </view>
    </view>

    <view class="saved-toolbar">
      <view class="saved-toolbar-copy"><text class="saved-toolbar-title">保存这组筛选</text><text class="saved-toolbar-desc">下次直接检查有没有新需求</text></view>
      <text class="saved-toolbar-action" @tap="saveCurrentSearch">保存当前</text>
      <text class="saved-toolbar-action muted" @tap="toggleSavedSearches">已保存 {{ savedSearches.length }}</text>
    </view>

    </scroll-view>
    <!-- #endif -->
    <!-- #ifdef MP-WEIXIN -->
    <view v-if="publicProjects.length || publicProjectsError" class="public-projects">
      <text class="public-heading">公开项目咨询{{ publicProjectsTotal ? ' · ' + publicProjectsTotal + ' 条' : '' }}</text>
      <view v-if="publicProjectsError" class="public-status"><text>公开项目加载失败</text><button @tap="loadPublicProjects(retryPublicProjectsReset)">重试</button></view>
      <view class="public-project-rows" :class="{ expanded: publicProjectsExpanded }">
        <view v-for="item in visiblePublicProjects" :key="item.id" class="public-row" @tap="goPublicProject(item.id)">
          <text>{{ item.title }}</text><text class="public-meta">{{ item.industry }} · {{ item.city }}　›</text>
        </view>
      </view>
      <view v-if="publicProjectsTotal > 3" class="public-actions">
        <button @tap="publicProjectsExpanded = !publicProjectsExpanded">{{ publicProjectsExpanded ? '收起公开项目' : '查看全部公开项目（' + publicProjectsTotal + '）' }}</button>
        <button v-if="publicProjectsExpanded && publicProjectsHasMore" :disabled="publicProjectsLoading" @tap="loadPublicProjects(false)">{{ publicProjectsLoading ? '加载中…' : '加载更多项目' }}</button>
      </view>
    </view>

    <!-- #endif -->

    <!-- #ifdef MP-WEIXIN -->
    <view class="native-demand-results">
    <!-- #endif -->

      <view v-if="showSavedSearches" class="saved-panel">
        <view class="saved-panel-head"><view><text class="saved-panel-title">我的筛选</text><text class="saved-panel-desc">点“检查新需求”，只会把上次检查后出现的机会标出来</text></view><text class="saved-panel-close" @tap="showSavedSearches = false">收起</text></view>
        <view v-if="savedSearchesLoading" class="saved-panel-empty">正在读取已保存的筛选…</view>
        <view v-else-if="!savedSearches.length" class="saved-panel-empty">还没有保存筛选，先设置关键词或条件吧。</view>
        <view v-else class="saved-list">
          <view v-for="saved in savedSearches" :key="saved.id || saved._id" class="saved-item">
            <view class="saved-item-copy" @tap="applySavedSearch(saved)"><text class="saved-item-name">{{ saved.name }}</text><text class="saved-item-meta">{{ savedSearchSummary(saved) }}</text></view>
            <view class="saved-item-actions"><text class="saved-check" @tap="checkSavedSearch(saved)">{{ savedActionLabel(saved) }}</text><text class="saved-delete" @tap="removeSavedSearch(saved)">删除</text></view>
          </view>
        </view>
      </view>

      <!-- 搜索历史 -->
      <view class="search-history" v-if="!demandList.length && !loading && searchHistory.length">
        <text class="history-title">{{ t('listPage.searchHistory') }}</text>
        <view class="history-tags">
          <text class="history-tag" v-for="(h, i) in searchHistory" :key="i" @tap="useHistory(h)">{{ h }}</text>
        </view>
      </view>

      <!-- 骨架屏 -->
      <view class="skeleton-list" v-if="loading && !demandList.length">
        <view class="skeleton-item" v-for="i in 4" :key="i">
          <view class="skeleton-tags"/>
          <view class="skeleton-title"/>
          <view class="skeleton-meta"/>
        </view>
      </view>

      <view v-else-if="listError && !demandList.length" class="list-error" @tap="retryList">
        <text class="error-icon mm-mark"></text>
        <text class="error-title">暂时没加载出来</text>
        <text class="error-action">点一下重试</text>
      </view>

      <!-- 列表 -->
      <view class="demand-list" v-else :class="{ 'animate-in': animated }">
        <view v-if="demandList.some(isShowcaseDemand)" class="showcase-demand-notice"><text class="showcase-notice-title">体验样例说明</text><text>标注“示例需求”的机构和项目为构建体验而设置，并非真实委托。可试用筛选和对话，不能据此联系甲方、投标或付款。</text></view>
        <view class="demand-item card-press" v-for="(item, idx) in demandList" :key="item._id" @tap="goDetail(item._id)"
          :class="{ 'fade-in': animated }" :style="{ animationDelay: (idx * 0.08) + 's' }">
          <view class="item-top">
            <view class="item-origin">
              <view class="company-mark" :class="'brand-' + (idx % 4)">{{ getCompanyInitial(item) }}</view>
              <view class="origin-copy"><text class="item-company">{{ companyName(item.company_name) }}</text><text class="item-region">{{ regionName(item.region) }} · {{ formatTime(item.publish_time) }}</text></view>
            </view>
            <view v-if="!isShowcaseDemand(item)" class="match-badge"><text>{{ Number(item.lead_count || 0) }}</text><text>次响应</text></view>
          </view>
          <text class="item-title">{{ item.title }}</text>
          <view class="item-tag-row">
            <view v-if="isShowcaseDemand(item)" class="item-cat-tag">示例需求 · 可聊 AI</view>
            <view class="item-cat-tag">{{ categoryName(item.category_id, item.category_name) }}</view>
            <view class="item-quote-tag">{{ formatQuote(item.quote_type) }}</view>
            <text class="item-time">更新于 {{ formatTime(item.publish_time) }}</text>
          </view>
          <view v-if="isShowcaseDemand(item)" class="showcase-item-action"><text>查看样例并体验对话</text><text class="mm-chevron"></text></view>
          <view v-else class="item-bottom">
            <view class="item-stats">
              <view class="stat-box card-press"><text class="stat-val">{{ formatCount(item.view_count) }}</text><text class="stat-label">{{ t('demandDetail.views') }}</text></view>
              <view class="stat-box card-press"><text class="stat-val">{{ item.lead_count }}</text><text class="stat-label">{{ t('demandDetail.leads') }}</text></view>
              <view class="stat-box card-press"><text class="stat-val">{{ item.favorite_count }}</text><text class="stat-label">{{ t('demandDetail.favorites') }}</text></view>
            </view>
            <view class="heat-indicator" :class="getHeatClass(item)">
              <text>{{ getHeatLevel(item) }}</text>
            </view>
          </view>
        </view>
      </view>

      <view v-if="listError && demandList.length" class="inline-error" @tap="retryList">加载下一页失败，点此重试</view>
      <view v-if="loading && demandList.length" class="loading"><text>{{ t('common.loading') }}</text></view>
      <view v-if="noMore && demandList.length" class="end"><text>— {{ t('listPage.noMore') }} —</text></view>
      <view v-if="!demandList.length && !loading && !listError" class="empty">
        <view class="empty-icon"><image src="/static/icons/tab/list.svg" mode="aspectFit" /></view>
        <text class="empty-text">{{ t('listPage.emptyDemand') }}</text>
        <text class="empty-hint" @tap="resetFilter">{{ t('listPage.clearFilter') }}</text>
        <button class="directory-empty-action" @tap="browseMode = 'people'">查看企业与联系人</button>
      </view>
    <!-- #ifdef MP-WEIXIN -->
    </view>
    <!-- #endif -->
    <!-- #ifndef MP-WEIXIN -->
    </scroll-view>
    <!-- #endif -->
    <!-- #ifdef MP-WEIXIN -->
    </scroll-view>
    <!-- #endif -->

    <view class="publish-fab card-press" @tap="goPublish"><image src="/static/icons/plus.svg" mode="aspectFit" /><text>发布需求</text></view>

    <!-- 分类选择 -->
    <view v-if="showCatPicker" class="picker-mask" @tap="showCatPicker = false">
      <view class="picker-panel" @tap.stop>
        <view class="picker-header"><text>{{ t('listPage.selectCategory') }}</text><text class="picker-close mm-close" @tap="showCatPicker = false"></text></view>
        <text class="picker-group-label">产业、资本与技术</text>
        <view class="picker-grid">
          <view class="picker-opt" :class="{ active: !currentCat }" @tap="selectCat(null)"><text>{{ t('common.all') }}</text></view>
          <view class="picker-opt" :class="{ active: currentCat === categoryId(cat) }" v-for="cat in industryCategories" :key="categoryId(cat)" @tap="selectCat(categoryId(cat))">
            <text>{{ categoryName(categoryId(cat), cat.name) }}</text>
          </view>
        </view>
        <text class="picker-group-label industry">企业、渠道与专业服务</text>
        <view class="picker-grid">
          <view class="picker-opt" :class="{ active: currentCat === categoryId(cat) }" v-for="cat in mediaCategories" :key="categoryId(cat)" @tap="selectCat(categoryId(cat))">
            <text>{{ categoryName(categoryId(cat), cat.name) }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 地区选择 -->
    <view v-if="showRegionPicker" class="picker-mask" @tap="showRegionPicker = false">
      <view class="picker-panel" @tap.stop>
        <view class="picker-header"><text>{{ t('listPage.selectRegion') }}</text><text class="picker-close mm-close" @tap="showRegionPicker = false"></text></view>
        <view class="picker-grid">
          <view class="picker-opt" :class="{ active: !currentRegion }" @tap="selectRegion(null)"><text>{{ t('common.all') }}</text></view>
          <view class="picker-opt" :class="{ active: currentRegion === r }" v-for="r in regions" :key="r" @tap="selectRegion(r)"><text>{{ r }}</text></view>
        </view>
      </view>
    </view>

    <!-- 报价方式选择 -->
    <view v-if="showQuotePicker" class="picker-mask" @tap="showQuotePicker = false">
      <view class="picker-panel" @tap.stop>
        <view class="picker-header"><text>{{ t('demand.quote') }}</text><text class="picker-close mm-close" @tap="showQuotePicker = false"></text></view>
        <view class="picker-grid">
          <view class="picker-opt" :class="{ active: !currentQuoteType }" @tap="selectQuoteType(null)"><text>{{ t('common.all') }}</text></view>
          <view class="picker-opt" :class="{ active: currentQuoteType === q.value }" v-for="q in quoteTypes" :key="q.value" @tap="selectQuoteType(q.value)">
            <text>{{ q.label }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 排序选择 -->
    <view v-if="showSortPicker" class="picker-mask" @tap="showSortPicker = false">
      <view class="picker-panel" @tap.stop>
        <view class="picker-header"><text>{{ t('listPage.sortBy') }}</text><text class="picker-close mm-close" @tap="showSortPicker = false"></text></view>
        <view class="picker-list">
          <view class="picker-opt" :class="{ active: currentSort === s.value }" v-for="s in sortOptions" :key="s.value" @tap="selectSort(s.value)">
            <text>{{ s.label }}</text>
          </view>
        </view>
      </view>
    </view>
    </template>
  <AiFloatingEntry />
  </view>
</template>

<script setup>
import AiFloatingEntry from '@/components/AiFloatingEntry.vue'
import { ref, computed, onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { DEMAND_CATEGORIES, REGIONS } from '@/config/constants'
import { bridge } from '@/api/bridge'
import { useList } from '@/hooks/useList'
import { formatRelativeTime as formatTime } from "@/utils/util"
import { quoteLabel, quoteTypes, categoryName, regionName, companyName } from '@/utils/i18n-maps'
import { a11yStyle } from '@/utils/accessibility'
import { t } from '@/i18n'
import { useNavTitle } from '@/hooks/useNavTitle'
import { hasStoredAccessToken } from '@/utils/session'
import PeopleDirectory from '@/components/PeopleDirectory.vue'
import { isShowcaseDemand } from '@/utils/showcase-demand'
useNavTitle('titles.demandHall')
const browseMode = ref('demands')
// The web keeps its current toolbar; native phones open with the core filters only.
const showAdvancedFilters = ref(true)
// #ifdef MP-WEIXIN
showAdvancedFilters.value = false
// #endif
const publicProjects = ref([])
const publicProjectsTotal = ref(0)
const publicProjectsExpanded = ref(false)
const publicProjectsLoading = ref(false)
const publicProjectsHasMore = ref(false)
const publicProjectsError = ref(false)
let publicProjectsPage = 0
let retryPublicProjectsReset = true
const visiblePublicProjects = computed(() => publicProjectsExpanded.value ? publicProjects.value : publicProjects.value.slice(0, 3))

async function loadPublicProjects(reset = true) {
  if (publicProjectsLoading.value || (!reset && !publicProjectsHasMore.value)) return
  publicProjectsLoading.value = true
  retryPublicProjectsReset = reset
  publicProjectsError.value = false
  const page = reset ? 1 : publicProjectsPage + 1
  try {
    const data = await bridge.projects.publicList({ page, pageSize: 30 })
    if (!Array.isArray(data?.list)) throw new Error('invalid public project response')
    const rows = reset ? data.list : [...publicProjects.value, ...data.list]
    publicProjects.value = [...new Map(rows.map(item => [item.id, item])).values()]
    publicProjectsTotal.value = Math.max(Number(data.total) || 0, publicProjects.value.length)
    publicProjectsHasMore.value = data.has_more === true && data.list.length > 0
    publicProjectsPage = page
  } catch {
    publicProjectsError.value = true
  } finally {
    publicProjectsLoading.value = false
  }
}

const categories = ref([...DEMAND_CATEGORIES])
const regions = REGIONS
const sortOptions = computed(() => [
  { value: 'latest', label: t('demand.sortLatest') },
  { value: 'hot', label: t('demand.sortHot') },
  { value: 'lead', label: t('demand.sortLead') }
])

const keyword = ref('')
const collaborationIntents = [
  { label: '找投资人', keyword: '投资人' },
  { label: '找业务下游', keyword: '下游客户' },
  { label: '找供应链', keyword: '供应链' },
  { label: '找技术合作', keyword: '技术合作' },
  { label: '找渠道', keyword: '渠道' },
  { label: '找人才', keyword: '人才' }
]
const searchFocused = ref(false)
const searchHistory = ref([])
const hotKeywords = ref([])
const savedSearches = ref([])
const savedSearchesLoading = ref(false)
const showSavedSearches = ref(false)
const checkingSavedIds = ref(new Set())

const currentCat = ref(null)
const currentRegion = ref(null)
const currentQuoteType = ref(null)
const currentSort = ref('latest')
const currentCatName = computed(() => categoryName(currentCat.value, categories.value.find(c => (c.id || c._id) === currentCat.value)?.name))
const mediaCategories = computed(() => categories.value.filter((item) => categoryNumber(item) <= 10))
const industryCategories = computed(() => categories.value.filter((item) => categoryNumber(item) > 10))
const quoteFilterLabel = computed(() => currentQuoteType.value ? quoteTypes.value.find(q => q.value === currentQuoteType.value)?.label || t('demand.quote') : t('demand.quote'))
const sortLabel = computed(() => sortOptions.value.find(s => s.value === currentSort.value)?.label || t('demand.sort'))

const animated = ref(true)
const { list: demandList, loading, refreshing, noMore, error: listError, retry: retryList, load: loadList, loadMore, refresh } = useList(
  (p) => bridge.demand.list({ ...p, sort: currentSort.value, keyword: keyword.value, category_id: currentCat.value, region: currentRegion.value, quote_type: currentQuoteType.value }),
  10
)
const showCatPicker = ref(false)
const showRegionPicker = ref(false)
const showQuotePicker = ref(false)
const showSortPicker = ref(false)

onMounted(async () => {
  loadHistory()
  try {
    const storedFilters = uni.getStorageSync('demand_list_filters')
    if (storedFilters && typeof storedFilters === 'object') {
      keyword.value = storedFilters.keyword || ''
      currentCat.value = storedFilters.currentCat || null
      currentRegion.value = storedFilters.currentRegion || null
      currentQuoteType.value = storedFilters.currentQuoteType || null
      currentSort.value = storedFilters.currentSort || 'latest'
    }
  } catch {}
  try {
    const storedCategory = uni.getStorageSync('demand_category_filter')
    if (storedCategory) { currentCat.value = storedCategory; uni.removeStorageSync('demand_category_filter') }
  } catch {}
  startPageRequests()
})

// The primary list must not wait for an optional category lookup or stale domain retries.
let pageInitialized = false
let lastPageLoadAt = 0
function startPageRequests() {
  pageInitialized = true
  lastPageLoadAt = Date.now()
  void loadCategories()
  loadHotKeywords()
  loadSavedSearches()
  void loadList(true)
  if (!publicProjectsExpanded.value || !publicProjects.value.length) void loadPublicProjects()
}
async function loadCategories() {
  try {
    const remoteCategories = await bridge.category.list({ type: 'demand' })
    if (remoteCategories?.length) categories.value = remoteCategories
  } catch (error) { console.warn('[demand-list] load categories failed:', error) }
}
onShow(() => {
  if (pageInitialized && !loading.value && (listError.value || Date.now() - lastPageLoadAt > 30000)) startPageRequests()
})

function loadHistory() {
  try { searchHistory.value = JSON.parse(uni.getStorageSync('demand_search_history') || '[]').slice(0, 5) } catch {}
}
async function loadHotKeywords() {
  hotKeywords.value = ['投融资', '产业合作', '客户拓展', '供应链', '技术合作', '渠道', '人才', '专业服务']
}
async function loadSavedSearches() {
  if (!hasStoredAccessToken()) {
    savedSearches.value = []
    savedSearchesLoading.value = false
    return
  }
  savedSearchesLoading.value = true
  try {
    const list = await bridge.search.saved()
    savedSearches.value = Array.isArray(list) ? list : []
  } catch (error) {
    // 游客或后端尚未登录时不打断需求浏览，只隐藏个人筛选入口的内容。
    console.warn('[demand-list] load saved searches failed:', error)
    savedSearches.value = []
  } finally {
    savedSearchesLoading.value = false
  }
}
function saveHistory(k) {
  if (!k.trim()) return
  const list = [k, ...searchHistory.value.filter(h => h !== k)].slice(0, 5)
  searchHistory.value = list
  uni.setStorageSync('demand_search_history', JSON.stringify(list))
}

function formatQuote(type) { return quoteLabel(type) }
function categoryId(item) { return item?.id || item?._id || '' }
function categoryNumber(item) { return Number(String(categoryId(item)).match(/(\d+)$/)?.[1] || 0) }

function formatCount(n) { return n >= 10000 ? (n / 10000).toFixed(1) + 'w' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : n }
function getHeatClass(item) { const v = item.view_count || 0; if (v >= 2000) return 'heat-hot'; if (v >= 500) return 'heat-medium'; return 'heat-normal' }
function getHeatLevel(item) { const v = item.view_count || 0; if (v >= 2000) return t('listPage.heatHot'); if (v >= 500) return t('listPage.heatMedium'); return t('listPage.heatNormal') }
function getCompanyInitial(item) { return (companyName(item.company_name) || '企').trim().slice(0, 1) }

function onRefresh() { refresh() }
function goDetail(id) { uni.navigateTo({ url: `/pages/demand/detail?id=${id}` }) }
function persistFilters() {
  uni.setStorageSync('demand_list_filters', {
    keyword: keyword.value,
    currentCat: currentCat.value,
    currentRegion: currentRegion.value,
    currentQuoteType: currentQuoteType.value,
    currentSort: currentSort.value
  })
}

function doSearch() { saveHistory(keyword.value); persistFilters(); loadList(true) }
function clearSearch() { keyword.value = ''; persistFilters(); loadList(true) }
function useHistory(h) { keyword.value = h; doSearch() }
function searchTag(t) { keyword.value = t; doSearch() }
function selectIntent(intent) {
  keyword.value = keyword.value === intent.keyword ? '' : intent.keyword
  doSearch()
}
function resetFilter() { currentCat.value = null; currentRegion.value = null; currentQuoteType.value = null; currentSort.value = 'latest'; keyword.value = ''; persistFilters(); loadList(true) }
function goPublish() { uni.navigateTo({ url: '/pages/demand/publish' }) }
function goProject() { uni.navigateTo({ url: '/pages/projects/index' }) }
function openDemandAssistant() { uni.navigateTo({ url: '/pages/agent/index' }) }
function goPublicProject(id) { uni.navigateTo({ url: `/pages/projects/detail?id=${encodeURIComponent(id)}` }) }

function currentSearchPayload() {
  return {
    name: [keyword.value.trim(), currentCatName.value, currentRegion.value || '全国'].filter(Boolean).join(' · '),
    keyword: keyword.value.trim(),
    category_id: currentCat.value || '',
    region: currentRegion.value || '',
    quote_type: currentQuoteType.value || '',
    sort: currentSort.value
  }
}
function hasSearchCondition(payload) { return !!(payload.keyword || payload.category_id || payload.region && payload.region !== '全国' || payload.quote_type) }
function savedSearchSummary(saved) {
  const parts = [saved.keyword, saved.category_id && categoryName(saved.category_id), saved.region || '全国', saved.quote_type && quoteLabel(saved.quote_type)].filter(Boolean)
  return parts.join(' · ')
}
function savedActionLabel(saved) {
  const id = saved?.id || saved?._id
  if (checkingSavedIds.value.has(id)) return '检查中…'
  return Number(saved?.new_count || 0) > 0 ? `新需求 ${saved.new_count}` : '检查新需求'
}
function toggleSavedSearches() {
  if (!hasStoredAccessToken()) {
    uni.showToast({ title: '登录后可保存和管理筛选', icon: 'none' })
    return
  }
  showSavedSearches.value = !showSavedSearches.value
  if (showSavedSearches.value && !savedSearches.value.length) loadSavedSearches()
}
async function saveCurrentSearch() {
  if (!hasStoredAccessToken()) {
    uni.showToast({ title: '登录后可保存筛选', icon: 'none' })
    return
  }
  const payload = currentSearchPayload()
  if (!hasSearchCondition(payload)) return uni.showToast({ title: '先选一个关键词或筛选条件', icon: 'none' })
  try {
    const saved = await bridge.search.save(payload)
    if (saved) savedSearches.value = [saved, ...savedSearches.value.filter((item) => (item.id || item._id) !== (saved.id || saved._id))]
    showSavedSearches.value = true
    uni.showToast({ title: '已保存，下次可检查新需求', icon: 'none' })
  } catch (error) { uni.showToast({ title: error?.message || '保存失败，请稍后重试', icon: 'none' }) }
}
function applySavedSearch(saved) {
  keyword.value = saved.keyword || ''
  currentCat.value = saved.category_id || null
  currentRegion.value = saved.region || null
  currentQuoteType.value = saved.quote_type || null
  currentSort.value = saved.sort || 'latest'
  persistFilters()
  showSavedSearches.value = false
  loadList(true)
}
async function checkSavedSearch(saved) {
  const id = saved?.id || saved?._id
  if (!id || checkingSavedIds.value.has(id)) return
  checkingSavedIds.value = new Set([...checkingSavedIds.value, id])
  try {
    const result = await bridge.search.checkSaved(id)
    if (result?.search) Object.assign(saved, result.search)
    const count = Number(result?.new_count || 0)
    applySavedSearch(saved)
    uni.showToast({ title: count ? `发现 ${count} 条新需求` : '暂时没有新需求', icon: 'none' })
  } catch (error) { uni.showToast({ title: error?.message || '检查失败，请稍后重试', icon: 'none' }) } finally {
    const next = new Set(checkingSavedIds.value)
    next.delete(id)
    checkingSavedIds.value = next
  }
}
function removeSavedSearch(saved) {
  const id = saved?.id || saved?._id
  if (!id) return
  uni.showModal({ title: '删除这条筛选？', content: '删除后不会影响需求大厅里的公开需求。', confirmText: '删除', confirmColor: '#9E3B3B', success: async ({ confirm }) => {
    if (!confirm) return
    try {
      await bridge.search.removeSaved(id)
      savedSearches.value = savedSearches.value.filter((item) => (item.id || item._id) !== id)
      uni.showToast({ title: '已删除', icon: 'none' })
    } catch (error) { uni.showToast({ title: error?.message || '删除失败，请稍后重试', icon: 'none' }) }
  } })
}

function selectCat(id) { currentCat.value = id; showCatPicker.value = false; persistFilters(); loadList(true) }
function selectRegion(r) { currentRegion.value = r; showRegionPicker.value = false; persistFilters(); loadList(true) }
function selectQuoteType(type) { currentQuoteType.value = type; showQuotePicker.value = false; persistFilters(); loadList(true) }
function selectSort(v) { currentSort.value = v; showSortPicker.value = false; persistFilters(); loadList(true) }
</script>

<style lang="scss" scoped>
.advanced-filters { flex-shrink: 0; }
.mp-filter-toggle { display: none; }
.showcase-demand-notice { display: flex; flex-direction: column; gap: 5px; padding: 13px 14px; margin-bottom: 14px; border-left: 3px solid var(--warning); border-radius: 5px; background: var(--surface-muted); color: var(--warning); font-size: 12px; line-height: 1.55; }
.showcase-notice-title { color: var(--brand); font-size: 13px; font-weight: 700; }
.showcase-item-action { display: flex; align-items: center; justify-content: space-between; padding-top: 12rpx; border-top: 1rpx solid rgba(22, 25, 27, .08); color: var(--brand); font-size: 20rpx; font-weight: 600; }
.directory-tabs { display: flex; flex-shrink: 0; gap: 10px; margin-bottom: 14px; }.directory-tabs button,.directory-empty-action { margin: 0; padding: 10px 16px; border-radius: 3px; background: var(--surface-muted); color: var(--brand); font-size: 15px; line-height: 1.5; }.directory-tabs button { flex: 1; }.directory-tabs .selected { background: var(--brand); color: var(--surface); }.directory-tabs button::after { border: 0; }.directory-empty-action { margin-top: 18px; }
.page { display: flex; flex-direction: column; min-height: 100vh; height: 100vh; overflow: hidden; box-sizing: border-box; background: var(--page-bg); padding: 18rpx 24rpx 0; color: var(--ink); }
/* #ifdef H5 */
.page { height: calc(100vh - 44px); }
/* #endif */

.header { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 18rpx; }
.header-eyebrow { display: block; color: var(--ink-muted); font-family: monospace; font-size: 17rpx; font-weight: 700; letter-spacing: .1em; }
.header-title { display: block; margin-top: 7rpx; color: var(--ink); font-size: 42rpx; font-weight: 600; letter-spacing: -.04em; }
.header-actions { display: flex; }
.header-action { display: flex; align-items: center; justify-content: center; width: 58rpx; height: 58rpx; border: 1rpx solid var(--surface-muted); border-radius: 6rpx; background: var(--surface); }
.header-action image { display: block; width: 29rpx; height: 29rpx; object-fit: contain; opacity: .64; }
.icon-sm { width: 29rpx; height: 29rpx; }

.search-row { display: flex; align-items: center; margin-bottom: 18rpx; }
.search-box { flex: 1; display: flex; align-items: center; height: 74rpx; border: 1rpx solid var(--surface-muted); border-radius: 8rpx; padding: 0 20rpx; background: var(--surface); box-shadow: none; }
.search-box.focused { border-color: var(--surface-muted); box-shadow: 0 0 0 5rpx rgba(90, 37, 48, .08); }
.search-icon { display: block; width: 34rpx; height: 34rpx; flex: 0 0 34rpx; object-fit: contain; opacity: .76; }
.search-input { flex: 1; font-size: 25rpx; color: var(--ink); margin: 0 12rpx; }
.search-clear { font-size: 24rpx; color: var(--ink-muted); padding: 4rpx; }
.search-btn { margin-left: 18rpx; color: var(--brand); font-size: 24rpx; font-weight: 650; }

.list-intro { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18rpx; padding: 20rpx 20rpx 19rpx; border: 1rpx solid var(--surface-muted); border-radius: 8rpx; background: var(--paper-warm); }
.intro-title { display: block; color: var(--ink-soft); font-size: 26rpx; font-weight: 700; }
.intro-desc { display: block; margin-top: 6rpx; color: var(--ink-subtle); font-size: 19rpx; }
.intro-live { display: flex; align-items: center; gap: 7rpx; color: var(--olive); font-size: 18rpx; white-space: nowrap; }
.live-dot { width: 10rpx; height: 10rpx; border-radius: 50%; background: var(--olive); box-shadow: 0 0 0 5rpx rgba(82, 97, 83, .12); }

.filter-bar { display: flex; gap: 8rpx; margin-bottom: 16rpx; }
.filter-item { display: flex; align-items: center; justify-content: center; min-width: 0; flex: 1; gap: 6rpx; padding: 10rpx 9rpx; border: 1rpx solid var(--surface-muted); border-radius: 11rpx; background: var(--surface); color: var(--ink-subtle); font-size: 20rpx; }
.filter-item > text:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.filter-item.active { border-color: var(--surface-muted); color: var(--brand); background: var(--paper-warm); }
.filter-arrow { color: var(--ink-muted); font-size: 16rpx; }

.recommend-tags { margin: 0 0 16rpx; }
.recommend-title { display: block; margin-bottom: 8rpx; color: var(--ink-muted); font-size: 18rpx; font-weight: 700; letter-spacing: .05em; }
.tags-wrap { display: flex; flex-wrap: wrap; }
.hot-tag { margin-right: 8rpx; padding: 7rpx 13rpx; border: 1rpx solid var(--surface-muted); border-radius: 9rpx; color: var(--ink-subtle); background: var(--surface); font-size: 19rpx; }

.saved-toolbar { display: flex; align-items: center; gap: 9rpx; margin: 0 0 14rpx; padding: 13rpx 14rpx; border: 1rpx solid var(--surface-muted); border-radius: 6rpx; background: var(--surface); }
.saved-toolbar-copy { min-width: 0; flex: 1; }
.saved-toolbar-title, .saved-toolbar-desc { display: block; }
.saved-toolbar-title { color: var(--ink-subtle); font-size: 20rpx; font-weight: 700; }
.saved-toolbar-desc { margin-top: 4rpx; color: var(--ink-faint); font-size: 16rpx; }
.saved-toolbar-action { padding: 8rpx 10rpx; border-radius: 10rpx; color: var(--brand); background: var(--page-bg); font-size: 17rpx; white-space: nowrap; }
.saved-toolbar-action.muted { color: var(--ink-subtle); background: var(--surface); }
.saved-panel { margin-bottom: 14rpx; padding: 15rpx; border: 1rpx solid var(--surface-muted); border-radius: 6rpx; background: var(--surface); }
.saved-panel-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10rpx; }
.saved-panel-title, .saved-panel-desc { display: block; }
.saved-panel-title { color: var(--ink-soft); font-size: 22rpx; font-weight: 700; }
.saved-panel-desc { margin-top: 5rpx; color: var(--ink-muted); font-size: 16rpx; line-height: 1.4; }
.saved-panel-close { color: var(--brand); font-size: 17rpx; white-space: nowrap; }
.saved-panel-empty { padding: 18rpx 0 5rpx; color: var(--ink-muted); font-size: 17rpx; text-align: center; }
.saved-list { margin-top: 12rpx; }
.saved-item { display: flex; align-items: center; gap: 10rpx; padding: 12rpx 0; border-top: 1rpx solid var(--surface-muted); }
.saved-item-copy { min-width: 0; flex: 1; }
.saved-item-name, .saved-item-meta { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.saved-item-name { color: var(--ink-soft); font-size: 19rpx; font-weight: 700; }
.saved-item-meta { margin-top: 5rpx; color: var(--ink-muted); font-size: 16rpx; }
.saved-item-actions { display: flex; align-items: center; gap: 9rpx; flex: 0 0 auto; }
.saved-check { padding: 7rpx 9rpx; border-radius: 9rpx; color: var(--brand); background: var(--paper-warm); font-size: 16rpx; white-space: nowrap; }
.saved-delete { color: var(--danger); font-size: 16rpx; white-space: nowrap; }

.search-history { padding: 16rpx 24rpx; }
.history-title { font-size: 24rpx; color: var(--ink-subtle); margin-bottom: 12rpx; display: block; }
.history-tags { display: flex; flex-wrap: wrap; }
.history-tag { font-size: 24rpx; color: var(--ink-soft); background: var(--surface); padding: 10rpx 20rpx; border-radius: 8rpx; }

.skeleton-list { display: flex; flex-direction: column; padding: 0 24rpx; }
.skeleton-item { background: var(--surface); border-radius: 8rpx; padding: 20rpx; }
.skeleton-tags { width: 120rpx; height: 24rpx; background: var(--paper-warm); border-radius: 8rpx; margin-bottom: 12rpx; animation: pulse 1.5s infinite; }
.skeleton-title { width: 80%; height: 30rpx; background: var(--paper-warm); border-radius: 8rpx; margin-bottom: 12rpx; animation: pulse 1.5s infinite; }
.skeleton-meta { width: 60%; height: 24rpx; background: var(--paper-warm); border-radius: 8rpx; animation: pulse 1.5s infinite; }

.list-scroll { flex: 1; min-height: 0; height: auto; padding-bottom: calc(130rpx + env(safe-area-inset-bottom)); }

.demand-list { display: flex; flex-direction: column; opacity: 0; }
.animate-in { opacity: 1; transition: opacity 0.5s ease-out; }
.demand-item { margin-bottom: 14rpx; padding: 19rpx 18rpx 16rpx; border: 1rpx solid var(--surface-muted); border-radius: 8rpx; background: var(--surface); box-shadow: none; opacity: 0; }
.fade-in { opacity: 1; animation: fadeInUp 0.4s ease-out both; }

.item-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 17rpx; }
.item-origin { display: flex; align-items: center; min-width: 0; }
.company-mark { display: flex; align-items: center; justify-content: center; width: 58rpx; height: 58rpx; margin-right: 12rpx; border-radius: 6rpx; color: #FFF; font-size: 23rpx; font-weight: 600; }
.brand-0 { background: var(--danger); }.brand-1 { background: var(--ink-subtle); }.brand-2 { background: var(--olive); }.brand-3 { background: var(--accent); }
.origin-copy { min-width: 0; }
.item-company { display: block; overflow: hidden; color: var(--ink); font-size: 22rpx; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.item-region { display: block; margin-top: 5rpx; color: var(--ink-muted); font-size: 17rpx; }
.match-badge { display: flex; flex-direction: column; align-items: flex-end; flex: 0 0 auto; color: var(--ink-subtle); }
.match-badge text:first-child { font-size: 29rpx; font-weight: 600; line-height: 1; }
.match-badge text:last-child { margin-top: 5rpx; color: var(--ink-faint); font-size: 14rpx; }
.item-title { display: block; margin-bottom: 14rpx; color: var(--ink); font-size: 27rpx; font-weight: 700; line-height: 1.4; }
.item-tag-row { display: flex; align-items: center; margin-bottom: 16rpx; }
.item-cat-tag, .item-quote-tag { padding: 5rpx 9rpx; border-radius: 7rpx; font-size: 17rpx; }
.item-cat-tag { color: var(--ink-subtle); background: var(--paper-warm); }
.item-quote-tag { margin-left: 7rpx; color: var(--warning); background: rgba(164,123,66,.12); }
.item-time { overflow: hidden; margin-left: auto; color: var(--ink-faint); font-size: 16rpx; text-overflow: ellipsis; white-space: nowrap; }
.item-bottom { display: flex; justify-content: space-between; align-items: center; }
.item-stats { display: flex; gap: 18rpx; }
.stat-box { display: flex; flex-direction: column; align-items: flex-start; }
.stat-val { color: var(--ink); font-size: 23rpx; font-weight: 700; }
.stat-label { margin-top: 2rpx; color: var(--ink-muted); font-size: 16rpx; }
.heat-indicator { padding: 6rpx 14rpx; border-radius: 6rpx; }
.heat-hot { background: rgba(158, 59, 59, 0.1); }
.heat-hot text { font-size: 20rpx; color: var(--danger); font-weight: bold; }
.heat-medium { background: rgba(164, 123, 66, 0.1); }
.heat-medium text { font-size: 20rpx; color: var(--warning); font-weight: bold; }
.heat-normal { background: rgba(82, 97, 83, 0.1); }
.heat-normal text { font-size: 20rpx; color: var(--olive); font-weight: bold; }

.loading, .end { text-align: center; padding: 32rpx; font-size: 24rpx; color: var(--ink-subtle); }
.list-error { display: flex; flex-direction: column; align-items: center; padding: 90rpx 24rpx; color: var(--ink-muted); }
.error-icon { display: flex; align-items: center; justify-content: center; width: 68rpx; height: 68rpx; margin-bottom: 14rpx; border-radius: 8rpx; color: var(--brand); background: var(--paper-warm); font-size: 36rpx; }
.error-title { color: var(--ink); font-size: 25rpx; font-weight: 650; }
.error-action { margin-top: 8rpx; color: var(--brand); font-size: 20rpx; }
.inline-error { margin: 8rpx 24rpx; padding: 12rpx 16rpx; border-radius: 6rpx; color: var(--danger); background: var(--page-bg); font-size: 19rpx; text-align: center; }
.empty { text-align: center; padding: 64rpx; }
.empty-icon { font-size: 80rpx; display: block; margin-bottom: 16rpx; }
.empty-text { font-size: 28rpx; color: var(--ink-soft); display: block; margin-bottom: 16rpx; }
.empty-hint { font-size: 24rpx; color: var(--brand); }

.publish-fab { position: fixed; right: 28rpx; bottom: 148rpx; z-index: 120; display: flex; align-items: center; gap: 7rpx; padding: 13rpx 17rpx; border-radius: 6rpx; color: #FFF; background: var(--brand); box-shadow: none; }
.publish-fab image { display: block; width: 25rpx; height: 25rpx; object-fit: contain; filter: brightness(0) invert(1); }
.publish-fab text { font-size: 21rpx; font-weight: 650; }

.picker-mask { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 1200; display: flex; align-items: flex-end; }
.picker-panel { width: 100%; max-height: 80vh; overflow-y: auto; box-sizing: border-box; padding: 32rpx; padding-bottom: calc(32rpx + env(safe-area-inset-bottom)); background: var(--surface); border-radius: 8rpx 8rpx 0 0; }
.picker-header { display: flex; justify-content: space-between; margin-bottom: 24rpx; font-size: 32rpx; font-weight: bold; color: var(--ink); }
.picker-close { color: var(--ink-muted); padding: 4rpx; }
.picker-grid { display: flex; flex-wrap: wrap; gap: 12rpx; }
.picker-list { display: flex; flex-direction: column; }
.picker-opt { padding: 14rpx 28rpx; border-radius: 8rpx; font-size: 26rpx; background: var(--page-bg); color: var(--ink-soft); }
.picker-opt.active { background: rgba(90, 37, 48, 0.1); color: var(--brand); font-weight: bold; }

@keyframes fadeInUp { from { opacity: 0; transform: translateY(20rpx); } to { opacity: 1; transform: translateY(0); } }
@keyframes pulse { 0%, 100% { opacity: 0.6; } 50% { opacity: 1; } }

/* Quiet Intelligence: 把需求页从后台列表收拢为编辑式机会清单。 */
.page { color: var(--ink); background: var(--page-bg); padding-inline: 28rpx; }
.header { align-items: center; margin-bottom: 22rpx; }
.header-eyebrow { color: var(--ink-soft); font-size: 16rpx; font-weight: 500; letter-spacing: .15em; }
.header-title { color: var(--ink); font-family: "Songti SC", "STSong", serif; font-size: 45rpx; font-weight: 500; letter-spacing: -.02em; }
.header-action { width: auto; height: 58rpx; gap: 7rpx; padding: 0 16rpx; border-color: rgba(22, 25, 27, .12); border-radius: 8rpx; color: var(--brand); background: var(--surface); }
.header-action image { width: 25rpx; height: 25rpx; opacity: .85; }
.header-action text { font-size: 20rpx; font-weight: 600; }
.search-row { margin-bottom: 22rpx; }
.search-box { height: 76rpx; border-color: rgba(22, 25, 27, .11); border-radius: 8rpx; background: var(--surface); box-shadow: none; }
.search-box.focused { border-color: var(--ink-soft); box-shadow: 0 0 0 4rpx rgba(94, 98, 100, .08); }
.search-input { color: var(--ink); }
.search-btn, .saved-panel-close, .empty-hint, .error-action { color: var(--brand); }
.list-intro { margin-bottom: 19rpx; padding: 24rpx 2rpx; border-width: 1rpx 0; border-color: rgba(22, 25, 27, .12); border-radius: 0; background: transparent; box-shadow: none; }
.intro-kicker { display: block; margin-bottom: 7rpx; color: var(--warning); font-family: monospace; font-size: 14rpx; letter-spacing: .14em; }
.intro-title { color: var(--ink); font-family: "Songti SC", "STSong", serif; font-size: 29rpx; font-weight: 500; }
.intro-desc { color: var(--ink-subtle); font-size: 18rpx; }
.intro-live { color: var(--ink-soft); }
.live-dot { background: var(--ink); box-shadow: none; }
.intent-scroll { margin: 0 -28rpx 18rpx; padding: 0 28rpx; white-space: nowrap; }
.intent-row { display: inline-flex; align-items: center; gap: 9rpx; }
.intent-label { margin-right: 5rpx; color: var(--ink-muted); font-family: monospace; font-size: 15rpx; letter-spacing: .08em; }
.intent-chip { flex: 0 0 auto; white-space: nowrap; padding: 10rpx 15rpx; border: 1rpx solid rgba(22, 25, 27, .1); border-radius: 4rpx; color: var(--ink-soft); background: var(--surface); font-size: 19rpx; }
.intent-chip.active { border-color: var(--brand); color: var(--surface); background: var(--brand); }
.filter-bar { gap: 0; border-bottom: 1rpx solid rgba(22, 25, 27, .1); }
.filter-item { justify-content: flex-start; padding: 12rpx 10rpx 14rpx; border: 0; border-radius: 0; color: var(--ink-soft); background: transparent; }
.filter-item + .filter-item { border-left: 1rpx solid rgba(22, 25, 27, .08); }
.filter-item.active { color: var(--brand); background: var(--paper-rose); }
.hot-tag { border-color: rgba(22, 25, 27, .1); border-radius: 6rpx; color: var(--ink-soft); background: transparent; }
.saved-toolbar { border-color: rgba(22, 25, 27, .1); border-radius: 8rpx; background: var(--paper-warm); }
.saved-toolbar-title { color: var(--brand); }
.saved-toolbar-desc { color: var(--ink-subtle); }
.saved-toolbar-action { border-radius: 5rpx; color: var(--brand); background: var(--surface); }
.saved-panel { border-color: rgba(22, 25, 27, .1); border-radius: 8rpx; background: var(--surface); }
.demand-item { margin-bottom: 12rpx; padding: 23rpx 21rpx 19rpx; border-color: rgba(22, 25, 27, .1); border-radius: 8rpx; background: var(--surface); box-shadow: none; }
.company-mark, .brand-0, .brand-1, .brand-2, .brand-3 { border: 1rpx solid rgba(90, 37, 48, .14); border-radius: 7rpx; color: var(--brand); background: var(--paper-rose); }
.item-company { color: var(--ink-soft); font-weight: 600; }
.item-region, .item-time { color: var(--ink-muted); }
.match-badge { color: var(--olive); }
.match-badge text:first-child { font-family: Georgia, serif; font-size: 27rpx; font-weight: 500; }
.match-badge text:last-child { color: var(--ink-soft); }
.item-title { color: var(--ink); font-family: "Songti SC", "STSong", serif; font-size: 29rpx; font-weight: 600; line-height: 1.48; }
.item-cat-tag, .item-quote-tag { border-radius: 4rpx; background: var(--paper-warm); }
.item-cat-tag { color: var(--brand); }
.item-quote-tag { color: var(--warning); background: var(--paper-warm); }
.stat-val { color: var(--ink-soft); font-weight: 600; }
.stat-label { color: var(--ink-muted); }
.heat-indicator, .heat-hot, .heat-medium, .heat-normal { border-radius: 4rpx; background: var(--paper-warm); }
.heat-hot text, .heat-medium text, .heat-normal text { color: var(--ink-soft); font-size: 18rpx; font-weight: 500; }
.publish-fab { right: 30rpx; border-radius: 7rpx; background: var(--ink); box-shadow: none; }
.picker-mask { background: rgba(22, 25, 27, .36); }
.picker-panel { border-radius: 14rpx 14rpx 0 0; background: var(--page-bg); }
.picker-header { color: var(--ink); font-weight: 600; }
.picker-group-label { display: block; margin: 6rpx 0 12rpx; color: var(--ink-soft); font-family: monospace; font-size: 15rpx; letter-spacing: .1em; }
.picker-group-label.industry { margin-top: 26rpx; padding-top: 18rpx; border-top: 1rpx solid rgba(22, 25, 27, .09); color: var(--warning); }
.picker-opt { border-radius: 6rpx; color: var(--ink-soft); background: var(--paper-warm); }
.picker-opt.active { color: var(--surface); background: var(--brand); }
.empty-icon { display: flex; align-items: center; justify-content: center; width: 78rpx; height: 78rpx; margin: 0 auto 16rpx; border: 1rpx solid rgba(22, 25, 27, .1); border-radius: 8rpx; background: var(--surface); }
.empty-icon image { width: 36rpx; height: 36rpx; opacity: .7; }

/* 机会以清单阅读，不再像一组等待促销的商品卡。 */
.demand-list {
  gap: 0;
  border-top: 1rpx solid rgba(22, 25, 27, .10);
}
.demand-item {
  margin: 0 0 16rpx;
  padding: 28rpx;
  border: 1rpx solid rgba(22, 25, 27, .09);
  border-radius: 8rpx;
  background: var(--surface);
}
.demand-item:active { border-color: rgba(90, 37, 48, .30); background: var(--paper-warm); box-shadow: none; }
.item-top { margin-bottom: 18rpx; }
.company-mark,
.brand-0,
.brand-1,
.brand-2,
.brand-3 {
  width: 52rpx;
  height: 52rpx;
  margin-right: 14rpx;
  border-radius: 4rpx;
  font-family: Georgia, 'Times New Roman', serif;
  font-weight: 500;
}
.item-tag-row { margin-bottom: 17rpx; }
.item-bottom { padding-top: 2rpx; }
.heat-indicator { padding: 5rpx 9rpx; border: 1rpx solid rgba(22, 25, 27, .08); }
.publish-fab { right: 32rpx; bottom: 150rpx; min-width: 126rpx; min-height: 68rpx; justify-content: center; padding: 0 19rpx; border: 1rpx solid var(--ink); border-radius: 5rpx; color: #fff; box-shadow: none; }

/* 需求卡片在窄屏上优先保护内容列，筛选和统计不会把外层横向撑开。 */
.header > view:first-child,
.list-intro > view:first-child,
.saved-toolbar-copy,
.saved-panel-head > view:first-child,
.item-origin,
.origin-copy,
.demand-item,
.item-bottom,
.item-stats {
  min-width: 0;
}
.header > view:first-child,
.list-intro > view:first-child { flex: 1; overflow: hidden; }
.header-actions,
.intro-live,
.match-badge,
.heat-indicator { flex: 0 0 auto; }
.intro-title,
.intro-desc,
.item-title,
.item-company,
.item-region,
.item-time {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}
.intro-desc { white-space: nowrap; }
.item-title { overflow-wrap: anywhere; word-break: break-word; }
.item-tag-row { min-width: 0; }
.item-cat-tag,
.item-quote-tag { flex: 0 0 auto; white-space: nowrap; }
.item-time { min-width: 0; }
.item-stats { flex: 1; overflow: hidden; }
.stat-box { min-width: 0; }
.stat-label { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* 交互控件保持完整的触控面积，宽屏不再使用缩成半号的手机字级。 */
.demand-page .search-btn { display: flex; align-items: center; justify-content: center; min-width: 76rpx; min-height: 76rpx; padding: 0 18rpx; }
.demand-page .search-box, .demand-page .search-btn { border-radius: 6rpx; }
.demand-page .demand-item { border-radius: 8rpx; }
.demand-page .filter-bar { gap: 8rpx; padding-bottom: 12rpx; border-bottom: 0; }
.demand-page .filter-item { justify-content: space-between; min-height: 64rpx; border: 1rpx solid rgba(22, 25, 27, .12); border-radius: 6rpx; background: var(--surface); font-size: 24rpx; }
.demand-page .filter-item.active .filter-arrow { color: inherit; }
@media (min-width: 561px) {
  .demand-page { padding: 18px 28px 0; }
  .header-title { font-size: 28px; }
  .search-input, .item-company, .search-btn { font-size: 14px; }
  .filter-item, .hot-tag, .intent-chip { font-size: 12px; }
  .item-title { font-size: 20px; }
  .item-region, .item-time, .stat-label, .item-cat-tag, .item-quote-tag { font-size: 12px; }
  .stat-val { font-size: 15px; }
  .intro-title { font-size: 17px; }
  .intro-desc { font-size: 12px; }
  .demand-page .demand-item { padding: 20px; }
  .demand-page .search-btn, .demand-page .search-box { min-height: 42px; }
  .demand-page .filter-item { min-height: 36px; }
}
.project-entry{display:flex;justify-content:space-between;align-items:center;margin:20rpx 28rpx;padding:28rpx;border:1rpx solid var(--accent-light);background:var(--surface);border-radius:8rpx;color:var(--brand)}.project-entry-title{display:block;font-size:30rpx;font-weight:700}.project-entry-sub{display:block;font-size:23rpx;margin-top:7rpx;color:var(--ink-subtle)}.public-projects{margin:18rpx 28rpx;padding:25rpx;background:#fff;border-radius:8rpx;border:1rpx solid var(--surface-muted)}.public-heading{font-size:29rpx;font-weight:700}.public-row{display:flex;justify-content:space-between;gap:12rpx;padding:20rpx 0;border-bottom:1rpx solid var(--surface-muted);font-size:26rpx}.public-meta{color:var(--ink-subtle);font-size:23rpx;white-space:nowrap}
.public-actions, .public-status { display: flex; flex-wrap: wrap; align-items: center; gap: 10rpx; margin-top: 12rpx; }
.public-actions button, .public-status button { min-height: 72rpx; margin: 0; padding: 0 20rpx; color: #582631; background: #f7eeeb; font-size: 25rpx; }
/* #ifdef H5 */
.public-project-rows.expanded { max-height: 32vh; overflow-y: auto; }
/* Only the demand hall; leave chat and the login page unchanged. */
.demand-page .demand-ai-inline{display:none}
.demand-page .list-scroll{flex:1 1 0%;min-height:0;height:0}
@media(max-width:560px){
 .demand-page .list-intro,.demand-page .publish-fab,.demand-page .ai-floating-entry{display:none!important}
 .demand-page .header-actions{display:flex;align-items:center;gap:8px;flex:0 0 auto}
 .demand-page .demand-ai-inline,.demand-page .header-actions .header-action{display:inline-flex;align-items:center;justify-content:center;min-height:44px;box-sizing:border-box}
 .demand-page .demand-ai-inline{padding:0 11px;border:1px solid #c9b4a0;border-radius:8px;background:#fffaf4;color:#582631;font:600 13px system-ui,sans-serif;cursor:pointer}
 .demand-page .filter-bar{flex:none;margin:0 0 10px;padding-bottom:0}
 .demand-page .filter-bar .filter-item{min-height:48px!important;padding:8px 6px;box-sizing:border-box;color:#342b26}
 .demand-page .project-entry,.demand-page .public-projects{margin-left:0;margin-right:0}
}
/* #endif */
/* #ifdef MP-WEIXIN */
.page.demand-page { min-height: 0; }
.page.demand-page .native-demand-scroll { display: block; width: 100%; height: 0; min-height: 0; flex: 1 1 0%; }
.page.demand-page .native-demand-results { padding: 0 0 calc(108rpx + env(safe-area-inset-bottom)); }
.page.demand-page .filter-bar { flex-wrap: wrap; gap: 10rpx; padding-bottom: 0; }
.page.demand-page .filter-item { flex: 1 1 35%; min-height: 88rpx; padding: 12rpx 18rpx; box-sizing: border-box; border: 1rpx solid #cbbb9f; border-radius: 12rpx; color: #292522; background: #fff; font-size: 27rpx; font-weight: 600; }
.page.demand-page .filter-item.active { color: #53242c; border-color: #9d6470; background: #f5e6e9; }
.page.demand-page .mp-filter-toggle { display: flex; }
.page.demand-page .advanced-filters { max-height: none; }
.page.demand-page .project-entry, .page.demand-page .public-projects { margin: 12rpx 0; }
.page.demand-page .public-projects { padding: 18rpx; }
.page.demand-page .public-row { flex-wrap: wrap; }
.page.demand-page .public-meta { color: #585149; white-space: normal; }
/* #endif */
</style>
