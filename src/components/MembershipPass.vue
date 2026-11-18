<template>
  <view ref="root" class="membership-pass tier-card" :class="[level.id, { 'is-flipped': flipped, 'is-interacting': interacting, 'motion-paused': !canAnimate }]" :style="tilt" :data-active="canAnimate" :data-face="flipped ? 'back' : 'front'">
    <view ref="surface" class="pass-physical">
      <view class="pass-tilt"><view class="pass-flipper">
        <view class="pass-face pass-front" :aria-hidden="flipped">
          <view class="pass-grain" aria-hidden="true"/><view class="pass-facets" aria-hidden="true"><view/><view/><view/></view><view class="tier-sheen pass-sweep" aria-hidden="true"/><view class="tier-foil pass-frame" aria-hidden="true"/><view class="pass-hotspot" aria-hidden="true"/>
          <view class="pass-issuer"><view class="issuer-mark" aria-hidden="true">M</view><text>MEDIAMATCH</text><text class="pass-status">{{ current ? '当前等级' : '权益预览' }}</text></view>
          <view class="pass-identity"><text class="pass-name">{{ level.name }}</text><text class="pass-grade">{{ grade }}</text></view>
          <view class="pass-emboss" aria-hidden="true">M</view><view class="pass-engraving" aria-hidden="true"><view/><view/><view/></view>
          <view class="pass-bottom"><text>PRIVATE CIRCLE</text><text>点按翻面 ↗</text></view>
        </view>
        <view class="pass-face pass-back" :aria-hidden="!flipped">
          <view class="pass-frame" aria-hidden="true"/><text class="back-brand">MEDIAMATCH · {{ grade }}</text><text class="back-title">{{ level.name }}</text><text class="back-description">{{ level.description }}</text><text class="back-price tier-price">{{ level.priceLabel }}</text><text class="back-note">会员礼遇不替代身份认证。</text><text class="back-return">再次点按，返回卡面 ↶</text>
        </view>
      </view></view>
      <button class="pass-touch-area" role="button" tabindex="0" :aria-pressed="flipped" :aria-label="`${level.name}权益预览，${flipped ? '返回卡面' : '翻面查看说明'}`" @tap="flip" @keydown="keyFlip" @mousemove="mouseMove" @mouseleave="resetTilt" @touchstart="touchStart" @touchmove.passive="touchMove" @touchend="touchEnd" @touchcancel="touchEnd"/>
    </view>
    <view class="pass-caption"><text>{{ flipped ? '背面 · 礼遇说明' : '正面 · 等级预览' }}</text><button class="pass-motion-control" :disabled="reduced" :aria-pressed="manualPause" @tap="toggleMotion"><text>{{ reduced ? '静态展示' : manualPause ? '开启卡面流光' : '暂停卡面流光' }}</text></button></view>
    <view class="pass-details"><view class="details-heading"><text>本档礼遇</text><text class="details-mark">{{ grade }}</text></view><view v-for="benefit in level.benefits" :key="benefit" class="tier-benefit"><text class="benefit-dot" aria-hidden="true"/><text>{{ benefit }}</text></view><view class="pass-details-foot"><text class="details-price">{{ level.priceLabel }}</text><text class="details-scope">具体开放范围以认证与有效权益为准</text></view></view>
  </view>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
