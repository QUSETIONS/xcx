<template>
  <scroll-view class="login-scroll" scroll-y>
    <view class="login-page" :class="{ 'registration-page': fixedParty }">
      <view class="brand-row">
        <view class="brand-mark"><text>MM</text></view>
        <view class="brand-copy">
          <text class="brand-name">MediaMatch</text>
        </view>
        <view class="real-badge"><text>正式账号</text></view>
      </view>

      <view v-if="!fixedParty" class="hero-copy">
        <text class="hero-eyebrow">从需求，到合作</text>
        <text class="hero-title">把事情说清楚，<br /><text class="hero-accent">找到愿意合作的人</text></text>
        <text class="hero-desc">先创建账号，业务资料可以进入平台后再补充。</text>
      </view>

      <view class="auth-card">
        <view v-if="!fixedParty" class="mode-tabs">
          <view class="mode-tab" :class="{ active: mode === 'login' || mode === 'reset' }" @tap="switchMode('login')">登录</view>
          <view class="mode-tab" :class="{ active: mode === 'register' }" @tap="switchMode('register')">注册新账号</view>
        </view>

        <view class="form-intro">
          <text class="form-title">{{ mode === 'login' ? '继续使用 MediaMatch' : mode === 'register' ? (fixedParty === 'capital' ? '甲方注册' : fixedParty === 'project' ? '乙方注册' : '请选择注册身份') : '重置登录密码' }}</text>
          <text class="form-subtitle">{{ mode === 'login' ? '登录后可以继续查看需求和对接进展' : mode === 'register' ? (fixedParty ? '先填写基本身份与机构类型，其他合作资料可稍后补充。' : '甲方、乙方使用各自独立的注册页面') : `用绑定的${resetChannel === 'email' ? '邮箱' : '手机号'}验证身份，再设置新密码` }}</text>
        </view>

        <view v-if="mode === 'register' && !fixedParty" class="party-choices">
          <button class="party-choice" @tap="chooseParty('capital')"><text class="party-title">甲方注册</text><text class="party-desc">有需求、要发布</text><text class="party-action">进入甲方注册页</text></button>
          <button class="party-choice" @tap="chooseParty('project')"><text class="party-title">乙方注册</text><text class="party-desc">提供服务、找项目</text><text class="party-action">进入乙方注册页</text></button>
        </view>

        <template v-if="mode !== 'register' || fixedParty">

        <view v-if="mode === 'register'" class="field">
          <text class="field-label">怎么称呼</text>
          <input v-model="form.nickname" class="field-input" type="text" maxlength="20" placeholder="请输入姓名或常用称呼" confirm-type="next" />
        </view>

        <view v-if="mode !== 'reset' || resetChannel === 'phone'" class="field">
          <text class="field-label">{{ accountByPassword ? '手机号或用户名' : '手机号' }}</text>
          <input v-model="form.phone" class="field-input" :type="accountByPassword ? 'text' : 'number'" :maxlength="accountByPassword ? 32 : 11" :placeholder="accountByPassword ? '请输入手机号或平台发放的用户名' : '请输入11位手机号'" confirm-type="next" />
        </view>
        <view v-if="mode === 'reset' && resetChannel === 'email'" class="field">
          <text class="field-label">邮箱地址</text>
          <input v-model="form.email" class="field-input" type="text" maxlength="160" placeholder="请输入已验证的邮箱" confirm-type="next" />
        </view>

        <button v-if="mode === 'login' && smsLoginEnabled" type="button" class="sms-method-toggle" style="display:inline-block;vertical-align:top;letter-spacing:normal" :disabled="submitting || codeSending" @tap="toggleSmsLogin">{{ loginMethod === 'sms' ? '使用密码登录' : '使用短信验证码登录' }}</button>
        <view v-if="mode === 'login' && loginMethod === 'sms'" class="field">
          <text class="field-label">短信验证码</text>
          <view class="verification-wrap">
            <input v-model="form.code" class="field-input verification-input" type="text" inputmode="numeric" maxlength="6" placeholder="请输入6位验证码" autocomplete="one-time-code" aria-label="6位短信验证码" confirm-type="go" @input="keepCodeDigits" @confirm="submit" />
            <button class="code-btn" :disabled="codeSending || codeCountdown > 0" @tap="requestLoginCode">{{ codeCountdown > 0 ? codeCountdown + 's 后重发' : codeSending ? '发送中…' : '获取验证码' }}</button>
          </view>
          <text class="sms-inline-hint" role="status" aria-live="polite" style="display:block;margin:8px 0 0;font-size:13px;color:#51433c;line-height:1.5">{{ smsHint || '仅支持已注册并验证的手机号。' }}</text>
        </view>
        <view v-if="mode !== 'reset' && !(mode === 'login' && loginMethod === 'sms')" class="field">
          <text class="field-label">登录密码</text>
          <view class="password-wrap">
            <input v-model="form.password" class="field-input password-input" type="text" :password="!passwordVisible" maxlength="72" placeholder="至少8位，包含字母和数字" confirm-type="next" />
            <text class="password-toggle" @tap="passwordVisible = !passwordVisible">{{ passwordVisible ? '隐藏' : '显示' }}</text>
          </view>
        </view>

        <template v-if="mode === 'reset'">
          <view class="reset-channels">
            <text class="reset-channel-label">验证方式</text>
            <view class="reset-channel" :class="{ active: resetChannel === 'phone' }" @tap="switchResetChannel('phone')">手机号</view>
            <view class="reset-channel" :class="{ active: resetChannel === 'email' }" @tap="switchResetChannel('email')">邮箱</view>
          </view>
          <view class="field">
            <text class="field-label">{{ resetChannel === 'email' ? '邮箱验证码' : '短信验证码' }}</text>
            <view class="verification-wrap">
              <input v-model="form.code" class="field-input verification-input" type="text" inputmode="numeric" maxlength="6" placeholder="请输入6位验证码" confirm-type="next" />
              <button class="code-btn" :disabled="codeSending || codeCountdown > 0" @tap="requestResetCode">
                <text>{{ codeCountdown > 0 ? codeCountdown + 's 后重发' : (codeSending ? '发送中…' : '获取验证码') }}</text>
              </button>
            </view>
            <text v-if="debugCode" class="debug-hint">本地联调验证码：{{ debugCode }}（仅开发环境显示）</text>
          </view>
          <view class="field">
            <text class="field-label">新登录密码</text>
            <view class="password-wrap">
              <input v-model="form.password" class="field-input password-input" type="text" :password="!passwordVisible" maxlength="72" placeholder="至少8位，包含字母和数字" confirm-type="next" />
              <text class="password-toggle" @tap="passwordVisible = !passwordVisible">{{ passwordVisible ? '隐藏' : '显示' }}</text>
            </view>
          </view>
          <view class="field">
            <text class="field-label">确认新密码</text>
            <input v-model="form.confirmPassword" class="field-input" type="text" :password="!passwordVisible" maxlength="72" placeholder="再输入一次新密码" confirm-type="done" />
          </view>
        </template>

        <template v-if="mode === 'register'">
          <view class="field">
            <text class="field-label">确认密码</text>
            <input v-model="form.confirmPassword" class="field-input" type="text" :password="!passwordVisible" maxlength="72" placeholder="再输入一次密码" confirm-type="next" />
          </view>

          <view class="field">
            <text class="field-label">对接公司 / 机构</text>
            <input v-model="form.company" class="field-input" type="text" maxlength="120" placeholder="请填写实际公司、机构或团队名称" confirm-type="next" />
          </view>
          <view class="field">
            <text class="field-label">你的职位</text>
            <input v-model="form.title" class="field-input" type="text" maxlength="80" placeholder="例如：市场负责人" confirm-type="next" />
          </view>
          <view class="field">
            <text class="field-label">所在城市 <text class="field-hint">选填</text></text>
            <input v-model="form.city" class="field-input" type="text" maxlength="40" placeholder="例如：上海" confirm-type="next" />
          </view>
          <view class="field">
            <text class="field-label">{{ fixedParty === 'capital' ? '甲方机构类型' : '乙方业务类型' }}</text>
            <view class="org-options">
              <view v-for="item in organizationOptions" :key="item.value" class="org-option" :class="{ active: selectedOrganization === item.value }" @tap="selectedOrganization = item.value">{{ item.label }}</view>
            </view>
            <input v-if="selectedOrganizationOption?.custom" v-model="form.organization_subtype" class="field-input organization-custom-input" type="text" maxlength="40" placeholder="请自行填写机构或业务类型" />
          </view>

          <view class="optional-registration" @tap="inviteExpanded = !inviteExpanded"><text>有邀请码？填写后领取邀请权益</text><text>{{ inviteExpanded ? '收起' : '展开' }}</text></view>
          <template v-if="inviteExpanded">
          <view class="field inviter-name-field">
            <view class="field-label-row"><text class="field-label">邀请人姓名</text><text class="field-hint">选填</text></view>
            <input v-model="inviterName" class="field-input" type="text" maxlength="40" placeholder="可以单独填写邀请人的姓名" />
            <text class="field-hint">姓名仅暂存在本页，不会提交；绑定邀请关系及领取权益请填写邀请码。</text>
          </view>
          <view class="field invite-field">
            <view class="field-label-row"><text class="field-label">邀请码</text><text class="field-hint">可选，受邀人可单独选择权益</text></view>
            <view class="verification-wrap">
              <input v-model="form.invite_code" class="field-input verification-input" type="text" maxlength="40" placeholder="有邀请码就填，没有可留空" @input="invalidateInvitePreview" @confirm="loadInvitePreview" />
              <button class="code-btn" :disabled="inviteLoading" @tap="loadInvitePreview"><text>{{ inviteLoading ? '验证中…' : '验证邀请码' }}</text></button>
            </view>
            <text v-if="inviteMessage" class="invite-status" :class="{ success: inviteValid }">{{ inviteMessage }}</text>
            <view v-if="rewardOptions.length" class="reward-options">
              <text v-if="inviterReward" class="reward-owner">邀请人已指定：{{ inviterReward.display || inviterReward.label }}</text>
              <text class="reward-title">请选择你要获得的权益（双方可以不同）</text>
              <view v-for="item in rewardOptions" :key="item.value" class="reward-option" :class="{ active: form.reward_type === item.value }" @tap="selectReward(item.value)">
                <view class="reward-option-copy"><text class="reward-option-name">{{ item.display || item.label }}</text><text class="reward-option-desc">{{ item.desc }}</text></view>
                <text class="reward-option-check" :class="form.reward_type === item.value ? 'mm-check' : 'mm-ring'"></text>
              </view>
            </view>
          </view>
          </template>
        </template>

        <view v-if="mode !== 'reset'" class="consent-row" @tap="toggleConsent">
          <view class="consent-box" :class="{ checked: consentChecked }"><text v-if="consentChecked" class="mm-check"></text></view>
          <text class="consent-copy">我已阅读并同意</text>
          <text class="consent-link" @tap.stop="goLegal('agreement')">用户协议</text>
          <text class="consent-copy">和</text>
          <text class="consent-link" @tap.stop="goLegal('privacy')">隐私政策</text>
        </view>

        <view v-if="mode === 'register'" class="field">
          <text class="field-label">短信验证码</text>
          <view class="verification-wrap">
            <input v-model="form.code" class="field-input verification-input" type="text" inputmode="numeric" maxlength="6" placeholder="请输入6位验证码" confirm-type="done" />
            <button class="code-btn" :disabled="codeSending || codeCountdown > 0" @tap="requestRegisterCode">
              <text>{{ codeCountdown > 0 ? codeCountdown + 's 后重发' : (codeSending ? '发送中…' : '获取验证码') }}</text>
            </button>
          </view>
          <text v-if="debugCode" class="debug-hint">本地联调验证码：{{ debugCode }}（仅开发环境显示）</text>
        </view>

        <text v-if="formError" class="form-error">{{ formError }}</text>
        <button class="primary-btn" :disabled="submitting" @tap="submit">
          <text>{{ submitting ? (mode === 'login' ? '登录中…' : mode === 'register' ? '注册中…' : '保存中…') : (mode === 'login' ? '登录' : mode === 'register' ? '注册账号' : '重置密码') }}</text>
        </button>
        </template>

        <view v-if="mode === 'login'" class="login-actions">
          <view class="mode-switch" @tap="switchMode('register')">
            <text>没有账号？</text>
            <text class="mode-switch-link">注册一个</text>
          </view>
          <text class="forgot-link" @tap="switchMode('reset')">忘记密码</text>
        </view>
        <view v-else class="mode-switch" @tap="switchMode('login')">
          <text>{{ mode === 'register' ? '已经有账号？' : '想起密码了？' }}</text>
          <text class="mode-switch-link">返回登录</text>
        </view>

        <!-- #ifdef MP-WEIXIN -->
        <view v-if="mode === 'login'" class="wechat-divider"><view /><text>或使用微信</text><view /></view>
        <button v-if="mode === 'login'" class="wechat-btn" :disabled="submitting" @tap="doWechatLogin">微信登录</button>
        <!-- #endif -->
      </view>

      <view v-if="!fixedParty" class="benefit-row">
        <view class="benefit-item"><text class="benefit-icon">⌁</text><text>需求整理</text></view>
        <view class="benefit-item"><text class="benefit-icon mm-mark"></text><text>按条件找团队</text></view>
        <view class="benefit-item"><text class="benefit-icon mm-chevron"></text><text>对接进展可追踪</text></view>
      </view>

      <view v-if="ENV.ALLOW_DEMO_LOGIN && !fixedParty" class="demo-panel">
        <view class="demo-heading"><text>开发演示入口</text><text>仅用于联调，不代表正式账号</text></view>
        <view class="demo-actions">
          <button :disabled="submitting" @tap="demoLogin('user')">普通账号</button>
          <button :disabled="submitting" @tap="demoLogin('provider')">团队账号</button>
          <button :disabled="submitting" @tap="demoLogin('admin')">运营账号</button>
        </view>
      </view>

      <view class="legal-links">
        <text @tap="goLegal('agreement')">用户协议</text><text> · </text><text @tap="goLegal('privacy')">隐私政策</text>
        <text class="legal-version">版本 {{ legalVersion }}</text>
      </view>
    </view>
  </scroll-view>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { bridge } from '@/api/bridge'
