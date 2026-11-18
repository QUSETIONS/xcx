<template>
  <view class="ai-helper" :class="rootClass">
    <view class="ai-helper-figure" aria-hidden="true">
      <view class="a-orbit a-orbit-outer"><view class="a-satellite" /></view>
      <view class="a-orbit a-orbit-inner"><view class="a-satellite" /></view>
      <view class="a-core"><text>A</text><view class="a-core-spark" /></view>
    </view>

    <view class="ai-helper-copy" role="status" aria-live="polite">
      <text class="ai-helper-title">{{ titleText }}</text>
      <!-- 不确定进度：没有真实分母，所以不设百分比，只表示“还在处理”。 -->
      <view v-if="showTrack" class="ai-helper-progress-track" aria-hidden="true"><view class="ai-helper-progress-bean" /></view>
      <text v-if="detailText" class="ai-helper-detail">{{ detailText }}</text>
      <view v-if="actions.length" class="ai-helper-actions">
        <view
          v-for="action in actions"
          :key="action.id"
          class="ai-helper-action"
          :class="{ primary: action.primary }"
          @tap="tapAction(action.id)"
        ><text>{{ action.label }}</text></view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { AI_SLOW_AFTER_MS, aiStatusCopy } from '@/utils/ai-status'

const props = defineProps({
  // idle / pending / streaming / complete / fallback / error，只由页面按真实事件传入。
  state: { type: String, default: 'idle' },
  // thinking / retrying / matching；未知时显示通用处理中文案。
  stage: { type: String, default: '' },
  // demand：需求对话；owner：发布需求；provider：找项目。
  scene: { type: String, default: 'demand' },
  errorKind: { type: String, default: '' },
  errorMessage: { type: String, default: '' },
  // 入口卡等静态场景可以覆盖文案。
  title: { type: String, default: '' },
  detail: { type: String, default: '' },
  actions: { type: Array, default: () => [] },
  // 嵌在卡片里时去掉自身边框与底色。
  plain: { type: Boolean, default: false }
})
const emit = defineEmits(['action'])

const slow = ref(false)
let slowTimer = null

const copy = computed(() => aiStatusCopy({
  state: props.state,
  stage: props.stage,
  scene: props.scene,
  errorKind: props.errorKind,
  errorMessage: props.errorMessage,
  slow: slow.value
}))
const titleText = computed(() => props.title || copy.value.title)
const detailText = computed(() => props.detail || copy.value.detail)
const showTrack = computed(() => !props.plain && ['pending', 'streaming', 'complete', 'fallback', 'error'].includes(props.state))
const rootClass = computed(() => [
  `is-${props.state}`,
  props.stage ? `is-${props.stage}` : '',
  { 'is-compact': props.state === 'streaming', 'is-plain': props.plain }
])

function clearSlowTimer() {
  if (slowTimer) clearTimeout(slowTimer)
  slowTimer = null
}

// 长等待只追加一句说明，不加快动画、不改变状态；状态一变就清掉计时器。
watch(() => props.state, (state) => {
  clearSlowTimer()
  slow.value = false
  if (state === 'pending') slowTimer = setTimeout(() => { slow.value = true }, AI_SLOW_AFTER_MS)
}, { immediate: true })

onBeforeUnmount(clearSlowTimer)

function tapAction(id) {
  emit('action', id)
}
</script>

<style scoped>
/* 尺寸用 px：rpx 在 320 宽屏幕上会缩到约 0.43px，主状态文字会掉到 16px 以下。 */
.ai-helper { position: relative; display: flex; align-items: center; gap: 12px; min-height: 84px; padding: 12px 14px; border: 1px solid rgba(22, 25, 27, .12); border-radius: 4px; background: var(--surface); box-sizing: border-box; animation: helper-enter .22s cubic-bezier(.16, .84, .24, 1) both; }
.ai-helper.is-plain { min-height: 0; padding: 0; border: 0; background: transparent; animation: none; }
.ai-helper.is-compact { min-height: 52px; padding: 6px 12px; }
.ai-helper.is-error { border-color: rgba(158, 59, 59, .32); }
.ai-helper.is-error::before,
.ai-helper.is-fallback::before { content: ''; position: absolute; left: -1px; top: -1px; bottom: -1px; width: 3px; border-radius: 4px 0 0 4px; background: var(--danger); }
.ai-helper.is-fallback::before { background: var(--warning); }

.ai-helper-figure { position: relative; flex: 0 0 60px; width: 60px; height: 62px; }
.is-compact .ai-helper-figure { flex-basis: 40px; width: 40px; height: 42px; }
.ai-helper-copy { flex: 1; min-width: 0; }
.ai-helper-title { display: block; color: var(--ink); font-size: 17px; font-weight: 500; line-height: 1.4; }
.is-compact .ai-helper-title { font-size: 16px; }
.ai-helper-detail { display: block; margin-top: 4px; color: var(--ink-soft); font-size: 14.5px; line-height: 1.55; }

