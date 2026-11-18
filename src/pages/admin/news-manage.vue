<template>
  <view class="page">
    <view class="header">
      <text class="title">资讯管理</text>
      <view class="add-btn" @tap="goAdd">+ 新增</view>
    </view>

    <!-- 自动流水线每天产出草稿，所以待审数量要一眼可见，否则内容会一直堆在草稿里 -->
    <view class="filters">
      <text v-for="tab in NEWS_STATUS_TABS" :key="tab.key" class="filter" :class="{ active: filter === tab.key }" @tap="filter = tab.key">{{ tab.label }}{{ tab.key === 'draft' && draftCount ? ` ${draftCount}` : '' }}</text>
      <text class="filter-hint">{{ filtered.length }} 条</text>
    </view>

    <scroll-view class="list-scroll" scroll-y>
      <view v-for="item in filtered" :key="newsItemKey(item)" class="item">
        <view class="item-head">
          <text class="item-title">{{ item.title }}</text>
          <text class="status-chip" :class="item.status">{{ newsStatusLabel(item.status) }}</text>
        </view>
        <view v-if="isAutoNews(item)" class="auto-note"><text class="auto-tag">自动抓取</text><text class="auto-text">来源为公开信息，发布前请核对原文</text></view>
        <text class="item-desc">{{ item.summary }}</text>
        <view class="item-meta">
          <text>{{ item.source_name || '站内' }}</text>
          <text>{{ item.published_at }}</text>
          <text v-if="item.source_url" class="link" @tap="copySource(item)">原文链接</text>
        </view>
        <view class="actions">
          <text v-if="item.status === 'draft'" class="primary" @tap="publish(item)">发布</text>
          <text @tap="edit(item)">编辑</text>
          <text v-if="item.status !== 'disabled'" class="danger" @tap="remove(item)">下线</text>
        </view>
      </view>
      <view v-if="!filtered.length" class="empty">{{ filter === 'draft' ? '没有待审资讯' : '暂无资讯' }}</view>
    </scroll-view>
  </view>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { bridge } from '@/api/bridge'
import { useNavTitle } from '@/hooks/useNavTitle'
import { NEWS_STATUS_TABS, countDraftNews, isAutoNews, newsItemKey, newsStatusLabel, selectNewsRows } from '@/utils/news-review'
useNavTitle('titles.newsManage')

const list = ref([])
const filter = ref('draft')

const draftCount = computed(() => countDraftNews(list.value))
const filtered = computed(() => selectNewsRows(list.value, filter.value))

async function load() { list.value = await bridge.admin.news.list() || [] }
onMounted(load)

function goAdd() { uni.navigateTo({ url: '/pages/admin/news-edit' }) }
function edit(item) { uni.navigateTo({ url: `/pages/admin/news-edit?id=${newsItemKey(item)}` }) }

function copySource(item) {
  if (!item.source_url) return
  uni.setClipboardData({ data: item.source_url, success: () => uni.showToast({ title: '原文链接已复制', icon: 'none' }) })
}

function publish(item) {
  uni.showModal({
    title: '确认发布',
    content: `发布后公开端立即可见。确定发布「${item.title}」吗？`,
    success: async ({ confirm }) => {
      if (!confirm) return
      try {
        await bridge.admin.news.update(newsItemKey(item), { status: 'published' })
        await load()
        uni.showToast({ title: '已发布', icon: 'success' })
      } catch (error) { uni.showToast({ title: error?.message || '发布失败', icon: 'none' }) }
    }
  })
}

function remove(item) {
  uni.showModal({ title: '确认下线', content: `确定下线「${item.title}」吗？下线后公开端不再展示。`, success: async ({ confirm }) => {
    if (!confirm) return
    try { await bridge.admin.news.delete(newsItemKey(item)); await load(); uni.showToast({ title: '已下线', icon: 'success' }) }
    catch (error) { uni.showToast({ title: error?.message || '操作失败', icon: 'none' }) }
  }})
}
</script>

