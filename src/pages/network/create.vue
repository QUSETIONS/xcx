<template>
  <scroll-view class="create-scroll" scroll-y>
    <view class="page community-create-page" :style="a11yStyle">
      <text class="eyebrow">社群合作 · 发起人建档</text><text class="title">创建我的社群</text>
      <text class="subtitle">面向已在运营的成熟社群，由群主或地方负责人发起。先建档，经平台核验后开放成员申请。</text>
      <view class="route-card"><text>不是群主，想认识同行？</text><button @tap="goJoin">申请加入已有社群 ›</button></view>
      <view v-if="submitted" class="submitted-card" role="status"><text class="label">建档申请已提交</text><text>审核通过前不会公开，也不会直接创建可加入的群。</text><button @tap="startAnother">继续建档其他社群</button></view>
      <view v-else class="form-card">
        <text class="review-note">行业和合作诉求可以多选，仅用于分类；不会改变当前登录主体、认证或会员权限。科研合作、专利转化可选，不要求融资。</text>
        <text class="label">行业领域 · 可多选</text><view class="chip-row"><button v-for="item in directionOptions" :key="item.id" class="chip" :class="{active:form.industry_ids.includes(item.id)}" @tap="toggle('industry_ids',item.id)">{{item.label}}</button></view>
        <text class="label">合作诉求 · 可多选</text><view class="chip-row"><button v-for="item in INTENTS" :key="item.id" class="chip" :class="{active:form.cooperation_ids.includes(item.id)}" @tap="toggle('cooperation_ids',item.id)">{{item.label}}</button></view>
        <view class="field"><text class="label">社群名称 *</text><input v-model="form.name" class="input" maxlength="60" placeholder="例如：上海品牌主理人圈" placeholder-class="placeholder" /></view>
        <view class="field"><text class="label">发起人姓名 *</text><input v-model="form.founder_name" class="input" maxlength="60" placeholder="请填写真实姓名" placeholder-class="placeholder" /></view>
        <view class="field"><text class="label">我的组织 / 所属机构 *</text><input v-model="form.organization_name" class="input" maxlength="120" placeholder="公司、协会或现有社群的组织名称" placeholder-class="placeholder" /></view>
        <view class="field"><text class="label">我在社群中的身份 *</text><view class="chip-row"><button v-for="item in founderRoles" :key="item.value" class="chip" :class="{ active: form.founder_role === item.value }" @tap="form.founder_role = item.value"><text>{{ item.label }}</text></button></view></view>
        <view class="field"><text class="label">社群介绍 *</text><text class="hint">介绍成员构成、运营时间、代表活动和合作方向，帮助我们了解社群质量。</text><textarea v-model="form.description" class="textarea" maxlength="500" placeholder="可以直接粘贴已有的社群介绍" placeholder-class="placeholder" /><text class="counter">{{ form.description.length }}/500</text></view>
        <view class="field"><text class="label">社群类型</text><view class="chip-row"><button v-for="item in groupTypes" :key="item.value" class="chip" :class="{ active: form.group_type === item.value }" @tap="form.group_type = item.value"><text>{{ item.label }}</text></button></view></view>
        <view class="field"><text class="label">成员规模 · 选填</text><input v-model="form.member_scale" class="input" maxlength="80" placeholder="例如：200 位成员，已运营 3 年" placeholder-class="placeholder" /></view>
        <view class="field"><text class="label">主要城市 · 选填</text><input v-model="form.city" class="input" maxlength="30" placeholder="例如：上海，或全国" placeholder-class="placeholder" /></view>
        <view class="field"><text class="label">交流方向 · 选填</text><input v-model="form.industry" class="input" maxlength="40" placeholder="例如：品牌合作、产业投资" placeholder-class="placeholder" /></view>
        <button class="confirm-mature" :class="{ checked: form.mature_confirmed }" role="checkbox" :aria-checked="form.mature_confirmed" @tap="form.mature_confirmed = !form.mature_confirmed"><text :class="form.mature_confirmed ? 'mm-check' : 'mm-ring'" /> <text>我确认该社群已在持续运营，并有权提交建档资料。</text></button>
        <button class="verify-consent confirm-mature" :class="{checked:form.verification_consent}" role="checkbox" :aria-checked="form.verification_consent" @tap="form.verification_consent=!form.verification_consent">{{form.verification_consent?'☑':'□'}} 我同意平台按说明核验本次资料；审核通过前仅本人和审核人员可见。</button>
        <text class="review-note">平台先审核社群，成员再申请入群，由群主审核；提交资料不等于审核通过。</text>
        <text v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</text>
        <text class="hint" role="status">{{draftStatus}}</text><button class="save-draft" :disabled="savingDraft" @tap="saveDraft">保存私有草稿</button><button v-if="draftConflict" @tap="reloadDraft">重新读取草稿</button>
        <button class="submit" :disabled="submitting" @tap="submit"><text>{{ submitting ? '正在提交…' : '提交建档申请' }}</text></button>
      </view>
      <view v-if="applications.length" class="application-list"><text class="label">我的建档记录</text><view v-for="item in applications" :key="item.id" class="application-card"><view class="record-heading"><text class="record-name">{{ item.name }}</text><text class="record-status">{{ statusLabel(item.status) }}</text></view><text v-if="item.review_note" class="hint">审核说明：{{ item.review_note }}</text><button v-if="item.status === 'approved' && item.group_id" @tap="openGroup(item.group_id)">管理我的社群 ›</button><button v-if="item.status==='rejected'" @tap="editApplication(item)">继续补充原建档</button><text v-else class="hint">{{ item.status === 'pending' ? '资料仅供本人和审核人员核验，请等待审核。' : '可按审核说明调整后重新建档。' }}</text></view></view>
    </view>
  </scroll-view>