/* 糖果条纹的胶囊进度条：小豆子来回跑，只表示“还在处理”。 */
.ai-helper-progress-track { position: relative; width: 100%; max-width: 260px; height: 8px; margin-top: 8px; overflow: hidden; border-radius: 999px; background: var(--surface-muted); }
.ai-helper-progress-bean { position: absolute; left: 0; top: 0; bottom: 0; width: 38%; border-radius: 999px; background: repeating-linear-gradient(-45deg, var(--brand) 0, var(--brand) 5px, rgba(90, 37, 48, .7) 5px, rgba(90, 37, 48, .7) 10px); transform-origin: 0 50%; animation: helper-bean 2.2s cubic-bezier(.45, .05, .55, .95) infinite; }
.ai-helper-progress-bean::after { content: ''; position: absolute; left: 4px; right: 4px; top: 1px; height: 2px; border-radius: 999px; background: rgba(252, 251, 248, .4); }
.is-complete .ai-helper-progress-bean,
.is-fallback .ai-helper-progress-bean { width: 100%; background: var(--olive); animation: helper-fill .42s cubic-bezier(.16, .84, .24, 1) both; }
.is-fallback .ai-helper-progress-bean { background: var(--warning); }
.is-error .ai-helper-progress-bean { width: 100%; background: repeating-linear-gradient(90deg, rgba(158, 59, 59, .6) 0, rgba(158, 59, 59, .6) 8px, transparent 8px, transparent 12px); animation: none; }

.ai-helper-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.ai-helper-action { display: flex; align-items: center; justify-content: center; min-width: 44px; min-height: 44px; padding: 0 14px; border: 1px solid rgba(22, 25, 27, .28); border-radius: 4px; color: var(--ink); background: var(--surface); font-size: 15px; font-weight: 500; box-sizing: border-box; }
.ai-helper-action.primary { border-color: var(--brand); color: var(--surface); background: var(--brand); }

@keyframes helper-enter { from { opacity: 0; transform: translate3d(0, 6px, 0); } to { opacity: 1; transform: none; } }
@keyframes helper-bean { 0% { transform: translateX(-105%); } 100% { transform: translateX(270%); } }
@keyframes helper-fill { from { transform: scaleX(0); } to { transform: scaleX(1); } }

/* 减少动画：全部静止，只靠文字与表情区分状态；进度条改为整条浅色，避免被读成比例。 */
@media (prefers-reduced-motion: reduce) {
  .ai-helper,
  .helper-bot,
  .helper-shadow,
  .helper-antenna-ball,
  .helper-eye,
  .helper-card,
  .helper-mouth,
  .helper-badge,
  .ai-helper-progress-bean { animation: none !important; transition: none !important; }
  .is-pending .ai-helper-progress-bean { width: 100%; opacity: .5; transform: none; }
}

.ai-helper { border-color:var(--surface-muted); border-radius:18px; background:var(--surface); }.ai-helper-title { color:var(--ink); font-size:18px; font-weight:700; }.ai-helper-detail { color:var(--ink-soft); font-size:15px; }
.ai-helper-figure { width:72px; height:76px; flex-basis:72px; }.a-core { position:absolute; inset:15px 12px; display:flex; align-items:center; justify-content:center; border:1px solid var(--accent); border-radius:17px; background:linear-gradient(135deg,var(--danger),var(--brand)); box-shadow:0 4px 12px rgba(135,54,70,.14); }.a-core text { color:#fff; font:750 32px/1 Arial,sans-serif; }.a-core-spark { position:absolute; top:7px; right:7px; width:5px; height:5px; border-radius:50%; background:var(--accent-light); }.a-orbit { position:absolute; inset:3px 0; border:1px solid var(--accent-light); border-radius:50%; }.a-orbit-inner { inset:9px 5px; border-style:dashed; border-color:var(--warning); }.a-satellite { position:absolute; width:6px; height:6px; left:8px; top:7px; border-radius:50%; background:var(--brand); }.a-orbit-inner .a-satellite { background:var(--warning); }
.is-pending .a-orbit-outer { animation:a-orbit-turn 3.2s linear infinite; }.is-pending .a-orbit-inner { animation:a-orbit-turn 4.8s linear infinite reverse; }.is-streaming .a-core { animation:a-core-breathe 1.8s ease-in-out infinite alternate; }.is-complete .a-core { background:var(--olive); }.is-error .a-core { background:var(--danger); }.is-fallback .a-core { background:var(--warning); }
.is-compact .ai-helper-figure { width:52px; height:56px; flex-basis:52px; }.is-compact .a-core { inset:7px 4px; }.ai-helper-progress-bean { background:linear-gradient(90deg,var(--brand),var(--warning)); }.is-streaming .ai-helper-progress-bean { animation:helper-bean 2.2s linear infinite; }.is-error .a-orbit, .is-complete .a-orbit, .is-fallback .a-orbit { animation:none; }
@keyframes a-orbit-turn { to { transform:rotate(360deg); } }@keyframes a-core-breathe { to { transform:scale(.95); opacity:.86; } }
@media (prefers-reduced-motion: reduce) { .a-orbit, .a-core { animation:none !important; transition:none !important; } }
</style>
