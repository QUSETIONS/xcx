import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import excludeMocks, { mockStub } from '../scripts/exclude-mocks-plugin.mjs'

const appRoot = process.cwd()
const mockDir = path.join(appRoot, 'src', 'mock')

const loadStub = async (file) => {
  const code = excludeMocks({ dir: mockDir }).load(path.join(mockDir, file))
  return import(`data:text/javascript,${encodeURIComponent(code)}`)
}

describe('构建产物不包含 mock', () => {
  it('空壳保留原文件的全部导出名，bridge 的命名空间导入不缺导出', async () => {
    const source = fs.readFileSync(path.join(mockDir, 'service.js'), 'utf8')
    const stub = await loadStub('service.js')
    const real = await import('@/mock/service')
    expect(Object.keys(stub).sort()).toEqual(Object.keys(real).sort())
    expect(source.length).toBeGreaterThan(50_000)
  })

  it('误用时立即抛出明确错误，而不是返回演示数据', async () => {
    const { demandService } = await loadStub('service.js')
    expect(() => demandService.list).toThrow(/demandService\.list 已在构建中移除/)
  })

  it('空壳不会被当成 thenable，也不影响 mock 目录以外的模块', async () => {
    const { userService } = await loadStub('service.js')
    expect(userService.then).toBeUndefined()
    const stub = mockStub('export const a = 1\nexport function b() {}\nexport default a', 'x.js')
    expect(stub).toMatch(/export const a = disabled\("a"\)/)
    expect(stub).toMatch(/export const b = disabled\("b"\)/)
    expect(stub).toMatch(/export default disabled\('default'\)/)
    expect(excludeMocks({ dir: mockDir }).load(path.join(appRoot, 'src', 'api', 'bridge.js'))).toBeNull()
  })

  it('vite 构建配置启用了该插件', () => {
    const config = fs.readFileSync(path.join(appRoot, 'vite.config.js'), 'utf8')
    expect(config).toMatch(/excludeMocks\(\{ dir: resolve\(__dirname, 'src\/mock'\) \}\)/)
  })
})
