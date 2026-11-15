// 测试按真实平台渲染页面：条件编译块只保留目标平台的分支（见 scripts/uni-conditional-plugin.mjs）。
// 测小程序原生行为的文件放在 mp-weixin 组，其余按 H5 运行。
import { defineWorkspace } from 'vitest/config'
import base from './vitest.config.mjs'
import uniConditional from './scripts/uni-conditional-plugin.mjs'

const MP_TESTS = [
  'test/wechat-layout-data.test.js',
  'test/native-auth-ux.test.js',
  'test/media-invitation.test.js'
]

const project = (name, platform, test) => ({
  ...base,
  plugins: [uniConditional(platform), ...(base.plugins || [])],
  test: { ...base.test, name, ...test }
})

export default defineWorkspace([
  project('h5', 'h5', { include: ['test/**/*.test.js'], exclude: MP_TESTS }),
  project('mp-weixin', 'mp-weixin', { include: MP_TESTS, exclude: [] })
])
