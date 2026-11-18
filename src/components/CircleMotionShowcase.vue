<template>
  <view ref="root" class="member-showcase" :class="[tier, { 'motion-paused': !canAnimate }]" :data-active="canAnimate" :data-replay="replayKey">
    <view class="showcase-top"><text class="showcase-kicker">MEMBERSHIP · 礼遇展示</text><button v-if="!reduced" class="motion-toggle" :aria-pressed="manualPause" @tap="togglePause"><text>{{ manualPause ? '继续动效' : '暂停动效' }}</text></button><text v-else class="static-label">静态展示</text></view>
    <text class="showcase-title">每一份信任，都有光。</text>
    <view ref="stage" class="showcase-interaction" @mousemove="move" @mouseleave="resetTilt">
      <button class="showcase-stage-button" aria-label="重播立体徽章光效，仅展示不改变会员身份" :disabled="reduced" @tap="replay">
        <view :key="replayKey" class="showcase-scene" aria-hidden="true" :style="tilt">
          <view class="stage-glow"/>
          <view class="orbit-plane orbit-plane-a"><view class="orbit-track"><view class="orbit-spark"/><view class="orbit-spark second"/></view></view>
          <view class="orbit-plane orbit-plane-b"><view class="orbit-track"><view class="orbit-spark"/></view></view>
          <view class="launch-ripple"/><view class="launch-rays"><view v-for="n in 6" :key="n" class="launch-ray" :style="{ transform: `rotate(${n * 60}deg)` }"><view/></view></view>
          <view class="coin-arrival"><view class="member-coin"><view class="coin-face"><view class="coin-ring"/><text class="coin-mark">M</text><text class="coin-signature">MEMBER</text><view class="coin-glint"/></view></view></view>
          <view class="stage-star star-a"/><view class="stage-star star-b"/><view class="stage-star star-c"/>
        </view>
      </button>
    </view>
    <view class="showcase-bottom"><view><text class="showcase-tier">{{ label }} · 视觉预览</text><text class="showcase-hint">轻触徽章，点亮此刻</text></view><button class="replay-control" :disabled="reduced" @tap="replay"><text>重播光效</text><text aria-hidden="true">↗</text></button></view>
    <text class="showcase-disclaimer">仅为礼遇展示，实际身份以下方账户为准。</text>
  </view>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
