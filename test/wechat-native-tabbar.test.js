import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
const root = process.cwd()
const config = JSON.parse(fs.readFileSync(path.join(root, 'src/pages.json'), 'utf8'))
const icons = config.tabBar.list.flatMap(item => [item.iconPath, item.selectedIconPath])
describe('微信原生 tabBar 图标兼容性', () => {
  it('每个普通态与选中态均引用微信支持的 PNG 文件', () => {
    expect(icons).toHaveLength(10)
    for (const icon of icons) {
      expect(icon).toMatch(/\.png$/)
      expect(fs.existsSync(path.join(root, 'src', icon))).toBe(true)
    }
  })
  it('图标具有真实 PNG 签名、96px 尺寸且小于 40KB', () => {
    for (const icon of icons) {
      const data = fs.readFileSync(path.join(root, 'src', icon))
      expect(data.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
      expect(data.readUInt32BE(16)).toBe(96)
      expect(data.readUInt32BE(20)).toBe(96)
      expect(data.length).toBeLessThan(40 * 1024)
    }
  })
  it('主包不占用子包目录，原86页加独立邀请页，87个路径保持唯一且审核页可访问', () => {
    const subPackages = config.subPackages || []
    const paths = [...config.pages.map(page => page.path), ...subPackages.flatMap(sub => sub.pages.map(page => `${sub.root}/${page.path}`))]
    expect(paths.filter(page => page === 'pages/invitation/index')).toHaveLength(1)
    expect(paths.filter(page => page !== 'pages/invitation/index')).toHaveLength(86)
    expect(paths).toHaveLength(87)
    expect(new Set(paths).size).toBe(87)
    expect(paths.filter(page => page === 'pages/admin/project-manage')).toHaveLength(1)
    for (const sub of subPackages) {
      expect(config.pages.some(page => page.path.startsWith(`${sub.root}/`))).toBe(false)
    }
  })
  it('微信编译路径不包含 WXSS 不支持的通配符选择器，H5 样式保持独立', () => {
    for (const file of ['App.vue', 'components/CircleCenter.vue', 'components/MembershipPass.vue']) {
      const source = fs.readFileSync(path.join(root, 'src', file), 'utf8')
      const native = source.replace(/\/\* #ifdef H5 \*\/[\s\S]*?\/\* #endif \*\//g, '')
      const style = native.match(/<style[^>]*>([\s\S]*?)<\/style>/g)?.join('') || ''
      expect(style).not.toMatch(/(?:#app|\.circle-page|\.membership-pass)\s+\*(?=\s*[,{:])/)
      expect(source).toContain('/* #ifdef H5 */')
    }
  })

})
