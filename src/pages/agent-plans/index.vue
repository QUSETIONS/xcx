<template>
  <view class="plans-page">
    <text class="eyebrow">额度服务包</text>
    <text class="page-title">按你的使用需要，选择额度。</text>
    <text class="page-description">基础版、Lite、Pro 对应不同的使用额度。服务包与身份会员独立，不包含企业定制、OPC 分身配置或人工辅导。</text>
    <view class="plan-grid">
      <view v-for="plan in AGENT_PLANS" :key="plan.id" class="plan-card">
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
.plans-page { min-height: 100vh; box-sizing: border-box; padding: 32px 28px 64px; background: #f6f2ea; color: #17232d; }
.eyebrow,.page-title,.page-description,.plan-name,.plan-price,.plan-description,.quota-value,.quota-unit,.quota-details text,.plan-status,.rules-panel text { display: block; }
.eyebrow { color: #806441; font-size: 12px; letter-spacing: 2px; }
.page-title { margin-top: 16px; font-size: 28px; font-weight: 700; line-height: 1.45; }
.page-description { margin-top: 16px; font-size: 15px; color: #626b6d; line-height: 1.8; }
.plan-grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 16px; margin-top: 28px; }
.plan-card { display: flex; flex-direction: column; min-width: 0; padding: 24px; border: 1px solid #e3dcd1; border-radius: 4px; background: #fcfaf5; box-shadow: none; }
.plan-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }.plan-title,.cost-title { display: flex; align-items: center; gap: 9px; min-width: 0; }.plan-icon { width: 32px; height: 32px; }.plan-name { font-size: 21px; font-weight: 650; }.recommended { padding: 4px 9px; border-radius: 999px; background: #5a2530; color: #fff; font-size: 11px; white-space: nowrap; }.plan-price { margin: 16px 0 8px; font-size: 32px; color: #5a2530; }
.plan-description,.quota-details { font-size: 14px; line-height: 1.8; color: #626b6d; }.quota-number { display: flex; align-items: baseline; gap: 7px; margin-top: 22px; }.quota-value { color: #17232d; font-family: Georgia,serif; font-size: 40px; line-height: 1; }.quota-unit { color: #806441; font-size: 13px; }.quota-details { margin: 18px 0 24px; padding-top: 16px; border-top: 1px solid #e3dcd1; }
.plan-status { margin-top: auto; padding: 12px; background: #eee7dc; border-radius: 3px; font-size: 14px; color: #5a2530; text-align: center; }
.rules-panel { margin-top: 24px; padding: 24px; border: 1px solid #e3dcd1; border-radius: 4px; background: rgba(252,250,245,.72); font-size: 14px; color: #626b6d; line-height: 1.8; }.rules-title { color: #17232d; font-size: 18px; font-weight: 650; }.cost-row { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 14px 0; border-bottom: 1px solid #e8e1d6; }.cost-icon { width: 22px; height: 22px; opacity: .66; }.cost-name { color: #17232d; font-weight: 600; }.cost-description { margin-top: 2px; font-size: 13px; }.cost-value { flex: 0 0 auto; color: #5a2530; font-weight: 700; }.rule-note { margin-top: 14px; }
@media(max-width:760px) { .plans-page { padding: 24px 16px 48px; }.page-title { font-size: 25px; }.plan-grid { grid-template-columns: 1fr; }.plan-card { padding: 22px; } }
</style>
