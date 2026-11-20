import { readNetworkManageSource } from './helpers/page-source.js'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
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
const templateOf = (text) => (text.match(/<template>([\s\S]*)<\/template>/) || [null, ''])[1]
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

  it('语言包文案同样不含 unicode 符号（compareData 为未渲染的旧表格数据，单独豁免）', () => {
    const glyphs = /[▾✕↻✓→←⌄○●⏳]/
    const hits = []
    for (const file of ['i18n/locales/zh.js', 'i18n/locales/en.js']) {
      source(file).split('\n').forEach((line, i) => {
        if (glyphs.test(line) && !/\bfree:\s*'/.test(line)) hits.push(`${file}:${i + 1}  ${line.trim()}`)
      })
    }
    expect(hits).toEqual([])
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
    const manage = readNetworkManageSource()
    expect(manage).toContain('已签到')
    expect(manage).toContain('未签到')
  })
})

describe('Maison 改版 · 几何', () => {
  it('圆角收敛：除进度条外不再有 ≥16rpx 的大圆角', () => {
    // 进度条是细长条，胶囊端头是正确语义，保留。
    // 独立东石邀请沿用已批准的粉紫品牌；不改变全产业业务页面。
    const ALLOWED = [/\.progress-track\b/, /^pages\/invitation\/index\.vue:/]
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

describe('Maison 改版 · 色板', () => {
  /**
   * 色板收敛后的唯一合法取色集合。
   *
   * 改版前全站散落着 900 余种色值：旧品牌橙 #FF6B35、Tailwind 亮色
   * （#10B981 / #F59E0B / #EF4444 / #6366F1）、蓝靛强调、以及一条
   * 十余级的暖棕文字梯度。它们让同一套界面看起来像多个产品拼起来的。
   * 这里做全域扫描，禁止新代码再引入色板外的颜色。
   */
  const PALETTE = new Set([
    // 纸面
    '#F7F4EE', '#FCFBF8', '#F6F2EA', '#EEE7DA', '#F2E7DF', '#F0E5DF',
    // 墨色梯度
    '#16191B', '#5E6264', '#8C877E', '#999488', '#A39E94',
    // 品牌与强调
    '#5A2530', '#3E1922', '#A88A58', '#D5BD8A', '#EFE2DD', '#E9DEC9',
    // 语义
    '#9E3B3B', '#526153', '#A47B42',
    // 中性
    '#FFFFFF', '#000000', '#DFE6E6',
  ].map((c) => c.toLowerCase()))

  // 注意：不要写成 {3,6}——那样会把 SVG 渐变 id 引用 url(#face) 误判成色值。
  const DONGSHI_PALETTE = new Set(('fffcf8 f8e5f0 eeddf3 c3a06f dbc3b4 926151 d9b5ce fffafc c8a2be 954779 4e3046 80516d 73586a fffaf7 f9edf4 f0e8f7 d8bdac 86594e cba8c4 fff9fc 974d7d 604c5b f5e6f2 dcc1d7 704166 e4ccd9 8b6046 725d6c faf2f6 ac3e73 80539a fffafd 734361 d4b7ca 765c6c 8e2448').split(' ').map(x => '#' + x))
  const COLOR = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g
  const normalize = (hex) => {
    const h = hex.toLowerCase()
    return h.length === 4 ? `#${[...h.slice(1)].map((c) => c + c).join('')}` : h
  }

  const SCAN_EXTS = ['.vue', '.js', '.scss', '.wxss', '.json', '.css', '.svg', '.html']

  function walkAll(dir, out = []) {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name)
      if (statSync(full).isDirectory()) walkAll(full, out)
      else if (SCAN_EXTS.includes(name.slice(name.lastIndexOf('.')))) out.push(full)
    }
    return out
  }

  // 存量违规记录在 test/maison-palette-baseline.json（按 文件|色值 计数）。
  // 只拦新增：任何文件出现基线以外的色值、或同一色值次数变多都会失败。
  // 修掉存量后运行 UPDATE_PALETTE_BASELINE=1 npx vitest run test/maison-redesign.test.js 收紧基线。
  it('样式里的色板颜色一律引用 App.vue 的 CSS 变量，不再写死色值', async () => {
    // 新写的样式如果直接写 #5A2530 等色板色值，这里会失败；运行 node scripts/tokenize-colors.mjs 自动替换。
    // 范围与脚本一致：.vue 的 <style> 块和 .scss（uni.scss 的 SCSS 变量需保持真实色值，供编译期颜色运算）。
    const { tokenizeSource } = await import('../scripts/tokenize-colors.mjs')
    const leftovers = []
    for (const full of walkAll(SRC)) {
      const rel = relative(SRC, full).split(sep).join('/')
      if (!/\.(vue|scss)$/.test(rel) || rel === 'uni.scss' || rel.startsWith('static/') || rel.startsWith('uni_modules/')) continue
      const { count } = tokenizeSource(readFileSync(full, 'utf8'), full)
      if (count) leftovers.push(`${rel}  ${count}`)
    }
    expect(leftovers).toEqual([])
  })

  it('全站只使用 Maison 色板，旧色板不再回流（存量见基线，只拦新增）', () => {
    const counts = {}
    for (const full of walkAll(SRC)) {
      const rel = relative(SRC, full)
      readFileSync(full, 'utf8')
        .split('\n')
        .forEach((line) => {
          for (const [hex] of line.matchAll(COLOR)) {
            const branded = ['pages/invitation/index.vue', 'pages/invitation/static/dongshi-share.svg'].includes(rel)
            const ownColor = branded && DONGSHI_PALETTE.has(normalize(hex))
            const ownNavigation = rel === 'pages.json' && normalize(hex) === '#fff8fb'
            if (!PALETTE.has(normalize(hex)) && !ownColor && !ownNavigation) {
              const key = `${rel.split(sep).join('/')}|${normalize(hex)}`
              counts[key] = (counts[key] || 0) + 1
            }
          }
        })
    }
    const baselinePath = resolve('test/maison-palette-baseline.json')
    if (process.env.UPDATE_PALETTE_BASELINE === '1') {
      const sorted = Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)))
      writeFileSync(baselinePath, JSON.stringify(sorted, null, 2) + '\n')
    }
    const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'))
    const added = Object.entries(counts)
      .filter(([key, n]) => n > (baseline[key] || 0))
      .map(([key, n]) => `${key.replace('|', '  ')}  ${baseline[key] || 0} → ${n}`)
    expect(added).toEqual([])
  })

  it('根变量与 scss 令牌已对齐 Maison', () => {
    const app = source('App.vue')
    for (const decl of [
      '--page-bg: #F7F4EE;',
      '--surface: #FCFBF8;',
      '--ink: #16191B;',
      '--ink-soft: #5E6264;',
      '--ink-muted: #999488;',
      '--accent: #A88A58;',
    ]) expect(app).toContain(decl)

    const tokens = source('uni.scss')
    expect(tokens).toMatch(/\$bg-primary:\s*#F7F4EE;/)
    expect(tokens).toMatch(/\$text-primary:\s*#16191B;/)
    expect(tokens).toMatch(/\$color-accent:\s*#A88A58;/)
    expect(tokens).toMatch(/\$color-danger:\s*#9E3B3B;/)
  })

  it('高对比度模式的品牌色确实比常规态更深', () => {
    // 收敛过程中两个分支一度取到同一个 #5A2530，等于高对比度失效。
    const a11y = source('utils/accessibility.js')
    expect(a11y).toMatch(/highContrast\.value\s*\?\s*\{[\s\S]*?primary:\s*'#3E1922'/)
    expect(a11y).toMatch(/\}\s*:\s*\{[\s\S]*?primary:\s*'#5A2530'/)
  })

  it('站点图标与会员等级徽章也已对齐色板', () => {
    expect(source('static/favicon.svg')).toContain('fill="#5A2530"')
    // 三个等级在 Maison 里是「中性 / 酒红 / 香槟金」三档，不再有蓝靛。
    expect(source('static/icons/levels/free.svg')).toContain('#8C877E')
    expect(source('static/icons/levels/pro.svg')).toContain('#5A2530')
    expect(source('static/icons/levels/enterprise.svg')).toContain('#A88A58')
    // 线绘图标统一墨色，不再用暖棕 #3A3531。
    expect(source('static/icons/user.svg')).toContain('#16191B')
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
    expect(post).toMatch(/\.submit-btn\s*\{[^}]*background:\s*var\(--brand\);[^}]*color:\s*var\(--surface\);/)
    expect(detail).toMatch(/\.send-btn text\s*\{[^}]*color:\s*var\(--surface\);/)
  })

  it('深色头像上的首字母使用纸白', () => {
    // 社群头像底色池全为深色（酒红 / 墨 / 橄榄），首字母必须浅色。
    const index = source('pages/community/index.vue')
    expect(index).toMatch(/\.avatar-text\s*\{[^}]*color:\s*var\(--surface\);/)
    expect(index).toMatch(/\.hot-avatar text\s*\{[^}]*color:\s*var\(--surface\);/)
    expect(source('pages/community/detail.vue')).toMatch(/\.avatar-text\s*\{[^}]*color:\s*var\(--surface\);/)
  })

  it('社群模块不再使用深灰 #333333 作文字色', () => {
    const offending = offenders(styleOf, /color:\s*#333333/i).filter((hit) => hit.startsWith('pages/community/'))
    expect(offending).toEqual([])
  })
})

describe('Maison 改版 · 明暗极性', () => {
  /**
   * 色板收敛时出现过两类系统性缺陷，这里固化成守卫：
   *   1. 深色主视觉卡被归进浅色表面池 —— 合作生态页首屏一度变成「墨底墨字」；
   *   2. 背景翻浅后文字没跟着翻，或前后景被归成同一个色。
   * 逐条规则比较亮度，比字符串断言更能拦住同类问题在新页面复发。
   */
  const IVORY = [247, 244, 238] // 带 alpha 的色值先叠到象牙纸底上再比
  const COLOR_TOKEN = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|rgba?\([^)]*\)/g
  const TRANSPARENT = /(?<![-\w])background(?:-color)?\s*:\s*(transparent|none|inherit|currentcolor)\b/i

  const toRgb = (hex) => {
    const h = hex.replace('#', '')
    const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
  }

  const resolveColor = (token) => {
    const fn = token.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)/i)
    if (!fn) return toRgb(token)
    const alpha = fn[4] === undefined ? 1 : Number(fn[4])
    return [1, 2, 3].map((i) => Math.round(IVORY[i - 1] * (1 - alpha) + Number(fn[i]) * alpha))
  }

  const luminance = ([r, g, b]) => {
    const f = (v) => {
      const c = v / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }

  /** 扫出一个文件里所有规则的 color / background（含 @media 前缀）。 */
  function rules(css) {
    const out = []
    const walk = (from, to, prefix) => {
      let i = from
      while (i < to) {
        const open = css.indexOf('{', i)
        if (open === -1 || open >= to) break
        const selector = css.slice(i, open).trim()
        let depth = 1
        let k = open + 1
        while (k < to && depth) {
          if (css[k] === '{') depth += 1
          else if (css[k] === '}') depth -= 1
          k += 1
        }
        const body = css.slice(open + 1, k - 1)
        if (selector.startsWith('@')) {
          walk(open + 1, k - 1, `${prefix}${selector} `)
        } else {
          // 前面的 (?<![-\w]) 让 border-color / background-color 不会被当成 color。
          const pick = (prop) => {
            const m = body.match(new RegExp(`(?<![-\\w])${prop}\\s*:\\s*([^;{}]*)`, 'i'))
            return m ? (m[1].match(COLOR_TOKEN) || [])[0] : undefined
          }
          out.push({
            selector: `${prefix}${selector}`,
            color: pick('color'),
            background: pick('background') || pick('background-color'),
            transparent: TRANSPARENT.test(body),
          })
        }
        i = k
      }
    }
    walk(0, css.length, '')
    return out
  }

  const STYLE_EXTS = ['.vue', '.wxss', '.scss', '.css']
  const styleFiles = () => {
    const out = []
    const visit = (dir) => {
      for (const name of readdirSync(dir)) {
        const full = join(dir, name)
        if (statSync(full).isDirectory()) visit(full)
        else if (STYLE_EXTS.includes(name.slice(name.lastIndexOf('.')))) out.push(full)
      }
    }
    visit(SRC)
    return out.map((full) => {
      const text = readFileSync(full, 'utf8')
      const css = full.endsWith('.vue') ? styleOf(text) : text
      return { rel: relative(SRC, full), rules: rules(stripComments(css)) }
    })
  }

  const allRules = () => styleFiles().flatMap((f) => f.rules.map((r) => ({ rel: f.rel, ...r })))
  const withBothColors = () => allRules().filter((r) => r.color && r.background && !r.transparent)

  /** 半透明背景的真实对比度取决于父层，静态无法判定，跳过。 */
  const isOpaque = (token) => {
    const fn = token.match(/rgba?\([^)]*\)/i)
    if (!fn) return true
    const parts = token.match(/[\d.]+/g) || []
    return parts.length < 4 || Number(parts[3]) >= 1
  }

  it('没有任何规则把前景与背景设成同一个颜色', () => {
    // 收敛时 `.copy-button` 一类规则一度前后景同色，等于把文字抹掉。
    const bad = withBothColors()
      .filter((r) => resolveColor(r.color).join() === resolveColor(r.background).join())
      .map((r) => `${r.rel}  ${r.selector}  ${r.color} on ${r.background}`)
    expect(bad).toEqual([])
  })

  it('深色底上的文字必须是浅色', () => {
    // 深色主视觉卡（墨 / 深酒红）上的字若仍是墨色，说明极性被反转。
    const bad = withBothColors()
      .filter((r) => luminance(resolveColor(r.background)) < 0.1)
      .filter((r) => luminance(resolveColor(r.color)) < 0.5)
      .map((r) => `${r.rel}  ${r.selector}  ${r.color} on ${r.background}`)
    expect(bad).toEqual([])
  })

  it('浅色纸面上的正文不会被压到 2.5:1 以下', () => {
    // 只守「不透明浅底 + 非禁用态」这一档；禁用态按 WCAG 1.4.3 豁免。
    const ratio = (a, b) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
      return (hi + 0.05) / (lo + 0.05)
    }
    const bad = withBothColors()
      .filter((r) => isOpaque(r.background) && isOpaque(r.color))
      .filter((r) => !/disabled|\[disabled\]/.test(r.selector))
      .filter((r) => luminance(resolveColor(r.background)) > 0.5)
      .filter((r) => ratio(resolveColor(r.color), resolveColor(r.background)) < 2.5)
      .map((r) => `${r.rel}  ${r.selector}  ${r.color} on ${r.background}`)
    expect(bad).toEqual([])
  })
})