<style lang="scss" scoped>
.page { min-height: 100vh; padding-bottom: 80rpx; background: var(--page-bg); }
.header { display: flex; align-items: center; justify-content: space-between; padding: 24rpx 24rpx 12rpx; }
.title { color: var(--ink); font-size: 36rpx; font-weight: 700; }
.add-btn { padding: 12rpx 22rpx; border-radius: 8rpx; color: #fff; background: var(--brand); font-size: 24rpx; }
.filters { display: flex; align-items: center; gap: 12rpx; padding: 0 24rpx 12rpx; }
.filter { padding: 8rpx 18rpx; border-radius: 8rpx; color: var(--ink-soft); background: var(--surface); font-size: 24rpx; }
.filter.active { color: var(--brand); background: rgba(90, 37, 48, .1); font-weight: 700; }
.filter-hint { margin-left: auto; color: var(--ink-subtle); font-size: 22rpx; }
.list-scroll { height: calc(100vh - 190rpx); padding: 0 24rpx; box-sizing: border-box; }
.item { margin-bottom: 16rpx; padding: 20rpx; border-radius: 8rpx; background: var(--surface); box-shadow: none; }
.item-head { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.item-title { color: var(--ink); font-size: 29rpx; font-weight: 700; }
.status-chip { flex: 0 0 auto; padding: 4rpx 14rpx; border-radius: 10rpx; color: var(--ink-subtle); background: var(--page-bg); font-size: 20rpx; }
.status-chip.published { color: var(--olive); background: var(--page-bg); }
.status-chip.draft { color: var(--warning); background: var(--surface-muted); }
.status-chip.disabled { color: var(--ink-subtle); background: var(--page-bg); }
.auto-note { display: flex; align-items: center; gap: 10rpx; margin-top: 12rpx; }
.auto-tag { padding: 3rpx 12rpx; border-radius: 8rpx; color: var(--brand); background: var(--paper-rose-deep); font-size: 20rpx; }
.auto-text { color: var(--ink-subtle); font-size: 21rpx; }
.item-desc { display: block; margin-top: 10rpx; color: var(--ink-soft); font-size: 24rpx; }
.item-meta { display: flex; align-items: center; margin-top: 14rpx; color: var(--ink-subtle); font-size: 22rpx; gap: 14rpx; }
.link { color: var(--brand); text-decoration: underline; }
.actions { display: flex; gap: 16rpx; margin-top: 16rpx; }
.actions text { padding: 7rpx 16rpx; border-radius: 8rpx; color: var(--brand); background: var(--paper-warm); font-size: 23rpx; }
.actions .primary { color: var(--surface); background: var(--brand); font-weight: 700; }
.actions .danger { color: var(--danger); background: rgba(158, 59, 59, .08); }
.empty { padding: 80rpx; color: var(--ink-subtle); text-align: center; font-size: 28rpx; }

.page { display: flex; flex-direction: column; width: 100%; height: 100vh; min-height: 0; overflow-x: hidden; box-sizing: border-box; }
/* #ifdef H5 */
.page { height: calc(100vh - 44px); }
/* #endif */
.header, .filters, .list-scroll, .item, .item-head, .item-meta, .actions { min-width: 0; }
.header { flex: 0 0 auto; gap: 14rpx; }
.filters { flex: 0 0 auto; flex-wrap: wrap; }
.title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.add-btn, .actions text, .filter, .status-chip { flex: 0 0 auto; white-space: nowrap; }
.list-scroll { flex: 1; min-height: 0; height: auto; max-width: 100%; }
.item-head > .item-title { min-width: 0; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.item-desc, .item-meta text, .auto-text { max-width: 100%; overflow-wrap: anywhere; word-break: break-word; }
.item-meta { flex-wrap: wrap; }
.actions { flex-wrap: wrap; }
</style>
