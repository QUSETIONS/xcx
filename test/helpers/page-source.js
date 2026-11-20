import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

/**
 * 页面的完整源码：页面 .vue 加上从它拆出去的 hooks 目录下的所有 .js。
 * 按源码原文检查页面行为的测试读这里，逻辑在页面和 hooks 之间移动不影响断言。
 */
export function readPageSource(pagePath, hooksDir) {
  const root = process.cwd()
  const dir = resolve(root, hooksDir)
  const hooks = readdirSync(dir).filter((name) => name.endsWith('.js')).sort()
  return [resolve(root, pagePath), ...hooks.map((name) => join(dir, name))]
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n')
}

export const readAgentSource = () => readPageSource('src/pages/agent/index.vue', 'src/hooks/agent')
export const readWorkspaceSource = () => readPageSource('src/pages/deals/workspace.vue', 'src/hooks/deal-workspace')
