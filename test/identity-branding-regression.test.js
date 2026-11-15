import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { initialIntakeRole, ROLE_OPTIONS, ROLE_LABELS } from '@/utils/intake'

describe('账号身份与平台品牌回归', () => {
  it('甲乙方不与企业资金档案绑定', () => {
    for (const workflow_role of ['demand_owner', 'service_provider']) {
      expect(initialIntakeRole({ workflow_role, organization_type: 'capital' })).toBe('capital')
      for (const organization_type of ['project', 'brand', 'agency', 'other']) {
        expect(initialIntakeRole({ workflow_role, organization_type })).toBe('project')
      }
    }
    expect(JSON.stringify([ROLE_OPTIONS, ROLE_LABELS])).not.toMatch(/甲方|乙方/)
    const source = fs.readFileSync(path.resolve('src/pages/intake/index.vue'), 'utf8')
    expect(source).toContain('role: initialIntakeRole(info)')
    expect(source).not.toContain("nextProfile.role === 'capital' ? 'demand_owner'")
  })

  it('综合平台可见页面不再使用旧品牌，法律文件不在替换范围', () => {
    for (const file of ['pages/index/index.vue', 'pages/intake/index.vue', 'pages/information/index.vue',
      'pages/cooperation/index.vue', 'pages/chat/index.vue', 'pages/demand/detail.vue',
      'pages/campaign/detail.vue', 'pages/agent/index.vue', 'components/OpeningRitual.vue']) {
      expect(fs.readFileSync(path.resolve('src', file), 'utf8')).not.toContain('媒合智联')
    }
  })
})
