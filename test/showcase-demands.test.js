import { describe, it, expect } from 'vitest'
import { isShowcaseDemand } from '@/utils/showcase-demand'
import list from '@/pages/demand/list.vue?raw'
import detail from '@/pages/demand/detail.vue?raw'
import chat from '@/pages/demand-agent/index.vue?raw'
describe('示例需求 AI 对接入口', () => {
  it('仅受控ID和来源标记同时满足才识别为示例', () => {
    const brief = { _id: 'showcase_demand_v1_cat_12_e4b88ae6b5b7_1', zone_tag: 'public_showcase' }
    expect(isShowcaseDemand(brief)).toBe(true)
    expect(isShowcaseDemand({ ...brief, zone_tag: '' })).toBe(false)
    expect(isShowcaseDemand({ ...brief, _id: 'real-demand' })).toBe(false)
  })
  it('列表详情和对话标明示例，并走需求专属Agent而非真实线索申请', () => {
    expect(list).toContain('示例需求 · 可聊 AI')
    expect(list).toContain('体验样例说明')
    expect(list).toContain('v-if="!isShowcaseDemand(item)" class="match-badge"')
    expect(list).toContain('v-else class="item-bottom"')
    expect(detail).toContain('v-if="isShowcaseDemand(demand)" class="primary-btn" @tap="goDemandAgent"')
    expect(detail).toContain('v-if="demand.created_by && !isShowcaseDemand(demand)" class="publisher-link"')
    expect(detail).toContain('v-if="!isShowcaseDemand(demand)" class="decision-evidence"')
    expect(detail).toContain('体验样例｜')
    expect(chat).toContain('不代表真实企业')
  })
})
