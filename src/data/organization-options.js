// 注册时按业务角色给出不同的机构类型引导；公司/机构名称始终由用户自由填写。
// type 是兼容已有用户与筛选逻辑的粗分类，value 是可保存的细分类。
export const ORGANIZATION_OPTIONS = Object.freeze({
  capital: Object.freeze([
    { value: 'venture_capital', label: 'VC / 创投机构', type: 'capital' },
    { value: 'angel_investor', label: '天使投资', type: 'capital' },
    { value: 'private_equity', label: 'PE / 股权投资', type: 'capital' },
    { value: 'fund_of_funds', label: 'FOF / 母基金', type: 'capital' },
    { value: 'securities_fund', label: '私募证券基金', type: 'capital' },
    { value: 'corporate_venture', label: '产业资本 / CVC', type: 'capital' },
    { value: 'family_office', label: '家族办公室', type: 'capital' },
    { value: 'financial_institution', label: '银行 / 金融机构', type: 'capital' },
    { value: 'enterprise_buyer', label: '企业 / 品牌甲方', type: 'brand' },
    { value: 'industrial_park', label: '产业园区', type: 'other' },
    { value: 'community', label: '社群', type: 'other' },
    { value: 'business_chamber', label: '商会', type: 'other' },
    { value: 'industry_association', label: '行业协会', type: 'other' },
    { value: 'other_capital', label: '其他甲方', type: 'other', custom: true }
  ]),
  project: Object.freeze([
    { value: 'project_company', label: '项目企业', type: 'project' },
    { value: 'business_service', label: '企业服务机构', type: 'agency' },
    { value: 'operations_delivery', label: '运营 / 交付团队', type: 'agency' },
    { value: 'technology_service', label: '技术 / 产品服务', type: 'agency' },
    { value: 'offline_service', label: '城市 / 线下服务', type: 'agency' },
    { value: 'community', label: '社群', type: 'other' },
    { value: 'business_chamber', label: '商会', type: 'other' },
    { value: 'industry_association', label: '行业协会', type: 'other' },
    { value: 'channel_resource', label: '渠道 / 资源方', type: 'agency' },
    { value: 'financing_advisory', label: 'FA / 融资顾问', type: 'agency' },
    { value: 'independent_opc', label: '个人 OPC / 独立服务者', type: 'other' },
    { value: 'other_project', label: '其他乙方', type: 'other', custom: true }
  ])
})

export const ORGANIZATION_TYPE_LABELS = Object.freeze({
  project: '项目企业', capital: '资金 / 投资机构', brand: '品牌方',
  agency: '服务机构', other: '其他机构'
})

export function organizationOptionsForParty(party) {
  return ORGANIZATION_OPTIONS[party === 'capital' ? 'capital' : 'project']
}

export function organizationSelection(party, value, customDetail = '') {
  const option = organizationOptionsForParty(party).find((item) => item.value === value)
  if (!option) return null
  const detail = option.custom ? String(customDetail || '').trim() : option.label
  if (option.custom && (detail.length < 2 || detail.length > 40)) return null
  return { organization_type: option.type, organization_subtype: detail }
}

export function organizationLabel(user = {}) {
  return String(user.organization_subtype || '').trim()
    || ORGANIZATION_TYPE_LABELS[user.organization_type]
    || '未填写机构类型'
}
