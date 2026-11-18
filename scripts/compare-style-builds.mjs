/**
 * 比较两次构建的样式产物是否等价，用来证明纯重构（色值换成 CSS 变量、规则移到条件编译里、删除被覆盖的重复规则）
 * 没有改变任何样式。
 *
 *   npm run build:h5 && cp -R dist/build/h5 /tmp/before-h5      # 重构前
 *   （重构）
 *   npm run build:h5 && node scripts/compare-style-builds.mjs /tmp/before-h5 dist/build/h5
 *
 * 选项：
 *   --drop-before-selector=#app        比较前先从「重构前」一侧删掉含该片段的选择器（证明删掉的只是这些选择器）
 *   --drop-before-selectors-file=x.json 同上，按 JSON 数组里列出的完整选择器删（源码写法即可，uni 标签改写会统一）
 *
 * 做法：两侧都展开成「上下文（@media 等）+ 单个选择器 + 单条声明」的有序序列——对层叠结果等价，
 * 所以压缩工具怎么拆分、合并规则都不影响比较；var(--色板变量) 还原成色值；统一按文件内容生成的
 * 作用域编号（data-v-xxxx、动画名后缀）和色值写法；删除被「同一上下文、同一选择器、同一属性、
 * 重要性不低于它」的后续声明覆盖的声明（选择器相同 → 匹配元素与优先级相同，它不可能胜出）。
 * 然后要求两侧全部样式文件的序列完全一致（按内容配对，H5 产物有多个同名 detail/index 文件）。
 *
 * 不覆盖：变量在使用处是否可继承（需单独检查 html/:root 规则）、变量定义里的自我引用。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { TOKENS } from './tokenize-colors.mjs'

const args = process.argv.slice(2)
const [beforeDir, afterDir] = args.filter((arg) => !arg.startsWith('--'))
const dropSelector = args.find((arg) => arg.startsWith('--drop-before-selector='))?.split('=')[1]
const dropFile = args.find((arg) => arg.startsWith('--drop-before-selectors-file='))?.split('=')[1]
// uni-app H5 会把 view/text/image 等标签选择器改写成 uni-view/uni-text…；统一后再按清单匹配。
const UNI_TAGS = /\buni-(view|text|image|button|input|textarea|scroll-view|swiper-item|swiper|navigator|label|icon|rich-text|picker|switch|checkbox|radio|form|video|canvas|cover-view|cover-image|progress|slider|web-view)\b/g
// 压缩工具把 ::before/::after 写成 :before/:after，也一并统一。
const selectorKey = (selector) => selector.replace(UNI_TAGS, '$1').replace(/::(before|after|first-line|first-letter)/g, ':$1').replace(/\s*([>+~])\s*/g, '$1').replace(/\s+/g, ' ').trim()
const dropSet = dropFile ? new Set(JSON.parse(readFileSync(dropFile, 'utf8')).map(selectorKey)) : null
const byName = Object.fromEntries(Object.entries(TOKENS).map(([hex, name]) => [name, hex]))

const list = (dir) => {
  const out = []
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const path = join(d, name)
      if (statSync(path).isDirectory()) walk(path)
      else if (/\.(css|wxss)$/.test(name)) out.push(relative(dir, path))
    }
  }
  walk(dir)
  return out.sort()
}

