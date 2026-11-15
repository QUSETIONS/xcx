/**
 * 无障碍设置
 * - 字体缩放（满足视力不佳用户）
 * - 高对比度模式
 *
 * 用法：
 *   import { fontScale, highContrast, setFontScale, toggleContrast, rootStyle } from '@/utils/accessibility'
 *   <view :style="rootStyle">  // 应用全局缩放
 */
import { ref, computed } from 'vue'
import { STORAGE_KEYS } from '@/config/constants'

const FONT_KEY = STORAGE_KEYS.FONT_SCALE
const CONTRAST_KEY = STORAGE_KEYS.CONTRAST

// 字体档位
export const fontScales = [
  { value: 0.875, label: '小' },
  { value: 1, label: '标准' },
  { value: 1.125, label: '大' },
  { value: 1.25, label: '超大' }
]

function getInitialFont() {
  try { const v = uni.getStorageSync(FONT_KEY); return v || 1 } catch { return 1 }
}
function getInitialContrast() {
  try { return uni.getStorageSync(CONTRAST_KEY) === true } catch { return false }
}

export const fontScale = ref(getInitialFont())
export const highContrast = ref(getInitialContrast())

/**
 * 构建期 scripts/postcss-font-floor.mjs 把所有字号改写成
 * calc(字号 * var(--mm-font-scale, 1))，这里负责提供这个变量。
 * H5 写到 <html>，所有页面生效；小程序只能通过页面根节点的 a11yStyle 生效。
 */
export const FONT_SCALE_VAR = '--mm-font-scale'

function applyDocumentFontScale(scale) {
  try {
    if (typeof document === 'undefined' || !document.documentElement) return
    document.documentElement.style.setProperty(FONT_SCALE_VAR, String(scale))
  } catch {}
}
applyDocumentFontScale(fontScale.value)

/** 设置字体缩放 */
export function setFontScale(scale) {
  fontScale.value = scale
  applyDocumentFontScale(scale)
  try { uni.setStorageSync(FONT_KEY, scale) } catch {}
}

/** 切换高对比度 */
export function toggleContrast() {
  highContrast.value = !highContrast.value
  try { uni.setStorageSync(CONTRAST_KEY, highContrast.value) } catch {}
  return highContrast.value
}

/**
 * 全局根样式：注入 font-size 缩放
 * 页面根节点 :style="rootStyle" 即可继承缩放
 */
export const rootStyle = computed(() => ({
  [FONT_SCALE_VAR]: String(fontScale.value),
  fontSize: (28 * fontScale.value) + 'rpx'
}))

/**
 * 页面根无障碍样式：字体缩放 + 高对比度底色/正文色。
 * 直接以 inline style 绑定到页面根 <view>（mp-weixin 内联样式 100% 生效，
 * 无需依赖 CSS 变量/calc 的兼容性风险）。高对比度时翻转为更高对比的底色与纯黑正文，
 * 字体缩放通过 --mm-font-scale 作用于页面内所有显式字号，也影响未设定字号的文本。
 *   <view class="page" :style="a11yStyle">
 */
export const a11yStyle = computed(() => ({
  [FONT_SCALE_VAR]: String(fontScale.value),
  fontSize: (28 * fontScale.value) + 'rpx',
  background: contrastColors.value.bg,
  color: contrastColors.value.text
}))

/**
 * 高对比度主题色覆盖
 */
export const contrastColors = computed(() => highContrast.value ? {
  text: '#000000',
  textSecondary: '#16191B',
  bg: '#FFFFFF',
  primary: '#3E1922' // 品牌深酒红：比常规态 #5A2530 更深，保证高对比度下仍然可辨
} : {
  text: '#16191B',
  textSecondary: '#5E6264',
  bg: '#F7F4EE',
  primary: '#5A2530'
})

/** 当前字体档位标签 */
export const currentFontLabel = computed(() => {
  const found = fontScales.find(f => f.value === fontScale.value)
  return found ? found.label : '标准'
})
