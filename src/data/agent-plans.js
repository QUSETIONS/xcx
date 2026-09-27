// AI 使用额度商品独立于身份会员和广告中的定制服务。
// 前端先展示已经确定的额度口径；支付、开通和周期刷新在后端能力上线前保持关闭。
export const AGENT_PLANS = [
  {
    id: 'basic',
    name: '基础版',
    price: 0,
    description: '适合初次体验和偶尔使用。',
    quota: 20,
    unit: 'Agent 点',
    validity: '每月刷新',
    status: '免费额度发放功能待上线',
    icon: '/static/icons/levels/free.svg'
  },
  {
    id: 'lite',
    name: 'Lite',
    price: 199,
    description: '约每天 10 点，适合日常找项目、梳理需求和跟进对话。',
    quota: 300,
    unit: 'Agent 点',
    validity: '开通后 30 天',
    status: '额度方案已确定 · 暂未开放购买',
    icon: '/static/icons/levels/pro.svg'
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 599,
    description: '约每天 40 点，适合高频匹配、多项目并行和团队日常使用。',
    quota: 1200,
    unit: 'Agent 点',
    validity: '开通后 30 天',
    status: '额度方案已确定 · 暂未开放购买',
    icon: '/static/icons/levels/enterprise.svg'
  }
]

export const AGENT_CREDIT_COSTS = [
  { id: 'chat', label: '普通对话', cost: 1, description: 'Agent 成功生成一轮回复' },
  { id: 'matching', label: '智能匹配', cost: 3, description: '生成一组带理由的需求或合作方匹配结果' },
  { id: 'file', label: '文件分析', cost: 5, description: '分析一份支持格式的项目或企业资料' }
]
