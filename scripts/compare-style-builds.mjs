/**
 * 比较两次构建的样式产物是否等价，用来证明「把写死的色值换成 CSS 变量」这类重构没有改变任何样式。
 *
 *   npm run build:h5 && cp -R dist/build/h5 /tmp/before-h5      # 重构前
 *   （重构）
 *   npm run build:h5 && node scripts/compare-style-builds.mjs /tmp/before-h5 dist/build/h5 scripts/tokenize-colors.mjs
 *
 * 两侧都把 var(--token) 还原成色值，统一按文件内容生成的作用域编号（data-v-xxxx、动画名后缀）和色值写法，
 * 再删除「同一上下文里后面还有完全相同规则」的冗余规则（它设置的每个属性都会被后者覆盖，删除不改变结果），
 * 然后要求两侧全部样式文件的规则序列完全一致（按内容配对，H5 产物有多个同名 detail/index 文件）。
 * 不覆盖的情形：变量在使用处是否可继承（需单独检查 html/:root 规则）、变量定义里的自我引用。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { pathToFileURL } from 'node:url'
const [beforeDir, afterDir, tokensFile] = process.argv.slice(2)
const { TOKENS } = await import(new URL(tokensFile, pathToFileURL(process.cwd() + '/')).href)
const byName = Object.fromEntries(Object.entries(TOKENS).map(([hex, name]) => [name, hex]))
const list = (dir) => { const out = []; const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); statSync(p).isDirectory() ? walk(p) : /\.(css|wxss)$/.test(n) && out.push(relative(dir, p)) } }; walk(dir); return out.sort() }
const norm = (css) => css
  .replace(/var\(--([a-z0-9-]+)\)/g, (m, name) => byName[name] || m)
  .replace(/data-v-[0-9a-f]{8}/g, 'data-v-X')
  .replace(/([A-Za-z_][\w-]*)-[0-9a-f]{8}\b/g, '$1-HASH')
  .replace(/#[0-9a-fA-F]{6}\b/g, (h) => h.toLowerCase())
  // #ffffff 与 #fff 是同一颜色：压缩工具在含 var() 的值里不再缩写其他色值。
  .replace(/#([0-9a-f])\1([0-9a-f])\2([0-9a-f])\3\b/g, '#$1$2$3')

// 把 CSS 拆成 [上下文, 规则文本] 序列；@media/@supports 等块作为上下文，@keyframes 整体当一条规则。
function rules(css) {
  const out = []
  const walk = (text, context) => {
    let i = 0
    while (i < text.length) {
      const open = text.indexOf('{', i)
      if (open < 0) { const rest = text.slice(i).trim(); if (rest) out.push([context, rest]); break }
      const head = text.slice(i, open).trim()
      let depth = 1, j = open + 1
      while (j < text.length && depth) { if (text[j] === '{') depth++; else if (text[j] === '}') depth--; j++ }
      const body = text.slice(open + 1, j - 1)
      const directives = head.match(/^(@[^;]*;)+/)
      if (directives) { out.push([context, directives[0]]) }
      const cleanHead = directives ? head.slice(directives[0].length).trim() : head
      if (/^@(media|supports|layer|container)/.test(cleanHead)) walk(body, `${context}${cleanHead}|`)
      else out.push([context, `${cleanHead}{${body}}`])
      i = j
    }
  }
  walk(css, '')
  return out
}
function dedupe(list) {
  const seenLater = new Set()
  const kept = []
  for (let k = list.length - 1; k >= 0; k--) {
    const key = list[k].join('§')
    if (seenLater.has(key) && !list[k][1].startsWith('@')) continue
    seenLater.add(key)
    kept.push(key)
  }
  return kept.reverse().join('\n')
}
const load = (dir) => list(dir).map((f) => ({ f, text: dedupe(rules(norm(readFileSync(join(dir, f), 'utf8')))) }))
const before = load(beforeDir), after = load(afterDir)
// 按内容配对（H5 产物有多个同名 detail/index 文件）：两侧内容的多重集合必须一致。
const count = (items) => { const m = new Map(); for (const { text } of items) m.set(text, (m.get(text) || 0) + 1); return m }
const b = count(before), a = count(after)
let mismatched = 0
for (const [text, n] of b) if (a.get(text) !== n) { mismatched++; if (mismatched <= 3) { const f = before.find((x) => x.text === text).f; console.log('UNMATCHED before:', f) } }
for (const [text, n] of a) if (b.get(text) !== n) { mismatched++; if (mismatched <= 6) { const f = after.find((x) => x.text === text).f; console.log('UNMATCHED after:', f) } }
console.log(`files ${before.length} vs ${after.length}; unmatched ${mismatched}`)
process.exit(mismatched || before.length !== after.length ? 1 : 0)