defineProps({ tier: { type: String, default: 'diamond' }, label: { type: String, default: '会员礼遇' } })
const root = ref(null), stage = ref(null), manualPause = ref(false), inView = ref(true), pageVisible = ref(true), reduced = ref(false), replayKey = ref(0), tilt = ref({})
const canAnimate = computed(() => !manualPause.value && inView.value && pageVisible.value && !reduced.value)
let observer, media, frame = null, alive = false, latest = null
const dom = ref => ref.value?.$el || ref.value
function resetTilt() {
  if (frame !== null && typeof window !== 'undefined') window.cancelAnimationFrame?.(frame)
  frame = null; latest = null; tilt.value = {}
}
function togglePause() { manualPause.value = !manualPause.value; resetTilt() }
function replay() { if (reduced.value) return; manualPause.value = false; replayKey.value++; resetTilt() }
function move(event) {
  if (!canAnimate.value || typeof window === 'undefined' || !window.requestAnimationFrame) return
  const box = dom(stage)?.getBoundingClientRect?.(), point = event?.detail || event
  const x = Number(event?.clientX ?? point?.clientX), y = Number(event?.clientY ?? point?.clientY)
  if (!box?.width || !box?.height || !Number.isFinite(x) || !Number.isFinite(y)) return
  const clamp = n => Math.max(-1, Math.min(1, n))
  latest = { '--tilt-y': `${(clamp((x - box.left) / box.width * 2 - 1) * 12).toFixed(2)}deg`, '--tilt-x': `${(-clamp((y - box.top) / box.height * 2 - 1) * 7).toFixed(2)}deg` }
  if (frame !== null) return
  frame = window.requestAnimationFrame(() => { frame = null; if (alive && canAnimate.value && latest) tilt.value = latest })
}
function visibility() { pageVisible.value = typeof document === 'undefined' || document.visibilityState !== 'hidden'; if (!pageVisible.value) resetTilt() }
function preference(event) { reduced.value = !!event.matches; if (reduced.value) resetTilt() }
onMounted(() => {
  alive = true
  if (typeof window !== 'undefined') {
    media = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (media) { preference(media); if (media.addEventListener) media.addEventListener('change', preference); else media.addListener?.(preference) }
    if (typeof window.IntersectionObserver === 'function' && dom(root)) { observer = new window.IntersectionObserver(entries => { if (!alive) return; inView.value = entries.some(e => e.isIntersecting); if (!inView.value) resetTilt() }, { threshold: .05 }); observer.observe(dom(root)) }
  }
  if (typeof document !== 'undefined') { visibility(); document.addEventListener('visibilitychange', visibility) }
})
onUnmounted(() => { alive = false; resetTilt(); observer?.disconnect(); if (media?.removeEventListener) media.removeEventListener('change', preference); else media?.removeListener?.(preference); if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', visibility) })
</script>

<style scoped>
.member-showcase{position:relative;isolation:isolate;overflow:hidden;border:1px solid #A88A5866;border-radius:23px;padding:20px 20px 14px;box-sizing:border-box;color:var(--accent-soft);background:radial-gradient(ellipse at 50% 55%,#A47B4238,transparent 63%),linear-gradient(125deg,var(--brand-deep),var(--ink));box-shadow:0 15px 34px #5A253016}
.member-showcase::before{content:"";position:absolute;pointer-events:none;inset:7px;border:1px solid #D5BD8A24;border-radius:17px;z-index:-1}
.showcase-top,.showcase-bottom{display:flex;align-items:center;justify-content:space-between;gap:10px;position:relative;z-index:2}
.showcase-kicker{display:block;font-size:10px;line-height:1.7;letter-spacing:1.6px;color:var(--accent-light)}
.showcase-title{display:block;font-size:24px;line-height:1.5;font-weight:600;color:var(--surface);margin-top:4px}
.motion-toggle,.replay-control{display:flex;align-items:center;justify-content:center;gap:9px;background:transparent;color:var(--accent-soft);min-height:44px;border:1px solid #D5BD8A55;border-radius:24px;padding:9px 12px;line-height:1.6;font-size:12px;margin:0;flex-shrink:0;box-sizing:border-box}
.motion-toggle::after,.replay-control::after,.showcase-stage-button::after{border:0}
.static-label{font-size:12px;color:var(--accent-light)}
.showcase-interaction{height:154px;perspective:650px;position:relative}
.showcase-stage-button{display:block;position:relative;height:100%;width:100%;padding:0;margin:0;border:0;border-radius:0;background:transparent;overflow:visible;line-height:1;touch-action:pan-y}
.showcase-scene{position:relative;width:100%;height:100%;transform-style:preserve-3d;transform:rotateX(var(--tilt-x,0deg)) rotateY(var(--tilt-y,0deg));transition:transform .18s ease-out;pointer-events:none}
.stage-glow{position:absolute;width:230px;height:150px;left:50%;top:50%;margin:-75px 0 0 -115px;border-radius:50%;background:radial-gradient(ellipse,#D5BD8A28,transparent 70%);animation:showcase-breathe 4s ease-in-out infinite alternate}
.orbit-plane{position:absolute;width:252px;height:252px;left:50%;top:50%;margin:-126px 0 0 -126px;transform-style:preserve-3d;transform:rotateX(69deg) rotateZ(-20deg)}
.orbit-plane-b{width:210px;height:210px;margin:-105px 0 0 -105px;transform:rotateX(64deg) rotateY(28deg) rotateZ(54deg)}
.orbit-track{width:100%;height:100%;box-sizing:border-box;border:1px solid #D5BD8A55;border-left-color:var(--accent-soft);border-bottom-color:#D5BD8A15;border-radius:50%;position:relative;animation:showcase-orbit 12s linear infinite}
.orbit-plane-b .orbit-track{animation-duration:16s;animation-direction:reverse;border-color:#A47B4244;border-top-color:#E9DEC999}
.orbit-spark{position:absolute;left:50%;top:-3px;width:6px;height:6px;border-radius:50%;background:var(--accent-soft);box-shadow:0 0 8px var(--accent-light),0 0 18px #A47B4266}
.orbit-spark.second{left:auto;top:auto;right:15%;bottom:11%;width:4px;height:4px}
.coin-arrival{position:absolute;width:104px;height:104px;top:50%;left:50%;margin:-52px 0 0 -52px;transform-style:preserve-3d;animation:showcase-arrive .95s cubic-bezier(.16,1,.3,1) backwards}
.member-coin{width:100%;height:100%;border-radius:50%;box-sizing:border-box;transform-style:preserve-3d;box-shadow:5px 7px 0 var(--warning),9px 13px 20px #16191B66;animation:showcase-coin-drift 7s .95s ease-in-out infinite alternate}
.coin-face{height:100%;width:100%;position:relative;overflow:hidden;border-radius:50%;box-sizing:border-box;border:2px solid var(--accent-soft);background:linear-gradient(135deg,var(--accent-soft),var(--warning) 48%,var(--accent-light) 72%,var(--paper-warm));color:var(--brand)}
.coin-ring{position:absolute;inset:7px;border:1px solid #5A253044;border-radius:50%}
.coin-mark{display:block;position:relative;font-family:Georgia,'Times New Roman',serif;font-size:53px;line-height:1.1;margin-top:15px;font-weight:600;color:var(--brand);text-shadow:0 1px var(--surface)}
.coin-signature{display:block;position:relative;font-size:9px;letter-spacing:1.3px;line-height:1.5;color:var(--brand-deep);margin-top:2px}
.coin-glint{position:absolute;inset:-35%;background:linear-gradient(110deg,transparent 38%,#FFFFFF80 49%,transparent 60%);transform:translateX(-110%);animation:showcase-coin-light 4.6s .55s ease-in-out infinite}
.launch-ripple{position:absolute;left:50%;top:50%;width:104px;height:104px;margin:-52px 0 0 -52px;border:1px solid var(--accent-light);border-radius:50%;opacity:0;animation:showcase-ripple 1.25s .2s ease-out backwards;box-sizing:border-box}
.launch-rays{position:absolute;left:50%;top:50%;width:1px;height:1px}
.launch-ray{position:absolute;width:1px;height:1px}
.launch-ray>view{position:absolute;width:45px;height:1px;left:0;top:0;background:linear-gradient(90deg,var(--accent-soft),transparent);opacity:0;animation:showcase-ray 1.1s .15s ease-out backwards}
.stage-star{position:absolute;width:5px;height:5px;transform:rotate(45deg);background:var(--accent-light);box-shadow:0 0 10px #A47B4266}
.star-a{left:15%;top:25%;animation:showcase-sparkle 3.8s ease-in-out infinite alternate}
.star-b{right:15%;bottom:26%;width:3px;height:3px;animation:showcase-sparkle 4.6s .5s ease-in-out infinite alternate}
.star-c{right:29%;top:16%;width:3px;height:3px}
.showcase-tier{display:block;font-size:15px;font-weight:600;line-height:1.6;color:var(--surface)}
.showcase-hint{display:block;font-size:12px;line-height:1.6;color:var(--accent-light);margin-top:2px}
.replay-control{font-size:13px;background:#D5BD8A15;padding:9px 15px}
.showcase-disclaimer{display:block;font-size:11px;line-height:1.8;color:#E9DEC999;margin-top:10px}
.motion-paused *,.motion-paused *::before,.motion-paused *::after{animation-play-state:paused!important}
.motion-paused .showcase-scene{transition:none}
.showcase-stage-button[disabled],.replay-control[disabled]{opacity:1;color:var(--accent-light);background:transparent}
.showcase-stage-button:focus-visible,.motion-toggle:focus-visible,.replay-control:focus-visible{outline:2px solid var(--accent-light);outline-offset:3px}
.motion-toggle:active,.replay-control:active{transform:scale(.96)}
@keyframes showcase-arrive{from{opacity:0;transform:perspective(650px) translateY(28px) translateZ(-180px) rotateY(-65deg) rotateZ(-14deg) scale(.7)}to{opacity:1;transform:none}}
@keyframes showcase-orbit{to{transform:rotateZ(360deg)}}
@keyframes showcase-coin-drift{from{transform:translateY(-3px) rotateX(8deg) rotateY(-12deg) rotateZ(-5deg)}to{transform:translateY(3px) rotateX(-5deg) rotateY(12deg) rotateZ(4deg)}}
@keyframes showcase-coin-light{0%,12%{transform:translateX(-110%)}55%,100%{transform:translateX(110%)}}
@keyframes showcase-breathe{from{opacity:.55;transform:scale(.9)}to{opacity:1;transform:scale(1.1)}}
@keyframes showcase-sparkle{from{opacity:.25;transform:translateY(2px) rotate(45deg) scale(.7)}to{opacity:.85;transform:translateY(-3px) rotate(45deg) scale(1)}}
@keyframes showcase-ripple{0%{opacity:.6;transform:scale(.8)}100%{opacity:0;transform:scale(2.7)}}
@keyframes showcase-ray{0%{opacity:0;transform:translateX(35px) scaleX(.3)}35%{opacity:.7}100%{opacity:0;transform:translateX(140px) scaleX(1)}}
@media(min-width:800px){.member-showcase{padding:24px 30px 18px}.showcase-interaction{height:176px}.showcase-title{font-size:30px}.showcase-top{align-items:flex-start}.motion-toggle{font-size:13px}.showcase-tier{font-size:17px}.showcase-hint{font-size:13px}}
@media(max-width:359px){.member-showcase{padding:17px 15px 13px}.showcase-title{font-size:21px}.showcase-kicker{font-size:9px;letter-spacing:1px}.motion-toggle{font-size:11px;padding:8px 10px}.showcase-interaction{height:140px}.orbit-plane{width:226px;height:226px;margin:-113px 0 0 -113px}.orbit-plane-b{width:196px;height:196px;margin:-98px 0 0 -98px}.showcase-tier{font-size:14px}}
@media(prefers-reduced-motion:reduce){.member-showcase *,.member-showcase *::before,.member-showcase *::after{animation:none!important;transition:none!important}.showcase-scene,.member-coin,.coin-arrival{transform:none!important}.coin-glint,.launch-ripple,.launch-rays{display:none}.stage-glow{opacity:.7}.stage-star{opacity:.7}}
</style>
