// 前端代码检查：ESLint 推荐规则 + Vue 3 基础规则（只拦缺陷，不统一风格）。
// uni-app 运行时注入的全局对象在这里声明，避免被当成未定义变量。
import js from '@eslint/js'
import vue from 'eslint-plugin-vue'
import globals from 'globals'

const uniGlobals = {
  uni: 'readonly',
  wx: 'readonly',
  plus: 'readonly',
  getApp: 'readonly',
  getCurrentPages: 'readonly',
  requirePlugin: 'readonly',
  __wxConfig: 'readonly'
}

const unusedVars = ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none', ignoreRestSiblings: true }]

export default [
  { ignores: ['node_modules/**', 'dist/**', 'unpackage/**', 'coverage/**', 'src/static/**', 'src/uni_modules/**'] },
  js.configs.recommended,
  ...vue.configs['flat/essential'],
  {
    files: ['src/**/*.{js,vue}'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.browser, ...uniGlobals, process: 'readonly' }
    },
    rules: {
      'no-unused-vars': unusedVars,
      'no-empty': ['error', { allowEmptyCatch: true }],
      // uni-app 页面文件名（index.vue / list.vue）由 pages.json 路由决定，不适用多词组件名规则。
      'vue/multi-word-component-names': 'off'
    }
  },
  {
    // .vue 文件里模板文字可以有意使用全角空格（如需求大厅的「城市 + 全角空格 + ›」），由 Vue 版规则跳过模板文本，脚本部分照常检查。
    files: ['src/**/*.vue'],
    rules: {
      'no-irregular-whitespace': 'off',
      'vue/no-irregular-whitespace': ['error', { skipHTMLTextContents: true, skipStrings: true }]
    }
  },
  {
    files: ['test/**/*.js', 'scripts/**/*.{js,mjs}', '*.{js,mjs}'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.node, ...globals.browser, ...uniGlobals }
    },
    rules: { 'no-unused-vars': unusedVars }
  }
]
