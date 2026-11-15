import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { a11yStyle, highContrast, contrastColors } from '@/utils/accessibility'

const source = (file) => readFileSync(resolve(process.cwd(), 'src', file), 'utf8')

describe('页面精修回归', () => {
  it('默认内联底色与品牌一致，保留高对比度模式', () => {
    const previous = highContrast.value
    try {
      highContrast.value = false
      expect(a11yStyle.value.background).toBe('#F7F4EE')
      expect(contrastColors.value.primary).toBe('#5A2530')
      highContrast.value = true
      expect(a11yStyle.value.background).toBe('#FFFFFF')
      expect(a11yStyle.value.color).toBe('#000000')
      // 高对比度必须真的更深，否则等于没开。
      expect(contrastColors.value.primary).not.toBe('#5A2530')
    } finally { highContrast.value = previous }
  })

  it('不再给首页示例文字单独涂背景', () => {
    expect(source('App.vue')).not.toContain('#app .home .brief-examples text,')
    expect(source('pages/index/index.vue')).toContain('.brief-launcher:focus-within')
  })

  it('需求卡片点击时不改变 padding，避免文本重排', () => {
    const page = source('pages/demand/list.vue')
    const activeRules = [...page.matchAll(/\.demand-item:active\s*\{([^}]+)\}/g)]
    expect(activeRules.length).toBeGreaterThan(0)
    activeRules.forEach(([, rule]) => expect(rule).not.toMatch(/padding|transform/))
    expect(page).toContain('.demand-page .filter-item.active .filter-arrow { color: inherit; }')
    expect(page).toMatch(/\.intent-chip\s*\{[^}]*flex:\s*0 0 auto;[^}]*white-space:\s*nowrap;/)
    expect(source('App.vue')).not.toContain('#app .demand-page .intent-chip.active,')
  })

  it('身份等级、额度包、广告仍是独立入口', () => {
    const page = source('pages/user/index.vue')
    expect(page).toContain('@tap="goMember"')
    expect(page).toContain('@tap="goAgentPlans"')
    expect(page).toContain('@tap="goServices"')
  })

  it('资讯仍然先快讯后活动，活动按钮保留对应详情导航', () => {
    const page = source('pages/information/index.vue')
    expect(page.indexOf('class="news-half"')).toBeLessThan(page.indexOf('class="activities-half"'))
    expect(page).toContain('@tap="openActivity(item)"')
    expect(page).toContain('/pages/campaign/detail?id=${encodeURIComponent(activityId)}')
  })

  it('人脉城市标签不压缩，深色卡片的数字有可解析的浅色令牌', () => {
    expect(source('pages/network/index.vue')).toMatch(/\.chip\s*\{[^}]*flex:\s*0 0 auto;[^}]*white-space:\s*nowrap;/)
    expect(source('App.vue')).toContain('--accent-light: #D5BD8A;')
  })
})
