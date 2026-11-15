export const TAXONOMY_VERSION = "community-v1"
export const INDUSTRIES = [
  {
    "id": "industry.healthcare",
    "label": "医疗健康",
    "parent_id": null,
    "legacy_aliases": [
      "healthcare",
      "cat_14",
      "医疗健康",
      "医药大健康",
      "医药与健康"
    ]
  },
  {
    "id": "industry.healthcare.biomedicine",
    "label": "生物医药",
    "parent_id": "industry.healthcare",
    "legacy_aliases": [
      "生物医药",
      "生物制药"
    ]
  },
  {
    "id": "industry.healthcare.devices",
    "label": "医疗器械",
    "parent_id": "industry.healthcare",
    "legacy_aliases": [
      "医疗器械"
    ]
  },
  {
    "id": "industry.healthcare.services",
    "label": "医疗与健康服务",
    "parent_id": "industry.healthcare",
    "legacy_aliases": [
      "医疗与健康服务"
    ]
  },
  {
    "id": "industry.ai",
    "label": "人工智能",
    "parent_id": null,
    "legacy_aliases": [
      "ai",
      "人工智能"
    ]
  },
  {
    "id": "industry.semiconductor",
    "label": "半导体与芯片",
    "parent_id": null,
    "legacy_aliases": [
      "semiconductor",
      "cat_12",
      "半导体与芯片",
      "半导体芯片"
    ]
  },
  {
    "id": "industry.communication",
    "label": "通信与连接",
    "parent_id": null,
    "legacy_aliases": [
      "cat_13",
      "通信与连接",
      "5G/6G与通信",
      "5G/6G通信"
    ]
  },
  {
    "id": "industry.advanced_manufacturing",
    "label": "先进制造",
    "parent_id": null,
    "legacy_aliases": [
      "advanced_manufacturing",
      "cat_15",
      "先进制造"
    ]
  },
  {
    "id": "industry.consumer",
    "label": "消费与品牌",
    "parent_id": null,
    "legacy_aliases": [
      "consumer",
      "消费与品牌"
    ]
  },
  {
    "id": "industry.enterprise_service",
    "label": "企业服务",
    "parent_id": null,
    "legacy_aliases": [
      "enterprise_service",
      "企业服务"
    ]
  },
  {
    "id": "industry.energy",
    "label": "新能源与低碳",
    "parent_id": null,
    "legacy_aliases": [
      "energy",
      "新能源与低碳"
    ]
  },
  {
    "id": "industry.automotive",
    "label": "汽车与出行",
    "parent_id": null,
    "legacy_aliases": [
      "automotive",
      "汽车与出行"
    ]
  },
  {
    "id": "industry.culture_sports",
    "label": "文体与生活方式",
    "parent_id": null,
    "legacy_aliases": [
      "culture_sports",
      "文体与生活方式"
    ]
  },
  {
    "id": "industry.finance",
    "label": "金融与专业服务",
    "parent_id": null,
    "legacy_aliases": [
      "finance",
      "金融与专业服务"
    ]
  },
  {
    "id": "industry.real_estate",
    "label": "不动产与城市服务",
    "parent_id": null,
    "legacy_aliases": [
      "real_estate",
      "不动产与城市服务"
    ]
  },
  {
    "id": "industry.quantum",
    "label": "量子科技",
    "parent_id": null,
    "legacy_aliases": [
      "cat_16",
      "量子科技"
    ]
  },
  {
    "id": "industry.space",
    "label": "商业航天",
    "parent_id": null,
    "legacy_aliases": [
      "cat_17",
      "商业航天"
    ]
  },
  {
    "id": "industry.other",
    "label": "其他 / 暂未细分",
    "parent_id": null,
    "legacy_aliases": [
      "other",
      "其他行业"
    ]
  }
]
export const INTENTS = [
 {id:'business_collaboration',label:'业务合作'}, {id:'channel_partner',label:'渠道与市场'},
 {id:'research_collaboration',label:'科研合作'}, {id:'patent_transfer',label:'专利转化'},
 {id:'capital_collaboration',label:'产业资本合作'}, {id:'other',label:'其他合作'}
]
export function industryId(value) {const s=String(value||'').trim();return INDUSTRIES.find(n=>n.id===s||n.legacy_aliases.includes(s))?.id||''}
export function descendants(value) {const id=industryId(value);return id?[id,...INDUSTRIES.filter(n=>n.parent_id===id).flatMap(n=>descendants(n.id))]:[]}
export function normalizeIds(values, kind='industry') {
 const raw=Array.isArray(values)?values:(typeof values==='string'&&values.trim()?values.split(','):[])
 if(raw.length>20)throw new RangeError('最多选择20个方向')
 const out=raw.map(x=>kind==='industry'?industryId(x):INTENTS.find(i=>i.id===x)?.id||'')
 if(out.some(x=>!x))throw new RangeError('方向选项无效，请刷新后重试')
 return [...new Set(out)]
}
export const industryLabel=id=>INDUSTRIES.find(n=>n.id===id)?.label||id
export const intentLabel=id=>INTENTS.find(n=>n.id===id)?.label||id