const normalize = (css) => css
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/var\(--([a-z0-9-]+)\)/g, (match, name) => byName[name] || match)
  .replace(/data-v-[0-9a-f]{8}/g, 'data-v-X')
  .replace(/([A-Za-z_][\w-]*)-[0-9a-f]{8}\b/g, '$1-HASH')
  .replace(/#[0-9a-fA-F]{6}\b/g, (hex) => hex.toLowerCase())
  // #ffffff 与 #fff 是同一颜色：压缩工具在含 var() 的值里不再缩写其他色值。
  .replace(/#([0-9a-f])\1([0-9a-f])\2([0-9a-f])\3\b/g, '#$1$2$3')

function splitTop(text, separator) {
  const parts = []
  let depth = 0
  let quote = null
  let current = ''
  for (const char of text) {
    if (quote) { if (char === quote) quote = null }
    else if (char === '"' || char === "'") quote = char
    else if (char === '(' || char === '[') depth++
    else if (char === ')' || char === ']') depth--
    else if (char === separator && depth === 0) { parts.push(current); current = ''; continue }
    current += char
  }
  parts.push(current)
  return parts.map((part) => part.trim()).filter(Boolean)
}

/** 展开成 [上下文, 选择器, 属性, 值, important] 序列；@keyframes/@font-face 等整体作为一项。 */
function flatten(css) {
  const out = []
  const walk = (text, context) => {
    let i = 0
    while (i < text.length) {
      const open = text.indexOf('{', i)
      if (open < 0) { const rest = text.slice(i).trim(); if (rest) out.push([context, rest, '', '', false]); break }
      let head = text.slice(i, open).trim()
      let depth = 1
      let j = open + 1
      while (j < text.length && depth) { if (text[j] === '{') depth++; else if (text[j] === '}') depth--; j++ }
      const body = text.slice(open + 1, j - 1)
      const statements = head.match(/^(@[^;{]*;\s*)+/)
      if (statements) { for (const statement of statements[0].split(';').map((s) => s.trim()).filter(Boolean)) out.push([context, statement, '', '', false]); head = head.slice(statements[0].length).trim() }
      if (/^@(media|supports|layer|container)/.test(head)) walk(body, `${context}${head}|`)
      else if (head.startsWith('@')) out.push([context, `${head}{${body}}`, '', '', false])
      else {
        for (const selector of splitTop(head, ',')) {
          for (const declaration of splitTop(body, ';')) {
            const colon = declaration.indexOf(':')
            if (colon < 0) continue
            const property = declaration.slice(0, colon).trim().toLowerCase()
            let value = declaration.slice(colon + 1).trim()
            const important = /!\s*important$/i.test(value)
            if (important) value = value.replace(/\s*!\s*important$/i, '')
            out.push([context, selector, property, value, important])
          }
        }
      }
      i = j
    }
  }
  walk(css, '')
  return out
}

// 可能不被部分 WebView 支持的值：浏览器遇到不认识的值会忽略整条声明、沿用前一条，
// 所以「height: 100vh; height: 100dvh」里的前一条是有意的回退，不能当成被覆盖。
export const MAY_BE_UNSUPPORTED = /\b(dvh|svh|lvh|dvw|svw|lvw)\b|env\(|constant\(|clamp\(|\bmin\(|\bmax\(|color-mix\(|image-set\(|fit-content|-webkit-|-moz-|-ms-|@supports/i

/** 后面的声明能确定覆盖前面的：值完全相同，或后者的值不含可能不被支持的写法。 */
export function overrides(laterValue, earlierValue) {
  return laterValue === earlierValue || !MAY_BE_UNSUPPORTED.test(laterValue)
}

function dropOverridden(entries) {
  // 从后往前：记录每个（上下文, 选择器, 属性）后面出现过的声明（值与重要性）。
  const later = new Map()
  const kept = []
  for (let k = entries.length - 1; k >= 0; k--) {
    const [context, selector, property, value, important] = entries[k]
    if (!property) { kept.push(entries[k]); continue }
    const key = `${context}§${selector}§${property}`
    const seen = later.get(key) || []
    const covered = seen.some((item) => (item.important || !important) && overrides(item.value, value))
    seen.push({ value, important })
    later.set(key, seen)
    if (covered) continue
    kept.push(entries[k])
  }
  return kept.reverse()
}

const canonical = (css, drop) => {
  let entries = flatten(normalize(css))
  if (drop) entries = entries.filter(([, selector, property]) => !property || !selector.includes(drop))
  if (dropSet && drop !== undefined) entries = entries.filter(([, selector, property]) => !property || !dropSet.has(selectorKey(selector)))
  return dropOverridden(entries).map((entry) => entry.join('§')).join('\n')
}

const load = (dir, drop) => list(dir).map((file) => ({ file, text: canonical(readFileSync(join(dir, file), 'utf8'), drop) }))
const before = load(beforeDir, dropSelector ?? (dropSet ? '' : undefined))
const after = load(afterDir)
const count = (items) => { const map = new Map(); for (const { text } of items) map.set(text, (map.get(text) || 0) + 1); return map }
const beforeCounts = count(before)
const afterCounts = count(after)
const unmatched = []
for (const [text, n] of beforeCounts) if (afterCounts.get(text) !== n) unmatched.push(`before: ${before.find((item) => item.text === text).file}`)
for (const [text, n] of afterCounts) if (beforeCounts.get(text) !== n) unmatched.push(`after: ${after.find((item) => item.text === text).file}`)
for (const line of unmatched.slice(0, 10)) console.log(`UNMATCHED ${line}`)
console.log(`files ${before.length} vs ${after.length}; unmatched ${unmatched.length}`)
process.exit(unmatched.length || before.length !== after.length ? 1 : 0)
