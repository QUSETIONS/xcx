<template>
  <view v-if="visible" class="composer-mask" @tap.self="$emit('cancel')">
    <view class="composer">
      <text class="title">{{ title }}</text>
      <text v-if="hint" class="hint">{{ hint }}</text>
      <text v-if="loading" class="loading">AI 正在起草，稍等几秒…</text>
      <textarea
        v-else
        class="field"
        :value="modelValue"
        :maxlength="maxlength"
        :placeholder="placeholder"
        auto-height
        @input="$emit('update:modelValue', $event.detail.value)"
      />
      <text v-if="!loading" class="count">{{ (modelValue || '').length }} / {{ maxlength }}<text v-if="source === 'ai'"> · AI 起草，可直接修改</text></text>
      <view class="buttons">
        <button class="secondary" :disabled="busy" @tap="$emit('cancel')">取消</button>
        <button class="primary" :disabled="busy || loading" @tap="$emit('confirm', (modelValue || '').trim())">{{ confirmText }}</button>
      </view>
    </view>
  </view>
</template>

<script setup>
// 可编辑的留言 / 推荐说明输入层：比 uni.showModal 的单行输入框更适合一两百字的文字。
defineProps({
  visible: { type: Boolean, default: false },
  title: { type: String, default: '' },
  hint: { type: String, default: '' },
  placeholder: { type: String, default: '' },
  modelValue: { type: String, default: '' },
  source: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  confirmText: { type: String, default: '发送' },
  maxlength: { type: Number, default: 300 }
})
defineEmits(['update:modelValue', 'confirm', 'cancel'])
</script>

<style scoped>
.composer-mask{position:fixed;left:0;right:0;top:0;bottom:0;z-index:999;display:flex;align-items:flex-end;justify-content:center;background:rgba(20,16,14,.45)}
.composer{width:100%;max-width:750px;box-sizing:border-box;display:flex;flex-direction:column;gap:12rpx;padding:32rpx 30rpx calc(30rpx + env(safe-area-inset-bottom));background:var(--surface);border-radius:8rpx 8rpx 0 0}
.title{font-size:31rpx;font-weight:700;color:var(--ink)}
.hint,.count,.loading{font-size:23rpx;line-height:1.55;color:var(--ink-subtle)}
.loading{padding:40rpx 0;text-align:center}
.field{width:100%;min-height:220rpx;box-sizing:border-box;padding:18rpx;font-size:27rpx;line-height:1.6;color:var(--ink);background:var(--paper-warm);border-radius:8rpx}
.count{text-align:right}
.buttons{display:flex;gap:14rpx;margin-top:6rpx}
.buttons button{flex:1;margin:0;font-size:27rpx;border-radius:8rpx}
.primary{background:var(--brand);color:var(--surface)}
.secondary{background:var(--paper-rose);color:var(--brand)}
</style>