import { useUserStore } from '@/stores/user'
import { useNavTitle } from '@/hooks/useNavTitle'
import { ENV } from '@/utils/env'
import { legalBundle, refreshLegalBundle } from '@/utils/legal-bundle'
import { organizationOptionsForParty, organizationSelection } from '@/data/organization-options'
import { resumeAfterLogin } from '@/utils/auth-navigation'

const props = defineProps({ fixedParty: { type: String, default: '' }, inviteCode: { type: String, default: '' } })
if (!props.fixedParty) useNavTitle('titles.login')

const registrationRole = computed(() => props.fixedParty === 'capital' ? 'demand_owner' : 'service_provider')
const organizationOptions = computed(() => organizationOptionsForParty(props.fixedParty))
const selectedOrganization = ref('')
const selectedOrganizationOption = computed(() => organizationOptions.value.find((item) => item.value === selectedOrganization.value))
const inviteExpanded = ref(Boolean(props.inviteCode))

const userStore = useUserStore()
const mode = ref(props.fixedParty ? 'register' : 'login')
const resetChannel = ref('phone')
// 登录方式：password（手机号或平台用户名 + 密码）或 sms（手机号 + 短信验证码）。
const loginMethod = ref('password')
const smsLoginEnabled = ref(false)
if (!props.fixedParty && typeof bridge.user.smsLoginStatus === 'function') {
  void bridge.user.smsLoginStatus().then(status => { smsLoginEnabled.value = status?.enabled === true }).catch(() => {})
}
const submitting = ref(false)
const passwordVisible = ref(false)
const consentChecked = ref(false)
const inviterName = ref('')
const legalVersion = computed(() => legalBundle.value.version)
watch(legalVersion, () => {
  if (consentChecked.value) {
    consentChecked.value = false
    formError.value = '协议已更新，请阅读当前版本并重新勾选同意。'
  }
})
onMounted(() => { refreshLegalBundle().catch(() => { /* 离线时仍可阅读随包协议 */ }) })
const formError = ref('')
const smsHint = ref('')
const smsDeadlines = new Map()
const currentSmsPhone = () => String(form.value.phone || '').trim()
function syncSmsTimer() {
  const remaining = Math.ceil(((smsDeadlines.get(currentSmsPhone()) || 0) - Date.now()) / 1000)
  if (remaining > 0) {
    startCodeCountdown(remaining)
    smsHint.value = '如果此手机号支持短信登录，请查收验证码。'
  } else {
    stopCodeCountdown()
    smsHint.value = ''
  }
}
const codeSending = ref(false)
const codeCountdown = ref(0)
const debugCode = ref('')
const inviteLoading = ref(false)
const inviteValid = ref(false)
const inviteMessage = ref('')
const rewardOptions = ref([])
const inviterReward = ref(null)
let codeTimer = null
const form = ref({
  phone: '',
  email: '',
  password: '',
  confirmPassword: '',
  code: '',
  nickname: '',
  company: '',
  title: '',
  city: '',
  organization_type: '',
  organization_subtype: '',
  invite_code: '',
  reward_type: ''
})

