import { ref } from 'vue'
import { bridge } from '@/api/bridge'
import { hasStoredAccessToken } from '@/utils/session'
import { buildSearchPayload, hasSearchCondition } from '@/hooks/demand/list-helpers'

export function useSavedSearches({
  keyword,
  currentCat,
  currentCatName,
  currentRegion,
  currentQuoteType,
  currentSort,
  persistFilters,
  loadList
}) {
  const savedSearches = ref([])
  const savedSearchesLoading = ref(false)
  const showSavedSearches = ref(false)
  const checkingSavedIds = ref(new Set())

  async function fetchSavedSearches() {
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

  function savedActionLabel(saved) {
    const id = saved?.id || saved?._id
    if (checkingSavedIds.value.has(id)) return '检查中…'
    return Number(saved?.new_count || 0) > 0 ? `新需求 ${saved.new_count}` : '检查新需求'
  }

  async function saveCurrentSearch() {
    if (!hasStoredAccessToken()) {
      uni.showToast({ title: '登录后可保存筛选', icon: 'none' })
      return
    }
    const payload = buildSearchPayload({
      keyword: keyword.value,
      currentCatName: currentCatName.value,
      currentCat: currentCat.value,
      currentRegion: currentRegion.value,
      currentQuoteType: currentQuoteType.value,
      currentSort: currentSort.value
    })
    if (!hasSearchCondition(payload)) {
      uni.showToast({ title: '先选一个关键词或筛选条件', icon: 'none' })
      return
    }
    try {
      const saved = await bridge.search.save(payload)
      if (saved) {
        savedSearches.value = [
          saved,
          ...savedSearches.value.filter((item) => (item.id || item._id) !== (saved.id || saved._id))
        ]
      }
      showSavedSearches.value = true
      uni.showToast({ title: '已保存，下次可检查新需求', icon: 'none' })
    } catch (error) {
      uni.showToast({ title: error?.message || '保存失败，请稍后重试', icon: 'none' })
    }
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
    } catch (error) {
      uni.showToast({ title: error?.message || '检查失败，请稍后重试', icon: 'none' })
    } finally {
      const next = new Set(checkingSavedIds.value)
      next.delete(id)
      checkingSavedIds.value = next
    }
  }

  function removeSavedSearch(saved) {
    const id = saved?.id || saved?._id
    if (!id) return
    uni.showModal({
      title: '删除这条筛选？',
      content: '删除后不会影响需求大厅里的公开需求。',
      confirmText: '删除',
      confirmColor: '#9E3B3B',
      success: async ({ confirm }) => {
        if (!confirm) return
        try {
          await bridge.search.removeSaved(id)
          savedSearches.value = savedSearches.value.filter((item) => (item.id || item._id) !== id)
          uni.showToast({ title: '已删除', icon: 'none' })
        } catch (error) {
          uni.showToast({ title: error?.message || '删除失败，请稍后重试', icon: 'none' })
        }
      }
    })
  }

  return {
    savedSearches,
    savedSearchesLoading,
    showSavedSearches,
    checkingSavedIds,
    fetchSavedSearches,
    savedActionLabel,
    saveCurrentSearch,
    applySavedSearch,
    checkSavedSearch,
    removeSavedSearch
  }
}
