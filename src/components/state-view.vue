<template>
  <view class="state-view">
    <!-- 加载中：骨架屏 -->
    <skeleton v-if="status === 'loading'" :type="skeletonType" :rows="skeletonRows" />

    <!-- 错误：可重试 -->
    <view v-else-if="status === 'error'" class="error-box">
      <view class="state-illustration state-illustration-error"><text>!</text></view>
      <text class="error-text">{{ errorText || t('common.loadFailed') }}</text>
      <view class="retry-btn" @tap="$emit('retry')"><text>{{ t('common.retry') }}</text></view>
    </view>

    <!-- 空：可引导 -->
    <view v-else-if="status === 'empty'" class="empty-box">
      <view class="state-illustration"><image :src="emptyIcon" mode="aspectFit" /></view>
      <text class="empty-text">{{ emptyText || t('common.empty') }}</text>
      <view class="empty-btn" v-if="actionText" @tap="$emit('action')"><text>{{ actionText }}</text></view>
    </view>
  </view>
</template>

<script setup>
import skeleton from '@/components/skeleton.vue'
import { t } from '@/i18n'

defineProps({
  status: { type: String, default: '' }, // loading / error / empty / success
  skeletonType: { type: String, default: 'list' },
  skeletonRows: { type: Number, default: 5 },
  errorText: { type: String, default: '' },
  emptyText: { type: String, default: '' },
  emptyIcon: { type: String, default: '/static/icons/file.svg' },
  actionText: { type: String, default: '' }
})

defineEmits(['retry', 'action'])
</script>

<style scoped>
.state-view { width: 100%; }

.error-box, .empty-box { display: flex; flex-direction: column; align-items: center; padding: 96rpx 32rpx; }
.state-illustration { display: flex; align-items: center; justify-content: center; width: 88rpx; height: 88rpx; margin-bottom: 24rpx; border: 1rpx solid var(--surface-muted); border-radius: 8rpx; color: var(--ink-subtle); background: var(--surface); font-size: 38rpx; font-weight: 700; line-height: 1; }
.state-illustration image { width: 42rpx; height: 42rpx; }
.state-illustration-error { color: var(--danger); border-color: var(--surface-muted); background: var(--page-bg); }
.error-text, .empty-text { font-size: 27rpx; color: var(--ink-subtle); text-align: center; margin-bottom: 28rpx; }

.retry-btn { border: 1rpx solid var(--surface-muted); border-radius: 6rpx; padding: 14rpx 38rpx; background: var(--surface-muted); }
.retry-btn text { font-size: 25rpx; color: var(--ink-subtle); font-weight: 650; }

.empty-btn { background: var(--brand); border-radius: 6rpx; padding: 16rpx 42rpx; box-shadow: none; }
.empty-btn text { font-size: 26rpx; color: #FFFFFF; font-weight: 650; }
</style>
