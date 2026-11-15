import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { mediaInvitationShare, MEDIA_INVITATION_WEB_URL } from '../src/pages/invitation/share'
const hooks = vi.hoisted(() => ({ share: null }))
vi.mock('@dcloudio/uni-app', () => ({ onShareAppMessage: fn => { hooks.share = fn } }))
import Invitation from '../src/pages/invitation/index.vue'
const read = path => readFileSync(resolve(process.cwd(), path))
describe('东石传媒原生邀请卡片', () => {
 beforeEach(() => { vi.clearAllMocks(); uni.setClipboardData = vi.fn(); hooks.share = null })
 it('分享标题、路径、封面显式指定，不依赖网页抓图', () => {
  expect(mediaInvitationShare()).toEqual({title:'东石传媒｜诚邀传媒同行与品牌伙伴',path:'/pages/invitation/index',imageUrl:'/pages/invitation/static/dongshi-share.png'})
 })
 it('每次分享返回独立对象，修改前次不污染下一次', () => { const a=mediaInvitationShare();a.title='changed';expect(mediaInvitationShare().title).toContain('东石传媒') })
 it('封面是实际存在的5:4 PNG，而非失效URL', () => { const b=read('src/pages/invitation/static/dongshi-share.png');expect(b.subarray(1,4).toString()).toBe('PNG');expect(b.readUInt32BE(16)).toBe(1000);expect(b.readUInt32BE(20)).toBe(800);expect(b.length).toBeLessThan(128*1024) })
 it('邀请分包已注册，菜单分享启用', () => {const p=JSON.parse(read('src/pages.json'));const s=p.subPackages.find(x=>x.root==='pages/invitation');expect(s.pages[0].path).toBe('index');expect(s.pages[0].style.enableShareAppMessage).toBe(true)})
 it('原有页面、分包、tabBar配置保持原样', () => { const old=JSON.parse(read('../docs/qa-20261023-mini-invite/baseline/pages.json'));const now=JSON.parse(read('src/pages.json'));now.subPackages=now.subPackages.filter(x=>x.root!=='pages/invitation');expect(now).toEqual(old) })
 it('游客能读邀请，注册原生分享回调，不请求新会话', () => {const w=mount(Invitation);expect(w.text()).toContain('浏览邀请无需登录');expect(hooks.share()).toEqual(mediaInvitationShare());expect(uni.reLaunch).not.toHaveBeenCalled();expect(uni.navigateTo).not.toHaveBeenCalled();w.unmount()})
 it('原生按钮使用open-type=share，不伪造分享成功', () => {const w=mount(Invitation);expect(w.find('[open-type="share"]').text()).toBe('转发合作邀请');expect(w.text()).not.toContain('分享成功');w.unmount()})
 it('网页版入口仅复制固定链接，不跳转未配置的web-view', async () => {const w=mount(Invitation);await w.find('.letter .secondary').trigger('tap');const arg=uni.setClipboardData.mock.calls[0][0];expect(arg.data).toBe(MEDIA_INVITATION_WEB_URL);arg.success();expect(uni.showToast).toHaveBeenCalledWith({title:'网页邀请链接已复制',icon:'none'});expect(uni.navigateTo).not.toHaveBeenCalled();w.unmount()})
 it('复制失败显示可恢复反馈', async () => {const w=mount(Invitation);await w.find('.letter .secondary').trigger('tap');uni.setClipboardData.mock.calls[0][0].fail();await w.vm.$nextTick();expect(w.find('.feedback').text()).toBe('复制未完成，请重试。');w.unmount()})
 it('浏览需求使用已有tab路由，邀请不授予会员和认证',async()=>{const w=mount(Invitation);await w.find('.actions .secondary').trigger('tap');expect(uni.switchTab).toHaveBeenCalledWith({url:'/pages/demand/list'});expect(w.text()).toContain('邀请不等于认证或会员授权');w.unmount()})
})
