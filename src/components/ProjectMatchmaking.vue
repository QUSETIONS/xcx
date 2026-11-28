<template>
  <view class="matchmaking">
    <view class="head">
      <text class="heading">项目对接</text>
      <text class="hint">平台按交易类型、行业与规模区间为你的项目找匹配方；双方都同意后才互相展示联系方式。</text>
    </view>

    <view v-if="pendingIntros.length" class="block">
      <text class="block-title">待你确认 · {{ pendingIntros.length }}</text>
      <view v-for="intro in pendingIntros" :key="intro.id" class="intro">
        <text class="intro-from">{{ intro.source === 'advisor' ? '平台顾问推荐' : '对方申请对接' }} · 关联「{{ intro.my_project.title }}」</text>
        <text class="name" @tap="openProject(intro.other)">{{ intro.other.title }}</text>
        <text class="meta">{{ cardMeta(intro.other) }}</text>
        <text v-if="intro.score" class="score">匹配度 {{ intro.score }}%</text>
        <text v-if="intro.reasons.length" class="reasons">{{ intro.reasons.join(' · ') }}</text>
        <text v-if="intro.note" class="note">{{ intro.source === 'advisor' ? '顾问说明' : '对方留言' }}：{{ intro.note }}</text>
        <text v-if="intro.my_response === 'accepted'" class="hint">你已同意，等待对方确认。</text>
        <view v-else class="buttons">
          <button class="primary" :disabled="busyId === intro.id" @tap="answer(intro, 'accept')">同意对接</button>
          <button class="secondary" :disabled="busyId === intro.id" @tap="answer(intro, 'decline')">暂不考虑</button>
        </view>
      </view>
    </view>

    <view v-if="connectedIntros.length" class="block">
      <text class="block-title">已建立对接 · {{ connectedIntros.length }}</text>
      <view v-for="intro in connectedIntros" :key="intro.id" class="intro">
        <text class="name">{{ intro.other.title }}</text>
        <text class="meta">{{ cardMeta(intro.other) }}</text>
        <view v-if="intro.other.contact" class="contact">
          <text>联系人：{{ intro.other.contact.nickname || '项目方' }}<text v-if="intro.other.contact.company">（{{ intro.other.contact.company }}）</text></text>
          <text v-if="intro.other.contact.phone" class="link" @tap="call(intro.other.contact.phone)">手机：{{ intro.other.contact.phone }}</text>
          <text v-if="intro.other.contact.email" class="link" @tap="copy(intro.other.contact.email)">邮箱：{{ intro.other.contact.email }}</text>
        </view>
        <text class="hint">联系方式仅用于本次项目沟通，请勿转发。</text>
      </view>
    </view>

    <view v-for="group in matchGroups" :key="group.project.id" class="block">
      <text class="block-title">与「{{ group.project.title }}」匹配的项目</text>
      <text v-if="group.loading" class="hint">正在计算匹配度，AI 复评可能需要十几秒…</text>
      <template v-else>
        <text v-if="group.method" class="method">{{ group.method }}</text>
        <view v-if="group.inferred" class="inferred">
          <text class="inferred-title">AI 根据简介补全了你没填的交易条件</text>
          <text class="inferred-line">{{ inferredLine(group.inferred) }}</text>
          <text v-if="group.inferred.reason" class="hint">依据：{{ group.inferred.reason }}</text>
          <text class="hint">这些值目前只用于匹配，并对其他人标注为「AI 推断」。确认后写进你的项目信息；不对的话可以忽略。</text>
          <view class="buttons">
            <button class="primary" :disabled="busyId === group.project.id" @tap="decide(group, 'confirm')">确认无误</button>
            <button class="secondary" :disabled="busyId === group.project.id" @tap="decide(group, 'reject')">不准确，忽略</button>
          </view>
        </view>
        <text v-if="!group.list.length" class="hint">暂时没有高匹配项目。有新项目审核上线、且匹配度较高时，会在消息里提醒你。</text>
      </template>
      <view v-for="item in group.list" :key="item.id" class="intro">
        <view class="row"><text class="name" @tap="openProject(item)">{{ item.title }}</text><text class="score">{{ item.score }}%</text></view>
        <text class="meta">{{ cardMeta(item) }}<text v-if="item.inferred_fields && item.inferred_fields.length" class="tag">AI 推断</text></text>
        <text v-if="item.ai_reason" class="ai">AI 点评：{{ item.ai_reason }}</text>
        <text v-if="item.reasons.length" class="reasons">{{ item.reasons.join(' · ') }}</text>
        <text v-if="item.ai_score !== null && item.ai_score !== undefined" class="hint">{{ scoreBreakdown(item) }}</text>
        <text v-if="item.introduction" class="hint">{{ introductionLabel(item.introduction) }}</text>
        <button v-else class="secondary" :disabled="busyId === item.id" @tap="request(group.project, item)">申请对接</button>
      </view>
    </view>
    <NoteComposer
      v-model="composer.text"
      :visible="composer.visible"
      :loading="composer.loading"
      :busy="composer.busy"
      :source="composer.source"
      :title="composer.item ? `向「${composer.item.title}」申请对接` : '申请对接'"
      hint="留言会和申请一起发给对方。对方同意后，双方可以看到彼此的联系方式（昵称、手机号、邮箱）。"
      placeholder="给对方的留言（可选，最多 300 字）"
      confirm-text="发送申请"
      @confirm="sendRequest"
      @cancel="composer.visible = false"
    />
  </view>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { bridge } from '@/api/bridge'
