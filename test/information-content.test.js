import { describe, it, expect } from 'vitest'
import { newsTime, isActivityPreview } from '@/utils/information-content'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

describe('information content boundaries', () => {
  it('keeps historical dates, without inventing publication hours', () => {
    expect(newsTime('2022-06-23')).toBe('2022/06/23')
    expect(newsTime('2026-09-18T04:00:00Z')).toBe('2026/9/18 12:00')
    // 跨日边界：UTC 9/17 20:30 即北京时间 9/18 04:30，任何设备时区下都显示北京时间。
    expect(newsTime('2026-09-17 20:30:00')).toBe('2026/9/18 04:30')
    expect(newsTime('')).toBe('时间待更新')
    expect(newsTime('invalid')).toBe('时间待更新')
  })
  it('recognises preview entries without depending on one seed batch', () => {
    expect(isActivityPreview({ id: 'activity_preview_20260921_chips', tag: '主题预览' })).toBe(true)
    expect(isActivityPreview({ id: 'real-event', tag: '主题预览' })).toBe(true)
    expect(isActivityPreview({ id: 'activity_preview_next', tag: '活动' })).toBe(true)
    expect(isActivityPreview({ id: 'real-event', tag: '报名中' })).toBe(false)
    expect(isActivityPreview(null)).toBe(false)
  })
  it('ships three local, distinct, licensed tier icons without external requests', () => {
    const icons = ['free', 'pro', 'enterprise'].map(id => readFileSync(resolve('src/static/icons/levels', `${id}.svg`), 'utf8'))
    expect(new Set(icons).size).toBe(3)
    for (const svg of icons) {
      expect(svg).toContain('viewBox="0 0 80 80"')
      expect(svg).not.toMatch(/<script|href=|<foreignObject/)
    }
    expect(readFileSync(resolve('src/static/icons/levels/LICENSE.txt'), 'utf8')).toContain('ISC License')
  })
})
