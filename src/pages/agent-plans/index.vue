<template>
  <view class="plans-page">
    <text class="eyebrow">AI AGENT / USAGE</text>
    <text class="page-title">按你的使用需要，选择额度。</text>
    <text class="page-description">基础版、Lite、Pro 对应不同的 AI Agent 使用额度。服务包与身份会员独立，不包含企业定制、OPC 分身配置或人工辅导。</text>
    <view class="plan-grid">
      <view v-for="plan in AGENT_PLANS" :key="plan.id" class="plan-card">
        <text class="plan-name">{{ plan.name }}</text>
        <text class="plan-price">¥{{ plan.price }}</text>
        <text class="plan-description">{{ plan.description }}</text>
        <view class="quota-details"><text>包含额度：待公布</text><text>计量方式：待公布</text><text>有效期：待公布</text></view>
        <text class="plan-status">{{ plan.price ? '暂未开放购买' : '基础版额度规则待公布' }}</text>
      </view>
    </view>
    <view class="rules-panel"><text class="rules-title">额度说明</text><text>套餐额度及有效期确认后会在此公布，当前价格展示不代表已经开通。现有账号权益和邀请体验余额继续按原规则使用，不会自动折算为 Lite 或 Pro 额度。</text><text>企业 Agent 定制与 OPC 分身广告仅提供服务介绍和咨询，不属于这里的额度服务包。</text></view>
  </view>
</template>

<script setup>
import { AGENT_PLANS } from '@/data/agent-plans'
</script>

<style scoped>
.plans-page { min-height: 100vh; box-sizing: border-box; padding: 32px 28px 64px; background: #f6f2ea; color: #17232d; }
.eyebrow,.page-title,.page-description,.plan-name,.plan-price,.plan-description,.quota-details text,.plan-status,.rules-panel text { display: block; }
.eyebrow { color: #806441; font-size: 12px; letter-spacing: 2px; }
.page-title { margin-top: 16px; font-size: 28px; font-weight: 700; line-height: 1.45; }
.page-description { margin-top: 16px; font-size: 15px; color: #626b6d; line-height: 1.8; }
.plan-grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 16px; margin-top: 28px; }
.plan-card { display: flex; flex-direction: column; min-width: 0; padding: 24px; border: 1px solid #e3dcd1; border-radius: 16px; background: #fcfaf5; }
.plan-name { font-size: 21px; font-weight: 650; }.plan-price { margin: 16px 0; font-size: 32px; color: #5a2530; }
.plan-description,.quota-details { font-size: 14px; line-height: 1.8; color: #626b6d; }.quota-details { margin: 24px 0; padding-top: 16px; border-top: 1px solid #e3dcd1; }
.plan-status { margin-top: auto; padding: 12px; background: #eee7dc; border-radius: 8px; font-size: 14px; color: #5a2530; text-align: center; }
.rules-panel { margin-top: 24px; padding: 24px; border: 1px solid #e3dcd1; border-radius: 16px; font-size: 14px; color: #626b6d; line-height: 1.8; }.rules-title { color: #17232d; font-size: 18px; font-weight: 650; }.rules-panel text + text { margin-top: 12px; }
@media(max-width:760px) { .plans-page { padding: 24px 16px 48px; }.page-title { font-size: 25px; }.plan-grid { grid-template-columns: 1fr; }.plan-card { padding: 22px; } }
</style>