import NoteComposer from '@/components/NoteComposer.vue'
import { dealSummary } from '@/utils/project-deal-terms'
import { introductionLabel, scoreBreakdown, inferredLine } from '@/utils/project-matchmaking'

const props = defineProps({ projects: { type: Array, default: () => [] } })
const intros = ref([])
const matchGroups = ref([])
const busyId = ref('')

const pendingIntros = computed(() => intros.value.filter((item) => item.status === 'pending'))
const connectedIntros = computed(() => intros.value.filter((item) => item.status === 'connected'))
const toast = (title) => uni.showToast({ title, icon: 'none' })
const cardMeta = (item) => [item.industry, item.city, dealSummary(item)].filter(Boolean).join(' · ')

async function loadIntros() {
  try { intros.value = (await bridge.projects.introductions()).list || [] } catch { intros.value = [] }
}
async function loadMatches() {
  const submitted = props.projects.filter((item) => item.status === 'submitted').slice(0, 3)
  matchGroups.value = submitted.map((project) => ({ project, list: [], method: '', inferred: null, loading: true }))
  await Promise.all(matchGroups.value.map(async (group) => {
    try {
      const result = await bridge.projects.matches(group.project.id)
      group.list = result.list || []; group.method = result.method || ''; group.inferred = result.inferred || null
    } catch { group.list = [] } finally { group.loading = false }
  }))
}
async function reload() { await Promise.all([loadIntros(), loadMatches()]) }
watch(() => props.projects.map((item) => `${item.id}:${item.status}`).join(','), reload, { immediate: true })
defineExpose({ reload })

