import { describe, expect, it } from 'vitest'
import { organizationLabel, organizationOptionsForParty, organizationSelection } from '@/data/organization-options'

describe('甲乙方注册机构引导', () => {
  it('两套标签不相同，乙方不展示投资/私募标签，甲方细分 VC 与 PE', () => {
    const buyer = organizationOptionsForParty('capital')
    const provider = organizationOptionsForParty('project')
    expect(buyer.map((item) => item.value)).not.toEqual(provider.map((item) => item.value))
    expect(buyer.map((item) => item.label)).toEqual(expect.arrayContaining(['VC / 创投机构', 'PE / 股权投资', '私募证券基金']))
    for (const options of [buyer, provider]) {
      expect(options.map((item) => item.label)).toEqual(expect.arrayContaining(['社群', '商会', '行业协会']))
    }
    expect(provider.map((item) => item.label).join(' ')).not.toMatch(/投资机构|私募|VC|PE/)
  })

  it('细分类映射到现有粗分类，同时保留可显示的细分名称', () => {
    expect(organizationSelection('capital', 'venture_capital')).toEqual({ organization_type: 'capital', organization_subtype: 'VC / 创投机构' })
    expect(organizationSelection('project', 'business_chamber')).toEqual({ organization_type: 'other', organization_subtype: '商会' })
    expect(organizationSelection('capital', 'industry_association')).toEqual({ organization_type: 'other', organization_subtype: '行业协会' })
    expect(organizationLabel({ organization_type: 'capital', organization_subtype: 'VC / 创投机构' })).toBe('VC / 创投机构')
    expect(organizationLabel({ organization_type: 'capital' })).toBe('资金 / 投资机构')
  })

  it('自填只在对应的其他选项中接受，空值不能提交', () => {
    expect(organizationSelection('project', 'other_project', ' 自填机构 ')).toEqual({ organization_type: 'other', organization_subtype: '自填机构' })
    expect(organizationSelection('project', 'other_project', ' ')).toBeNull()
    expect(organizationSelection('project', 'private_equity')).toBeNull()
  })
})
