import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { DEMAND_CATEGORIES } from '@/config/constants'
import { COOPERATION_CATEGORIES, COOPERATION_CATALOG } from '@/data/cooperation-catalog'
import { organizationOptionsForParty } from '@/data/organization-options'
import { AGENT_CATEGORY_RULES } from '@/api/agent-contract'
import { INTAKE_OPTIONS } from '@/utils/intake'

const legacyMediaPositioning = /传媒|媒体|媒介|短视频|直播带货|达人种草|品牌公关|新媒体|视频制作|社媒|宣传片/

describe('跨行业平台默认展示', () => {
  it('分类、合作目录和甲乙方注册标签不再以传媒业务命名', () => {
    const labels = [
      ...DEMAND_CATEGORIES.map((item) => item.name),
      ...COOPERATION_CATEGORIES.map((item) => item.label),
      ...COOPERATION_CATALOG.flatMap((item) => [item.title, item.summary, item.detail]),
      ...organizationOptionsForParty('capital').map((item) => item.label),
      ...organizationOptionsForParty('project').map((item) => item.label),
      ...INTAKE_OPTIONS.industries.map((item) => item.label)
    ]
    expect(labels.join('\n')).not.toMatch(legacyMediaPositioning)
    expect(organizationOptionsForParty('project').map((item) => item.label).join(' ')).not.toMatch(/私募|投资机构/)
  })

  it('Agent 对外分类名称与需求分类保持一致', () => {
    for (const id of ['cat_01', 'cat_02', 'cat_04', 'cat_05', 'cat_06', 'cat_07', 'cat_08']) {
      expect(AGENT_CATEGORY_RULES.find((item) => item.id === id)?.name)
        .toBe(DEMAND_CATEGORIES.find((item) => item.id === id)?.name)
    }
  })

  it('首页、Agent 引导和本地示例没有传媒专属默认文案', () => {
    for (const path of [
      '../src/pages/index/index.vue',
      '../src/pages/agent/index.vue',
      '../src/pages/intake/index.vue',
      '../src/pages/cooperation/index.vue',
      '../src/pages/campaign/detail.vue',
      '../src/pages/chat/index.vue',
      '../src/components/OpeningRitual.vue',
      '../src/mock/service.js'
    ]) {
      const source = readFileSync(new URL(path, import.meta.url), 'utf8')
      expect(source).not.toMatch(legacyMediaPositioning)
    }
  })
})
