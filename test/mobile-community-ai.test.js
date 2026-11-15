import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import fs from 'node:fs'
import { normalizeIndustryInterests, toggleIndustryInterest, derivePoolTags, emptyIntakeForm } from '@/utils/intake'
import Entry from '@/components/AiFloatingEntry.vue'
import Status from '@/components/AiHelperStatus.vue'
import Create from '@/pages/network/create.vue'
import Agent from '@/pages/agent/index.vue'
import { useUserStore } from '@/stores/user'
const api = vi.hoisted(() => ({ applyGroup: vi.fn(), myGroupApplications: vi.fn(), capabilities: vi.fn(), history: vi.fn() }))
vi.mock('@/api/bridge', () => ({ bridge: { network: api, agent: { capabilities: api.capabilities, history: api.history } } }))
vi.mock('@dcloudio/uni-app', () => ({ onShow: () => {}, onLoad: () => {}, onHide: () => {}, onUnload: () => {} }))
vi.mock('@/utils/require-login', () => ({ requirePageLogin: vi.fn(async () => true) }))
const read = name => fs.readFileSync(new URL('../src/' + name, import.meta.url), 'utf8')
beforeEach(() => { vi.clearAllMocks(); globalThis.__resetStore(); setActivePinia(createPinia()); api.myGroupApplications.mockResolvedValue({ list:[] }) })
describe('one subject, several matching interests', () => {
 it('restores legacy primary industry as the first interest', () => { expect(normalizeIndustryInterests({ primary_industry:'ai' })).toEqual(['ai']) })
 it('multiple selection preserves registration subject, party and permissions', () => {
  const start = { ...emptyIntakeForm('project'), company_name:'唯一主体', workflow_role:'demand_owner', party:'a', authenticated:false, primary_industry:'ai' }
  const next = toggleIndustryInterest(start, 'healthcare')
  expect(next.industry_tags).toEqual(['ai','healthcare']); expect(next.company_name).toBe('唯一主体'); expect(next.workflow_role).toBe(start.workflow_role); expect(next.role).toBe('project'); expect(next.authenticated).toBe(false)
  expect(derivePoolTags(next)).toEqual(expect.arrayContaining(['industry:ai', 'industry:healthcare']))
 })
 it('deselection updates legacy primary, all-empty stays empty across reload', () => {
  const first = toggleIndustryInterest({ primary_industry:'ai', industry_tags:['ai','healthcare'] }, 'ai')
  expect(first.primary_industry).toBe('healthcare'); const empty = toggleIndustryInterest(first, 'healthcare')
  expect(normalizeIndustryInterests(empty)).toEqual([]); expect(empty.primary_industry).toBe('')
 })
 it('deduplicates legacy entries and rejects unknown interest values', () => { const form = { industry_tags:['ai','ai','bad'] }; expect(normalizeIndustryInterests(form)).toEqual(['ai']); expect(toggleIndustryInterest(form, 'bad')).toBe(form) })
})
describe('conversational A entry and truthful request state', () => {
 it('opens existing conversation without inventing a result or sending a question', async () => {
  const page = mount(Entry); await page.get('.ai-floating-open').trigger('tap')
  expect(uni.navigateTo).toHaveBeenCalledWith({ url:'/pages/agent/index' }); expect(api.applyGroup).not.toHaveBeenCalled(); page.unmount()
 })
 it('collapses to a tappable mark and expands again', async () => { const page = mount(Entry); await page.get('.ai-entry-collapse').trigger('tap'); expect(page.classes()).toContain('compact'); expect(page.find('.ai-floating-open').exists()).toBe(true); await page.get('.ai-entry-collapse').trigger('tap'); expect(page.classes()).not.toContain('compact'); page.unmount() })
 it('pending only shows an indeterminate track; terminal states stop orbit styling', async () => {
  const page = mount(Status, { props:{ state:'idle' } }); expect(page.find('.ai-helper-progress-track').exists()).toBe(false)
  await page.setProps({ state:'pending', stage:'matching', scene:'owner' }); expect(page.classes()).toContain('is-pending'); expect(page.text()).not.toContain('%'); expect(page.text()).toContain('筛选')
  await page.setProps({ state:'error' }); expect(page.classes()).not.toContain('is-pending'); expect(page.classes()).toContain('is-error'); page.unmount()
  const css=read('components/AiHelperStatus.vue'); expect(css).toContain('.is-pending .a-orbit-outer'); expect(css).toContain('prefers-reduced-motion'); expect(css).toContain('animation:none !important')
 })
 it('keeps the assistant on browsing pages without covering the people cards', () => {
   for (const name of ['index/index','user/index','demand/list','information/index','resource/list']) expect(read(`pages/${name}.vue`)).toMatch(/<AiFloatingEntry(?: compact-by-default)? \/>/)
   const network = read('pages/network/index.vue')
   expect(network).toContain('class="directory-assistant" @tap="openDirectoryAssistant"')
   expect(network).toContain("function openDirectoryAssistant() { uni.navigateTo({ url: '/pages/agent/index' }) }")
   expect(network).toContain(`<AiFloatingEntry v-if="activeTab === 'groups'" compact-by-default />`)
 })
})
describe('founder archive is different from member joining', () => {
 async function ready() {
  const store=useUserStore(); store.applySession({ token:'fixture-only', user:{ id:'fixture-owner', nickname:'群主', role:'user' } })
  const page=mount(Create); const inputs=page.findAll('input'); for (const [index,value] of [[0,'成熟同行群'],[1,'发起人'],[2,'同行机构']]) await inputs[index].setValue(value)
  await page.get('textarea').setValue('已运营三年，每月举行同行活动。'); await page.get('.confirm-mature').trigger('tap'); await page.get('.verify-consent').trigger('tap'); return page
 }
 it('validates before network mutation', async () => { const page=mount(Create); await page.get('.submit').trigger('tap'); expect(api.applyGroup).not.toHaveBeenCalled(); expect(page.text()).toContain('请填写社群名称'); page.unmount() })
 it('submits founder/organization details with stable key, remains pending', async () => {
  api.applyGroup.mockResolvedValue({ id:'fixture-application', status:'pending' }); const page=await ready(); await page.get('.submit').trigger('tap'); await vi.waitFor(() => expect(page.find('.submitted-card').exists()).toBe(true))
  expect(api.applyGroup).toHaveBeenCalledTimes(1); expect(api.applyGroup.mock.calls[0][0]).toMatchObject({ founder_name:'发起人', organization_name:'同行机构', founder_role:'owner', mature_confirmed:true }); expect(api.applyGroup.mock.calls[0][0].request_key).toBeTruthy(); expect(page.text()).toContain('审核通过前不会公开'); page.unmount()
 })
 it('failed submission retains typed content and retry key', async () => {
  api.applyGroup.mockRejectedValue(new Error('offline')); const page=await ready(); await page.get('.submit').trigger('tap'); await vi.waitFor(() => expect(page.text()).toContain('提交未确认成功'))
  const key=api.applyGroup.mock.calls[0][0].request_key; await page.get('.submit').trigger('tap'); await vi.waitFor(() => expect(api.applyGroup).toHaveBeenCalledTimes(2)); expect(api.applyGroup.mock.calls[1][0].request_key).toBe(key); expect(page.findAll('input')[0].element.value).toBe('成熟同行群'); page.unmount()
 })
 it('join route is separate from creation', async () => { const page=mount(Create); await page.get('.route-card button').trigger('tap'); expect(uni.reLaunch).toHaveBeenCalledWith({ url:'/pages/network/index?tab=groups' }); page.unmount() })
 it('mobile fields explicitly reserve readable native height and contrast', () => { const source=read('pages/network/create.vue'); expect(source).toContain('height:104rpx'); expect(source).toContain('padding:0 22rpx'); expect(source).toContain('font-size:32rpx'); expect(source).not.toContain('直接加入'); expect(source).not.toContain('自动成为群主') })
})

it('guest assistant introduction does not request protected capabilities or trigger a login redirect', async () => {
 api.capabilities.mockResolvedValue({ models:[] })
 const page = mount(Agent)
 await flushPromises()
 expect(page.find('.agent-page').exists()).toBe(true)
 expect(api.capabilities).not.toHaveBeenCalled()
 expect(api.history).not.toHaveBeenCalled()
 expect(uni.navigateTo).not.toHaveBeenCalled()
 page.unmount()
})
