// 测试环境用的 uni-app 条件编译：按指定平台保留或删除 #ifdef / #ifndef 块。
// 真实构建由 @dcloudio/vite-plugin-uni 处理；vitest 不加载该插件，没有这一步时
// H5 与小程序两套模板会同时渲染，测试看到的页面和任何一个真实平台都不一样。
// 支持 <!-- -->、/* */、// 三种注释写法，以及 "H5 || MP-WEIXIN" 这样的或条件。

import { fileURLToPath } from 'node:url'

const SRC_ROOT = fileURLToPath(new URL('../src/', import.meta.url))
const DIRECTIVE = /(?:<!--|\/\*|\/\/)\s*#(ifdef|ifndef|endif)\b([^\n]*?)(?:-->|\*\/|$)/gm

const PLATFORM_NAMES = {
  h5: ['H5', 'WEB'],
  'mp-weixin': ['MP-WEIXIN', 'MP']
}

function matches(condition, platform) {
  const names = PLATFORM_NAMES[platform] || [platform.toUpperCase()]
  return condition.split('||').map((part) => part.trim()).filter(Boolean).some((name) => names.includes(name))
}

export function stripConditionals(source, platform) {
  if (!source.includes('#if')) return source
  let out = ''
  let cursor = 0
  const stack = [] // 每层记录：本层是否保留
  const keeping = () => stack.every(Boolean)
  for (const match of source.matchAll(DIRECTIVE)) {
    const [text, kind, rawCondition] = match
    if (keeping()) out += source.slice(cursor, match.index)
    cursor = match.index + text.length
    if (kind === 'endif') {
      if (!stack.length) throw new Error('uni-conditional: 多余的 #endif')
      stack.pop()
    } else {
      const hit = matches(rawCondition.replace(/-+$/, ''), platform)
      stack.push(kind === 'ifdef' ? hit : !hit)
    }
  }
  if (stack.length) throw new Error('uni-conditional: 缺少 #endif')
  return out + source.slice(cursor)
}

export default function uniConditional(platform) {
  return {
    name: `uni-conditional:${platform}`,
    enforce: 'pre',
    transform(code, id) {
      const [file, query = ''] = id.split('?')
      // ?raw / ?url 等导入拿的是源文件原文，测试会直接断言其内容，不能改写。
      if (query && !query.startsWith('vue')) return null
      if (!file.startsWith(SRC_ROOT) || !/\.(vue|js|ts|scss|css)$/.test(file)) return null
      let next
      try {
        next = stripConditionals(code, platform)
      } catch (error) {
        throw new Error(`${error.message}：${id}`)
      }
      return next === code ? null : { code: next, map: null }
    }
  }
}