</template>
<script setup>
import { reactive, ref, watch } from 'vue'
import { onShow, onHide, onUnload } from '@dcloudio/uni-app'
import { bridge } from '@/api/bridge'
import { INTENTS, INDUSTRIES } from '@/config/community-taxonomy.mjs'
import { a11yStyle } from '@/utils/accessibility'
import { useUserStore } from '@/stores/user'
import { requirePageLogin } from '@/utils/require-login'
const userStore = useUserStore()
const submitting=ref(false),submitted=ref(false),errorMessage=ref(''),applications=ref([])
const requestKey=()=>`community-${Date.now()}-${Math.random().toString(36).slice(2)}`
const empty=()=>({name:'',founder_name:'',organization_name:'',founder_role:'owner',description:'',member_scale:'',group_type:'community',city:'',industry:'',industry_ids:[],cooperation_ids:[],mature_confirmed:false,verification_consent:false,request_key:requestKey()})
const form=reactive(empty()),revision=ref(0),savingDraft=ref(false),draftStatus=ref('仅本人可见；确认保存后可重新进入继续。'),draftConflict=ref(false)
const editingId=ref(''),applicationRevision=ref(1)
const directionOptions=INDUSTRIES
const founderRoles=[{value:'owner',label:'群主 / 发起人'},{value:'local_leader',label:'地方社群负责人'}]
const groupTypes=[{value:'community',label:'同业社群'},{value:'circle',label:'人脉圈'}]
const statusLabel=value=>({pending:'待平台核验',approved:'已通过',rejected:'待补充'}[value]||value)
let account='',restoring=false,timer=null,dirty=false,saveAgain=false,loaded=false
function toggle(key,id){form[key]=form[key].includes(id)?form[key].filter(x=>x!==id):[...form[key],id]}
watch(form,()=>{if(restoring)return;dirty=true;if(timer)clearTimeout(timer);timer=setTimeout(()=>saveDraft(),700)},{deep:true,flush:'sync'})
async function loadApplications(){if(!userStore.isLoggedIn){applications.value=[];return}try{const id=String(userStore.userId||'');const result=await bridge.network.myGroupApplications();if(String(userStore.userId||'')===id)applications.value=result?.list||[]}catch{errorMessage.value='建档记录读取失败，请重试；不会把读取失败当作记录删除。'}}
async function reloadDraft(){
 if(!userStore.isLoggedIn)return
 const id=String(userStore.userId||'');restoring=true
 try{const result=await bridge.network.myGroupDraft();if(String(userStore.userId||'')!==id)return
  Object.assign(form,empty(),result.payload||{});revision.value=result.revision||0;draftConflict.value=false;dirty=false;loaded=true
  const match=applications.value.find(x=>x.request_key===form.request_key);submitted.value=!!match;editingId.value='';draftStatus.value=result.payload?'已恢复本人私有草稿':'仅本人可见；可保存后继续填写。'
 }catch{draftStatus.value='草稿读取失败，请重试；暂不覆盖其他设备上的内容。';loaded=false}
 finally{restoring=false}
}
onShow(async()=>{
 if(!userStore.isLoggedIn){if(timer)clearTimeout(timer);Object.assign(form,empty());applications.value=[];account='';loaded=false;await requirePageLogin(userStore,'登录后为已有社群建档');return}
 const id=String(userStore.userId||'');if(account!==id){restoring=true;Object.assign(form,empty());restoring=false;account=id;loaded=false;submitted.value=false}
 await loadApplications();if(!loaded)await reloadDraft()
})
async function saveDraft(){
 if(!userStore.isLoggedIn||!loaded||draftConflict.value||restoring||submitted.value)return
 if(savingDraft.value){saveAgain=true;return}
 const id=String(userStore.userId||'');savingDraft.value=true;draftStatus.value='正在保存私有草稿…';const payload=JSON.parse(JSON.stringify(form));dirty=false
 try{const r=await bridge.network.saveGroupDraft(payload,revision.value);if(String(userStore.userId||'')!==id)return;revision.value=r.revision;draftStatus.value='私有草稿已保存，重新进入可继续。'}
 catch(e){if(String(userStore.userId||'')!==id)return;dirty=true;draftConflict.value=Number(e?.code||e?.status)===409;draftStatus.value=draftConflict.value?'其他设备已更新，请重新读取；当前输入未被覆盖。':'草稿保存未确认，请保留当前页面并重试。'}
 finally{savingDraft.value=false;if(saveAgain&&!draftConflict.value){saveAgain=false;void saveDraft()}}
}
onHide(()=>{if(dirty)void saveDraft()});onUnload(()=>{if(timer)clearTimeout(timer)})
function goJoin(){uni.reLaunch({url:'/pages/network/index?tab=groups'})}
function openGroup(id){uni.navigateTo({url:`/pages/network/detail?id=${encodeURIComponent(id)}`})}
function startAnother(){restoring=true;Object.assign(form,empty());editingId.value='';submitted.value=false;restoring=false;dirty=true;void saveDraft()}
function parseIdList(raw){try{const v=JSON.parse(raw||'[]');return Array.isArray(v)?v:[]}catch{return []}}
function editApplication(item){
 restoring=true;Object.assign(form,empty(),item,{industry_ids:parseIdList(item.industry_ids_json),cooperation_ids:parseIdList(item.cooperation_ids_json),mature_confirmed:false,verification_consent:false});editingId.value=item.id;applicationRevision.value=item.revision;submitted.value=false;restoring=false;dirty=true
}
async function submit(){
 if(submitting.value)return
 errorMessage.value=''
 if(form.name.trim().length<2||!form.founder_name.trim()||!form.organization_name.trim()||!form.description.trim()){errorMessage.value='请填写社群名称、发起人、所属组织和社群介绍。';return}
 if(!form.mature_confirmed){errorMessage.value='请确认该社群已持续运营，且你有权提交建档资料。';return}
 if(!form.verification_consent){errorMessage.value='请确认平台按说明核验本次资料。';return}
 if(!(await requirePageLogin(userStore,'登录后提交社群建档申请')))return
 submitting.value=true
 try{
  if(loaded){let waits=0;while(savingDraft.value&&waits++<100)await new Promise(resolve=>setTimeout(resolve,50));if(savingDraft.value)throw new Error('draft_busy');await saveDraft();if(dirty||draftConflict.value)throw new Error('draft_not_saved')}
  const result=editingId.value?await bridge.network.resubmitGroupApplication(editingId.value,{...form,revision:applicationRevision.value}):await bridge.network.applyGroup({...form})
  if(!result?.id||!['pending','approved','rejected'].includes(result.status))throw new Error('invalid_application_response')
  submitted.value=true;editingId.value='';await loadApplications();uni.showToast({title:result.status==='pending'?'已提交，等待核验':'已读取建档记录',icon:'none'})
 }catch{errorMessage.value='提交未确认成功，请重试。同一份申请不会重复建档。'}finally{submitting.value=false}
}
</script>
<style scoped lang="scss">
.create-scroll { height: 100vh; background: var(--page-bg); }.page { max-width: 760px; margin: 0 auto; padding: 32rpx 28rpx calc(56rpx + env(safe-area-inset-bottom)); color: var(--ink); box-sizing: border-box; }
.eyebrow { display:block; font-size:26rpx; color:var(--brand); font-weight:650; }.title { display:block; margin-top:16rpx; font-size:44rpx; font-weight:750; line-height:1.4; }.subtitle { display:block; margin-top:16rpx; color:var(--ink-soft); font-size:30rpx; line-height:1.7; }
.form-card, .submitted-card, .application-card { margin-top:28rpx; padding:28rpx 24rpx; border:1rpx solid var(--surface-muted); border-radius:8rpx; background:#fff; }.field { margin-bottom:32rpx; }.label { display:block; margin-bottom:14rpx; color:var(--ink); font-size:30rpx; font-weight:700; }.input { width:100%; height:104rpx; min-height:104rpx; padding:0 22rpx; border:2rpx solid var(--ink-faint); border-radius:8rpx; color:var(--ink); background:#fff; font-size:32rpx; line-height:normal; box-sizing:border-box; }.textarea { width:100%; height:260rpx; padding:22rpx; font-size:32rpx; line-height:1.65; border:2rpx solid var(--ink-faint); border-radius:8rpx; color:var(--ink); box-sizing:border-box; }.placeholder { color:var(--ink-soft); }.hint, .review-note { display:block; color:var(--ink-soft); font-size:28rpx; line-height:1.65; margin:10rpx 0; }.counter { display:block; margin-top:8rpx; text-align:right; color:var(--ink-soft); font-size:26rpx; }
.chip-row { display:flex; flex-wrap:wrap; gap:16rpx; }.chip { margin:0; min-height:88rpx; padding:18rpx 24rpx; font-size:28rpx; line-height:1.6; background:#fff; color:var(--ink-soft); border:1rpx solid var(--ink-faint); border-radius:8rpx; }.chip.active { color:var(--brand); border-color:var(--brand); background:var(--paper-rose); font-weight:700; }
.route-card { margin-top:24rpx; padding:20rpx; border-radius:8rpx; background:var(--paper-rose); font-size:28rpx; color:var(--ink-soft); }.route-card button, .application-card button, .submitted-card button { margin-top:14rpx; min-height:88rpx; background:#fff; color:var(--brand); font-size:28rpx; font-weight:650; line-height:1.6; padding:18rpx; }
.confirm-mature { min-height:88rpx; padding:18rpx; text-align:left; white-space:normal; color:var(--ink-soft); font-size:28rpx; line-height:1.65; background:var(--page-bg); }.confirm-mature.checked { color:var(--brand); background:var(--paper-rose); }.submit { min-height:104rpx; margin-top:24rpx; padding:24rpx; color:#fff; background:var(--brand); border-radius:8rpx; font-size:32rpx; font-weight:700; line-height:1.5; }.submit[disabled] { background:var(--ink-subtle); color:#fff; }.error { display:block; margin-top:16rpx; font-size:28rpx; line-height:1.6; color:var(--danger); }.submitted-card { font-size:30rpx; line-height:1.7; }.application-list { margin-top:36rpx; }.record-heading { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }.record-name { flex:1; min-width:0; font-size:32rpx; font-weight:700; overflow-wrap:anywhere; }.record-status { flex-shrink:0; font-size:28rpx; color:var(--brand); }
</style>
