import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 第二轮「Maison」编辑化改版回归。
 *
 * 第一轮精修（visual-refinement.test.js）逐页锁定具体修复；这里改为**全域扫描**，
 * 让新增页面同样无法重新引入改版已退役的写法。
 */

const SRC = resolve(process.cwd(), 'src')
const source = (file) => readFileSync(join(SRC, file), 'utf8')

function walkVue(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) walkVue(full, out)
    else if (name.endsWith('.vue')) out.push(full)
  }
  return out
}

const VUE_FILES = walkVue(SRC).map((full) => ({
  rel: relative(SRC, full),
  text: readFileSync(full, 'utf8'),
}))

const stripComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '')
const templateOf = (text) => (text.match(/<template>([\s\S]*)<\/template>/) || [, ''])[1]
const scriptOf = (text) => [...text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n')
const styleOf = (text) => [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n')

/** 找出违规位置，失败时直接列出「文件:行」，便于定位。 */
function offenders(pick, pattern) {
  const hits = []
  for (const { rel, text } of VUE_FILES) {
    const region = stripComments(pick(text))
    region.split('\n').forEach((line, i) => {
      if (pattern.test(line)) hits.push(`${rel}:${i + 1}  ${line.trim().slice(0, 90)}`)
    })
  }
  return hits
}

describe('Maison 改版 · 字形', () => {
  it('界面符号改用 mm-* 线绘字形，模板与脚本中不再出现 unicode 符号', () => {
    // 脚本也要扫：符号常藏在三元表达式或返回文案的函数里。
    const glyphs = /[▾✕↻✓→←⌄○●⏳]/
    expect(offenders(templateOf, glyphs)).toEqual([])
    expect(offenders(scriptOf, glyphs)).toEqual([])
  })

  it('字形库提供勾选、单选与既有四种字形，并对小程序端生效', () => {
    const app = source('App.vue')
    for (const glyph of ['mm-chevron', 'mm-caret', 'mm-close', 'mm-check', 'mm-ring', 'mm-mark']) {
      expect(app).toContain(`.${glyph}`)
      // 小程序端没有 #app 容器，字形规则不能挂在 #app 前缀下。
      expect(app).not.toMatch(new RegExp(`#app\\s+\\.${glyph}\\b`))
    }
    // 单选选中态由同一圆环加实心点表达，不另造字形。
    expect(app).toMatch(/\.mm-ring\.is-on::after\s*\{[^}]*background:\s*currentColor/)
  })

  it('原生弹窗的纯文本名单用文字标注状态，而不是依赖字形', () => {
    const manage = source('pages/network/manage.vue')
    expect(manage).toContain('已签到')
    expect(manage).toContain('未签到')
  })
})

describe('Maison 改版 · 几何', () => {
  it('圆角收敛：除进度条外不再有 ≥16rpx 的大圆角', () => {
    // 进度条是细长条，胶囊端头是正确语义，保留。
    const ALLOWED = [/\.progress-track\b/]
    const hits = offenders(styleOf, /border-radius:\s*(1[6-9]|[2-9]\d|\d{3,})rpx/)
      .filter((hit) => !ALLOWED.some((re) => re.test(hit)))
    expect(hits).toEqual([])
  })

  it('设计令牌去投影、近直角', () => {
    const tokens = source('uni.scss')
    expect(tokens).toMatch(/\$shadow-sm:\s*none;/)
    expect(tokens).toMatch(/\$shadow-md:\s*none;/)
    expect(tokens).toMatch(/\$shadow-lg:\s*none;/)
    expect(tokens).toMatch(/\$radius-md:\s*4rpx;/)
  })
})

describe('Maison 改版 · 社群模块对比度', () => {
  it('发帖与评论底栏不再是暗色主题残留', () => {
    const offending = offenders(styleOf, /#12121A/i).filter((hit) => hit.startsWith('pages/community/'))
    expect(offending).toEqual([])
  })

  it('酒红实心按钮上是纸白字，而不是深灰字', () => {
    // 修复前：底 #5A2530 + 字 #333333，对比度约 1.3:1，文字几乎不可见。
    const post = source('pages/community/post.vue')
    const detail = source('pages/community/detail.vue')
    expect(post).toMatch(/\.submit-btn\s*\{[^}]*background:\s*#5A2530;[^}]*color:\s*#FCFBF8;/)
    expect(detail).toMatch(/\.send-btn text\s*\{[^}]*color:\s*#FCFBF8;/)
  })

  it('深色头像上的首字母使用纸白', () => {
    // 社群头像底色池全为深色（酒红 / 墨 / 橄榄），首字母必须浅色。
    const index = source('pages/community/index.vue')
    expect(index).toMatch(/\.avatar-text\s*\{[^}]*color:\s*#FCFBF8;/)
    expect(index).toMatch(/\.hot-avatar text\s*\{[^}]*color:\s*#FCFBF8;/)
    expect(source('pages/community/detail.vue')).toMatch(/\.avatar-text\s*\{[^}]*color:\s*#FCFBF8;/)
  })

  it('社群模块不再使用深灰 #333333 作文字色', () => {
    const offending = offenders(styleOf, /color:\s*#333333/i).filter((hit) => hit.startsWith('pages/community/'))
    expect(offending).toEqual([])
  })
})
