<template>
  <view class="ai-floating-entry" :class="{ compact }">
    <button class="ai-floating-open" aria-label="打开 AI 协作助手进行对话" @tap="openAssistant"><view class="ai-a-mark" aria-hidden="true"><text>A</text><view class="ai-a-spark" /></view><text v-if="!compact" class="ai-entry-label">AI 助手<text class="ai-entry-hint">聊需求 · 找合作</text></text></button>
    <button class="ai-entry-collapse" :aria-label="compact ? '展开 AI 助手入口' : '收起 AI 助手入口'" @tap="compact = !compact"><text>{{ compact ? '‹' : '›' }}</text></button>
  </view>
</template>
<script setup>
import { ref } from 'vue'
const props = defineProps({ compactByDefault: Boolean })
const compact = ref(props.compactByDefault)
function openAssistant() { uni.navigateTo({ url: '/pages/agent/index' }) }
</script>
<style scoped>
.ai-floating-entry { position:fixed; right:12px; bottom:calc(84px + env(safe-area-inset-bottom)); z-index:40; display:flex; align-items:center; border:1px solid var(--accent); border-radius:22px; background:var(--surface); box-shadow:0 6px 20px rgba(105,43,60,.16); }
/* #ifdef MP-WEIXIN */
.ai-floating-entry { bottom:calc(20px + env(safe-area-inset-bottom)); }
/* #endif */
.ai-floating-open { display:flex; gap:8px; align-items:center; padding:8px 4px 8px 8px; margin:0; min-height:56px; color:var(--brand); background:transparent; line-height:1.4; border:0; }.ai-floating-open::after, .ai-entry-collapse::after { border:0; }.ai-a-mark { position:relative; display:flex; align-items:center; justify-content:center; width:40px; height:40px; border-radius:15px; background:linear-gradient(135deg,var(--danger),var(--brand)); color:#fff; }.ai-a-mark text { font-size:28px; font-weight:750; font-family:Arial,sans-serif; }.ai-a-spark { position:absolute; right:4px; top:5px; width:6px; height:6px; border-radius:50%; background:var(--accent-light); }.ai-entry-label { font-size:15px; font-weight:700; text-align:left; }.ai-entry-hint { display:block; margin-top:2px; font-size:12px; font-weight:500; color:var(--ink-soft); }.ai-entry-collapse { display:flex; align-items:center; justify-content:center; margin:0; width:44px; min-height:56px; padding:0; font-size:24px; color:var(--brand); background:transparent; border:0; }.compact .ai-floating-open { padding-right:0; }
</style>
