import { describe, it, expect } from 'vitest'
import postcss from 'postcss'
import fontFloor, { rewriteSizeToken, FONT_FLOOR_PX } from '../scripts/postcss-font-floor.mjs'

const process = (css) => postcss([fontFloor()]).process(css, { from: undefined }).css
// 去掉插件为旧 WebView 插入的原值回退声明，只看新声明。
const run = (css) => process(css).replace(/(font(?:-size)?):[^;{}]*;(?=\1:)/g, '')

describe('postcss-font-floor', () => {
  it('小于 24rpx 的字号抬到 12px 下限并乘以字号档位', () => {
    expect(rewriteSizeToken('18rpx')).toBe('calc(max(12px, 18rpx) * var(--mm-font-scale, 1))')
  })

  it('不小于下限的 rpx / px 保持原值，只接入档位', () => {
    expect(rewriteSizeToken('28rpx')).toBe('calc(28rpx * var(--mm-font-scale, 1))')
    expect(rewriteSizeToken('14.5px')).toBe('calc(14.5px * var(--mm-font-scale, 1))')
  })

  it('小于下限的 px 直接替换为下限', () => {
    expect(rewriteSizeToken('9px')).toBe(`calc(${FONT_FLOOR_PX}px * var(--mm-font-scale, 1))`)
  })

  it('0、em、关键字与 inherit 不处理', () => {
    for (const token of ['0', '0rpx', '1.2em', 'inherit', '120%', 'small']) {
      expect(rewriteSizeToken(token)).toBeNull()
    }
    expect(run('.a{font-size:0 !important}')).toBe('.a{font-size:0 !important}')
  })

  it('保留 !important', () => {
    expect(run('.a{font-size:20rpx !important}')).toBe('.a{font-size:calc(max(12px, 20rpx) * var(--mm-font-scale, 1)) !important}')
  })

  it('font 简写里的字号同样改写，其余部分不动', () => {
    expect(run(".k{font:600 16rpx/1.2 ui-monospace, monospace}"))
      .toBe(".k{font:600 calc(max(12px, 16rpx) * var(--mm-font-scale, 1))/1.2 ui-monospace, monospace}")
    expect(run(".k{font:500 21rpx Georgia, serif}"))
      .toBe(".k{font:500 calc(max(12px, 21rpx) * var(--mm-font-scale, 1)) Georgia, serif}")
  })

  it('为旧 WebView 保留原值回退声明', () => {
    expect(process('.a{font-size:18rpx}')).toBe('.a{font-size:18rpx;font-size:calc(max(12px, 18rpx) * var(--mm-font-scale, 1))}')
    const twice = postcss([fontFloor()]).process(process('.a{font-size:18rpx}'), { from: undefined }).css
    expect(twice).toBe(process('.a{font-size:18rpx}'))
  })

  it('重复处理是幂等的', () => {
    const once = run('.a{font-size:18rpx}')
    expect(postcss([fontFloor()]).process(once, { from: undefined }).css).toBe(once)
  })

  it('非字号声明不受影响', () => {
    const css = '.a{padding:10rpx;line-height:18rpx;width:9px}'
    expect(run(css)).toBe(css)
  })
})
