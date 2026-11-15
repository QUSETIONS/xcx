import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  isValidCoverUrl, campaignTone, campaignMonogram, pickCountdownCampaign,
  splitRemaining, campaignDetailUrl, campaignEndText, parseTime
} from '../src/utils/campaign-list.js'

const NOW = new Date('2026-09-30T12:00:00+08:00').getTime()

describe('活动中心列表逻辑', () => {
  it('emoji 与相对协议地址不当作封面图', () => {
    expect(isValidCoverUrl('🎁')).toBe(false)
    expect(isValidCoverUrl('')).toBe(false)
    expect(isValidCoverUrl('//evil.example/a.png')).toBe(false)
    expect(isValidCoverUrl('https://cdn.example.com/a.png')).toBe(true)
    expect(isValidCoverUrl('/static/a.png')).toBe(true)
  })

  it('底色只取品牌色板，不采用数据里的旧色值', () => {
    const palette = ['#5A2530', '#16191B', '#A88A58', '#5E6264']
    for (const item of [{ type: 'coupon', color: '#FF6B35' }, { type: 'x', id: 'a' }, { id: 'campaign_seed_3' }, {}]) {
      expect(palette).toContain(campaignTone(item))
    }
    expect(campaignTone({ id: 'q' })).toBe(campaignTone({ id: 'q' }))
  })

  it('封面缺失时用标题首字', () => {
    expect(campaignMonogram({ title: '「首单」立减' })).toBe('首')
    expect(campaignMonogram({ title: 'mixer' })).toBe('M')
    expect(campaignMonogram({})).toBe('活')
  })

  it('倒计时只看真实 ends_at，取最近一个进行中的活动', () => {
    const list = [
      { id: 'a', end: '3天后' },
      { id: 'b', ends_at: '2026-10-05 18:00' },
      { id: 'c', ends_at: '2026-10-02T18:00:00+08:00' },
      { id: 'd', ends_at: '2026-09-01T00:00:00+08:00' },
      { id: 'e', starts_at: '2026-10-01T00:00:00+08:00', ends_at: '2026-10-01T12:00:00+08:00' },
      { id: 'f', ends_at: 'not a date' }
    ]
    const picked = pickCountdownCampaign(list, NOW)
    expect(picked.campaign.id).toBe('c')
    expect(picked.endsAt).toBe(parseTime('2026-10-02T18:00:00+08:00'))
    expect(pickCountdownCampaign([{ end: '3天后' }], NOW)).toBeNull()
  })

  it('倒计时刷新页面不会重置', () => {
    const endsAt = NOW + 2 * 86400000 + 3723000
    const first = splitRemaining(endsAt - NOW)
    const later = splitRemaining(endsAt - (NOW + 60000))
    expect(first).toEqual({ d: 2, h: '01', m: '02', s: '03' })
    expect(later).toEqual({ d: 2, h: '01', m: '01', s: '03' })
    expect(splitRemaining(0)).toBeNull()
    expect(splitRemaining(-5)).toBeNull()
  })

  it('卡片进入详情页，截止文案优先真实时间', () => {
    expect(campaignDetailUrl({ _id: 'a b' })).toBe('/pages/campaign/detail?id=a%20b')
    expect(campaignDetailUrl({})).toBe('')
    expect(campaignEndText({ ends_at: '2026-10-02T18:00:00+08:00' }, NOW)).toBe('10月2日截止')
    expect(campaignEndText({ ends_at: '2026-09-01T00:00:00+08:00' }, NOW)).toBe('已结束')
    expect(campaignEndText({ end: '长期有效' }, NOW)).toBe('长期有效')
    expect(campaignEndText({}, NOW)).toBe('时间待更新')
  })

  it('页面不再使用 emoji 作图片、旧色值、假倒计时和假邀请提示', () => {
    const source = readFileSync(resolve(__dirname, '../src/pages/campaign/index.vue'), 'utf8')
    expect(source).not.toContain(':src="c.cover" mode="aspectFit"')
    expect(source).not.toContain('background: c.color')
    expect(source).not.toMatch(/Date\.now\(\) \+ days/)
    expect(source).not.toContain('linkCopied')
    expect(source).toContain('isValidCoverUrl(c.cover)')
    expect(source).toContain('pickCountdownCampaign')
  })
})
