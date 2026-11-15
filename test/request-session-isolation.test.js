import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
let previousRequest, pending
const session = name => ({ token:'fixture-access-'+name, refreshToken:'fixture-refresh-'+name, userInfo:{id:'fixture-'+name} })
const ok = (o,data) => o.success({ statusCode:200, data:{code:0,data} })
beforeEach(() => { vi.resetModules(); vi.clearAllMocks(); vi.useFakeTimers(); uni.clearStorageSync(); previousRequest=uni.request; pending=[]; uni.request=vi.fn(o => {pending.push(o); return {}}) })
afterEach(() => { uni.request=previousRequest; uni.clearStorageSync(); vi.useRealTimers() })
describe('认证错误与并发会话隔离', () => {
 it('密码错误 401 保留服务端提示，不刷新会话或销毁当前登录表单', async () => {
  const {default:http}=await import('@/utils/request'); const p=http.post('/auth/login-password',{phone:'13800000000',password:'fixture-wrong'}); const check=expect(p).rejects.toMatchObject({message:'手机号或密码错误',statusCode:401})
  pending[0].success({statusCode:401,data:{code:401,message:'手机号或密码错误'}}); await check; await vi.runAllTimersAsync()
  expect(uni.reLaunch).not.toHaveBeenCalled(); expect(uni.request).toHaveBeenCalledTimes(1)
 })
 it('同一账号的相同 GET 仍去重', async () => {
  uni.setStorageSync('user',session('A')); const {default:http}=await import('@/utils/request'); const a=http.get('/user/info'),b=http.get('/user/info'); expect(a).toBe(b);expect(pending).toHaveLength(1);ok(pending[0],{marker:'A'});await expect(b).resolves.toEqual({marker:'A'})
 })
 it('切换账号不复用上一个账号的私有 GET，旧响应不灌进新页面', async () => {
  uni.setStorageSync('user',session('A')); const {default:http}=await import('@/utils/request'); const a=http.get('/user/info');const settledA=a.then(v=>({value:v}),e=>({error:e}));uni.setStorageSync('user',session('B'));const b=http.get('/user/info')
  for(const o of pending)ok(o,{marker:o.header.Authorization.endsWith('A')?'A':'B'})
  expect(await b).toEqual({marker:'B'}); expect((await settledA).error).toMatchObject({code:'SESSION_CHANGED'});expect(pending).toHaveLength(2)
 })
 it('上个账号迟到的 401 不清除新账号，也不刷新新账号令牌', async () => {
  uni.setStorageSync('user',session('A')); const {default:http}=await import('@/utils/request');const a=http.get('/user/info');const caught=a.catch(e=>e);uni.setStorageSync('user',session('B'));pending[0].success({statusCode:401,data:{code:401}});await flushPromises()
  for(const o of pending.slice(1))o.success({statusCode:401,data:{code:401}})
  const error=await caught;await vi.runAllTimersAsync();expect(error.code).toBe('SESSION_CHANGED');expect(uni.getStorageSync('user').token).toBe(session('B').token);expect(pending).toHaveLength(1);expect(uni.reLaunch).not.toHaveBeenCalled()
 })
 it('刷新令牌期间退出或切换账号，旧刷新回包不覆盖当前会话', async () => {
  uni.setStorageSync('user',session('A')); const {default:http}=await import('@/utils/request');const p=http.get('/user/info');const caught=p.catch(e=>e);pending[0].success({statusCode:401,data:{code:401}});await flushPromises();expect(pending).toHaveLength(2);uni.setStorageSync('user',session('B'));ok(pending[1],{token:'fixture-old-refresh-result',refresh_token:'fixture-rotated-A'});await flushPromises();for(const o of pending.slice(2))ok(o,{marker:'old'})
  expect((await caught).code).toBe('SESSION_CHANGED');expect(uni.getStorageSync('user').token).toBe(session('B').token);expect(pending).toHaveLength(2);expect(uni.reLaunch).not.toHaveBeenCalled()
 })
 it('账号变更后不把旧账号的网络重试重放为新账号请求', async () => {
  uni.setStorageSync('user',session('A'));const {default:http}=await import('@/utils/request');const p=http.get('/user/info');const caught=p.catch(e=>e);pending[0].fail({errMsg:'request:fail timeout'});uni.setStorageSync('user',session('B'));await vi.advanceTimersByTimeAsync(2100);for(const o of pending.slice(1))ok(o,{marker:'B'})
  expect((await caught).code).toBe('SESSION_CHANGED');expect(pending).toHaveLength(1)
 })
 it('同账号的正常令牌刷新仍可完成，并只重试原请求一次', async () => {
  uni.setStorageSync('user',session('A'));const {default:http}=await import('@/utils/request');const p=http.get('/user/info');pending[0].success({statusCode:401,data:{code:401}});await flushPromises();ok(pending[1],{token:'fixture-rotated-access-A',refresh_token:'fixture-rotated-refresh-A'});await flushPromises();ok(pending[2],{marker:'A'});await expect(p).resolves.toEqual({marker:'A'});expect(pending).toHaveLength(3)
 })
 it('同账号并行 401 共用一次刷新，两个原请求均能恢复', async () => {
  uni.setStorageSync('user',session('A'));const {default:http}=await import('@/utils/request');const a=http.get('/user/info'),b=http.get('/notify/list');pending[0].success({statusCode:401,data:{code:401}});pending[1].success({statusCode:401,data:{code:401}});await flushPromises();expect(pending).toHaveLength(3);ok(pending[2],{token:'fixture-rotated-access-A',refresh_token:'fixture-rotated-refresh-A'});await flushPromises();for(const o of pending.slice(3))ok(o,{marker:'A'});await expect(Promise.all([a,b])).resolves.toEqual([{marker:'A'},{marker:'A'}]);expect(pending).toHaveLength(5)
 })
 it('登录过期跳转排队期间建立新会话，不再把新账号踢回登录页', async () => {
  uni.setStorageSync('user',{token:'fixture-access-A'});const {default:http}=await import('@/utils/request');const p=http.get('/user/info');const caught=p.catch(e=>e);pending[0].success({statusCode:401,data:{code:401}});await caught;uni.setStorageSync('user',session('B'));await vi.runAllTimersAsync();expect(uni.reLaunch).not.toHaveBeenCalled();expect(uni.getStorageSync('user').token).toBe(session('B').token)
 })

})
