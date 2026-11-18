<template>
  <view class="circle-page">
    <view class="circle-top">
      <view><text class="eyebrow">MEDIAMATCH · PRIVATE CIRCLE</text><text class="page-title">合作圈与会员礼遇</text></view>
      <button class="back-link" @tap="home"><text>返回首页</text><text class="mm-chevron" aria-hidden="true" /></button>
    </view>

    <view v-if="tab === 'apply'" class="circle-hero">
      <view class="hero-kicker"><text class="tiny-seal">M</text><text>成熟企业 · 真实业务 · 长期协作</text></view>
      <text class="hero-title">让每一次相识，<text class="hero-soft">更值得信任。</text></text>
      <text class="hero-copy">先核对资料，再进入合适的合作圈。业务已跑通的企业与成熟社群，都有适合的申请通道。</text>
      <view class="hero-badges"><text>{{ accountState === 'loading' ? '正在核对申请进度' : accountState === 'error' ? '申请进度暂未读取' : user.isLoggedIn ? statusLabel : '登录后可保存和提交申请' }}</text></view>
    </view>
    <view v-else class="compact-hero">
      <text class="section-kicker">{{ tab === 'member' ? 'MEMBERSHIP · PRIVILEGES' : 'SERVICES · BY APPOINTMENT' }}</text>
      <text class="compact-title">{{ tab === 'member' ? '信任相识，礼遇相待。' : '具体所需，专业相伴。' }}</text>
      <text class="body-copy">{{ tab === 'member' ? '会员礼遇、认证与 AI 额度独立管理。' : '先沟通目标，再确认范围与报价；提交申请不会扣费。' }}</text>
    </view>

    <view class="circle-tabs" role="tablist" aria-label="合作圈页面">
      <view class="circle-tab-indicator" aria-hidden="true" :style="tabIndicatorStyle"/>
      <button v-for="item in tabs" :key="item.id" :id="'circle-tab-' + item.id" role="tab" :aria-selected="tab === item.id" :aria-controls="'circle-panel-' + item.id" :disabled="busy" :class="{ active: tab === item.id }" @tap="tab = item.id"><text>{{ item.name }}</text></button>
    </view>
    <view v-if="notice" class="notice" role="status" aria-live="polite"><text class="notice-mark mm-check" aria-hidden="true" /><text>{{ notice }}</text></view>
    <view v-if="policyError" class="sync-note" role="status"><text>{{ policyError }}</text><button :disabled="policyLoading" @tap="refresh"><text>重试同步</text></button></view>
    <view v-if="accountState === 'error'" class="circle-error account-error" role="alert"><text class="feedback-title">账户信息暂未读取</text><text>{{ accountError }}</text><button class="secondary" :disabled="busy" @tap="refresh"><text>重新读取账户</text></button></view>
    <view v-if="error" class="circle-error" role="alert"><text>{{ error }}</text></view>

    <view v-if="tab === 'apply'" id="circle-panel-apply" role="tabpanel" aria-labelledby="circle-tab-apply">
      <view v-if="accountState === 'loading' && !editing" class="white-card account-loading" role="status"><view class="loading-line"/><view class="loading-line short"/><text>正在核对您的申请，不会重复提交资料。</text></view>
      <view v-else-if="accountState !== 'error' || editing">
        <view v-if="mine?.application && !editing" class="white-card status-panel">
          <text class="section-kicker">ADMISSION STATUS</text><text class="section-title">{{ statusLabel }}</text>
          <text class="body-copy">{{ mine.application.company }} · {{ mine.application.city }}</text>
          <text v-if="mine.application.review_note" class="review-note">审核意见：{{ mine.application.review_note }}</text>
          <text class="body-copy">{{ mine.status === 'approved' ? '准入审核已通过。会员等级与身份核验仍分别管理。' : mine.status === 'redirected' ? '欢迎先进入独立 OPC 交流社区，业务具备条件后可重新申请成熟合作圈。' : '资料仅供内部审核，不会自动公开企业材料或联系方式。' }}</text>
          <button v-if="mine.status === 'redirected'" class="primary" @tap="goOpc"><text>进入 OPC 交流社区</text></button>
          <button class="secondary" @tap="startEdit"><text>{{ mine.status === 'approved' ? '修改资料并重新送审' : '继续完善资料' }}</text></button>
        </view>
        <view v-else class="white-card application-card">
          <view class="step-top"><text class="section-kicker">{{ stepNames[step] }} · {{ step + 1 }} / 4</text><button v-if="step === 2" class="quiet-link" :disabled="busy" @tap="skipOptional"><text>暂不填写</text></button></view>
          <view class="step-bars" aria-hidden="true"><view v-for="n in 4" :key="n" :class="{ filled: n <= step + 1 }" /></view>
          <view v-if="fieldIssue" class="field-feedback" role="alert"><text>{{ fieldIssue.message }}</text></view>
          <view v-if="formConflict" class="field-feedback" role="alert"><text>资料已在其他页面更新。当前输入仍保留，请核对服务器最新版本后再提交。</text><button class="secondary" :disabled="busy" @tap="reloadServerForm"><text>核对最新资料</text></button></view>
          <template v-if="step === 0">
            <text class="section-title">选择适合您的入驻通道</text><text class="body-copy">未融资但业务已跑通，也可以申请。科研转化项目另行审核。</text>
            <view id="circle-field-track" class="track-grid"><button v-for="track in policy.tracks" :key="track.id" class="track-option" :class="{ selected: form.track === track.id }" :disabled="busy" :aria-pressed="form.track === track.id" @tap="selectTrack(track.id)"><view><text class="track-name">{{ track.name }}</text><text class="track-detail">{{ track.detail }}</text></view><text class="radio-dot mm-ring" :class="{ 'is-on': form.track === track.id }" aria-hidden="true" /></button></view>
          </template>
          <template v-if="step === 1">
            <text class="section-title">先了解主体与真实业务</text><text class="body-copy">只填必要信息。融资金额和商业计划书留到有意向时再沟通。</text>
            <label id="circle-field-company"><text>主体名称</text><input v-model="form.company" maxlength="120" :disabled="busy" :focus="fieldIssue?.field === 'company'" :aria-invalid="fieldIssue?.field === 'company'" placeholder="企业、机构或社群的真实名称" @input="clearIssue('company')" /></label>
            <view class="field-row"><label id="circle-field-contact"><text>联系人</text><input v-model="form.contact" maxlength="40" :disabled="busy" :focus="fieldIssue?.field === 'contact'" placeholder="怎么称呼" @input="clearIssue('contact')"/></label><label id="circle-field-title"><text>职务</text><input v-model="form.title" maxlength="60" :disabled="busy" :focus="fieldIssue?.field === 'title'" placeholder="如：董事、负责人" @input="clearIssue('title')"/></label></view>
            <view class="field-row"><label id="circle-field-city"><text>所在城市</text><input v-model="form.city" maxlength="40" :disabled="busy" :focus="fieldIssue?.field === 'city'" placeholder="如：上海、南通" @input="clearIssue('city')"/></label><label><text>业务领域 · 选填</text><input v-model="form.industry" maxlength="60" :disabled="busy" placeholder="主要行业"/></label></view>
            <label id="circle-field-business"><text>实际业务与合作目标</text><textarea v-model="form.business" maxlength="1500" :disabled="busy" :focus="fieldIssue?.field === 'business'" placeholder="简要介绍已开展的业务、交付能力或科研转化目标，至少10字。" @input="clearIssue('business')"/></label>
          </template>
          <template v-if="step === 2">
            <text class="section-title">补充适度，不必一次填满</text><text class="body-copy">公开线索即可辅助核验，暂不需要完整客户名单或商业计划书。</text>
            <label id="circle-field-evidence"><text>{{ form.track === 'community' ? '社群运营与活动记录' : form.track === 'science' ? '科研成果与转化依据' : '可核验的业务进展' }}</text><textarea v-model="form.evidence" maxlength="1500" :disabled="busy" :focus="fieldIssue?.field === 'evidence'" placeholder="例如官网公开案例、已有交付记录说明或社群运营情况。正式送审至少10字。" @input="clearIssue('evidence')"/></label>
            <template v-if="form.track === 'science'"><label><text>高校 / 科研机构 · 选填</text><input v-model="form.optional.institution" maxlength="1000" :disabled="busy"/></label><label><text>专利 / 成果名称 · 选填</text><input v-model="form.optional.patent" maxlength="1000" :disabled="busy"/></label><label><text>转化阶段与权属说明 · 选填</text><textarea v-model="form.optional.ownership" maxlength="1000" :disabled="busy"/></label></template>
            <label v-else><text>融资阶段或经营情况 · 选填</text><input v-model="form.optional.financing_stage" maxlength="1000" :disabled="busy" placeholder="如未融资、业务稳定经营"/></label>
            <checkbox-group v-if="form.track === 'community'" @change="form.public_profile = $event.detail.value.includes('public')"><label class="consent-row"><checkbox value="public" :checked="form.public_profile" :disabled="busy" color="#5A2530"/><text>审核通过后，允许目录展示主体名称、城市及行业。联系人和证明原文仍不公开。</text></label></checkbox-group>
            <text class="caption">本页可先跳过并保存草稿。正式送审仍需核验线索，金额与 BP 始终选填。</text>
          </template>
          <template v-if="step === 3">
            <text class="section-title">确认后，交给平台审核</text>
            <view class="preview-line"><text>申请通道</text><text>{{ trackName }}</text></view><view class="preview-line"><text>主体与城市</text><text>{{ form.company || '待填写' }} · {{ form.city || '待填写' }}</text></view><text class="body-copy">{{ form.business || '尚未补充业务说明' }}</text>
            <checkbox-group @change="form.consent = $event.detail.value.includes('yes'); clearIssue('consent')"><label id="circle-field-consent" class="consent-row"><checkbox value="yes" :checked="form.consent" :disabled="busy" color="#5A2530"/><text>同意将本次资料用于内部准入审核；公开展示需另行授权。</text></label></checkbox-group>
            <text v-if="mine?.status === 'approved'" class="caption">保存修改或重新提交后会再次审核，通过前核心合作权限暂时关闭。</text>
            <button class="primary" :disabled="busy || formConflict" @tap="save(true)"><text>{{ operation === 'submit' ? '正在提交审核…' : '确认并提交审核' }}</text></button>
          </template>
          <view class="step-actions"><button v-if="step > 0" class="secondary" :disabled="busy" @tap="previous"><text>上一步</text></button><button v-if="step < 3" class="primary" :disabled="busy" @tap="next"><text>下一步</text></button><button class="text-button" :disabled="busy || formConflict" @tap="save(false)"><text>{{ operation === 'save' ? '正在保存…' : '保存草稿' }}</text></button></view>
          <text class="caption draft-note">草稿只在您点击保存后上传；保存后可以继续本页填写。</text>
        </view>
        <view class="white-card policy-note"><text class="section-title small-title">不同阶段，各有合适的入口</text><text class="body-copy">成熟企业与社群经审核进入合作圈。初创与 OPC 可先交流；东石传媒仍按行业身份入驻，不套用融资门槛。</text><button class="text-button" @tap="goOpc"><text>先去 OPC 社区交流</text></button></view>
      </view>
    </view>

    <view v-if="tab === 'member'" id="circle-panel-member" role="tabpanel" aria-labelledby="circle-tab-member">
      <view class="membership-selection">
        <view class="section-heading"><view><text class="section-kicker">A PLACE FOR EVERY PARTNER</text><text class="section-title">选择您的会员礼遇</text></view></view>
        <view class="tier-switcher" role="tablist" aria-label="查看会员档位" @keydown="tierKeydown">
          <view class="tier-indicator" :class="activeTier" aria-hidden="true" :style="tierIndicatorStyle"/>
          <button v-for="level in policy.levels" :id="'tier-tab-' + level.id" :key="level.id" role="tab" :aria-selected="activeTier === level.id" :aria-controls="'tier-panel-' + level.id" :class="{ selected: activeTier === level.id }" @tap="selectedTier = level.id"><image :src="`/static/icons/membership/${level.id}.svg`" mode="aspectFit" aria-hidden="true"/><text>{{ level.name }}</text><text v-if="mine?.badge?.tier === level.id && accountState === 'ready'" class="tier-dot" aria-label="当前等级"/></button>
        </view>
        <template v-for="level in policy.levels" :key="level.id"><MembershipPass v-if="activeTier === level.id" :id="'tier-panel-' + level.id" :level="level" :current="mine?.badge?.tier === level.id && accountState === 'ready'" :paused="cardMotionPaused" role="tabpanel" :aria-labelledby="'tier-tab-' + level.id" @update:paused="cardMotionPaused = $event"/></template>
        <text class="caption selection-hint">切换卡片仅查看说明，不会升级、扣费或改变实际权限。</text>
      </view>
      <view class="white-card account-card">
        <view class="account-heading"><text class="section-kicker">MY MEMBERSHIP</text><text class="privacy-chip"><text class="mm-mark" aria-hidden="true"/>仅本人可见</text></view>
        <view v-if="accountState === 'loading'" class="account-loading" role="status"><view class="loading-line"/><view class="loading-line short"/><text>正在核对我的会员与邀请礼遇…</text></view>
        <template v-else-if="accountState === 'ready'">
          <text class="section-title">{{ mine?.badge?.tier ? '您好，尊贵的合作伙伴' : mine?.badge?.pending_gift ? '邀请已收到，静候审核' : '从一份真实资料开始' }}</text><CircleBadge :badge="mine?.badge"/>
          <text class="body-copy">{{ mine?.badge?.pending_gift ? '内测赠送资格已领取，入驻审核通过后激活徽章与权益。' : mine?.admitted ? '合作圈准入已通过，具体服务仍按认证范围与有效权益开放。' : '先完成入驻审核，再开启合适的合作权限。会员礼遇不会代替审核。' }}</text>
          <text v-if="expiryText" class="caption expiry-note">{{ expiryText }}</text>
          <view class="member-next"><text>{{ mine?.admitted ? '准入已通过' : statusLabel }}</text><button class="quiet-link" :disabled="busy" @tap="tab = 'apply'"><text>{{ mine?.admitted ? '查看我的申请' : '查看入驻进度' }}</text><text class="mm-chevron" aria-hidden="true"/></button></view>
          <view class="invite-section"><text class="input-title">专属内测邀请码</text><view class="invite-box"><input v-model="invite" maxlength="80" :disabled="busy" aria-label="专属内测邀请码" placeholder="填写邀请人提供的专属码"/><button :disabled="busy || !invite.trim()" @tap="redeem"><text>{{ operation === 'redeem' ? '领取中…' : '领取礼遇' }}</text></button></view><text class="caption">仅在点击领取时提交。创始会员为独立荣誉标识，邀请码不自动增加 AI 额度。</text></view>
        </template>
        <view v-else-if="accountState === 'guest'" class="guest-state"><text class="section-title">先了解礼遇，再从容加入</text><text class="body-copy">登录后查看自己的会员、领取邀请和跟进审核。下面的卡片仅作权益说明。</text><button class="primary" @tap="beginLogin"><text>登录后查看我的礼遇</text></button></view>
        <view v-else class="read-failed"><text class="section-title">先核对，再展示</text><text class="body-copy">账户状态尚未确认，暂不展示个人权益。请使用上方按钮重新读取。</text></view>
      </view>

      <view class="member-tools"><view class="white-card"><text class="section-title small-title">成熟社群合作</text><text class="body-copy">只展示已审核且主动同意公开基本信息的社群伙伴。</text><button v-if="mine?.admitted && accountState === 'ready'" class="secondary" :disabled="busy" @tap="loadPartners"><text>{{ operation === 'partners' ? '正在读取…' : '查看已审核伙伴' }}</text></button><button v-else class="secondary" @tap="tab = 'apply'"><text>先申请合作圈准入</text></button><template v-if="partners !== null"><view v-for="item in partners" :key="item.company + item.city" class="partner-line"><text class="track-name">{{ item.company }}</text><text class="body-copy">{{ item.city }} · {{ item.industry }}</text></view><text v-if="!partners.length" class="caption">暂没有已授权展示的伙伴，新的合作正在逐一核验。</text></template></view>
        <view class="white-card"><text class="section-title small-title">AI 额度，独立管理</text><text class="body-copy">基础版 ¥0 · Lite ¥199 · Pro ¥599 对应不同使用额度。广告与人工服务另行确认。</text><button class="secondary" @tap="goAi"><text>查看 AI 额度包</text></button><text class="caption">新增徽章不清空历史付费权益。</text></view></view>
      <view class="white-card faq-card"><text class="section-title small-title">加入之前，先说明白</text><view v-for="(item, i) in faqs" :key="item.title" class="faq-row"><button :aria-expanded="openFaq === i" :aria-controls="'circle-faq-' + i" @tap="openFaq = openFaq === i ? null : i"><text>{{ item.title }}</text><text class="mm-chevron" :class="{ expanded: openFaq === i }" aria-hidden="true"/></button><text v-if="openFaq === i" :id="'circle-faq-' + i" class="body-copy">{{ item.answer }}</text></view></view>
    </view>

    <view v-if="tab === 'services'" id="circle-panel-services" role="tabpanel" aria-labelledby="circle-tab-services">
      <view class="service-grid"><view v-for="service in policy.services" :key="service.id" class="service-card"><view class="service-art" :class="service.id"><text>{{ service.id === 'consultation' ? '01' : service.id === 'executive' ? '02' : '03' }}</text><text>{{ service.id === 'consultation' ? 'CLARITY' : service.id === 'executive' ? 'CONNECTION' : 'PARTNERSHIP' }}</text></view><view class="service-content"><text class="service-name">{{ service.name }}</text><text class="body-copy">{{ service.subtitle }}</text><text class="service-price">{{ service.priceLabel }}</text><text class="caption">{{ service.scope }}</text><button class="secondary" :disabled="busy" @tap="openService(service)"><text>提交需求</text></button></view></view></view>
      <view class="service-footnote"><text class="mm-mark" aria-hidden="true"/><text>以上仅为参考价格，不是生效报价。提交后由运营核对资源、范围与交付，不直接开通黑金身份。</text></view>
    </view>
    <view v-if="selectedService" class="circle-modal" @tap="closeService" @keydown.esc.stop.prevent="closeService"><view class="white-card service-dialog" role="dialog" aria-modal="true" aria-labelledby="service-dialog-title" @tap.stop><text id="service-dialog-title" class="section-title">{{ selectedService.name }}</text><text class="body-copy">仅提交咨询申请，服务方案和价格另行确认。</text><textarea v-model="needs" maxlength="1500" :disabled="busy" aria-label="合作需求" placeholder="说明目标、行业与希望解决的问题，至少10字。"/><text v-if="serviceError" class="field-feedback" role="alert">{{ serviceError }}</text><button class="primary" :disabled="busy" @tap="requestService"><text>{{ operation === 'request' ? '正在提交申请…' : '确认提交申请（不扣费）' }}</text></button><button class="text-button" :disabled="busy" @tap="closeService"><text>暂不提交</text></button></view></view>
    <text class="circle-footer">MEDIAMATCH · 以真实资料建立长期信任</text>
  </view>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { circleApi } from '@/api/circle'
