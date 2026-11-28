<template><view class="page"><view v-if="loading" class="state">正在读取项目…</view><view v-else-if="error" class="state"><text>{{ error }}</text><button v-if="needLogin" class="action" @tap="goLogin">去登录</button></view><template v-else><view class="card"><text class="tag" :class="{ members: item.audience === 'members' }">{{ item.audience === 'members' ? '会员可见 · 经审核' : '公开咨询 · 经审核' }}</text><text class="title">{{ item.title }}</text><text class="meta">{{ item.industry }} · {{ item.city }}</text><text v-if="item.company_name" class="meta">{{ item.company_name }}</text><view v-if="dealRows.length" class="deal"><view v-for="row in dealRows" :key="row.label" class="deal-row"><text class="deal-label">{{ row.label }}</text><text class="deal-value">{{ row.value }}</text></view><text class="note">交易区间由项目方自报，平台未核验。</text></view><text class="heading">项目介绍</text><text class="copy">{{ item.summary }}</text><text class="heading">合作方向</text><text class="copy">{{ goalLabels }}</text><text v-if="item.question" class="heading">希望交流的问题</text><text v-if="item.question" class="copy">{{ item.question }}</text><text v-if="item.audience === 'members'" class="note confidential">本项目仅对登录会员展示，请勿截图或对外转发。</text></view><view class="card"><text class="heading">向项目方发起咨询</text><text class="note">提问仅项目方可见，项目方会收到提醒。</text><textarea v-model="question" class="field" maxlength="500" placeholder="请说明你的合作想法或问题，至少 5 个字" /><button class="action" :disabled="busy" @tap="ask">{{ busy ? '提交中…' : '提交咨询' }}</button></view><view class="card"><text class="heading">申请项目对接</text><text class="note">用你已提交的项目发起对接。对方同意后，双方可以看到彼此的联系方式（昵称、手机号、邮箱）。</text><template v-if="myProjects.length"><picker v-if="myProjects.length > 1" :range="myProjectTitles" :value="pickIndex" @change="pickIndex = Number($event.detail.value)"><view class="field picker-field">用于对接的项目：{{ myProjectTitles[pickIndex] }}</view></picker><text v-else class="meta">用于对接的项目：{{ myProjectTitles[0] }}</text><button class="action" :disabled="introBusy || introDone" @tap="requestIntro">{{ introDone ? '已发出申请' : introBusy ? '提交中…' : '申请对接' }}</button></template><template v-else><text class="meta">你还没有已提交的项目，提交后即可申请对接。</text><button class="action" @tap="goMyProject">去提交我的项目</button></template></view></template></view></template>
<script setup>
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { bridge } from '@/api/bridge'
const item = ref({}), loading = ref(true), error = ref(''), needLogin = ref(false), question = ref(''), busy = ref(false)
const labels = { industry: '产业协作', capital: '投资融资', channel: '渠道客户', technology: '技术产品', talent: '人才团队', supply: '供应链', place: '城市落地' }
const goalLabels = computed(() => (item.value.goals || []).map((key) => labels[key] || key).join(' · ') || '项目合作')
const dealRows = computed(() => {
  const acquire = item.value.deal_type === 'acquire'
  return [
    { label: '交易类型', value: item.value.deal_type_label },
    { label: acquire ? '标的年营收' : '年营收', value: (item.value.revenue_label || '').replace('年营收 ', '') },
    { label: acquire ? '标的净利润' : '净利润', value: (item.value.profit_label || '').replace('净利润', '').trim() }
  ].filter((row) => row.value)
})
const myProjects = ref([]), pickIndex = ref(0), introBusy = ref(false), introDone = ref(false)
const myProjectTitles = computed(() => myProjects.value.map((project) => project.title))
async function loadMine() { try { myProjects.value = ((await bridge.projects.my()).list || []).filter((project) => project.status === 'submitted' && project.id !== item.value.id) } catch { myProjects.value = [] } }
onLoad(async ({ id }) => {
  // 页面配置里的标题仍是「公开咨询」；这里统一显示为「项目详情」，会员可见项目也适用。
  uni.setNavigationBarTitle?.({ title: '项目详情' })
  try { item.value = await bridge.projects.publicDetail(id) } catch (e) {
    needLogin.value = Number(e?.statusCode || e?.code) === 401
    error.value = needLogin.value ? '这是会员可见项目，登录后可查看' : (e.message || '项目不存在或尚未公开')
  } finally { loading.value = false }
  if (!error.value) await loadMine()
})
function goMyProject() { uni.navigateTo({ url: '/pages/projects/index' }) }
function requestIntro() {
  const mine = myProjects.value[pickIndex.value]
  if (!mine) return
  uni.showModal({ title: '申请对接', content: `用「${mine.title}」向项目方发起对接。对方同意后，双方可以看到彼此的联系方式。`, success: async ({ confirm }) => {
    if (!confirm) return
    introBusy.value = true
    try { const result = await bridge.projects.requestIntro(mine.id, item.value.id); introDone.value = true; uni.showToast({ title: result.status === 'connected' ? '对接已建立' : '已发出申请', icon: 'none' }) } catch (e) { uni.showToast({ title: e.message || '申请失败', icon: 'none' }) } finally { introBusy.value = false }
  } })
}
function goLogin() { uni.navigateTo({ url: '/pages/user/login' }) }
async function ask() { if (question.value.trim().length < 5) return uni.showToast({ title: '至少输入 5 个字', icon: 'none' }); busy.value = true; try { await bridge.projects.ask(item.value.id, { question: question.value.trim() }); question.value = ''; uni.showToast({ title: '咨询已提交' }) } catch (e) { uni.showToast({ title: e.message || '提交失败', icon: 'none' }) } finally { busy.value = false } }
</script>
<style scoped>.page{min-height:100vh;background:var(--page-bg);padding:30rpx;color:var(--ink)}.card{background:#fff;border-radius:8rpx;padding:34rpx;margin-bottom:26rpx;border:1rpx solid var(--surface-muted)}.tag{display:block;color:var(--brand);font-size:23rpx;letter-spacing:2rpx}.title{display:block;font-size:42rpx;font-weight:700;margin:22rpx 0}.meta{display:block;color:var(--ink-subtle);font-size:25rpx;margin-top:6rpx}.heading{display:block;font-size:30rpx;font-weight:700;margin:34rpx 0 14rpx}.copy{display:block;font-size:28rpx;line-height:1.7}.note,.state{font-size:26rpx;color:var(--ink-subtle)}.field{box-sizing:border-box;width:100%;height:200rpx;padding:22rpx;margin-top:22rpx;border-radius:14rpx;background:var(--surface);border:1rpx solid var(--surface-muted);font-size:28rpx}.action{background:var(--brand);color:#fff;border-radius:14rpx;margin-top:20rpx}.tag.members{color:var(--accent)}.deal{margin:22rpx 0 6rpx;padding:20rpx 24rpx;border-radius:14rpx;background:var(--surface)}.deal-row{display:flex;justify-content:space-between;gap:20rpx;padding:8rpx 0;font-size:26rpx}.deal-label{color:var(--ink-subtle)}.deal-value{color:var(--ink);font-weight:600;text-align:right}.confidential{margin-top:24rpx;color:var(--accent)}.picker-field{height:auto;min-height:84rpx}</style>
