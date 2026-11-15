/**
 * 字号下限 + 用户字号档位（构建期 PostCSS）
 *
 * 背景：页面大量使用 rpx 字号，390 宽手机上 16–22rpx 只有 8–11px，320 宽更小；
 * 设置页的「字体大小」只改页面根字号，显式 rpx 字号不继承，等于无效。
 *
 * 做法：在 uni-app 把 rpx 换算成 rem/rpx 之前（uni 插件在 OnceExit 阶段换算），
 * 把每条 font-size（以及 font 简写里的字号）改写为：
 *   小于下限对应 rpx 的：calc(max(12px, 18rpx) * var(--mm-font-scale, 1))
 *   其余 rpx / px 字号：   calc(30rpx * var(--mm-font-scale, 1))
 * --mm-font-scale 由 utils/accessibility 写到页面根节点（H5 同时写到 <html>），
 * 未设置时回退为 1，视觉与原字号一致（仅小字被抬到下限）。
 *
 * 不处理：0 字号（隐藏文字的写法）、em/%/rem/关键字、scss 变量（此时已展开为 rpx）。
 */

export const FONT_FLOOR_PX = 12
export const FONT_SCALE_VAR = '--mm-font-scale'
// 750rpx = 屏宽；按 375 基准宽，12px = 24rpx。小于它的 rpx 在常见手机上都会低于 12px。
const FLOOR_RPX = FONT_FLOOR_PX * 2

const SIZE_TOKEN = /^(\d*\.?\d+)(rpx|px)$/i

function scaled(inner) {
  return `calc(${inner} * var(${FONT_SCALE_VAR}, 1))`
}

/** 把单个字号 token 改写；不是可处理的长度返回 null。 */
export function rewriteSizeToken(token) {
  const match = SIZE_TOKEN.exec(String(token).trim())
  if (!match) return null
  const value = parseFloat(match[1])
  const unit = match[2].toLowerCase()
  if (!(value > 0)) return null
  if (unit === 'px') {
    return scaled(value < FONT_FLOOR_PX ? `${FONT_FLOOR_PX}px` : `${match[1]}px`)
  }
  return scaled(value < FLOOR_RPX ? `max(${FONT_FLOOR_PX}px, ${match[1]}rpx)` : `${match[1]}rpx`)
}

function rewriteFontSize(value) {
  const important = /\s*!important\s*$/i.exec(value)
  const core = important ? value.slice(0, important.index) : value
  const next = rewriteSizeToken(core)
  return next ? next + (important ? ' !important' : '') : null
}

// font 简写：字号位于字重/样式之后、可选的 /行高 与字体族之前。
const FONT_SHORTHAND_SIZE = /(^|\s)(\d*\.?\d+(?:rpx|px))(?=\s*\/|\s+['"a-z-])/i

function rewriteFontShorthand(value) {
  if (value.includes(FONT_SCALE_VAR)) return null
  const match = FONT_SHORTHAND_SIZE.exec(value)
  if (!match) return null
  const next = rewriteSizeToken(match[2])
  if (!next) return null
  const start = match.index + match[1].length
  return value.slice(0, start) + next + value.slice(start + match[2].length)
}

export default function fontFloor() {
  return {
    postcssPlugin: 'mm-font-floor',
    Declaration(decl) {
      const prop = decl.prop.toLowerCase()
      if (decl.value.includes(FONT_SCALE_VAR)) return
      // 已经作为回退值插入过（后一条同名声明带档位变量）时不再处理，保证幂等。
      const after = decl.next()
      if (after && after.type === 'decl' && after.prop.toLowerCase() === prop && after.value.includes(FONT_SCALE_VAR)) return
      let next = null
      if (prop === 'font-size') next = rewriteFontSize(decl.value)
      else if (prop === 'font') next = rewriteFontShorthand(decl.value)
      if (!next || next === decl.value) return
      // 不支持 max() / calc(var()) 的旧 WebView 会丢弃新声明，此时沿用原字号。
      decl.cloneBefore()
      decl.value = next
    }
  }
}
fontFloor.postcss = true
