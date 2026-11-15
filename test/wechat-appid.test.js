import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const readJSON = (file) => JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'))
const expectedAppId = 'wxc954f1f3d11829d2'

describe('全产业协作平台微信小程序账号', () => {
  it('uni-app 微信构建目标使用本次确认的 AppID', () => {
    expect(readJSON('src/manifest.json')['mp-weixin'].appid).toBe(expectedAppId)
  })

  it('开发者工具配置与微信构建目标保持一致', () => {
    const project = readJSON('project.config.json')
    const manifest = readJSON('src/manifest.json')
    expect(project.appid).toBe(expectedAppId)
    expect(project.appid).toBe(manifest['mp-weixin'].appid)
    expect(project.compileType).toBe('miniprogram')
  })

  it('保留 uni-app 标识与正式域名校验，不把 AppID 当成密钥', () => {
    const manifest = readJSON('src/manifest.json')
    const project = readJSON('project.config.json')
    expect(manifest.appid).toBe('__UNI__QIYEKU')
    expect(manifest['mp-weixin'].setting.urlCheck).toBe(true)
    expect(project.setting.urlCheck).toBe(true)
    expect(JSON.stringify([manifest, project])).not.toMatch(/appsecret|wechat_app_secret/i)
  })
})
