<template>
  <view class="page">
    <view class="header">
      <text class="header-title">{{ t('titles.leadManage') }}</text>
      <view class="filter-btn" :class="{ active: statusFilter }" @tap="showStatusPicker = true"><text>{{ statusFilter ? statusMap[statusFilter] : t('admin.allStatus') }}</text></view>
    </view>

    <scroll-view class="list-scroll" scroll-y :refresher-enabled="true" :refresher-triggered="refreshing" @refresherrefresh="onRefresh">
      <view v-if="loading && !filteredList.length" class="loading"><text>{{ t('common.loading') }}</text></view>
      <view class="lead-list" :class="{ 'animate-in': animated }">
        <view class="lead-item card-press" v-for="(item, idx) in filteredList" :key="item._id" @tap="goDemand(item.demand_id)"
          :class="{ 'fade-in': animated }" :style="{ animationDelay: (idx * 0.08) + 's' }">
          <view class="lead-top">
            <text class="lead-contact">{{ item.contact_name }}</text>
            <view class="status-tag" :class="'status-' + item.status"><text>{{ statusMap[item.status] || item.status }}</text></view>
          </view>
          <text class="lead-phone">{{ item.phone }}</text>
          <text class="lead-msg" v-if="item.message">{{ item.message }}</text>
          <view class="lead-note" v-if="item.admin_note"><text>运营备注：{{ item.admin_note }}</text></view>
          <view class="lead-bottom">
            <text class="lead-demand">{{ t('admin.demandPrefix') }}{{ item.demand_title || item.demand_id }}</text>
            <text class="lead-time">{{ formatDate(item.created_at) }}</text>
          </view>
          <view class="lead-actions">
            <view class="action-btn" @tap.stop="updateStatus(item, 'contacted')"><text>{{ t('admin.contacted') }}</text></view>
            <view class="action-btn success" @tap.stop="updateStatus(item, 'deal')"><text>{{ t('admin.deal') }}</text></view>
            <view class="action-btn warn" @tap.stop="updateStatus(item, 'invalid')"><text>{{ t('admin.invalid') }}</text></view>
            <view class="action-btn note" @tap.stop="editNote(item)"><text>{{ item.admin_note ? '编辑备注' : '添加备注' }}</text></view>
          </view>
        </view>
      </view>
      <view v-if="loading && filteredList.length" class="loading"><text>{{ t('common.loading') }}</text></view>
      <view v-if="!filteredList.length && !loading" class="empty"><text>{{ t('admin.emptyLead') }}</text></view>
    </scroll-view>

    <view v-if="showStatusPicker" class="picker-mask" @tap="showStatusPicker = false">
      <view class="picker-panel" @tap.stop>
        <view class="picker-header"><text>{{ t('admin.selectStatus') }}</text></view>
        <view class="picker-grid">
          <view class="picker-opt" :class="{ active: !statusFilter }" @tap="selectStatus('')"><text>{{ t('common.all') }}</text></view>
          <view class="picker-opt" :class="{ active: statusFilter === k }" v-for="(v, k) in statusMap" :key="k" @tap="selectStatus(k)"><text>{{ v }}</text></view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { leadStatusMap as statusMap } from '@/utils/i18n-maps'
import { bridge } from '@/api/bridge'
import { useList } from '@/hooks/useList'
import { formatDate } from "@/utils/util"
import { useNavTitle } from '@/hooks/useNavTitle'
import { t } from '@/i18n'
useNavTitle('titles.leadManage')

const statusFilter = ref('')
const showStatusPicker = ref(false)
const animated = ref(true)

const { list: allLeads, loading, refreshing, load: loadList, refresh } = useList(
  (params) => bridge.admin.leads.list({ ...params, page: 1, pageSize: 100, status: statusFilter.value || undefined }),
  100
)
const filteredList = computed(() => {
  let list = allLeads.value
  if (statusFilter.value) list = list.filter(l => l.status === statusFilter.value)
  return list
})

function onRefresh() { refresh() }
function selectStatus(status) {
  statusFilter.value = status
  showStatusPicker.value = false
  loadList(true)
}
onMounted(() => loadList(true))
function goDemand(id) { uni.navigateTo({ url: `/pages/demand/detail?id=${id}` }) }
async function updateStatus(item, newStatus) {
  try {
    const updated = await bridge.admin.leads.updateStatus(item._id, newStatus)
    if (updated) Object.assign(item, updated)
    uni.showToast({ title: t('admin.statusUpdated').replace('{status}', statusMap.value[newStatus]), icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error?.message || t('common.loadFailed'), icon: 'none' })
  }
}
function editNote(item) {
  uni.showModal({
    title: '编辑运营备注',
    editable: true,
    content: item.admin_note || '',
    placeholderText: '记录跟进重点、处理结果或下一步动作',
    success: async (res) => {
      if (!res.confirm) return
      try {
        const updated = await bridge.admin.leads.updateNote(item._id, res.content || '')
        if (updated) Object.assign(item, updated)
        uni.showToast({ title: '备注已保存', icon: 'success' })
      } catch (error) {
        uni.showToast({ title: error?.message || t('common.loadFailed'), icon: 'none' })
      }
    }
  })
}
</script>