import { useUserStore } from '@/stores/user'
import { requirePageLogin } from '@/utils/require-login'
import CircleBadge from './CircleBadge.vue'
import MembershipPass from './MembershipPass.vue'
import { CIRCLE_TRACKS, CIRCLE_STATUSES, CIRCLE_LEVELS, CIRCLE_SERVICES } from '../../../Package/Circle/policy.mjs'
import { emptyCircleForm, circleFormFrom, circleStepIssue, circleSubmitIssue, circleExpiryText, isCircleAccount, isCirclePolicy } from '@/utils/circle-flow'

const props = defineProps({ initialTab: { type: String, default: 'apply' } })
const tabs = [{ id: 'apply', name: '合作圈入驻' }, { id: 'member', name: '身份与礼遇' }, { id: 'services', name: '服务中心' }]
const tab = ref(tabs.some(x => x.id === props.initialTab) ? props.initialTab : 'apply')
const policy = ref({ tracks: CIRCLE_TRACKS, statuses: CIRCLE_STATUSES, levels: CIRCLE_LEVELS, services: CIRCLE_SERVICES })
const user = useUserStore(), mine = ref(null), accountState = ref('loading'), accountError = ref(''), policyError = ref(''), policyLoading = ref(false)
const editing = ref(false), step = ref(0), form = ref(emptyCircleForm()), applicationVersion = ref(null), fieldIssue = ref(null), formConflict = ref(false)
const busy = ref(false), operation = ref(''), error = ref(''), notice = ref(''), invite = ref(''), selectedTier = ref(''), openFaq = ref(null), partners = ref(null)
const selectedService = ref(null), needs = ref(''), serviceError = ref(''), cardMotionPaused = ref(false)
const stepNames = ['选择通道', '主体与业务', '核验与补充', '确认送审']
const statusLabel = computed(() => CIRCLE_STATUSES[mine.value?.status || 'none'] || '待核对')
const trackName = computed(() => CIRCLE_TRACKS.find(x => x.id === form.value.track)?.name || '')
const activeTier = computed(() => { const wanted = selectedTier.value || (accountState.value === 'ready' && mine.value?.badge?.tier) || 'diamond'; return policy.value.levels.some(x => x.id === wanted) ? wanted : policy.value.levels[0]?.id })
const tabIndicatorStyle = computed(() => ({ transform: `translateX(${Math.max(0, tabs.findIndex(x => x.id === tab.value)) * 100}%)` }))
const tierIndicatorStyle = computed(() => ({ width: `calc((100% - 10px) / ${policy.value.levels.length})`, transform: `translateX(${Math.max(0, policy.value.levels.findIndex(x => x.id === activeTier.value)) * 100}%)` }))
const expiryText = computed(() => circleExpiryText(mine.value?.badge))
const faqs = [
  { title: '领取邀请，就能直接进入合作圈吗？', answer: '不会。邀请只领取赠送资格，入驻资料仍由平台审核；具体服务也要符合当前身份的认证范围。' },
  { title: '创始会员与钻石会员有什么区别？', answer: '创始会员是独立荣誉标识；钻石是有期限的会员礼遇。具体期限以您的账户实际返回为准，切换卡片不会改变等级。' },
  { title: '企业资料会被自动公开吗？', answer: '不会。内部审核与目录展示分别授权。社群只有审核通过并主动勾选展示授权后，才公开主体名称、城市及行业。' }
]
let mounted = false, sessionEpoch = 0, mineSequence = 0, refreshFlight = null
const sessionKey = () => user.isLoggedIn ? String(user.userId || user.userInfo?.id || user.token || 'signed-in') : 'guest'
const home = () => uni.switchTab({ url: '/pages/index/index' })
const goOpc = () => uni.navigateTo({ url: '/pages/community/index' })
const goAi = () => uni.navigateTo({ url: '/pages/agent-plans/index' })
const beginLogin = () => requirePageLogin(user)

