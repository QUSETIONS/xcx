import {beforeEach,afterEach,it,expect,vi} from 'vitest'
import {mount,flushPromises} from '@vue/test-utils'
import {createPinia,setActivePinia} from 'pinia'
import Create from '@/pages/network/create.vue'
import Index from '@/pages/network/index.vue'
import {useUserStore} from '@/stores/user'
const h=vi.hoisted(()=>({show:[],load:[],unload:[],hide:[],api:{overview:vi.fn(),groups:vi.fn(),myGroupDraft:vi.fn(),saveGroupDraft:vi.fn(),myGroupApplications:vi.fn(),resubmitGroupApplication:vi.fn()}}))
vi.mock('@dcloudio/uni-app',()=>({onShow:f=>h.show.push(f),onLoad:f=>h.load.push(f),onUnload:f=>h.unload.push(f),onHide:f=>h.hide.push(f)}))
vi.mock('@/api/bridge',()=>({bridge:{network:h.api}}))
vi.mock('@/utils/require-login',()=>({requirePageLogin:vi.fn(async()=>true)}))
vi.mock('@/hooks/useNavTitle',()=>({useNavTitle:()=>{}}))
let page
beforeEach(()=>{vi.clearAllMocks();h.show=[];h.load=[];h.unload=[];h.hide=[];globalThis.__resetStore();setActivePinia(createPinia());useUserStore().applySession({token:'fixture',user:{id:'owner',nickname:'负责人',role:'user'}});h.api.overview.mockResolvedValue({stats:{}});h.api.groups.mockResolvedValue({list:[],availability:'inviting'});h.api.myGroupApplications.mockResolvedValue({list:[]});h.api.myGroupDraft.mockResolvedValue({payload:null,revision:0});h.api.saveGroupDraft.mockImplementation(async(p,r)=>({revision:r+1}));})
afterEach(()=>{for(const f of h.unload)f();page?.unmount();vi.useRealTimers()})
const tapText=async(selector,text)=>{const node=page.findAll(selector).find(x=>x.text().endsWith(text));expect(node,`missing ${text}`).toBeTruthy();await node.trigger('tap')}
it('T05/T06: actual filter requests clear industry/intent/city; inviting, unmatched and failure are distinct',async()=>{
 vi.useFakeTimers();page=mount(Index);for(const f of h.load)f({tab:'groups'});for(const f of h.show)await f();await flushPromises();expect(page.text()).toContain('社群正在邀请入驻')
 await tapText('.industry-chip','生物医药');await tapText('.chip','专利转化');await vi.advanceTimersByTimeAsync(180);await flushPromises();expect(h.api.groups.mock.lastCall[0]).toMatchObject({industry:'industry.healthcare.biomedicine',cooperation_ids:'patent_transfer'})
 h.api.groups.mockResolvedValue({list:[],availability:'unmatched'});await tapText('.state-action','清除全部筛选');await vi.advanceTimersByTimeAsync(180);await flushPromises();expect(h.api.groups.mock.lastCall[0]).toMatchObject({industry:'',cooperation_ids:'',city:'',type:'all',joined:''});expect(page.text()).toContain('当前条件下暂无可展示的已核验社群');expect(page.text()).not.toContain('正在邀请入驻')
 // 失败分支会按设计记录一条告警；接管它，既断言确实记录了，也不让预期的错误混进测试输出。
 const warn=vi.spyOn(console,'warn').mockImplementation(()=>{})
 h.api.groups.mockRejectedValue(new Error('接口暂不可用'));await tapText('.state-action','清除全部筛选');await vi.advanceTimersByTimeAsync(180);await flushPromises();expect(page.text()).toContain('接口暂不可用');expect(page.text()).not.toContain('正在邀请入驻')
 expect(warn).toHaveBeenCalledWith('[network] load failed:',expect.objectContaining({message:'接口暂不可用'}));warn.mockRestore()
})
it('T07: server draft restores only current account and saves with optimistic revision',async()=>{
 const payload={name:'生物医药圈',description:'三年成熟社群',founder_name:'负责人',organization_name:'组织',industry_ids:['industry.healthcare.biomedicine'],cooperation_ids:['patent_transfer'],request_key:'stable-original'};h.api.myGroupDraft.mockResolvedValue({payload,revision:4});page=mount(Create);for(const f of h.show)await f();await flushPromises();expect(page.findAll('input')[0].element.value).toBe(payload.name);expect(h.api.saveGroupDraft).not.toHaveBeenCalled();await page.findAll('input')[0].setValue('已补充生物医药圈');await page.get('.save-draft').trigger('tap');await flushPromises();expect(h.api.saveGroupDraft.mock.lastCall).toEqual([expect.objectContaining({name:'已补充生物医药圈',request_key:'stable-original'}),4]);expect(page.text()).toContain('私有草稿已保存')
 useUserStore().applySession({token:'fixture2',user:{id:'other',nickname:'另一个账号',role:'user'}});h.api.myGroupDraft.mockResolvedValue({payload:null,revision:0});for(const f of h.show)await f();await flushPromises();expect(page.findAll('input')[0].element.value).toBe('');expect(page.text()).not.toContain('已补充生物医药圈')
})
it('rejected application resubmits same ID/key and version after re-confirmation',async()=>{
 const item={id:'application-original',revision:2,request_key:'key-original',status:'rejected',name:'现有社群',founder_name:'负责人',organization_name:'组织',description:'已运营多年',review_note:'补充活动',industry_ids_json:'["industry.healthcare.biomedicine"]',cooperation_ids_json:'["research_collaboration"]'};h.api.myGroupApplications.mockResolvedValue({list:[item]});h.api.resubmitGroupApplication.mockResolvedValue({...item,status:'pending',revision:3});page=mount(Create);for(const f of h.show)await f();await flushPromises();await tapText('button','继续补充原建档');await page.get('.confirm-mature').trigger('tap');await page.get('.verify-consent').trigger('tap');await page.get('.submit').trigger('tap');await flushPromises();expect(h.api.resubmitGroupApplication).toHaveBeenCalledWith('application-original',expect.objectContaining({request_key:'key-original',revision:2,verification_consent:true,industry_ids:['industry.healthcare.biomedicine']}));expect(page.text()).toContain('建档申请已提交')
})
