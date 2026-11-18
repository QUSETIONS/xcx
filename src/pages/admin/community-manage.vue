<template>
 <scroll-view class="review-page" scroll-y><view class="review-content"><text class="title">社群建档审核</text><text class="hint">核验现有社群、发起人及所属组织。通过后才会创建社群，成员仍需申请加入。</text>
 <view class="tabs"><button v-for="item in statuses" :key="item.value" :class="{ active: status === item.value }" @tap="setStatus(item.value)"><text>{{ item.label }}</text></button></view>
 <text v-if="error" class="error">{{ error }}</text><button v-if="error" @tap="load">重新读取</button><text v-if="loading">正在读取建档申请…</text><text v-else-if="!list.length && !error" class="hint">当前没有此状态的建档申请。</text>
 <view v-for="item in list" :key="item.id" class="card"><text class="name">{{ item.name }}</text><text class="detail">发起人：{{ item.founder_name }} · {{ item.founder_role === 'owner' ? '群主 / 发起人' : '地方负责人' }}</text><text class="detail">所属组织：{{ item.organization_name }}</text><text class="detail">城市 / 方向：{{ item.city || '未填' }} · {{ item.industry || '未填' }}</text><text class="detail">规模与运营：{{ item.member_scale || '未填' }}</text><text class="intro" selectable>{{ item.description }}</text>
 <template v-if="status==='legacy'"><text class="hint">历史记录不等于已核验。请核对责任人、成熟运营事实与可展示范围；没有材料时保留待确认，不改变原社群ID。</text><view class="tabs"><button v-for="n in INDUSTRIES" :key="n.id" :class="{active:facets[item.id]?.industry_ids?.includes(n.id)}" @tap="toggle(item.id,'industry_ids',n.id)">{{n.label}}</button></view><view class="tabs"><button v-for="n in INTENTS" :key="n.id" :class="{active:facets[item.id]?.cooperation_ids?.includes(n.id)}" @tap="toggle(item.id,'cooperation_ids',n.id)">{{n.label}}</button></view><textarea v-model="notes[item.id]" class="note-input" maxlength="300" placeholder="填写实际核验依据；没有资料时保留待确认"/><button class="primary" :disabled="!!busyId" @tap="verifyLegacy(item)">确认材料后核验通过</button></template><template v-else-if="item.status === 'pending'"><textarea v-model="notes[item.id]" maxlength="300" class="note-input" placeholder="审核说明；未通过时必填。不要在这里记录证件或密码。" /><view class="actions"><button :disabled="!!busyId" @tap="review(item, 'rejected')">需调整 / 未通过</button><button class="primary" :disabled="!!busyId" @tap="review(item, 'approved')"><text>{{ busyId === item.id ? '正在处理…' : '核验通过，创建社群' }}</text></button></view></template><text v-else class="detail">审核说明：{{ item.review_note || '无' }}</text>
 </view></view></scroll-view>
</template>
<script setup>
import { ref, reactive } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { INDUSTRIES, INTENTS } from '@/config/community-taxonomy.mjs'
import { bridge } from '@/api/bridge'
const facets = reactive({})
function toggle(id,key,value){ if(!facets[id])facets[id]={industry_ids:[],cooperation_ids:[]};const a=facets[id][key];facets[id][key]=a.includes(value)?a.filter(x=>x!==value):[...a,value] }
const list = ref([]), loading = ref(false), error = ref(''), status = ref('pending'), busyId = ref(''), notes = reactive({})
const statuses = [{ value:'legacy', label:'历史待确认' }, { value:'pending', label:'待核验' }, { value:'approved', label:'已通过' }, { value:'rejected', label:'待调整' }]
let requestVersion = 0
async function load() {
 const version = ++requestVersion
 loading.value = true; error.value = ''; list.value = []
 try { const result = status.value==='legacy'?await bridge.network.legacyGroupReviews():await bridge.network.reviewGroupApplications(status.value); if (version === requestVersion) list.value = result?.list || [] }
 catch { if (version === requestVersion) error.value = '读取失败或当前账号没有社群审核权限。' }
 finally { if (version === requestVersion) loading.value = false }
}
function setStatus(value) { status.value = value; load() }
onShow(load)
function review(item, result) {
 if (busyId.value) return
 const note = String(notes[item.id] || '').trim()
 if (result === 'rejected' && !note) { uni.showToast({ title:'请填写审核说明', icon:'none' }); return }
 uni.showModal({ title:result === 'approved' ? '确认通过社群核验？' : '确认退回建档申请？', content:item.name, success:res => { if (res.confirm) commitReview(item, result, note) } })
}
async function verifyLegacy(item){
 const note=String(notes[item.id]||'').trim();if(!note){uni.showToast({title:'请填写实际核验依据',icon:'none'});return}
 if(busyId.value)return;busyId.value=item.id;error.value=''
 try{await bridge.network.reviewLegacyGroup(item.id,{...(facets[item.id]||{industry_ids:[],cooperation_ids:[]}),review_note:note,expected_updated_at:item.updated_at});await load()}catch{error.value='核验未确认成功；请核对权限、自审限制及资料版本后刷新。'}finally{busyId.value=''}
}
async function commitReview(item, result, note) {
 if (busyId.value) return
 busyId.value = item.id; error.value = ''
 try { await bridge.network.reviewGroupApplication(item.id, { status:result, review_note:note, revision:item.revision }); await load() }
 catch { error.value = '审核未确认成功，请刷新核对状态。' }
 finally { busyId.value = '' }
}
</script>
<style scoped>
.review-page { height:100vh; background:var(--page-bg); color:var(--ink); }.review-content { padding:28rpx 24rpx calc(48rpx + env(safe-area-inset-bottom)); max-width:800px; margin:auto; }.title { display:block; font-size:40rpx; font-weight:750; }.hint { display:block; margin:20rpx 0; font-size:28rpx; color:var(--ink-soft); line-height:1.65; }.tabs, .actions { display:flex; flex-wrap:wrap; gap:16rpx; margin:24rpx 0; }button { min-height:88rpx; padding:18rpx; margin:0; font-size:28rpx; line-height:1.6; color:var(--brand); background:#fff; }.active, .primary { background:var(--brand); color:#fff; }.card { padding:24rpx; margin:24rpx 0; border:1rpx solid var(--ink-faint); border-radius:8rpx; background:#fff; }.name { display:block; font-size:34rpx; font-weight:700; }.detail, .intro { display:block; margin-top:16rpx; font-size:30rpx; line-height:1.65; overflow-wrap:anywhere; }.note-input { width:100%; height:200rpx; margin-top:24rpx; padding:20rpx; box-sizing:border-box; border:1rpx solid var(--ink-faint); border-radius:12rpx; color:var(--ink); font-size:30rpx; line-height:1.65; }.error { display:block; color:var(--danger); font-size:28rpx; line-height:1.6; }
</style>