async function fetchPolicy() {
  const epoch = sessionEpoch
  policyLoading.value = true
  try { const result = await circleApi.policy(); if (!isCirclePolicy(result)) throw new Error('等级说明格式异常'); if (epoch === sessionEpoch && mounted) { policy.value = result; policyError.value = '' } }
  catch { if (epoch === sessionEpoch && mounted) policyError.value = '等级说明暂未同步，基础说明仍可浏览；个人权益以账户核对结果为准。' }
  finally { if (epoch === sessionEpoch && mounted) policyLoading.value = false }
}
async function fetchAccount({ replaceForm = false } = {}) {
  const epoch = sessionEpoch, seq = ++mineSequence
  if (!user.isLoggedIn) { mine.value = null; accountState.value = 'guest'; return true }
  accountState.value = 'loading'; accountError.value = ''
  try {
    const result = await circleApi.mine()
    if (!isCircleAccount(result)) throw new Error('账户返回格式暂未确认，请重试读取。')
    if (epoch !== sessionEpoch || seq !== mineSequence || !mounted) return false
    mine.value = result; accountState.value = 'ready'
    if (replaceForm) { form.value = circleFormFrom(result.application); applicationVersion.value = result.application?.version ?? null; formConflict.value = false }
    return true
  } catch (e) {
    if (epoch === sessionEpoch && seq === mineSequence && mounted) { mine.value = null; accountState.value = 'error'; accountError.value = e.message || '连接暂未完成，请重试。已有申请不会因此丢失。' }
    return false
  }
}
function refresh() {
  if (refreshFlight) return refreshFlight
  const flight = Promise.all([fetchPolicy(), fetchAccount({ replaceForm: !editing.value })])
  refreshFlight = flight
  flight.finally(() => { if (refreshFlight === flight) refreshFlight = null })
  return flight
}
function clearPrivateState() {
  mine.value = null; partners.value = null; form.value = emptyCircleForm(); applicationVersion.value = null
  invite.value = ''; selectedService.value = null; needs.value = ''; selectedTier.value = ''; editing.value = false; step.value = 0
  fieldIssue.value = null; formConflict.value = false; error.value = ''; notice.value = ''; serviceError.value = ''; accountError.value = ''; busy.value = false; operation.value = ''
}
watch(sessionKey, () => { sessionEpoch++; mineSequence++; refreshFlight = null; clearPrivateState(); accountState.value = user.isLoggedIn ? 'loading' : 'guest'; if (mounted) refresh() }, { flush: 'sync' })
watch(() => props.initialTab, value => { if (tabs.some(x => x.id === value)) tab.value = value })
function clearIssue(field) { if (fieldIssue.value?.field === field) fieldIssue.value = null }
function showIssue(issue) {
  fieldIssue.value = issue; step.value = issue.step
  nextTick(() => { if (typeof uni.pageScrollTo === 'function') uni.pageScrollTo({ selector: '#circle-field-' + issue.field, duration: 0 }) })
}
function selectTrack(track) { form.value.track = track; editing.value = true }
function next() { editing.value = true; error.value = '';  const issue = step.value < 2 ? circleStepIssue(form.value, step.value) : null; if (issue) return showIssue(issue); fieldIssue.value = null; step.value = Math.min(3, step.value + 1) }
function previous() { fieldIssue.value = null; step.value = Math.max(0, step.value - 1) }
function skipOptional() { fieldIssue.value = null; step.value = 3 }
function startEdit() {
  const epoch = sessionEpoch
  if (mine.value?.status === 'approved') uni.showModal({ title: '重新送审', content: '保存修改后会重新审核，审核期间暂不开放核心合作权限。', success: r => { if (epoch === sessionEpoch && mounted && r.confirm) { editing.value = true; step.value = 0 } } })
  else { editing.value = true; step.value = 0 }
}
function reloadServerForm() {
  const epoch = sessionEpoch
  uni.showModal({ title: '核对最新资料', content: '确认后以服务器最新资料替换当前未保存输入。取消会保留当前输入。', success: async r => { if (epoch === sessionEpoch && mounted && r.confirm) { const ok = await fetchAccount({ replaceForm: true }); if (ok) { error.value = ''; fieldIssue.value = null } } } })
}
async function run(name, work) {
  if (busy.value) return
  const epoch = sessionEpoch
  if (!await requirePageLogin(user) || epoch !== sessionEpoch) return
  busy.value = true; operation.value = name; error.value = ''; serviceError.value = ''; notice.value = ''
  const perform = work
  try { await perform(epoch) }
  catch (e) { if (epoch === sessionEpoch && mounted) { if (name === 'request') serviceError.value = e.message || '提交暂未完成，输入已保留。'; else error.value = e.message || '操作暂未完成，请重试。' } }
  finally { if (epoch === sessionEpoch && mounted) { busy.value = false; operation.value = '' } }
}
function save(submit) {
  if (submit) { const issue = circleSubmitIssue(form.value); if (issue) return showIssue(issue) }
  return run(submit ? 'submit' : 'save', async epoch => {
    let result
    try { result = await circleApi.save({ ...form.value, version: applicationVersion.value ?? undefined, submit }) }
    catch (e) { if (epoch === sessionEpoch && Number(e.statusCode || e.code) === 409) formConflict.value = true; throw e }
    if (epoch !== sessionEpoch || !mounted) return
    applicationVersion.value = result.application?.version ?? applicationVersion.value
    editing.value = !submit; fieldIssue.value = null
    notice.value = submit ? '申请已提交审核。您可以在入驻页查看处理进度。' : '草稿已保存，可以继续本页填写。'
    await fetchAccount({ replaceForm: false })
  })
}
const redeem = () => run('redeem', async epoch => {
  const result = await circleApi.redeem(invite.value.trim())
  if (epoch !== sessionEpoch || !mounted) return
  invite.value = ''; notice.value = result.idempotent ? '这份邀请此前已领取，不会重复占用名额。' : '内测邀请已领取，具体权益仍以审核结果与有效期为准。'
  await fetchAccount({ replaceForm: false })
})
const loadPartners = () => run('partners', async epoch => { const result = await circleApi.partners(); if (epoch === sessionEpoch && mounted) partners.value = result.list })
function tierKeydown(event) {
  const ids = policy.value.levels.map(x => x.id), index = ids.indexOf(activeTier.value)
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  event.preventDefault?.()
  selectedTier.value = event.key === 'Home' ? ids[0] : event.key === 'End' ? ids[ids.length - 1] : ids[(index + (event.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length]
}
function openService(service) { if (busy.value) return; selectedService.value = service; needs.value = ''; serviceError.value = '' }
function closeService() {
  const epoch = sessionEpoch
  if (busy.value) return
  if (needs.value.trim()) uni.showModal({ title: '保留这份需求吗？', content: '返回后可以继续修改；确认关闭将清空本次尚未提交的内容。', confirmText: '确认关闭', cancelText: '继续填写', success: r => { if (epoch === sessionEpoch && mounted && r.confirm) { selectedService.value = null; needs.value = ''; serviceError.value = '' } } })
  else selectedService.value = null
}
function requestService() {
  if (needs.value.trim().length < 10) { serviceError.value = '请至少用10个字说明合作目标，便于运营为您梳理需求。'; return }
  const service = selectedService.value, content = needs.value
  if (!service) return
  return run('request', async epoch => {
    await circleApi.request(service.id, { needs: content, consent: true })
    if (epoch !== sessionEpoch || !mounted) return
    selectedService.value = null; needs.value = ''; notice.value = '服务申请已提交，未扣费。运营确认范围与报价后再联系您。'
  })
}
onMounted(() => { mounted = true; refresh() })
onUnmounted(() => { mounted = false; sessionEpoch++; mineSequence++ })
defineExpose({ refresh })
</script>

<style scoped>
.circle-page{min-height:100vh;background:var(--page-bg);color:var(--ink);padding:22px 18px 64px;box-sizing:border-box;max-width:1120px;margin:auto}.circle-page button:after{border:0}.circle-page button{box-sizing:border-box}.circle-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:22px}.eyebrow,.section-kicker{display:block;font-size:11px;letter-spacing:1.8px;line-height:1.7;font-weight:600;color:var(--warning)}.page-title{font-size:16px;font-weight:600;display:block;margin-top:4px}.back-link{display:flex;align-items:center;gap:7px;background:transparent;padding:8px 0 8px 8px;margin:0;min-height:44px;line-height:1.5;font-size:13px;color:var(--brand);flex-shrink:0}.back-link .mm-chevron{font-size:10px}.circle-hero{padding:25px;border-radius:22px;background:radial-gradient(circle at 100% 0,var(--warning),transparent 60%),linear-gradient(125deg,var(--brand-deep),var(--brand));color:var(--surface)}.hero-kicker{display:flex;align-items:center;gap:10px;font-size:12px;color:var(--accent-soft);line-height:1.8}.tiny-seal{display:inline-flex;width:30px;height:30px;flex-shrink:0;border:1px solid var(--accent-light);border-radius:8px;align-items:center;justify-content:center}.hero-title{display:block;font-size:29px;line-height:1.5;margin:20px 0 14px;font-weight:600}.hero-soft{display:block;color:var(--accent-light)}.hero-copy{display:block;font-size:16px;line-height:1.9;color:var(--accent-soft)}.hero-badges{border-top:1px solid #D5BD8A44;padding-top:14px;margin-top:18px;font-size:14px;color:var(--accent-soft)}.compact-hero{padding:6px 2px 0}.compact-title{display:block;color:var(--brand);font-size:29px;line-height:1.5;font-weight:600;margin-top:10px;max-width:650px}.compact-hero .body-copy{margin-bottom:0;max-width:640px}.circle-tabs{position:sticky;top:8px;z-index:5;display:flex;gap:4px;padding:5px;border:1px solid var(--accent-soft);background:var(--surface-muted);border-radius:14px;margin:22px 0}.circle-tabs button{flex:1;background:transparent;color:var(--ink-soft);padding:4px 1px;min-width:0;min-height:44px;font-size:15px;line-height:36px;border-radius:10px;white-space:nowrap;margin:0}.circle-tabs button.active{background:#FFFFFF;color:var(--brand);font-weight:600}.white-card{border:1px solid var(--accent-soft);background:#FFFFFF;border-radius:20px;padding:22px;box-sizing:border-box;margin-bottom:18px}.section-title{display:block;font-size:22px;font-weight:600;line-height:1.5;margin:9px 0 12px;color:var(--brand)}.small-title{font-size:18px}.body-copy{display:block;font-size:16px;line-height:1.9;color:var(--ink-soft);margin:10px 0}.caption{display:block;font-size:13px;color:var(--ink-soft);line-height:1.8;margin-top:12px}.primary,.secondary{display:block;border-radius:11px;font-size:16px;line-height:1.6;min-height:46px;padding:12px 15px;margin:16px 0 0;white-space:normal;font-weight:600}.primary{background:var(--brand);color:var(--surface)}.secondary{background:var(--surface);color:var(--brand);border:1px solid var(--accent-light)}.text-button,.quiet-link{background:transparent;color:var(--brand);font-size:14px;line-height:1.6;min-height:44px;padding:10px 0;margin:0}.text-button{font-size:15px}.circle-page button[disabled]{opacity:.5;color:var(--ink-soft);background:var(--surface-muted)}.circle-tabs button[disabled]{opacity:.7}.notice,.sync-note,.circle-error,.field-feedback{font-size:14px;line-height:1.9;border-radius:13px;padding:14px 16px;margin:12px 0 18px;box-sizing:border-box}.notice{display:flex;align-items:flex-start;gap:10px;background:var(--paper-warm);color:var(--olive);border:1px solid var(--accent-soft)}.notice-mark{margin-top:8px;flex-shrink:0}.sync-note{display:flex;align-items:center;gap:10px;background:var(--surface);border:1px solid var(--accent-soft);color:var(--ink-soft)}.sync-note button{background:transparent;color:var(--brand);font-size:14px;min-height:44px;line-height:1.6;flex-shrink:0;padding:0}.circle-error,.field-feedback{background:var(--paper-rose);border:1px solid var(--brand-soft);color:var(--danger)}.circle-error text{display:block}.feedback-title{font-weight:600;font-size:16px;margin-bottom:4px}.field-feedback{display:block}.account-heading,.step-top{display:flex;align-items:center;justify-content:space-between;gap:10px}.privacy-chip{display:flex;align-items:center;gap:6px;color:var(--ink-subtle);font-size:12px;white-space:nowrap}.privacy-chip .mm-mark{font-size:10px}.account-card .section-title{margin-top:15px}.account-card :deep(.circle-badge){font-size:14px;padding:7px 10px}.account-card :deep(.circle-founder){font-size:12px;padding:7px 9px}.member-next{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:17px;border-top:1px solid var(--surface-muted);padding-top:8px;font-size:13px;color:var(--ink-soft)}.member-next .quiet-link{display:flex;align-items:center;gap:8px;font-size:13px}.invite-section{border-top:1px solid var(--surface-muted);margin-top:8px;padding-top:18px}.input-title{font-size:15px;font-weight:600;display:block;color:var(--brand)}.invite-box{display:flex;gap:9px;margin-top:11px;align-items:stretch}.invite-box input{flex:1;min-width:0;width:100%;height:48px;box-sizing:border-box;border:1px solid var(--accent-soft);border-radius:10px;padding:11px;font-size:16px;color:var(--ink);background:var(--surface)}.invite-box button{font-size:14px;background:var(--brand);color:var(--surface);min-height:48px;line-height:1.6;padding:12px 14px;border-radius:10px;margin:0;flex-shrink:0}.account-loading{padding:16px 0;font-size:14px;color:var(--ink-subtle);line-height:1.8}.loading-line{height:20px;background:var(--surface-muted);border-radius:7px;width:75%;margin-bottom:12px}.loading-line.short{width:48%;height:14px}.account-loading text{display:block;margin-top:16px}.membership-selection{margin-top:28px;margin-bottom:26px}.tier-switcher{display:flex;gap:7px;margin:17px 0 12px}.tier-switcher button{position:relative;flex:1;min-width:0;display:flex;align-items:center;justify-content:center;gap:7px;border:1px solid var(--accent-soft);background:#FFFFFF;color:var(--ink-soft);padding:10px 3px;border-radius:11px;min-height:48px;font-size:14px;line-height:1.6;margin:0}.tier-switcher image{height:23px;width:23px;flex-shrink:0}.tier-switcher button.selected{background:var(--paper-warm);color:var(--brand);border-color:var(--accent);font-weight:600}.tier-dot{position:absolute;width:5px;height:5px;border-radius:50%;right:7px;top:7px;background:var(--warning)}.tier-card{position:relative;overflow:hidden;isolation:isolate;box-sizing:border-box;padding:25px;border:1px solid var(--accent-light);border-radius:20px;min-height:300px;background:linear-gradient(125deg,var(--surface),var(--surface-muted));color:var(--brand);animation:card-reveal .18s ease-out}.tier-card.diamond{background:linear-gradient(125deg,var(--surface),var(--brand-soft))}.tier-card.black{color:var(--accent-soft);background:radial-gradient(circle at 100% 0,var(--brand),transparent 70%),var(--ink)}.tier-watermark{position:absolute;right:-10px;top:38px;font-size:185px;font-weight:400;line-height:1;color:currentColor;opacity:.045;z-index:-1;pointer-events:none}.tier-top{display:flex;align-items:center;gap:11px}.tier-top>image{width:48px;height:48px;flex-shrink:0}.tier-top>view{flex:1;min-width:0}.tier-name{display:block;font-size:24px;font-weight:600;line-height:1.4}.tier-description{display:block;font-size:13px;line-height:1.7;opacity:.8;margin-top:5px}.current-pill{font-size:11px;border:1px solid currentColor;border-radius:20px;padding:4px 8px;white-space:nowrap;align-self:flex-start}.tier-rule{height:1px;background:#A88A5844;margin:21px 0 17px}.tier-benefit{display:flex;align-items:flex-start;gap:9px;font-size:16px;line-height:1.9;margin:6px 0}.tier-benefit .mm-check{margin-top:9px;font-size:9px;flex-shrink:0}.tier-price{display:block;margin-top:20px;font-size:16px;font-weight:600}.selection-hint{font-size:12px;text-align:center;margin-top:12px}.member-tools .white-card{margin-bottom:15px}.member-tools .body-copy{font-size:16px}.member-tools .secondary{font-size:15px}.faq-row{border-top:1px solid var(--surface-muted)}.faq-row button{display:flex;align-items:center;justify-content:space-between;gap:15px;width:100%;min-height:52px;padding:15px 0;background:transparent;text-align:left;color:var(--brand);font-size:15px;line-height:1.8;margin:0}.faq-row .mm-chevron{font-size:10px;flex-shrink:0;transition:transform .15s}.faq-row .mm-chevron.expanded{transform:rotate(90deg)}.faq-row .body-copy{font-size:14px;margin:0 0 16px}.step-bars{display:flex;gap:6px;margin:15px 0 22px}.step-bars>view{height:3px;background:var(--surface-muted);flex:1;border-radius:4px}.step-bars .filled{background:var(--accent)}.step-top .quiet-link{font-size:13px;flex-shrink:0}.track-option{display:flex;align-items:center;justify-content:space-between;gap:10px;border:1px solid var(--accent-soft);border-radius:12px;background:#FFFFFF;text-align:left;padding:15px;line-height:1.5;margin:11px 0;white-space:normal}.track-option.selected{background:var(--paper-warm);border-color:var(--accent)}.track-name{display:block;font-size:16px;color:var(--brand);font-weight:600}.track-detail{display:block;font-size:13px;color:var(--ink-soft);line-height:1.8;margin-top:5px}.radio-dot{color:var(--accent);font-size:17px;flex-shrink:0}.application-card label{display:block;color:var(--ink-soft);font-size:15px;margin-top:17px}.application-card input,.application-card textarea,.service-dialog textarea{box-sizing:border-box;display:block;width:100%;margin-top:9px;border:1px solid var(--accent-soft);border-radius:10px;background:var(--surface);padding:12px;font-size:16px;color:var(--ink);min-height:46px}.application-card textarea{height:120px;line-height:1.8}.field-row{display:flex;gap:12px}.field-row label{flex:1;min-width:0}.consent-row{display:flex!important;align-items:flex-start;gap:7px;line-height:1.8}.step-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px}.step-actions .primary,.step-actions .secondary{flex:1;min-width:90px}.step-actions .text-button{align-self:flex-end;padding:12px 0}.draft-note{font-size:12px;border-top:1px solid var(--surface-muted);padding-top:14px;margin-top:18px}.review-note{display:block;font-size:15px;line-height:1.8;border-left:2px solid var(--accent);background:var(--paper-warm);padding:12px;white-space:pre-wrap}.preview-line{display:flex;justify-content:space-between;gap:15px;padding:13px 0;border-bottom:1px solid var(--surface-muted);font-size:15px;line-height:1.8}.preview-line text:last-child{text-align:right}.partner-line{border-top:1px solid var(--surface-muted);padding:15px 0}.partner-line:first-of-type{margin-top:15px}.service-grid{display:grid;grid-template-columns:1fr;gap:18px}.service-card{overflow:hidden;border:1px solid var(--accent-soft);border-radius:20px;background:#FFFFFF}.service-art{display:flex;justify-content:space-between;align-items:center;gap:10px;height:130px;padding:24px;box-sizing:border-box;background:linear-gradient(125deg,var(--paper-warm),var(--accent-soft));color:var(--warning)}.service-art.executive{background:linear-gradient(125deg,var(--surface),var(--brand-soft));color:var(--brand)}.service-art.institution{background:linear-gradient(125deg,var(--ink),var(--brand));color:var(--accent-soft)}.service-art text:first-child{font-size:48px;font-weight:400;opacity:.8}.service-art text:last-child{font-size:10px;letter-spacing:2px}.service-content{padding:22px}.service-name{display:block;font-size:21px;font-weight:600;color:var(--brand);line-height:1.5}.service-price{display:block;color:var(--brand);font-size:17px;font-weight:600;margin:18px 0}.service-footnote{display:flex;align-items:flex-start;gap:10px;font-size:13px;line-height:1.9;color:var(--ink-soft);margin:22px 4px}.service-footnote .mm-mark{margin-top:8px;flex-shrink:0}.circle-modal{position:fixed;inset:0;z-index:999;display:flex;justify-content:center;align-items:center;padding:20px;background:#16191B99;box-sizing:border-box}.service-dialog{width:100%;max-width:500px;max-height:85vh;overflow:auto;margin:0}.service-dialog textarea{height:145px;line-height:1.8}.service-dialog .field-feedback{font-size:14px;margin-top:12px}.circle-footer{display:block;text-align:center;font-size:11px;color:var(--ink-subtle);line-height:1.9;margin-top:27px;letter-spacing:1px}.circle-page button:focus-visible{outline:2px solid var(--warning);outline-offset:3px}@keyframes card-reveal{from{opacity:.6;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}@media(min-width:800px){.circle-page{padding:34px 42px 70px}.compact-hero{padding-top:10px}.compact-title{font-size:38px}.circle-hero{padding:32px}.hero-title{font-size:36px}.account-card{padding:28px 30px}.account-card .invite-section{max-width:590px}.tier-card{padding:32px;min-height:310px}.tier-switcher button{padding:13px;font-size:16px}.tier-switcher image{width:28px;height:28px}.tier-top>image{width:58px;height:58px}.tier-name{font-size:29px}.tier-benefit{font-size:16px}.member-tools{display:grid;grid-template-columns:1fr 1fr;gap:18px}.member-tools .white-card{margin-bottom:18px}.service-grid{grid-template-columns:repeat(3,1fr)}.service-content{padding:23px}.track-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.track-option{margin:0}.application-card{padding:29px}.tier-watermark{font-size:240px;right:25px;top:20px}}@media(max-width:359px){.circle-page{padding-left:12px;padding-right:12px}.white-card{padding:18px}.compact-title{font-size:26px}.tier-switcher button{gap:3px;font-size:13px}.tier-top{gap:8px}.tier-top>image{width:39px;height:39px}.tier-name{font-size:22px}.current-pill{font-size:10px;padding:4px 6px}.tier-card{padding:20px}.circle-tabs button{font-size:14px}}@media(prefers-reduced-motion:reduce){.tier-card{animation:none}.faq-row .mm-chevron{transition:none}}

/* Warm foil motion: discrete state feedback, not an ambient animation loop. */
.compact-hero{position:relative;isolation:isolate}
.compact-hero::before{content:"";position:absolute;z-index:-1;pointer-events:none;right:0;top:0;width:180px;height:135px;border-radius:50%;background:radial-gradient(ellipse,#D5BD8A26,transparent 70%);animation:warm-arrival .8s cubic-bezier(.22,1,.36,1) backwards}
.circle-tabs,.tier-switcher{isolation:isolate;gap:0}
.tier-switcher{position:relative}
.circle-tab-indicator,.tier-indicator{position:absolute;z-index:0;pointer-events:none;left:5px;top:5px;bottom:5px;width:calc((100% - 10px) / 3);border-radius:10px;background:#FFF;box-shadow:0 2px 8px #5A25300B;transition:transform .34s cubic-bezier(.22,1,.36,1)}
.circle-tabs button,.tier-switcher button{position:relative;z-index:1}
.circle-tabs button.active{background:transparent}
.tier-switcher{padding:5px;border-radius:15px;background:var(--surface-muted);box-sizing:border-box}
.tier-switcher button{border:0;background:transparent;transition:color .16s ease}
.tier-switcher button.selected{border-color:transparent;background:transparent}
.tier-indicator{background:linear-gradient(125deg,#FFFFFF,var(--paper-warm));box-shadow:0 2px 8px #5A253012}
.tier-indicator.diamond{background:linear-gradient(125deg,#FFFFFF,var(--brand-soft))}
.tier-indicator.black{background:linear-gradient(125deg,var(--brand-deep),var(--brand))}
.tier-indicator.black~button.selected{color:var(--surface)}
#circle-panel-apply,#circle-panel-member,#circle-panel-services{animation:panel-arrival .32s cubic-bezier(.22,1,.36,1) backwards}
.account-card{position:relative;overflow:hidden;isolation:isolate;background:linear-gradient(145deg,#FFFFFF 65%,var(--surface))}
.account-card::after{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit;border-top:1px solid #D5BD8A66}
.tier-card{box-shadow:0 12px 30px #5A253009;animation:foil-card-arrival .72s cubic-bezier(.22,1,.36,1) backwards}
.tier-card.gold{background:radial-gradient(ellipse at 100% 0,#E9DEC999,transparent 65%),linear-gradient(135deg,var(--surface),var(--surface-muted))}
.tier-card.diamond{background:radial-gradient(ellipse at 100% 0,#EFE2DD66,transparent 65%),linear-gradient(135deg,var(--surface),var(--brand-soft))}
.tier-card.black{background:radial-gradient(ellipse at 100% 0,#5A253066,transparent 65%),linear-gradient(135deg,var(--ink),var(--brand-deep))}
.tier-sheen,.tier-foil{position:absolute;pointer-events:none}
.tier-sheen{z-index:2;left:-50%;top:-30%;height:160%;width:42%;opacity:0;background:linear-gradient(100deg,transparent,#FFFFFF42 40%,#FFFFFF80 52%,transparent 70%);transform:translateX(-160%) skewX(-18deg);animation:foil-sweep 1.05s .16s cubic-bezier(.25,.46,.45,.94) backwards}
.tier-card.black .tier-sheen{background:linear-gradient(100deg,transparent,#D5BD8A17 40%,#E9DEC938 52%,transparent 70%)}
.tier-foil{inset:8px;border:1px solid #A88A5828;border-radius:14px;z-index:-1}
.tier-card.black .tier-foil{border-color:#D5BD8A30}
.member-emblem{animation:emblem-settle .64s cubic-bezier(.22,1,.36,1) backwards}
.tier-rule{background:linear-gradient(90deg,#A88A5866,#D5BD8A22)}
.primary,.secondary,.invite-box button,.track-option,.quiet-link,.back-link{transition:transform .14s ease}
.primary:not([disabled]):active,.secondary:not([disabled]):active,.invite-box button:not([disabled]):active,.track-option:not([disabled]):active{transform:translateY(1px) scale(.985)}
.circle-tabs button:not([disabled]):active,.tier-switcher button:not([disabled]):active{transform:scale(.96)}
.application-card input,.application-card textarea,.invite-box input,.service-dialog textarea{transition:border-color .16s ease,box-shadow .16s ease}
.application-card input:focus,.application-card textarea:focus,.invite-box input:focus,.service-dialog textarea:focus{border-color:var(--accent);box-shadow:0 0 0 3px #D5BD8A20;outline:0}
.notice{animation:message-arrival .3s cubic-bezier(.22,1,.36,1) backwards}
.notice-mark{animation:emblem-settle .4s cubic-bezier(.22,1,.36,1) backwards}
.service-dialog{animation:dialog-arrival .28s cubic-bezier(.22,1,.36,1) backwards}
.faq-row>.body-copy{animation:message-arrival .22s ease-out backwards}
.loading-line{position:relative;overflow:hidden}
.loading-line::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,#FFFFFF90,transparent);transform:translateX(-100%);animation:loading-light 1.2s ease-in-out 3}
.loading-line.short::after{animation-delay:.12s}
@keyframes warm-arrival{from{opacity:0;transform:translateX(12px)}to{opacity:1;transform:translateX(0)}}
@keyframes panel-arrival{from{opacity:.65;transform:translateY(7px)}to{opacity:1;transform:translateY(0)}}
@keyframes foil-card-arrival{from{opacity:.4;transform:perspective(850px) translateY(18px) rotateY(-17deg) rotateX(5deg) scale(.96)}to{opacity:1;transform:none}}
@keyframes foil-sweep{0%{opacity:0;transform:translateX(-160%) skewX(-18deg)}20%{opacity:.6}80%{opacity:.35}100%{opacity:0;transform:translateX(480%) skewX(-18deg)}}
@keyframes emblem-settle{from{opacity:.6;transform:translateY(4px) rotate(-8deg) scale(.92)}to{opacity:1;transform:translateY(0) rotate(0) scale(1)}}
@keyframes message-arrival{from{opacity:.6;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
@keyframes dialog-arrival{from{opacity:.7;transform:translateY(14px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes loading-light{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
@media(hover:hover) and (pointer:fine){
 .service-card{transition:transform .2s cubic-bezier(.22,1,.36,1)}
 .service-card:hover{transform:translateY(-3px)}
 .primary:not([disabled]):hover,.secondary:not([disabled]):hover{transform:translateY(-1px)}
 .primary:not([disabled]):active,.secondary:not([disabled]):active{transform:translateY(1px) scale(.985)}
}
@media(prefers-reduced-motion:reduce){
 /* #ifdef H5 */
 .circle-page,.circle-page *,.circle-page *::before,.circle-page *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}
 /* #endif */
 /* #ifdef MP-WEIXIN */
 .circle-page,.compact-hero,.circle-hero,.tier-card,.tier-sheen,.notice,.notice-mark,.service-dialog,.faq-row>.body-copy,.loading-line::after,.primary,.secondary,.track-option,.circle-tabs button,.tier-switcher button{animation:none!important;transition:none!important;scroll-behavior:auto!important}
 /* #endif */
 .tier-sheen{display:none}
 .compact-hero::before{opacity:1}
 .tier-watermark{opacity:.045}
 .primary:active,.secondary:active,.invite-box button:active,.track-option:active,.circle-tabs button:active,.tier-switcher button:active,.service-card:hover,.primary:hover,.secondary:hover{transform:none!important}
}
</style>
