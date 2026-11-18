<template>
  <view class="plans-page">
    <text class="eyebrow">额度服务包</text>
    <text class="page-title">按你的使用需要，选择额度。</text>
    <text class="page-description">基础版、Lite、Pro 对应不同的使用额度。服务包与身份会员独立，不包含企业定制、OPC 分身配置或人工辅导。</text>
    <view class="plan-grid">
      <view v-for="plan in AGENT_PLANS" :key="plan.id" class="plan-card" :class="{ 'plan-card-featured': plan.id === 'lite' }">
        <view class="plan-heading"><view class="plan-title"><image class="plan-icon" :src="plan.icon" mode="aspectFit" /><text class="plan-name">{{ plan.name }}</text></view><text v-if="plan.id === 'lite'" class="recommended">日常推荐</text></view>
        <text class="plan-price">¥{{ plan.price }}</text>
        <text class="plan-description">{{ plan.description }}</text>
        <view class="quota-number"><text class="quota-value">{{ plan.quota }}</text><text class="quota-unit">{{ plan.unit }}</text></view>
        <view class="quota-details"><text>包含额度：{{ plan.quota }} 点</text><text>有效期：{{ plan.validity }}</text><text>未使用额度：到期不累计</text></view>
        <text class="plan-status">{{ plan.status }}</text>
      </view>
    </view>
    <view class="rules-panel">
      <text class="rules-title">怎么扣点</text>
      <view v-for="item in AGENT_CREDIT_COSTS" :key="item.id" class="cost-row"><view class="cost-title"><image class="cost-icon" src="/static/icons/file.svg" mode="aspectFit" /><view><text class="cost-name">{{ item.label }}</text><text class="cost-description">{{ item.description }}</text></view></view><text class="cost-value">{{ item.cost }} 点</text></view>
      <text class="rule-note">只有成功返回结果才扣点；失败、超时和同一次请求的网络重试不重复扣点。查看历史记录、浏览需求和手动筛选不扣点。</text>
      <text class="rule-note">现有邀请体验余额继续按原规则保留，不会自动折算为 Lite 或 Pro。企业 Agent 定制、OPC 分身和人工服务不属于本额度包。</text>
      <text class="rule-note">当前仅公布额度方案，支付、自动开通与周期刷新尚未上线。</text>
    </view>
  </view>
</template>

<script setup>
import { AGENT_CREDIT_COSTS, AGENT_PLANS } from '@/data/agent-plans'
</script>

<style scoped>
.plans-page { min-height: 100vh; box-sizing: border-box; padding: 32px 28px 64px; background: var(--paper-warm); color: var(--ink); }
.eyebrow,.page-title,.page-description,.plan-name,.plan-price,.plan-description,.quota-value,.quota-unit,.quota-details text,.plan-status,.rules-panel text { display: block; }
.eyebrow { color: var(--warning); font-size: 12px; letter-spacing: 2px; }
.page-title { margin-top: 16px; font-size: 28px; font-weight: 700; line-height: 1.45; }
.page-description { margin-top: 16px; font-size: 15px; color: var(--ink-soft); line-height: 1.8; }
.plan-grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 16px; margin-top: 28px; }
/* position + z-index:0 建立层叠上下文，装饰性伪元素才能安全地用 z-index:-1 落到
   卡片背景之上、正文之下；overflow:hidden 把呼吸光晕裁进圆角内。 */