const props = defineProps({ level: { type: Object, required: true }, current: { type: Boolean, default: false }, paused: { type: Boolean, default: false } })
const emit = defineEmits(['update:paused'])
const root=ref(null),surface=ref(null),flipped=ref(false),interacting=ref(false),tilt=ref({}),manualPause=ref(props.paused),reduced=ref(false),inView=ref(true),pageVisible=ref(true)
const grade=computed(()=>({gold:'GOLD',diamond:'DIAMOND',black:'BLACK LABEL'}[props.level.id]||'MEMBER'))
const canAnimate=computed(()=>!manualPause.value&&!reduced.value&&inView.value&&pageVisible.value)
let alive=false,frame=null,latest=null,media,observer,origin=null,dragged=false,suppressUntil=0
const dom=x=>x.value?.$el||x.value
function resetTilt(){if(frame!==null&&typeof window!=='undefined')window.cancelAnimationFrame?.(frame);frame=null;latest=null;interacting.value=false;tilt.value={}}
function point(x,y){if(!canAnimate.value||typeof window==='undefined'||!window.requestAnimationFrame)return;const b=dom(surface)?.getBoundingClientRect?.();if(!b?.width||!b?.height||!Number.isFinite(x)||!Number.isFinite(y))return;const clamp=n=>Math.max(0,Math.min(1,n)),nx=clamp((x-b.left)/b.width),ny=clamp((y-b.top)/b.height);latest={'--pass-rx':`${((.5-ny)*10).toFixed(2)}deg`,'--pass-ry':`${((nx-.5)*16).toFixed(2)}deg`,'--pass-lx':`${(nx*100).toFixed(1)}%`,'--pass-ly':`${(ny*100).toFixed(1)}%`};if(frame!==null)return;frame=window.requestAnimationFrame(()=>{frame=null;if(alive&&canAnimate.value&&latest){tilt.value=latest;interacting.value=true}})}
function mouseMove(e){if(!origin)point(Number(e.clientX??e.detail?.clientX),Number(e.clientY??e.detail?.clientY))}
const firstTouch=e=>(e.touches||e.detail?.touches||[])[0]
function touchStart(e){const t=firstTouch(e);if(t){origin={x:t.clientX,y:t.clientY};dragged=false}}
function touchMove(e){const t=firstTouch(e);if(!origin||!t)return;const dx=t.clientX-origin.x,dy=t.clientY-origin.y;if(Math.abs(dx)+Math.abs(dy)>12)dragged=true;if(Math.abs(dy)>Math.abs(dx)){resetTilt();return}if(Math.abs(dx)>6)point(t.clientX,t.clientY)}
function touchEnd(){if(dragged)suppressUntil=Date.now()+350;origin=null;dragged=false;resetTilt()}
function flip(){if(Date.now()<suppressUntil)return;flipped.value=!flipped.value;resetTilt()}
function keyFlip(e){if((e.key==='Enter'||e.key===' ')&&!e.repeat){e.preventDefault?.();flip()}}
function toggleMotion(){if(reduced.value)return;manualPause.value=!manualPause.value;emit('update:paused',manualPause.value);resetTilt()}
function preference(e){reduced.value=!!e.matches;if(reduced.value)resetTilt()}
function visibility(){pageVisible.value=typeof document==='undefined'||document.visibilityState!=='hidden';if(!pageVisible.value)resetTilt()}
watch(()=>props.paused,value=>{manualPause.value=value;if(value)resetTilt()})
watch(()=>props.level.id,()=>{flipped.value=false;resetTilt()})
onMounted(()=>{alive=true;if(typeof window!=='undefined'){media=window.matchMedia?.('(prefers-reduced-motion: reduce)');if(media){preference(media);if(media.addEventListener)media.addEventListener('change',preference);else media.addListener?.(preference)}if(typeof window.IntersectionObserver==='function'&&dom(surface)){observer=new window.IntersectionObserver(entries=>{if(!alive)return;inView.value=entries.some(e=>e.isIntersecting);if(!inView.value)resetTilt()},{threshold:.05});observer.observe(dom(surface))}}if(typeof document!=='undefined'){visibility();document.addEventListener('visibilitychange',visibility)}})
onUnmounted(()=>{alive=false;resetTilt();observer?.disconnect();if(media?.removeEventListener)media.removeEventListener('change',preference);else media?.removeListener?.(preference);if(typeof document!=='undefined')document.removeEventListener('visibilitychange',visibility)})
</script>