watch(currentSmsPhone, () => {
  if (mode.value === 'login' && loginMethod.value === 'sms') {
    form.value.code = ''
    formError.value = ''
    syncSmsTimer()
  }
})
// 密码登录时手机号输入框同时接受平台发放的用户名。
const accountByPassword = computed(() => mode.value === 'login' && loginMethod.value !== 'sms')
const isPhoneAccount = (value) => /^1\d{10}$/.test(String(value || '').trim())
const consentPayload = computed(() => ({
  agreement_consent: consentChecked.value,
  privacy_consent: consentChecked.value,
  legal_version: legalVersion.value,
  agreement_version: legalVersion.value,
  privacy_version: legalVersion.value
}))

function switchMode(next) {
  if (props.fixedParty) return uni.redirectTo({ url: '/pages/user/login' })
  const previous = mode.value
  if (previous === 'login' && next !== 'login' && loginMethod.value === 'sms') {
    stopCodeCountdown()
    form.value.code = ''
    loginMethod.value = 'password'
    smsHint.value = ''
  }
  mode.value = next
  formError.value = ''
  passwordVisible.value = false
  debugCode.value = ''
  if (previous === 'reset' || next === 'reset') {
    form.value.email = ''
    form.value.code = ''
    form.value.password = ''
    form.value.confirmPassword = ''
  }
  if (previous === 'reset') form.value.phone = ''
  if (next !== 'reset') {
    stopCodeCountdown()
  }
}

function toggleSmsLogin() {
  if (submitting.value || codeSending.value) return
  loginMethod.value = loginMethod.value === 'sms' ? 'password' : 'sms'
  form.value.code = ''
  form.value.password = ''
  formError.value = ''
  passwordVisible.value = false
  if (loginMethod.value === 'sms') syncSmsTimer()
  else {
    smsHint.value = ''
    stopCodeCountdown()
  }
}

function keepCodeDigits(event) {
  const digits = String(event?.detail?.value ?? form.value.code ?? '').replace(/\D/g, '').slice(0, 6)
  if (digits !== form.value.code) form.value.code = digits
  return digits
}

function chooseParty(party) {
  const page = party === 'capital' ? 'register-a' : 'register-b'
  const code = String(form.value.invite_code || '').trim()
  uni.navigateTo({ url: `/pages/user/${page}${code ? '?invite_code=' + encodeURIComponent(code) : ''}` })
}

watch(() => props.inviteCode, (code) => {
  if (!code) return
  mode.value = 'register'
  inviteExpanded.value = true
  form.value.invite_code = code.trim().toUpperCase()
  void loadInvitePreview()
}, { immediate: true })

function invalidateInvitePreview() {
  inviteValid.value = false
  inviteMessage.value = ''
  rewardOptions.value = []
  inviterReward.value = null
  form.value.reward_type = ''
}