// 申请对接：先打开输入层并请 AI 起草留言，用户可修改或清空后发送；起草失败不影响申请。
const composer = ref({ visible: false, loading: false, busy: false, text: '', source: '', project: null, item: null })
async function request(project, item) {
  composer.value = { visible: true, loading: true, busy: false, text: '', source: '', project, item }
  try {
    const draft = await bridge.projects.draftIntro(project.id, item.id)
    if (composer.value.item?.id === item.id) Object.assign(composer.value, { text: draft.text || '', source: draft.source || '' })
  } catch { /* 留空即可 */ } finally { composer.value.loading = false }
}
async function sendRequest(note) {
  const { project, item } = composer.value
  if (!project || !item) return
  composer.value.busy = true
  try {
    const result = await bridge.projects.requestIntro(project.id, item.id, note)
    composer.value.visible = false
    toast(result.status === 'connected' ? '对接已建立' : '已发出申请，等待对方确认')
    await reload()
  } catch (error) { toast(error.message || '申请失败') } finally { composer.value.busy = false }
}
function answer(intro, decision) {
  const accept = decision === 'accept'
  uni.showModal({
    title: accept ? '同意对接' : '暂不考虑',
    content: accept ? (intro.other_response === 'accepted' ? '对方已同意。确认后立即建立对接，双方可以看到彼此的联系方式（昵称、手机号、邮箱）。' : '同意后，待对方也同意即建立对接，双方可以看到彼此的联系方式（昵称、手机号、邮箱）。') : '本次对接将结束，对方不会看到你的联系方式。',
    success: async ({ confirm }) => {
      if (!confirm) return
      busyId.value = intro.id
      try {
        const result = await bridge.projects.respondIntro(intro.id, decision)
        toast(result.status === 'connected' ? '对接已建立' : accept ? '已同意，等待对方确认' : '已婉拒')
        await reload()
      } catch (error) { toast(error.message || '操作失败') } finally { busyId.value = '' }
    }
  })
}
async function decide(group, decision) {
  busyId.value = group.project.id
  try {
    await bridge.projects.decideInferred(group.project.id, decision)
    toast(decision === 'confirm' ? '已写进项目信息' : '已忽略')
    await loadMatches()
  } catch (error) { toast(error.message || '操作失败') } finally { busyId.value = '' }
}
function openProject(item) { if (item?.public) uni.navigateTo({ url: `/pages/projects/detail?id=${encodeURIComponent(item.id)}` }) }
function call(phone) { uni.makePhoneCall({ phoneNumber: phone, fail: () => copy(phone) }) }
function copy(text) { uni.setClipboardData({ data: text, success: () => toast('已复制') }) }
</script>

<style scoped>
.matchmaking{margin-top:24rpx;padding:30rpx 28rpx;background:var(--surface);border:1rpx solid var(--surface-muted);border-radius:8rpx}
.heading{display:block;font-size:34rpx;font-weight:700;color:var(--ink)}
.hint,.meta,.note{display:block;font-size:24rpx;line-height:1.55;color:var(--ink-subtle)}
.head .hint{margin-top:8rpx}
.block{margin-top:26rpx;padding-top:20rpx;border-top:1rpx solid var(--surface-muted)}
.block-title{display:block;font-size:27rpx;font-weight:700;color:var(--brand);margin-bottom:8rpx}
.intro{display:flex;flex-direction:column;gap:8rpx;padding:20rpx 0;border-bottom:1rpx dashed var(--surface-muted)}
.intro-from{font-size:23rpx;color:var(--accent)}
.row{display:flex;justify-content:space-between;align-items:baseline;gap:16rpx}
.name{font-size:29rpx;font-weight:700;color:var(--ink)}
.score{font-size:26rpx;font-weight:700;color:var(--brand)}
.reasons{font-size:24rpx;line-height:1.55;color:var(--ink)}
.ai{font-size:25rpx;line-height:1.55;color:var(--brand)}
.method{display:block;font-size:22rpx;color:var(--accent);margin-bottom:4rpx}
.note{color:var(--ink)}
.inferred{display:flex;flex-direction:column;gap:6rpx;margin:10rpx 0 6rpx;padding:18rpx;background:var(--paper-warm);border-radius:8rpx}
.inferred-title{font-size:25rpx;font-weight:700;color:var(--ink)}
.inferred-line{font-size:26rpx;color:var(--brand)}
.tag{margin-left:10rpx;padding:2rpx 10rpx;font-size:20rpx;color:var(--accent);border:1rpx solid var(--accent);border-radius:6rpx}
.contact{display:flex;flex-direction:column;gap:6rpx;padding:18rpx;background:var(--paper-warm);border-radius:8rpx;font-size:26rpx;color:var(--ink)}
.link{color:var(--brand)}
.buttons{display:flex;gap:14rpx;margin-top:8rpx}
.buttons button,.intro>button{margin:8rpx 0 0;font-size:25rpx;border-radius:8rpx}
.primary{flex:1;background:var(--brand);color:var(--surface)}
.secondary{background:var(--paper-rose);color:var(--brand)}
.buttons .secondary{flex:1}
</style>
