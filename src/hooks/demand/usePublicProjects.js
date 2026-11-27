import { computed, ref } from 'vue'
import { bridge } from '@/api/bridge'

export function usePublicProjects() {
  const publicProjects = ref([])
  const publicProjectsTotal = ref(0)
  const publicProjectsExpanded = ref(false)
  const publicProjectsLoading = ref(false)
  const publicProjectsHasMore = ref(false)
  const publicProjectsError = ref(false)
  // 后端按是否登录决定是否包含「会员可见」项目，并用 member_view 告知当前看到的范围。
  const publicProjectsMemberView = ref(false)
  const retryPublicProjectsReset = ref(true)
  let publicProjectsPage = 0

  const visiblePublicProjects = computed(() =>
    publicProjectsExpanded.value ? publicProjects.value : publicProjects.value.slice(0, 3)
  )

  async function loadPublicProjects(reset = true) {
    if (publicProjectsLoading.value || (!reset && !publicProjectsHasMore.value)) return
    publicProjectsLoading.value = true
    retryPublicProjectsReset.value = reset
    publicProjectsError.value = false
    const page = reset ? 1 : publicProjectsPage + 1
    try {
      const data = await bridge.projects.publicList({ page, pageSize: 30 })
      if (!Array.isArray(data?.list)) throw new Error('invalid public project response')
      const rows = reset ? data.list : [...publicProjects.value, ...data.list]
      publicProjects.value = [...new Map(rows.map((item) => [item.id, item])).values()]
      publicProjectsTotal.value = Math.max(Number(data.total) || 0, publicProjects.value.length)
      publicProjectsHasMore.value = data.has_more === true && data.list.length > 0
      publicProjectsMemberView.value = data.member_view === true
      publicProjectsPage = page
    } catch {
      publicProjectsError.value = true
    } finally {
      publicProjectsLoading.value = false
    }
  }

  return {
    publicProjects,
    publicProjectsTotal,
    publicProjectsExpanded,
    publicProjectsLoading,
    publicProjectsHasMore,
    publicProjectsError,
    publicProjectsMemberView,
    retryPublicProjectsReset,
    visiblePublicProjects,
    loadPublicProjects
  }
}
