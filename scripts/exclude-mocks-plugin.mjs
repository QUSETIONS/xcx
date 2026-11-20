/**
 * 构建时把 src/mock/* 换成空壳模块，演示数据和 3000 多行内存 Mock 逻辑不再进入小程序 / H5 产物。
 *
 * 只有 vitest（不加载本插件）会把 ENV.USE_MOCK 设为 true；uni 开发和发布构建里 bridge 永远走真实接口，
 * mock 调用只存在于不会执行的分支里。空壳按原文件的导出名逐个生成同名导出，所以 bridge 的
 * `import * as mock` 不会出现缺失导出的警告；万一某处误把 USE_MOCK 打开，调用会立刻抛出明确的错误，
 * 而不是悄悄返回演示数据。
 */
import { readFileSync } from 'node:fs'
import { resolve, sep } from 'node:path'

const EXPORT_NAME = /^export\s+(?:const|let|function|class)\s+([A-Za-z_$][\w$]*)/gm

export function mockStub(source, file) {
  const names = [...new Set([...source.matchAll(EXPORT_NAME)].map((match) => match[1]))]
  const lines = [
    `const disabled = (name) => new Proxy({}, { get(_, key) { if (key === 'then' || typeof key === 'symbol') return undefined; throw new Error(\`[mock] \${name}.\${String(key)} 已在构建中移除（${file}）：构建产物只能走真实接口\`) } })`,
    ...names.map((name) => `export const ${name} = disabled(${JSON.stringify(name)})`)
  ]
  if (/^export\s+default\b/m.test(source)) lines.push(`export default disabled('default')`)
  return lines.join('\n')
}

export default function excludeMocks({ dir }) {
  const root = resolve(dir) + sep
  return {
    name: 'qiye-ku:exclude-mocks',
    enforce: 'pre',
    load(id) {
      const file = id.split('?')[0]
      if (!file.startsWith(root) || !file.endsWith('.js')) return null
      return mockStub(readFileSync(file, 'utf8'), file.slice(root.length))
    }
  }
}
