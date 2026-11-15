// H5 样式覆盖层：把 h5-overrides/ 下的样式表原样输出到 assets/，并按清单顺序插在 </head> 最末，
// 即排在 Vite 注入的主样式表之后，与线上 2026-11-09 至 11-13 热补丁的层叠顺序一致。
// 文件不经 PostCSS（含 font-floor），保持与线上逐字节相同。小程序构建不加载。
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// 顺序即层叠顺序，新增覆盖只追加到末尾。
export const H5_OVERRIDES = [
  'ui-bp-20261109.css',
  'public-projects-sms-20261109.css',
  'demand-bp-ux-20261109.css',
  'network-cards-20261110.css',
  'demand-cards-20261111.css',
  'home-cards-20261111.css',
  'info-cards-20261111.css',
  'user-cards-20261111.css',
  'network-guest-20261112.css',
  'polish-20261112.css',
  'agent-chat-20261112.css',
  'login-detail-20261113.css'
]

export default function h5Overrides({ dir }) {
  const isH5 = () => (process.env.UNI_PLATFORM || 'h5') === 'h5'
  return {
    name: 'mm-h5-overrides',
    apply: () => isH5(),
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = (req.url || '').split('?')[0].replace(/^\/assets\//, '')
        if (!H5_OVERRIDES.includes(name)) return next()
        res.setHeader('Content-Type', 'text/css; charset=utf-8')
        res.end(readFileSync(resolve(dir, name)))
      })
    },
    generateBundle() {
      for (const name of H5_OVERRIDES) {
        this.emitFile({ type: 'asset', fileName: `assets/${name}`, source: readFileSync(resolve(dir, name)) })
      }
    },
    transformIndexHtml: {
      order: 'post',
      handler() {
        return H5_OVERRIDES.map((name) => ({
          tag: 'link',
          attrs: { rel: 'stylesheet', href: `/assets/${name}` },
          injectTo: 'head'
        }))
      }
    }
  }
}