async function loadInvitePreview() {
  const code = String(form.value.invite_code || '').trim().toUpperCase()
  form.value.invite_code = code
  if (!code) {
    invalidateInvitePreview()
    return
  }
  inviteLoading.value = true
  inviteMessage.value = ''
  try {
    const preview = await bridge.intake.invitePreview(code)
    const options = Array.isArray(preview?.reward_options) ? preview.reward_options : []
    rewardOptions.value = options
    inviterReward.value = preview?.inviter_reward || options.find((item) => item.value === preview?.inviter_reward_type) || null
    if (!options.some((item) => item.value === form.value.reward_type)) form.value.reward_type = options[0]?.value || ''
    inviteValid.value = options.length > 0
    inviteMessage.value = inviteValid.value ? '邀请码有效；邀请人的权益已锁定，你可任选自己的权益' : '邀请码有效，但当前没有可选奖励'
  } catch (error) {
    invalidateInvitePreview()
    inviteMessage.value = error?.message || '邀请码无效或已失效'
  } finally {
    inviteLoading.value = false
  }
}

function selectReward(value) {
  if (!inviteValid.value) return
  form.value.reward_type = value
}

function switchResetChannel(next) {
  if (resetChannel.value === next) return
  resetChannel.value = next
  form.value.code = ''
  formError.value = ''
  debugCode.value = ''
  stopCodeCountdown()
}

function toggleConsent() {
  consentChecked.value = !consentChecked.value
  if (consentChecked.value && /协议/.test(formError.value)) formError.value = ''
}

function validate({ requireCode = true } = {}) {
  const data = form.value
  if (mode.value === 'reset') {
    if (resetChannel.value === 'phone' && !/^1\d{10}$/.test(String(data.phone).trim())) return '请输入有效的11位手机号'
    if (resetChannel.value === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(data.email).trim())) return '请输入有效的邮箱地址'
    if (!/^\d{6}$/.test(String(data.code).trim())) return `请输入6位${resetChannel.value === 'email' ? '邮箱' : '短信'}验证码`
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,72}$/.test(data.password)) return '新密码至少8位，且必须包含字母和数字'
    if (data.password !== data.confirmPassword) return '两次输入的新密码不一致'
    return ''
  }
  if (accountByPassword.value) {
    if (!isPhoneAccount(data.phone) && !/^[a-z][a-z0-9_-]{3,31}$/i.test(String(data.phone).trim())) return '请输入有效手机号或平台用户名'
  } else if (!isPhoneAccount(data.phone)) return '请输入有效的11位手机号'
  if (mode.value === 'login' && loginMethod.value === 'sms') {
    if (!consentChecked.value) return '请先阅读并同意用户协议和隐私政策'
    if (requireCode && !/^\d{6}$/.test(String(data.code).trim())) return '请输入6位短信验证码'
    return ''
  }
  if (!data.password) return '请输入登录密码'
  if (mode.value === 'register') {
    if (String(data.nickname).trim().length < 2) return '请填写至少2个字的姓名或称呼'
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,72}$/.test(data.password)) return '密码至少8位，且必须包含字母和数字'
    if (data.password !== data.confirmPassword) return '两次输入的密码不一致'
    if (String(data.company).trim().length < 2) return '请填写实际公司或机构名称'
    if (String(data.title).trim().length < 2) return '请填写你的职位'
    if (!selectedOrganization.value) return '请选择你的机构或业务类型'
    if (!organizationSelection(props.fixedParty, selectedOrganization.value, data.organization_subtype)) return '请填写2至40字的机构或业务类型'
    if (String(data.invite_code || '').trim() && (!inviteValid.value || !data.reward_type)) return '请先验证邀请码并选择一项邀请权益'
  }
  if (!consentChecked.value) return '请先阅读并同意用户协议和隐私政策'
  if (mode.value === 'register' && requireCode && !/^\d{6}$/.test(String(data.code).trim())) return '请输入6位短信验证码'
  return ''
}

async function submit() {
  if (submitting.value) return
  formError.value = validate()
  if (formError.value) return
  submitting.value = true
  try {
    const selection = mode.value === 'register' ? organizationSelection(props.fixedParty, selectedOrganization.value, form.value.organization_subtype) : null
    const payload = { ...form.value, phone: String(form.value.phone || '').trim(), code: String(form.value.code || '').trim(), ...consentPayload.value,
      ...(mode.value === 'register' ? { registration_party: props.fixedParty,
        organization_type: selection.organization_type,
        organization_subtype: selection.organization_subtype, workflow_role: registrationRole.value } : {}) }
    if (mode.value === 'register') {
      const registration = await userStore.register(payload)
      const hasReferralReward = String(payload.invite_code || '').trim() && registration?.referral_rewards?.length
      uni.showToast({ title: hasReferralReward ? '账号创建成功，权益已到账' : '账号创建成功', icon: 'success' })
    } else if (mode.value === 'reset') {
      await bridge.user.resetPassword({
        channel: resetChannel.value,
        ...(resetChannel.value === 'email'
          ? { email: String(payload.email).trim().toLowerCase() }
          : { phone: String(payload.phone).trim() }),
        code: String(payload.code).trim(),
        password: payload.password
      })
      stopCodeCountdown()
      form.value.password = ''
      form.value.confirmPassword = ''
      form.value.code = ''
      debugCode.value = ''
      switchMode('login')
      uni.showToast({ title: '密码已重置，请登录', icon: 'success' })
      return
    } else if (loginMethod.value === 'sms') {
      await userStore.loginWithSms({ phone: payload.phone, code: payload.code, ...consentPayload.value })
    } else {
      const account = isPhoneAccount(payload.phone)
        ? { phone: payload.phone }
        : { username: payload.phone.toLowerCase() }
      await userStore.loginWithPassword({ ...account, password: payload.password, ...consentPayload.value })
    }
    if (mode.value !== 'register') uni.showToast({ title: '登录成功', icon: 'success' })
    if (mode.value === 'register') uni.reLaunch({ url: '/pages/intake/index' })
    else resumeAfterLogin()
  } catch (error) {
    if (Number(error?.code) === 428) {
      consentChecked.value = false
      try {
        await refreshLegalBundle()
        formError.value = '协议已更新，请阅读当前版本并重新勾选同意。'
      } catch {
        formError.value = '当前协议暂时无法加载，请检查网络后刷新页面再试。'
      }
      return
    }
    formError.value = error?.message || (
      mode.value === 'register'
        ? '注册失败，请稍后重试'
        : mode.value === 'reset'
          ? '密码重置失败，请检查验证码'
          : loginMethod.value === 'sms' ? '登录失败，请检查手机号和验证码' : '登录失败，请检查账号密码'
    )
  } finally {
    submitting.value = false
  }
}

