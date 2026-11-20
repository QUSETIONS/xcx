import { quoteLabel, categoryName, companyName } from '@/utils/i18n-maps'

export const COLLABORATION_INTENTS = [
  { label: '找投资人', keyword: '投资人' },
  { label: '找业务下游', keyword: '下游客户' },
  { label: '找供应链', keyword: '供应链' },
  { label: '找技术合作', keyword: '技术合作' },
  { label: '找渠道', keyword: '渠道' },
  { label: '找人才', keyword: '人才' }
]

export const DEFAULT_HOT_KEYWORDS = ['投融资', '产业合作', '客户拓展', '供应链', '技术合作', '渠道', '人才', '专业服务']

export function formatQuote(type) {
  return quoteLabel(type)
}

export function categoryId(item) {
  return item?.id || item?._id || ''
}

export function categoryNumber(item) {
  return Number(String(categoryId(item)).match(/(\d+)$/)?.[1] || 0)
}

export function formatCount(n) {
  const value = Number(n || 0)
  return value >= 10000 ? (value / 10000).toFixed(1) + 'w' : value >= 1000 ? (value / 1000).toFixed(1) + 'k' : value
}

export function getHeatClass(item) {
  const v = item?.view_count || 0
  if (v >= 2000) return 'heat-hot'
  if (v >= 500) return 'heat-medium'
  return 'heat-normal'
}

export function getHeatLevel(item, translate) {
  const v = item?.view_count || 0
  if (v >= 2000) return translate('listPage.heatHot')
  if (v >= 500) return translate('listPage.heatMedium')
  return translate('listPage.heatNormal')
}

export function getCompanyInitial(item) {
  return (companyName(item?.company_name) || '企').trim().slice(0, 1)
}

export function buildSearchPayload({ keyword, currentCatName, currentCat, currentRegion, currentQuoteType, currentSort }) {
  const trimmedKeyword = String(keyword || '').trim()
  return {
    name: [trimmedKeyword, currentCatName, currentRegion || '全国'].filter(Boolean).join(' · '),
    keyword: trimmedKeyword,
    category_id: currentCat || '',
    region: currentRegion || '',
    quote_type: currentQuoteType || '',
    sort: currentSort || 'latest'
  }
}

export function hasSearchCondition(payload) {
  return Boolean(
    payload?.keyword ||
    payload?.category_id ||
    (payload?.region && payload.region !== '全国') ||
    payload?.quote_type
  )
}

export function savedSearchSummary(saved) {
  const parts = [
    saved?.keyword,
    saved?.category_id && categoryName(saved.category_id),
    saved?.region || '全国',
    saved?.quote_type && quoteLabel(saved.quote_type)
  ].filter(Boolean)
  return parts.join(' · ')
}

export function readStoredFilters() {
  try {
    const stored = uni.getStorageSync('demand_list_filters')
    if (stored && typeof stored === 'object') {
      return {
        keyword: stored.keyword || '',
        currentCat: stored.currentCat || null,
        currentRegion: stored.currentRegion || null,
        currentQuoteType: stored.currentQuoteType || null,
        currentSort: stored.currentSort || 'latest'
      }
    }
  } catch {
    // 存储不可用时回退默认筛选
  }
  return null
}

export function writeStoredFilters(filters) {
  try {
    uni.setStorageSync('demand_list_filters', filters)
  } catch {
    // 忽略受限环境写入失败
  }
}

export function consumeStoredCategoryFilter() {
  try {
    const storedCategory = uni.getStorageSync('demand_category_filter')
    if (storedCategory) {
      uni.removeStorageSync('demand_category_filter')
      return storedCategory
    }
  } catch {
    // 忽略存储读取失败
  }
  return null
}

export function readSearchHistory() {
  try {
    const raw = uni.getStorageSync('demand_search_history') || '[]'
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.slice(0, 5) : []
  } catch {
    return []
  }
}

export function writeSearchHistory(list) {
  try {
    uni.setStorageSync('demand_search_history', JSON.stringify(list))
  } catch {
    // 忽略受限环境写入失败
  }
}