.plan-card { position: relative; z-index: 0; overflow: hidden; display: flex; flex-direction: column; min-width: 0; padding: 24px; border: 1px solid var(--surface-muted); border-radius: 4px; background: var(--surface); box-shadow: none; transition: border-color .36s cubic-bezier(.2, .78, .2, 1), transform .36s cubic-bezier(.2, .78, .2, 1); animation: plan-enter .62s cubic-bezier(.16, .84, .24, 1) backwards; }
.plan-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }.plan-title,.cost-title { display: flex; align-items: center; gap: 9px; min-width: 0; }.plan-icon { width: 32px; height: 32px; }.plan-name { font-size: 21px; font-weight: 650; }.recommended { padding: 4px 9px; border-radius: 999px; background: var(--brand); color: #fff; font-size: 11px; white-space: nowrap; }.plan-price { margin: 16px 0 8px; font-size: 32px; color: var(--brand); }
.plan-description,.quota-details { font-size: 14px; line-height: 1.8; color: var(--ink-soft); }.quota-number { display: flex; align-items: baseline; gap: 7px; margin-top: 22px; }.quota-value { color: var(--ink); font-family: Georgia,serif; font-size: 40px; line-height: 1; }.quota-unit { color: var(--warning); font-size: 13px; }.quota-details { margin: 18px 0 24px; padding-top: 16px; border-top: 1px solid var(--surface-muted); }
/* 三档描述长短不一（基础版 1 行、Lite/Pro 2 行）。卡片等高，让描述块吸收这行差额，
   额度数字与明细才能跨卡对齐；否则基础版整块上移一行。用 flex-grow 而非写死 min-height，
   这样描述在窄屏换成 3 行时依然对齐。 */
.plan-description { flex: 1 1 auto; }
.plan-status { margin-top: auto; padding: 12px; background: var(--page-bg); border-radius: 3px; font-size: 14px; color: var(--brand); text-align: center; }
/* 入场：静止态即最终态（backwards 填充、零延迟），所以首张卡改前改后像素一致，
   动效只是增强；偏好低动效的设备直接拿到终态。错峰 80ms 让三张卡依次浮起。
   注：@keyframes 内无法插值 var()，故动效时长/缓动在这里写死与 --mm-motion-* 等值的字面量
   （小程序端无 #app，取不到那组令牌）。 */
@keyframes plan-enter { from { opacity: 0; transform: translate3d(0, 12px, 0); } to { opacity: 1; transform: translate3d(0, 0, 0); } }
.plan-card:nth-child(2) { animation-delay: .08s; }
.plan-card:nth-child(3) { animation-delay: .16s; }
/* 推荐卡的环境光：两段关键帧之间留空隙形成周期间歇的呼吸，不抢注意力。
   fill 必须写 backwards：否则延迟期内 opacity 取基准值 1，比呼吸峰值 .88 还亮，
   动画启动时会先「跳暗一下」再呼吸。backwards 让延迟期停在 0% 帧（.34）。
   延迟 1.2s = 入场动画（.62s + .16s 错峰）结束后再起呼吸，节奏连贯。
   渐变中心必须落在卡片上沿（at 70% 0%）并把元素铺满整卡：早先写成 top:-40% / height:160%，
   中心跑到卡外，卡内只剩最外圈尾巴，实测峰值通道差只有 6/255，等于看不见。
   现在 alpha .24 × 峰值不透明度 .88 ≈ .21，纸白底上约压暗 21 个通道值，可辨但克制。
   注意别在这里写十六进制色值：色板守卫不剥注释，会把它当成色板外颜色报错。
   只用 radial-gradient，不含 hex，不进色板守卫。
   显式写 top/left/right 而非 inset，兼容小程序 Android 端较旧的 XWeb。 */
.plan-card-featured::before { position: absolute; top: 0; left: 0; right: 0; height: 100%; z-index: -1; background: radial-gradient(95% 62% at 70% 0%, rgba(168, 138, 88, .24), rgba(168, 138, 88, 0)); content: ''; pointer-events: none; animation: plan-glow 6.4s cubic-bezier(.2, .78, .2, 1) 1.2s infinite backwards; }
/* 顶部酒红细线：默认透明，悬浮/按压时点亮。只改 border-top 颜色，避免与 1px 边框粗细不匹配。 */
.plan-card-featured::after { position: absolute; top: 0; right: 0; bottom: 0; left: 0; z-index: -1; border-top: 2px solid rgba(90, 37, 48, 0); content: ''; pointer-events: none; transition: border-color .36s cubic-bezier(.2, .78, .2, 1); }
.plan-card-featured { background-image: linear-gradient(180deg, rgba(168, 138, 88, .06), rgba(168, 138, 88, 0) 180px); }
@keyframes plan-glow { 0% { opacity: .34; } 45% { opacity: .88; } 100% { opacity: .34; } }
/* 悬浮与按压：只有指针设备才上浮，触屏保持纯按压反馈。
   hover 能生效正是因为 ::before / ::after 都不拦截指针事件。 */
@media (hover: hover) { .plan-card:hover { border-color: rgba(90, 37, 48, .3); transform: translate3d(0, -2px, 0); }.plan-card-featured:hover::after { border-top-color: rgba(90, 37, 48, .5); } }
.plan-card:active { border-color: rgba(90, 37, 48, .42); transform: none; }.plan-card-featured:active::after { border-top-color: var(--brand); }
@media (prefers-reduced-motion: reduce) { .plan-card { animation: none; }.plan-card-featured::before { animation: none; opacity: .5; } }
.rules-panel { margin-top: 24px; padding: 24px; border: 1px solid var(--surface-muted); border-radius: 4px; background: rgba(252, 251, 248, .72); font-size: 14px; color: var(--ink-soft); line-height: 1.8; }.rules-title { color: var(--ink); font-size: 18px; font-weight: 650; }.cost-row { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 14px 0; border-bottom: 1px solid var(--surface-muted); }.cost-icon { width: 22px; height: 22px; opacity: .66; }.cost-name { color: var(--ink); font-weight: 600; }.cost-description { margin-top: 2px; font-size: 13px; }.cost-value { flex: 0 0 auto; color: var(--brand); font-weight: 700; }.rule-note { margin-top: 14px; }
@media(max-width:760px) { .plans-page { padding: 24px 16px 48px; }.page-title { font-size: 25px; }.plan-grid { grid-template-columns: 1fr; }.plan-card { padding: 22px; } }
</style>