async function requestResetCode() {
  if (codeSending.value || codeCountdown.value > 0) return
  const phone = String(form.value.phone || '').trim()
  const email = String(form.value.email || '').trim().toLowerCase()
  if (resetChannel.value === 'phone' && !/^1\d{10}$/.test(phone)) {
    formError.value = '请先填写有效的11位手机号'
    return
  }
  if (resetChannel.value === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    formError.value = '请先填写有效的邮箱地址'
    return
  }
  codeSending.value = true
  formError.value = ''
  try {
    const result = await bridge.user.requestPasswordResetCode(
      resetChannel.value === 'email' ? { channel: 'email', email } : { channel: 'phone', phone }
    )
    debugCode.value = result?.debug_code || ''
    startCodeCountdown(Number(result?.retry_after) || 60)
    uni.showToast({ title: debugCode.value ? '验证码已生成' : '验证码已发送', icon: 'none' })
  } catch (error) {
    formError.value = error?.message || '验证码发送失败，请稍后重试'
  } finally {
    codeSending.value = false
  }
}

async function requestLoginCode() {
  if (!smsLoginEnabled.value || codeSending.value || codeCountdown.value > 0) return
  formError.value = validate({ requireCode: false })
  if (formError.value) return
  const phone = currentSmsPhone()
  codeSending.value = true
  smsHint.value = ''
  try {
    const result = await bridge.user.requestSmsLoginCode({ phone })
    const now = Date.now()
    for (const [key, end] of smsDeadlines) if (end <= now) smsDeadlines.delete(key)
    if (smsDeadlines.size >= 24) smsDeadlines.delete(smsDeadlines.keys().next().value)
    smsDeadlines.set(phone, now + Math.max(1, Math.min(300, Number(result?.retry_after) || 60)) * 1000)
    if (mode.value === 'login' && loginMethod.value === 'sms' && currentSmsPhone() === phone) syncSmsTimer()
  } catch (error) {
    if (mode.value === 'login' && loginMethod.value === 'sms' && currentSmsPhone() === phone) {
      formError.value = error?.message || '验证码发送失败，请稍后重试'
    }
  } finally {
    codeSending.value = false
  }
}

async function requestRegisterCode() {
  if (codeSending.value || codeCountdown.value > 0) return
  formError.value = validate({ requireCode: false })
  if (formError.value) return
  const phone = String(form.value.phone || '').trim()
  codeSending.value = true
  formError.value = ''
  try {
    const result = await bridge.user.requestRegisterCode({ phone })
    debugCode.value = result?.debug_code || ''
    startCodeCountdown(Number(result?.retry_after) || 60)
    uni.showToast({ title: debugCode.value ? '验证码已生成' : '验证码已发送', icon: 'none' })
  } catch (error) {
    formError.value = error?.message || '验证码发送失败，请稍后重试'
  } finally {
    codeSending.value = false
  }
}

function startCodeCountdown(seconds) {
  stopCodeCountdown()
  codeCountdown.value = Math.max(1, Math.floor(seconds))
  codeTimer = setInterval(() => {
    codeCountdown.value -= 1
    if (codeCountdown.value <= 0) stopCodeCountdown()
  }, 1000)
}

function stopCodeCountdown() {
  if (codeTimer) {
    clearInterval(codeTimer)
    codeTimer = null
  }
  codeCountdown.value = 0
}

onUnmounted(stopCodeCountdown)

async function demoLogin(role) {
  if (submitting.value) return
  submitting.value = true
  formError.value = ''
  try {
    await userStore.demoLogin(role)
    uni.switchTab({ url: '/pages/index/index' })
  } catch (error) {
    formError.value = error?.message || '演示账号登录失败'
  } finally {
    submitting.value = false
  }
}

function goLegal(type) {
  uni.navigateTo({ url: `/pages/legal/index?type=${type}` })
}

function doWechatLogin() {
  if (!consentChecked.value) {
    formError.value = '请先阅读并同意用户协议和隐私政策'
    return
  }
  if (submitting.value) return
  submitting.value = true
  const beginLogin = () => {
    uni.login({
      provider: 'weixin',
      success: async ({ code }) => {
        try {
          await userStore.loginWithWechat(code, {}, consentPayload.value)
          resumeAfterLogin()
        } catch (error) {
          formError.value = error?.message || '微信登录失败，请稍后重试'
        } finally {
          submitting.value = false
        }
      },
      fail: () => {
        submitting.value = false
        formError.value = '未完成微信授权'
      }
    })
  }
  if (typeof uni.requirePrivacyAuthorize !== 'function') beginLogin()
  else uni.requirePrivacyAuthorize({ success: beginLogin, fail: () => { submitting.value = false; formError.value = '请先完成微信隐私授权' } })
}
</script>

