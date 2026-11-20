import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

/**
 * AI 助手页的完整源码：页面本身加上 hooks/agent/ 下拆出的逻辑模块。
 * 按源码原文检查助手行为的测试读这里，逻辑在页面和 hooks 之间移动不影响断言。
 */
export function readAgentSource() {
  const root = process.cwd()
  const hooksDir = resolve(root, 'src/hooks/agent')
  const hooks = readdirSync(hooksDir).filter((name) => name.endsWith('.js')).sort()
  return [resolve(root, 'src/pages/agent/index.vue'), ...hooks.map((name) => join(hooksDir, name))]
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n')
}
