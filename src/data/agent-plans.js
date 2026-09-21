// AI 使用额度商品独立于身份会员和广告中的定制服务。
// 未确认额度、计量单位和有效期前不生成可购买或可授权的套餐。
export const AGENT_PLANS = [
  { id: 'basic', name: '基础版', price: 0, description: '先体验 AI Agent，了解它如何辅助你的工作。', quota: null, unit: null, validity: null },
  { id: 'lite', name: 'Lite', price: 199, description: '面向日常使用，提供独立的 Agent 使用额度。', quota: null, unit: null, validity: null },
  { id: 'pro', name: 'Pro', price: 599, description: '面向更频繁的使用，提供比 Lite 更高的 Agent 使用额度。', quota: null, unit: null, validity: null }
]