<style lang="scss" scoped>
.login-scroll { min-height: 100vh; background: var(--page-bg); }
.login-page { min-height: 100vh; padding: 44rpx 34rpx 56rpx; color: var(--ink); background: var(--paper-warm); }
.brand-row { display: flex; align-items: center; }
.brand-mark { display: flex; align-items: center; justify-content: center; width: 68rpx; height: 68rpx; border-radius: 8rpx; color: #FFF; background: var(--ink); box-shadow: none; }
.brand-mark text { font-size: 21rpx; font-weight: 500; letter-spacing: .08em; }
.brand-copy { display: flex; flex-direction: column; margin-left: 15rpx; }
.brand-name { font-family: 'Songti SC', 'Noto Serif CJK SC', 'STSong', Georgia, serif; font-size: 28rpx; font-weight: 500; letter-spacing: .12em; }
.brand-en { margin-top: 2rpx; color: var(--ink-muted); font-size: 17rpx; letter-spacing: .28em; }
.real-badge { margin-left: auto; padding: 9rpx 15rpx; border: 1rpx solid var(--surface-muted); border-radius: 8rpx; background: rgba(255,255,255,.72); }
.real-badge text { color: var(--brand); font-size: 19rpx; }
.hero-copy { margin: 74rpx 4rpx 36rpx; }
.hero-eyebrow { display: block; margin-bottom: 17rpx; color: var(--ink-muted); font-size: 19rpx; font-weight: 400; letter-spacing: .3em; }
.hero-title { display: block; color: var(--ink); font-family: 'Songti SC', 'Noto Serif CJK SC', 'STSong', Georgia, serif; font-size: 56rpx; font-weight: 500; line-height: 1.24; letter-spacing: .02em; }
.hero-accent { color: var(--brand); }
.hero-desc { display: block; max-width: 650rpx; margin-top: 20rpx; color: var(--ink-soft); font-size: 24rpx; line-height: 1.75; }
.auth-card { padding: 29rpx 26rpx 26rpx; border: 1rpx solid rgba(22, 25, 27, .12); border-radius: 8rpx; background: rgba(252, 251, 248, .94); box-shadow: none; }
.mode-tabs { display: flex; padding: 7rpx; border-radius: 6rpx; background: var(--paper-warm); }
.mode-tab { flex: 1; padding: 17rpx 0; border-radius: 6rpx; color: var(--ink-muted); font-size: 25rpx; text-align: center; transition: all .2s; }
.mode-tab.active { color: var(--ink); font-weight: 500; background: var(--surface); box-shadow: none; }
.form-intro { margin: 30rpx 3rpx 22rpx; }
.form-title, .form-subtitle { display: block; }
.form-title { color: var(--ink); font-family: 'Songti SC', 'Noto Serif CJK SC', 'STSong', Georgia, serif; font-size: 34rpx; font-weight: 500; letter-spacing: .04em; }
.form-subtitle { margin-top: 7rpx; color: var(--ink-muted); font-size: 21rpx; }
.field { margin-top: 18rpx; }
.field-label { display: block; margin: 0 4rpx 9rpx; color: var(--ink-soft); font-size: 21rpx; font-weight: 700; }
.field-input { width: 100%; height: 82rpx; box-sizing: border-box; padding: 0 22rpx; border: 1rpx solid var(--surface-muted); border-radius: 6rpx; color: var(--ink); background: var(--surface); font-size: 25rpx; }
.field-input:focus { border-color: var(--brand); background: var(--surface); }
.password-wrap { position: relative; }
.password-input { padding-right: 94rpx; }
.password-toggle { position: absolute; top: 0; right: 20rpx; display: flex; align-items: center; height: 82rpx; color: var(--brand); font-size: 20rpx; }
.verification-wrap { display: flex; align-items: center; gap: 12rpx; }
.verification-input { min-width: 0; flex: 1; }
.reset-channels { display: flex; align-items: center; gap: 12rpx; margin-top: 20rpx; }
.reset-channel-label { margin-right: 4rpx; color: var(--ink-muted); font-size: 20rpx; }
.reset-channel { padding: 9rpx 17rpx; border: 1rpx solid var(--surface-muted); border-radius: 8rpx; color: var(--ink-muted); background: var(--surface); font-size: 19rpx; }
.reset-channel.active { border-color: var(--brand); color: var(--brand); background: var(--paper-warm); font-weight: 700; }
.code-btn { width: 190rpx; height: 82rpx; flex: 0 0 190rpx; padding: 0; border-radius: 6rpx; color: var(--brand); background: var(--paper-warm); font-size: 20rpx; line-height: 82rpx; }
.code-btn[disabled] { color: var(--ink-muted); background: var(--paper-warm); }
.debug-hint { display: block; margin: 9rpx 4rpx 0; color: var(--warning); font-size: 18rpx; }
.profile-grid { display: flex; gap: 18rpx; }
.compact-field { flex: 1; min-width: 0; }
.compact-field .field-input { padding-left: 17rpx; padding-right: 17rpx; font-size: 22rpx; }
.identity-field { margin-top: 24rpx; }
.identity-options { display: flex; gap: 12rpx; }
.identity-option { display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 6rpx; padding: 15rpx 14rpx; border: 1rpx solid rgba(22, 25, 27, .12); border-radius: 4rpx; background: var(--surface); }
.identity-option.active { border-color: var(--brand); background: var(--paper-rose-deep); box-shadow: inset 0 0 0 1rpx rgba(90, 37, 48, .12); }
.identity-option-title { overflow: hidden; color: var(--ink); font-size: 20rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.identity-option-desc { overflow: hidden; color: var(--ink-soft); font-size: 16rpx; line-height: 1.35; text-overflow: ellipsis; white-space: nowrap; }
.consent-row { display: flex; align-items: center; flex-wrap: wrap; gap: 7rpx; margin: 23rpx 3rpx 17rpx; color: var(--ink-muted); font-size: 19rpx; line-height: 1.7; }
.consent-box { display: inline-flex; align-items: center; justify-content: center; width: 28rpx; height: 28rpx; margin-right: 2rpx; border: 2rpx solid var(--surface-muted); border-radius: 7rpx; color: #FFF; font-size: 20rpx; }
.consent-box.checked { border-color: var(--brand); background: var(--brand); }
.consent-link { color: var(--brand); }
.form-error { display: block; margin: 0 3rpx 15rpx; color: var(--danger); font-size: 20rpx; line-height: 1.5; }
.primary-btn, .wechat-btn { width: 100%; height: 84rpx; border-radius: 4rpx; font-size: 25rpx; font-weight: 500; letter-spacing: .24em; line-height: 84rpx; }
.primary-btn { color: #FFF; background: var(--ink); box-shadow: none; }
.primary-btn[disabled], .wechat-btn[disabled] { opacity: .55; box-shadow: none; }
.login-actions { display: flex; align-items: center; justify-content: space-between; margin-top: 22rpx; }
.mode-switch { display: flex; align-items: center; justify-content: center; margin-top: 22rpx; color: var(--ink-muted); font-size: 21rpx; }
.login-actions .mode-switch { margin-top: 0; }
.mode-switch-link { margin-left: 7rpx; color: var(--brand); font-weight: 700; }
.forgot-link { color: var(--brand); font-size: 21rpx; }
.wechat-divider { display: flex; align-items: center; gap: 16rpx; margin: 27rpx 0 17rpx; color: var(--ink-faint); font-size: 19rpx; }
.wechat-divider view { flex: 1; height: 1rpx; background: var(--surface-muted); }
.wechat-btn { color: var(--olive); background: var(--surface); }
.benefit-row { display: flex; justify-content: space-between; margin: 26rpx 9rpx 0; }
.benefit-item { display: flex; flex-direction: column; align-items: center; color: var(--ink-muted); font-size: 18rpx; }
.benefit-icon { display: flex; align-items: center; justify-content: center; width: 43rpx; height: 43rpx; margin-bottom: 6rpx; border: 1rpx solid var(--surface-muted); border-radius: 6rpx; color: var(--brand); background: var(--paper-warm); font-size: 28rpx; }
.demo-panel { margin-top: 31rpx; padding: 20rpx; border: 1rpx dashed var(--surface-muted); border-radius: 8rpx; background: rgba(255,255,255,.54); }
.demo-heading { display: flex; align-items: baseline; justify-content: space-between; }
.demo-heading text:first-child { color: var(--ink-soft); font-size: 21rpx; font-weight: 700; }
.demo-heading text:last-child { color: var(--ink-muted); font-size: 17rpx; }
.demo-actions { display: flex; gap: 12rpx; margin-top: 15rpx; }
.demo-actions button { flex: 1; padding: 13rpx 4rpx; border-radius: 6rpx; color: var(--brand); background: var(--paper-warm); font-size: 18rpx; }
.legal-links { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; margin-top: 30rpx; color: var(--ink-muted); font-size: 19rpx; }
.legal-links text { margin: 0 3rpx; }
.legal-links text:first-child, .legal-links text:nth-child(3) { color: var(--brand); }
.legal-version { width: 100%; margin-top: 8rpx !important; color: var(--ink-faint) !important; text-align: center; }

/* Quiet Intelligence：身份入口是一页简洁的品牌前言，而不是蓝紫色注册模板。 */
.login-scroll { background: var(--page-bg); }
.login-page {
  min-height: 100vh;
  padding: 34rpx 36rpx 52rpx;
  color: var(--ink);
  background: var(--page-bg);
}
.brand-row { padding-bottom: 24rpx; border-bottom: 1rpx solid rgba(22, 25, 27, .1); }
.brand-mark {
  width: 52rpx;
  height: 52rpx;
  border: 1rpx solid rgba(22, 25, 27, .14);
  border-radius: 3rpx;
  color: var(--brand);
  background: var(--paper-warm);
  box-shadow: none;
}
.brand-mark text { font-family: Georgia, serif; font-size: 16rpx; font-weight: 500; letter-spacing: .12em; }
.brand-copy { margin-left: 13rpx; }
.brand-name { color: var(--ink); font-family: 'Songti SC', 'STSong', serif; font-size: 25rpx; font-weight: 500; letter-spacing: .02em; }
.brand-en { margin-top: 3rpx; color: var(--ink-soft); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13rpx; letter-spacing: .15em; }
.real-badge { padding: 7rpx 0; border: 0; border-bottom: 1rpx solid rgba(90, 37, 48, .28); border-radius: 0; background: transparent; }
.real-badge text { color: var(--brand); font-size: 16rpx; }

.hero-copy { margin: 68rpx 0 42rpx; }
.hero-eyebrow { margin-bottom: 19rpx; color: var(--ink-soft); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14rpx; font-weight: 400; letter-spacing: .14em; }
.hero-title { max-width: 620rpx; color: var(--ink); font-family: 'Songti SC', 'Noto Serif CJK SC', 'STSong', serif; font-size: 55rpx; font-weight: 400; letter-spacing: -.055em; line-height: 1.12; }
.hero-accent { color: var(--brand); }
.hero-desc { max-width: 590rpx; margin-top: 23rpx; color: var(--ink-soft); font-size: 21rpx; line-height: 1.72; }

.auth-card { padding: 28rpx 0 8rpx; border: 0; border-top: 1rpx solid rgba(22, 25, 27, .14); border-bottom: 1rpx solid rgba(22, 25, 27, .1); border-radius: 0; background: transparent; box-shadow: none; }
.mode-tabs { padding: 0; border-bottom: 1rpx solid rgba(22, 25, 27, .1); border-radius: 0; background: transparent; }
.mode-tab { padding: 14rpx 0 16rpx; border-bottom: 2rpx solid transparent; border-radius: 0; color: var(--ink-soft); font-size: 20rpx; transition: color .18s ease, border-color .18s ease; }
.mode-tab.active { border-bottom-color: var(--brand); color: var(--ink); font-weight: 500; background: transparent; box-shadow: none; }
.form-intro { margin: 30rpx 0 24rpx; }
.form-title { color: var(--ink); font-family: 'Songti SC', 'STSong', serif; font-size: 31rpx; font-weight: 400; }
.form-subtitle { margin-top: 9rpx; color: var(--ink-soft); font-size: 19rpx; line-height: 1.55; }
.field { margin-top: 21rpx; }
.field-label { margin: 0 0 8rpx; color: var(--ink-soft); font-size: 18rpx; font-weight: 500; }
.field-input { height: 74rpx; padding: 0 16rpx; border-color: rgba(22, 25, 27, .12); border-radius: 4rpx; color: var(--ink); background: var(--surface); font-size: 22rpx; }
.field-input:focus { border-color: var(--ink-soft); background: var(--surface); }
.password-toggle { right: 15rpx; height: 74rpx; color: var(--brand); font-size: 18rpx; }
.reset-channels { gap: 0; border-bottom: 1rpx solid rgba(22, 25, 27, .08); }
.reset-channel-label { color: var(--ink-soft); }
.reset-channel { padding: 10rpx 15rpx; border: 0; border-bottom: 2rpx solid transparent; border-radius: 0; color: var(--ink-soft); background: transparent; }
.reset-channel.active { border-bottom-color: var(--brand); color: var(--brand); background: transparent; font-weight: 500; }
.code-btn { height: 74rpx; border: 1rpx solid rgba(90, 37, 48, .28); border-radius: 4rpx; color: var(--brand); background: transparent; font-size: 18rpx; line-height: 72rpx; }
.code-btn[disabled] { color: var(--ink-muted); background: var(--paper-warm); }
.debug-hint { color: var(--danger); }
.consent-row { margin-right: 0; margin-left: 0; color: var(--ink-soft); }
.consent-box { border-color: var(--surface-muted); border-radius: 3rpx; }
.consent-box.checked { border-color: var(--brand); background: var(--brand); }
.consent-link,
.mode-switch-link,
.forgot-link { color: var(--brand); }
.form-error { margin-right: 0; margin-left: 0; color: var(--danger); }
.primary-btn,
.wechat-btn { height: 76rpx; border-radius: 4rpx; font-size: 21rpx; font-weight: 500; line-height: 76rpx; }
.primary-btn { color: var(--surface); background: var(--ink); box-shadow: none; }
.wechat-btn { color: var(--olive); background: rgba(82, 97, 83, .08); }
.mode-switch,
.forgot-link { font-size: 19rpx; }
.wechat-divider { color: var(--ink-subtle); }
.wechat-divider view { background: rgba(22, 25, 27, .09); }

.benefit-row { margin: 34rpx 0 0; border-top: 1rpx solid rgba(22, 25, 27, .09); border-bottom: 1rpx solid rgba(22, 25, 27, .09); }
.benefit-item { flex: 1; align-items: flex-start; padding: 20rpx 12rpx 20rpx 0; color: var(--ink-soft); font-size: 16rpx; }
.benefit-item + .benefit-item { padding-left: 16rpx; border-left: 1rpx solid rgba(22, 25, 27, .08); }
.benefit-icon { width: auto; height: auto; margin-bottom: 9rpx; border: 0; border-radius: 0; color: var(--accent); background: transparent; font-family: Georgia, serif; font-size: 21rpx; }
.demo-panel { border-color: rgba(22, 25, 27, .14); border-radius: 4rpx; background: var(--surface); }
.demo-actions button { border-radius: 3rpx; color: var(--brand); background: var(--paper-warm); }
.legal-links { color: var(--ink-subtle); }
.legal-links text:first-child,
.legal-links text:nth-child(3) { color: var(--brand); }
.legal-version { color: var(--ink-muted) !important; }

@media (max-width: 420px) {
  .login-page { padding-right: 28rpx; padding-left: 28rpx; }
  .hero-title { font-size: 49rpx; }
  .profile-grid { display: block; }
  .identity-options { display: block; }
  .identity-option + .identity-option { margin-top: 10rpx; }
  .benefit-item { font-size: 15rpx; }
}
/* Overflow guard: login actions and verification controls must not push the auth card wider. */
.login-scroll,
.login-page,
.brand-row,
.brand-copy,
.hero-copy,
.auth-card,
.mode-tabs,
.verification-wrap,
.reset-channels,
.profile-grid,
.login-actions,
.benefit-row,
.demo-panel,
.demo-actions { width: 100%; max-width: 100%; min-width: 0; box-sizing: border-box; }
.login-scroll,
.login-page { overflow-x: hidden; }
.brand-copy,
.hero-copy,
.auth-card,
.demo-panel { overflow-wrap: anywhere; word-break: break-word; }
.brand-copy { flex: 1 1 auto; overflow: hidden; }
.real-badge,
.code-btn,
.password-toggle,
.login-actions > text,
.benefit-icon { flex: 0 0 auto; white-space: nowrap; }
.hero-title,
.hero-desc,
.form-title,
.form-subtitle,
.field-label,
.form-error,
.debug-hint,
.benefit-item,
.demo-heading { max-width: 100%; overflow-wrap: anywhere; word-break: break-word; }
.mode-tabs > view,
.verification-input,
.compact-field { min-width: 0; }
.mode-tabs > view { flex: 1 1 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.verification-wrap,
.reset-channels,
.login-actions,
.benefit-row,
.demo-actions { flex-wrap: wrap; }
.verification-input { flex: 1 1 0; }
.code-btn { width: auto; flex-basis: auto; min-width: 138rpx; }
.benefit-item { flex: 1 1 0; min-width: 0; overflow: hidden; }
.demo-actions button { min-width: 0; box-sizing: border-box; white-space: nowrap; }

.field-label-row { display: flex; align-items: baseline; justify-content: space-between; gap: 12rpx; }
.field-hint { color: var(--ink-subtle); font-size: 16rpx; font-weight: 400; }
.org-options { display: flex; flex-wrap: wrap; gap: 12rpx; margin-top: 8rpx; }
.org-option { padding: 12rpx 24rpx; border: 1rpx solid var(--surface-muted); border-radius: 4rpx; background: var(--surface); color: var(--ink-soft); font-size: 24rpx; line-height: 1.5; }
.org-option.active { border-color: var(--brand); color: var(--brand); box-shadow: inset 0 0 0 1rpx var(--brand); }
.organization-custom-input { margin-top: 14rpx; }
.organization-hint { display: block; margin: 12rpx 4rpx 0; line-height: 1.5; }
.invite-status { display: block; margin-top: 8rpx; color: var(--danger); font-size: 17rpx; line-height: 1.45; }
.invite-status.success { color: var(--olive); }
.reward-options { margin-top: 15rpx; padding-top: 13rpx; border-top: 1rpx solid rgba(22, 25, 27, .09); }
.reward-owner { display: block; margin-bottom: 6rpx; color: var(--brand); font-size: 17rpx; font-weight: 700; }
.reward-title { display: block; margin-bottom: 8rpx; color: var(--ink-soft); font-size: 17rpx; }
.reward-option { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; padding: 12rpx 13rpx; border: 1rpx solid rgba(22, 25, 27, .1); background: var(--surface); }
.reward-option + .reward-option { margin-top: 8rpx; }
.reward-option.active { border-color: var(--brand); background: var(--paper-rose-deep); }
.reward-option-copy { flex: 1; min-width: 0; }
.reward-option-name, .reward-option-desc { display: block; overflow-wrap: anywhere; word-break: break-word; }
.reward-option-name { color: var(--ink); font-size: 19rpx; }
.reward-option-desc { margin-top: 4rpx; color: var(--ink-subtle); font-size: 16rpx; }
.reward-option-check { flex: 0 0 auto; color: var(--ink-subtle); font-family: Georgia, serif; font-size: 22rpx; }
.reward-option.active .reward-option-check { color: var(--brand); }

@media (max-width: 420px) {
  .login-page { padding-right: 24rpx; padding-left: 24rpx; }
  .auth-card { padding-right: 20rpx; padding-left: 20rpx; }
  .code-btn { min-width: 124rpx; }
  .benefit-item { padding-right: 8rpx; padding-left: 8rpx; }
}

/* H5 的切换按钮样式由 h5-overrides 提供；这里只补小程序端，避免组件样式晚于覆盖层加载而改变 H5 效果。 */
/* #ifdef MP-WEIXIN */
.sms-method-toggle { margin:0 0 12px; padding:8px 14px; min-height:40px; border:1px solid #c9b4a0; border-radius:8px; background:#faf3ee; color:#582631; font-size:14px; font-weight:600; line-height:1.4; }
.sms-method-toggle::after { border:0; }
/* #endif */
</style>

<style scoped>
.party-choices { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 24px 0; }
.party-choice { box-sizing: border-box; width: 100%; margin: 0; padding: 24px; text-align: left; border: 1px solid var(--surface-muted); border-radius: 4px; background: var(--surface); line-height: 1.5; }
.party-choice::after { border: 0; }
.party-choice:focus-visible { outline: 3px solid var(--brand); outline-offset: 3px; }
.party-title, .party-desc, .party-action { display: block; }
.party-title { color: var(--ink-soft); font-size: 24px; font-weight: 700; }
.party-desc { color: var(--ink-subtle); font-size: 15px; margin-top: 8px; }
.party-action { color: var(--brand); font-size: 14px; margin-top: 24px; }
.login-page { max-width: 760px; margin: 0 auto; }
.registration-page .auth-card { margin-top: 24px; border-top: 0; padding-top: 0; }
.registration-page .form-title { color: var(--ink-soft); font-family: inherit; font-size: 28px; font-weight: 700; }
.registration-page .form-subtitle { color: var(--ink-subtle); font-size: 14px; }
.registration-page .field-label { font-size: 14px; color: var(--ink-soft); }
.registration-page .field-input { min-height: 44px; font-size: 15px; }
.registration-page .code-btn { min-width: 104px; min-height: 44px; line-height: 44px; font-size: 13px; }
.registration-page .consent-row, .registration-page .legal-links, .registration-page .mode-switch { font-size: 13px; }
.registration-page .consent-row { min-height: 44px; }
.registration-page .primary-btn { min-height: 46px; background: var(--brand); color: #fff; font-size: 16px; line-height: 46px; }
.registration-page .optional-registration { display: flex; justify-content: space-between; align-items: center; gap: 12px; min-height: 48px; margin: 4px 0 18px; padding: 10px 12px; border: 1px solid var(--surface-muted); border-radius: 3px; color: var(--ink-soft); background: var(--surface); font-size: 14px; }
@media (max-width: 540px) { .party-choices { grid-template-columns: 1fr; } }
</style>