<style scoped>
.membership-pass.tier-card,.membership-pass.tier-card.gold,.membership-pass.tier-card.diamond,.membership-pass.tier-card.black{padding:0;margin:0;min-height:0;border:0;border-radius:0;background:transparent;box-shadow:none;overflow:visible;animation:none;color:var(--brand);isolation:auto}
.pass-physical{position:relative;width:100%;aspect-ratio:1.586;min-height:180px;perspective:1000px;animation:pass-deal .8s cubic-bezier(.16,1,.3,1) backwards}
.pass-tilt,.pass-flipper{position:absolute;inset:0;transform-style:preserve-3d}
.pass-tilt{transform:rotateX(var(--pass-rx,0deg)) rotateY(var(--pass-ry,0deg));transition:transform .2s cubic-bezier(.22,1,.36,1)}
.is-interacting .pass-tilt{will-change:transform}
.pass-flipper{transition:transform .68s cubic-bezier(.22,1,.36,1)}
.is-flipped .pass-flipper{transform:rotateY(180deg)}
.pass-face{position:absolute;inset:0;box-sizing:border-box;padding:20px 22px;border-radius:20px;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:inset 0 1px #FFFFFF99,inset 0 -2px #A47B4255,0 15px 26px #5A253016;border:1px solid #A88A5899;background:linear-gradient(125deg,var(--accent-soft),var(--accent-light) 55%,var(--paper-warm));color:var(--brand-deep);text-align:left}
.diamond .pass-face{background:linear-gradient(115deg,var(--surface),var(--brand-soft) 57%,var(--paper-warm));border-color:var(--accent-light);color:var(--brand)}
.black .pass-face{background:radial-gradient(ellipse at 100% 0,#5A253088,transparent 65%),linear-gradient(120deg,var(--ink),var(--brand-deep));border-color:var(--accent);color:var(--accent-soft);box-shadow:inset 0 1px #D5BD8A55,inset 0 -2px var(--ink),0 15px 26px #16191B22}
.pass-frame{position:absolute;inset:8px;border:1px solid #A47B4244;border-radius:13px;pointer-events:none}
.diamond .pass-frame{border-color:#A88A582D}.black .pass-frame{border-color:#D5BD8A33}
.pass-issuer{display:flex;align-items:center;gap:8px;position:relative;z-index:2;line-height:1.3;font-size:11px;letter-spacing:2px}
.issuer-mark{display:flex;align-items:center;justify-content:center;width:24px;height:24px;border:1px solid currentColor;border-radius:5px;font-family:Georgia,serif;font-size:16px;letter-spacing:0;opacity:.8}
.pass-status{margin-left:auto;font-size:11px;letter-spacing:0;border:1px solid #A47B4255;border-radius:20px;padding:5px 8px;white-space:nowrap;line-height:1.2}
.black .pass-status{border-color:#D5BD8A55}
.pass-identity{position:relative;z-index:2;margin-top:21px}
.pass-name{display:block;font-size:28px;font-weight:600;line-height:1.3;letter-spacing:2px}
.pass-grade{display:block;font-size:12px;letter-spacing:4px;margin-top:7px;line-height:1.5;opacity:.8}
.pass-emboss{position:absolute;right:22px;top:52px;font-size:118px;line-height:1;font-family:Georgia,'Times New Roman',serif;font-weight:400;color:#A47B421C;text-shadow:1px 1px #FFFFFF66,-1px -1px #A47B4222;pointer-events:none;transform:translateX(calc((var(--pass-lx,50%) - 50%) * .08))}
.diamond .pass-emboss{color:#5A253012;text-shadow:1px 1px #FFFFFFCC,-1px -1px #A88A5833}
.black .pass-emboss{color:#D5BD8A16;text-shadow:1px 1px #D5BD8A33,-1px -1px var(--ink)}
.pass-bottom{position:absolute;left:22px;right:22px;bottom:20px;display:flex;align-items:center;justify-content:space-between;font-size:10px;line-height:1.5;letter-spacing:2px;z-index:2;opacity:.85}
.pass-bottom text:last-child{letter-spacing:0;font-size:12px}
.pass-facets{position:absolute;inset:0;pointer-events:none;opacity:.7}
.pass-facets>view{position:absolute;inset:0;background:linear-gradient(140deg,#FFFFFF66,transparent);clip-path:polygon(55% 0,100% 0,100% 100%)}
.pass-facets>view:nth-child(2){background:linear-gradient(25deg,#A47B4222,transparent 70%);clip-path:polygon(0 100%,100% 25%,100% 100%)}
.pass-facets>view:nth-child(3){background:linear-gradient(180deg,#FFFFFF77,transparent);clip-path:polygon(70% 0,100% 35%,35% 100%)}
.diamond .pass-facets{opacity:1}.diamond .pass-facets>view:nth-child(2){background:linear-gradient(25deg,#5A25300B,#FFFFFF55)}
.black .pass-facets{opacity:.35}.black .pass-facets>view{background:linear-gradient(140deg,#D5BD8A22,transparent)}
.pass-grain{position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,transparent,transparent 2px,#A47B4209 2px,#A47B4209 3px);opacity:.6}
.pass-engraving{position:absolute;right:28px;bottom:56px;width:33px;height:23px;border:1px solid #A47B4266;border-radius:5px;display:flex;justify-content:space-evenly;align-items:center;opacity:.7;transform:rotate(-10deg)}
.pass-engraving>view{height:17px;width:1px;background:currentColor;opacity:.35}.black .pass-engraving{border-color:#D5BD8A66}
.pass-sweep{position:absolute;z-index:3;inset:-45%;background:linear-gradient(110deg,transparent 35%,#FFFFFF66 47%,#FFFFFFA0 51%,transparent 62%);transform:translateX(-100%);pointer-events:none;animation:pass-foil-sweep 6s .2s ease-in-out infinite}
.black .pass-sweep{background:linear-gradient(110deg,transparent 35%,#D5BD8A11 47%,#E9DEC933 51%,transparent 62%)}
.pass-hotspot{position:absolute;inset:0;z-index:3;pointer-events:none;opacity:0;background:radial-gradient(ellipse at var(--pass-lx,50%) var(--pass-ly,50%),#FFFFFF70,transparent 65%);transition:opacity .18s ease}
.is-interacting .pass-hotspot{opacity:.65}.black.is-interacting .pass-hotspot{opacity:.24}
.pass-touch-area{position:absolute;inset:0;height:100%;width:100%;padding:0;margin:0;min-height:0;border:0;border-radius:20px;background:transparent;z-index:5;touch-action:pan-y;cursor:pointer}
.pass-touch-area::after,.pass-motion-control::after{border:0}
.pass-touch-area:focus-visible{outline:2px solid var(--warning);outline-offset:5px}
.pass-back{transform:rotateY(180deg);display:flex;flex-direction:column;justify-content:center;gap:8px}
.back-brand{font-size:11px;letter-spacing:2px;line-height:1.5;opacity:.75}.back-title{font-size:25px;line-height:1.3;font-weight:600}.back-description{font-size:13px;line-height:1.7;opacity:.85}.membership-pass .back-price.tier-price{font-size:15px;line-height:1.6;margin:0;font-weight:600;display:block}.back-note{font-size:11px;line-height:1.6;opacity:.75}.back-return{font-size:11px;line-height:1.5;margin-top:2px;opacity:.75}
.pass-caption{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;line-height:1.6;color:var(--ink-subtle);padding:7px 2px 2px}
.pass-motion-control{margin:0;padding:8px 0 8px 10px;min-height:44px;background:transparent;color:var(--brand);font-size:12px;line-height:1.6;border:0;white-space:nowrap}
.pass-motion-control[disabled]{opacity:.7}
.pass-details{border:1px solid var(--accent-soft);border-radius:16px;padding:20px;background:#FFFFFF;box-sizing:border-box}
.details-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;font-size:17px;line-height:1.5;font-weight:600;color:var(--brand)}
.details-mark{font-size:10px;letter-spacing:2px;color:var(--warning);font-weight:400}
.membership-pass .tier-benefit{display:flex;align-items:flex-start;gap:10px;color:var(--ink-soft);font-size:16px;line-height:1.8;margin:7px 0}
.benefit-dot{width:4px;height:4px;background:var(--accent);transform:rotate(45deg);margin-top:12px;flex-shrink:0}
.pass-details-foot{border-top:1px solid var(--surface-muted);margin-top:15px;padding-top:13px}.details-price{display:block;font-size:15px;font-weight:600;line-height:1.6;color:var(--brand)}.details-scope{display:block;font-size:12px;line-height:1.8;color:var(--ink-subtle);margin-top:5px}
.motion-paused .pass-sweep,.is-flipped .pass-sweep{animation-play-state:paused}.motion-paused .pass-tilt{transition:none}
@keyframes pass-foil-sweep{0%,15%{transform:translateX(-100%)}48%,100%{transform:translateX(100%)}}
@keyframes pass-deal{from{opacity:.55;transform:translateY(18px) rotateY(-18deg) rotateZ(-2deg) scale(.96)}to{opacity:1;transform:none}}
@media(min-width:800px){.membership-pass.tier-card{display:grid;grid-template-columns:minmax(0,1.18fr) minmax(0,1fr);column-gap:26px;align-items:center}.pass-physical{grid-column:1;grid-row:1}.pass-caption{grid-column:1;grid-row:2}.pass-details{grid-column:2;grid-row:1 / 3;align-self:stretch;display:flex;flex-direction:column;justify-content:center;padding:26px}.pass-face{padding:25px 28px;border-radius:25px}.pass-name{font-size:36px}.pass-identity{margin-top:30px}.pass-issuer{font-size:13px}.pass-status{font-size:12px}.pass-emboss{font-size:170px;right:30px;top:65px}.pass-bottom{left:28px;right:28px;bottom:25px;font-size:12px}.pass-engraving{right:35px;bottom:70px;width:40px;height:27px}.back-title{font-size:32px}.back-description{font-size:16px}.membership-pass .back-price.tier-price{font-size:18px}.back-note,.back-return{font-size:13px}.pass-back{gap:12px}}
@media(max-width:359px){.pass-face{padding:16px 18px;border-radius:18px}.pass-issuer{font-size:10px;letter-spacing:1px;gap:6px}.issuer-mark{height:22px;width:22px;font-size:15px}.pass-status{font-size:10px;padding:4px 7px}.pass-identity{margin-top:16px}.pass-name{font-size:24px}.pass-grade{font-size:11px;letter-spacing:3px;margin-top:5px}.pass-emboss{font-size:96px;right:16px;top:44px}.pass-bottom{left:18px;right:18px;bottom:17px;font-size:9px;letter-spacing:1px}.pass-bottom text:last-child{font-size:11px}.pass-engraving{right:23px;bottom:46px;width:29px;height:21px}.pass-back{gap:5px}.back-title{font-size:22px}.back-description{font-size:12px}.membership-pass .back-price.tier-price{font-size:14px}.back-note,.back-return{font-size:10px}.pass-details{padding:17px}}
@media(prefers-reduced-motion:reduce){
 /* #ifdef H5 */
 .membership-pass *,.membership-pass *::before,.membership-pass *::after{animation:none!important;transition:none!important}
 /* #endif */
 /* #ifdef MP-WEIXIN */
 .membership-pass,.pass-physical,.pass-tilt,.pass-flipper,.pass-face,.pass-sweep,.pass-hotspot,.pass-touch-area,.pass-motion-control{animation:none!important;transition:none!important}
 /* #endif */
 .pass-sweep,.pass-hotspot{display:none}.pass-tilt{transform:none!important}
}
</style>
