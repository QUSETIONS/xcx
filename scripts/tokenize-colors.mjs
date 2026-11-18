/**
 * 把样式里写死的 Maison 色板颜色换成 App.vue 定义的 CSS 变量。
 * 只处理 .vue 的 <style> 块和 .scss 文件；模板内联样式、脚本里的颜色字符串（例如传给 uni API 的色值）不动；
 * 变量定义行（--xxx: #...）和 uni.scss 不动。用法：node scripts/tokenize-colors.mjs [--check]
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const TOKENS = {
  '#f7f4ee': 'page-bg', '#fcfbf8': 'surface', '#eee7da': 'surface-muted', '#16191b': 'ink', '#5e6264': 'ink-soft',
  '#999488': 'ink-muted', '#5a2530': 'brand', '#3e1922': 'brand-deep', '#efe2dd': 'brand-soft', '#a88a58': 'accent',
  '#d5bd8a': 'accent-light', '#e9dec9': 'accent-soft', '#dfe6e6': 'navy-soft', '#526153': 'olive', '#8c877e': 'ink-subtle',
  '#a39e94': 'ink-faint', '#f6f2ea': 'paper-warm', '#f2e7df': 'paper-rose', '#f0e5df': 'paper-rose-deep',
  '#9e3b3b': 'danger', '#a47b42': 'warning'
}
const HEX = /#[0-9a-fA-F]{6}\b/g

function replaceInCss(css) {
  let count = 0
  const out = css.split('\n').map((line) => {
    if (/^\s*--[a-z0-9-]+\s*:/.test(line)) return line
    return line.replace(HEX, (hex) => {
      const token = TOKENS[hex.toLowerCase()]
      if (!token) return hex
      count++
      return `var(--${token})`
    })
  }).join('\n')
  return { out, count }
}

export function tokenizeSource(source, file) {
  if (file.endsWith('.scss')) return replaceInCss(source)
  let count = 0
  const out = source.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/g, (_, open, css, close) => {
    const result = replaceInCss(css)
    count += result.count
    return open + result.out + close
  })
  return { out, count }
}

const files = []
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) { if (!['static', 'uni_modules'].includes(name)) walk(path) }
    // uni.scss 的 SCSS 变量要保持真实色值：编译期的 rgba()/mix() 等颜色运算不接受 var()。
    else if (/\.(vue|scss)$/.test(name) && name !== 'uni.scss') files.push(path)
  }
}
// 只在直接运行时扫描目录；测试里只引用 tokenizeSource（vitest 下 import.meta.url 不是 file:// 地址）。
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = fileURLToPath(new URL('../src/', import.meta.url))
  walk(root)
  const check = process.argv.includes('--check')
  let total = 0
  const changed = []
  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    const { out, count } = tokenizeSource(source, file)
    if (!count) continue
    total += count
    changed.push(`${relative(root, file)} ${count}`)
    if (!check) writeFileSync(file, out)
  }
  console.log(changed.join('\n'))
  console.log(`${check ? 'would replace' : 'replaced'} ${total} in ${changed.length} files`)
  if (check && total) process.exit(1)
}
