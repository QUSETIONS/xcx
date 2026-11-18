<template>
  <view class="page">
    <view class="header">
      <text class="header-title">{{ t('user.myDemand') }}</text>
    </view>

    <scroll-view class="list-scroll" scroll-y :refresher-enabled="true" :refresher-triggered="refreshing" @refresherrefresh="onRefresh">
      <view v-if="loading && !list.length" class="loading"><text>{{ t('common.loading') }}</text></view>
      <view class="demand-list" :class="{ 'animate-in': animated }">
        <view class="demand-item card-press" v-for="(item, idx) in list" :key="item._id" @tap="goDetail(item._id)"
          :class="{ 'fade-in': animated }" :style="{ animationDelay: (idx * 0.08) + 's' }">
          <view class="item-top">
            <text class="item-title">{{ item.title }}</text>
            <view class="status-tag" :class="'status-' + item.status"><text>{{ statusMap[item.status] || item.status }}</text></view>
          </view>
          <view class="item-meta">
            <text class="item-cat">{{ categoryName(item.category_id, item.category_name) }}</text>
            <text class="item-region">{{ regionName(item.region) }}</text>
          </view>
          <view class="item-stats">
            <view class="stat-box card-press"><image class="stat-icon" src="/static/icons/eye.svg"/><text>{{ item.view_count }}</text></view>
            <view class="stat-box card-press"><image class="stat-icon" src="/static/icons/handshake.svg"/><text>{{ item.lead_count }}</text></view>
            <text class="item-time">{{ formatDate(item.publish_time) }}</text>
          </view>
        </view>
      </view>
      <view v-if="loading && list.length" class="loading"><text>{{ t('common.loading') }}</text></view>
      <view v-if="!list.length && !loading" class="empty">
        <image class="empty-icon" src="/static/icons/edit.svg" mode="aspectFit" />
        <text class="empty-text">{{ t('user.emptyDemand') }}</text>
        <text class="empty-btn" @tap="goPublish">{{ t('demand.publish') }}</text>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { demandStatusMap as statusMap } from '@/utils/i18n-maps'
import { bridge } from '@/api/bridge'
import { useList } from '@/hooks/useList'
import { formatDate } from "@/utils/util"
import { useNavTitle } from '@/hooks/useNavTitle'
import { categoryName, regionName } from '@/utils/i18n-maps'
import { t } from '@/i18n'
useNavTitle('titles.myDemands')

const animated = ref(true)
const { list, loading, refreshing, load: loadList, refresh } = useList(
  (params) => bridge.demand.myDemands({ ...params, page: 1, pageSize: 100 }),
  100
)
function goDetail(id) { uni.navigateTo({ url: `/pages/demand/detail?id=${id}` }) }
function goPublish() { uni.navigateTo({ url: '/pages/demand/publish' }) }
function onRefresh() { refresh() }
onMounted(() => loadList(true))
</script>

<style lang="scss" scoped>
.page { display: flex; flex-direction: column; width: 100%; height: 100vh; min-height: 0; overflow-x: hidden; background: var(--page-bg); padding-bottom: 120rpx; box-sizing: border-box; }
/* #ifdef H5 */
.page { height: calc(100vh - 44px); }
/* #endif */
.header { padding: 24rpx; }
.header-title { font-size: 36rpx; font-weight: bold; color: var(--ink); }

.list-scroll { flex: 1; min-height: 0; height: auto; padding: 0 24rpx; }
.demand-list { display: flex; flex-direction: column; opacity: 0; }
.animate-in { opacity: 1; transition: opacity 0.5s ease-out; }
.demand-item { margin-bottom: 12rpx; background: var(--surface); border-radius: 8rpx; padding: 20rpx; box-shadow: none; opacity: 0; }
.fade-in { opacity: 1; animation: fadeInUp 0.4s ease-out both; }

.item-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8rpx; }
.item-title { font-size: 28rpx; font-weight: bold; color: var(--ink); flex: 1; }
.status-tag { font-size: 20rpx; padding: 4rpx 12rpx; border-radius: 8rpx; }
.status-published { background: rgba(82, 97, 83, 0.1); color: var(--olive); }
.status-pending { background: rgba(164, 123, 66, 0.1); color: var(--warning); }
.status-draft { background: var(--page-bg); color: var(--ink-subtle); }

.item-meta { display: flex; margin-bottom: 8rpx; }
.item-cat { font-size: 24rpx; color: var(--ink-soft); }
.item-region { font-size: 22rpx; color: var(--ink-muted); }
.item-stats { display: flex; align-items: center; }
.stat-box { display: flex; align-items: center; }
.stat-icon { display: block; width: 27rpx; height: 27rpx; margin-right: 5rpx; object-fit: contain; }
.stat-box text { font-size: 22rpx; color: var(--ink-subtle); }
.item-time { margin-left: auto; font-size: 22rpx; color: var(--ink-muted); }

.empty { text-align: center; padding: 64rpx; }
.empty-icon { display: inline-flex; align-items: center; justify-content: center; width: 72rpx; height: 72rpx; margin-bottom: 16rpx; font-size: 42rpx; line-height: 1; }
.empty-text { font-size: 28rpx; color: var(--ink-subtle); display: block; margin-bottom: 16rpx; }
.empty-btn { font-size: 24rpx; color: var(--brand); background: rgba(90, 37, 48, 0.1); padding: 12rpx 32rpx; border-radius: 8rpx; display: inline-flex; }
.loading { text-align: center; padding: 32rpx; font-size: 24rpx; color: var(--ink-subtle); }

@keyframes fadeInUp { from { opacity: 0; transform: translateY(20rpx); } to { opacity: 1; transform: translateY(0); } }

/* 需求标题和统计列在窄屏下允许收缩，避免状态标签把卡片撑出边界。 */
.header,
.item-top,
.item-meta,
.item-stats,
.demand-item,
.item-title { min-width: 0; }
.header { flex: 0 0 auto; }
.item-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.status-tag,
.item-time { flex: 0 0 auto; white-space: nowrap; }
.item-meta { overflow: hidden; }
.item-cat,
.item-region { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.item-cat { flex: 1; }
.item-region { flex: 0 1 42%; text-align: right; }
.item-stats { overflow: hidden; }
.stat-box { min-width: 0; }
.stat-box text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

@media (max-width: 360px) {
  .page { padding-right: 18rpx; padding-left: 18rpx; }
  .list-scroll { padding-right: 18rpx; padding-left: 18rpx; }
  .demand-item { padding-right: 16rpx; padding-left: 16rpx; }
}
</style>