<style lang="scss" scoped>
.page { min-height: 100vh; background: var(--page-bg); padding-bottom: 120rpx; }
.header { padding: 24rpx; display: flex; justify-content: space-between; align-items: center; }
.header-title { font-size: 36rpx; font-weight: bold; color: var(--ink); }
.filter-btn { padding: 10rpx 20rpx; background: var(--surface); border-radius: 8rpx; font-size: 24rpx; color: var(--ink-soft); box-shadow: none; }
.filter-btn.active { background: rgba(90, 37, 48, 0.1); color: var(--brand); }

.list-scroll { height: calc(100vh - 100rpx); padding: 0 24rpx; }
.lead-list { display: flex; flex-direction: column; opacity: 0; }
.animate-in { opacity: 1; transition: opacity 0.5s ease-out; }
.lead-item { margin-bottom: 12rpx; background: var(--surface); border-radius: 6rpx; padding: 20rpx; box-shadow: none; opacity: 0; }
.fade-in { opacity: 1; animation: fadeInUp 0.4s ease-out both; }

.lead-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8rpx; }
.lead-contact { font-size: 28rpx; font-weight: bold; color: var(--ink); }
.status-tag { font-size: 20rpx; padding: 4rpx 12rpx; border-radius: 8rpx; }
.status-new { background: rgba(90, 37, 48, 0.1); color: var(--brand); }
.status-contacted { background: rgba(164, 123, 66, 0.1); color: var(--warning); }
.status-deal { background: rgba(82, 97, 83, 0.1); color: var(--olive); }
.status-invalid { background: var(--page-bg); color: var(--ink-subtle); }
.lead-phone { font-size: 24rpx; color: var(--ink-soft); display: block; margin-bottom: 8rpx; }
.lead-msg { font-size: 24rpx; color: var(--ink-subtle); display: block; margin-bottom: 8rpx; line-height: 1.4; }
.lead-bottom { display: flex; justify-content: space-between; margin-bottom: 12rpx; }
.lead-demand { font-size: 22rpx; color: var(--ink-subtle); }
.lead-time { font-size: 22rpx; color: var(--ink-muted); }
.lead-actions { display: flex; flex-wrap: wrap; gap: 8rpx; padding-top: 12rpx; border-top: 1rpx solid var(--page-bg); }
.action-btn { padding: 8rpx 16rpx; background: var(--page-bg); border-radius: 6rpx; font-size: 22rpx; color: var(--ink-soft); }
.action-btn.success { background: rgba(82, 97, 83, 0.1); color: var(--olive); }
.action-btn.warn { background: var(--page-bg); color: var(--ink-subtle); }
.action-btn.note { background: var(--paper-warm); color: var(--brand); }
.lead-note { display: block; margin-bottom: 10rpx; padding: 10rpx 12rpx; border-radius: 10rpx; color: var(--warning); background: var(--page-bg); font-size: 22rpx; line-height: 1.45; }
.empty { text-align: center; padding: 64rpx; font-size: 28rpx; color: var(--ink-subtle); }
.loading { text-align: center; padding: 32rpx; font-size: 24rpx; color: var(--ink-subtle); }

.picker-mask { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 1200; display: flex; align-items: flex-end; }
.picker-panel { width: 100%; padding: 32rpx; background: var(--surface); border-radius: 8rpx 8rpx 0 0; }
.picker-header { font-size: 32rpx; font-weight: bold; color: var(--ink); margin-bottom: 24rpx; }
.picker-grid { display: flex; flex-wrap: wrap; }
.picker-opt { padding: 14rpx 28rpx; border-radius: 8rpx; font-size: 26rpx; background: var(--page-bg); color: var(--ink-soft); }
.picker-opt.active { background: rgba(90, 37, 48, 0.1); color: var(--brand); font-weight: bold; }

@keyframes fadeInUp { from { opacity: 0; transform: translateY(20rpx); } to { opacity: 1; transform: translateY(0); } }
/* 后台列表统一采用“固定页面 + 剩余空间滚动”，操作按钮和长文本按内容收缩。 */
.page { display: flex; flex-direction: column; width: 100%; height: 100vh; min-height: 0; overflow-x: hidden; box-sizing: border-box; }
/* #ifdef H5 */
.page { height: calc(100vh - 44px); }
/* #endif */
.header, .list-scroll, .lead-item, .lead-top, .lead-bottom { min-width: 0; }
.header { flex: 0 0 auto; gap: 14rpx; }
.header-title, .lead-contact, .lead-demand, .lead-msg, .lead-note { max-width: 100%; overflow-wrap: anywhere; word-break: break-word; }
.filter-btn, .status-tag, .action-btn { flex: 0 0 auto; white-space: nowrap; }
.list-scroll { flex: 1; min-height: 0; height: auto; max-width: 100%; box-sizing: border-box; }
.lead-top, .lead-bottom { gap: 12rpx; }
.lead-contact, .lead-demand, .lead-time { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lead-msg, .lead-note { display: block; }
.lead-actions { max-width: 100%; }
</style>
