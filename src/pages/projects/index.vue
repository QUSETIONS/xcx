<template>
  <view class="project-page">
    <view class="hero"><text class="eyebrow">PROJECT · COLLABORATION</text><text class="title">把合作项目讲清楚</text><text class="subtitle">先填核心信息，补充资料和公开范围由你决定。</text></view>
    <ProjectMatchmaking v-if="submittedProjects.length" :projects="submittedProjects" />
    <view class="progress"><view v-for="n in 4" :key="n" class="progress-segment" :class="{ active: n <= step }" /></view>
    <view class="step-line"><text>第 {{ step }} / 4 步</text><text>{{ statusText }}</text></view>

    <view v-if="step === 1" class="panel">
      <text class="panel-title">你的项目是什么？</text>
      <text class="hint">这些内容用于项目匹配。尚未选择公开前，仅自己可见。</text>
      <text class="label">项目名称 *</text><input v-model="form.title" class="field" maxlength="80" placeholder="例如：智慧制造渠道合作" />
      <text class="label">行业方向 *</text><input v-model="form.industry" class="field" maxlength="80" placeholder="例如：先进制造、AI 大健康" />
      <text class="label">交流城市 *</text><input v-model="form.city" class="field" maxlength="80" placeholder="例如：上海、全国" />
      <text class="label">项目简介 *</text><textarea v-model="form.summary" class="field textarea" maxlength="2000" placeholder="用几句话介绍项目、当前阶段和合作机会" />
      <button class="ai-button" :disabled="organizing || form.summary.trim().length < 15" @tap="organize">{{ organizing ? '正在梳理…' : 'AI 帮我梳理表达' }}</button>
      <view v-if="aiSuggestion" class="ai-card"><text class="hint">AI 建议仅供参考；确认后才会写入档案。</text><text class="suggestion">{{ aiSuggestion.summary || aiSuggestion.reply }}</text><button class="link-button" @tap="applySuggestion">采用建议</button></view>
    </view>

    <view v-if="step === 2" class="panel">
      <text class="panel-title">希望达成什么合作？</text>
      <text class="hint">可选多个方向，系统会解释推荐理由，不自动替你入群。</text>
      <view class="chips"><text v-for="item in goalOptions" :key="item.key" class="chip" :class="{ chosen: form.goals.includes(item.key) }" @tap="toggleGoal(item.key)">{{ item.label }}</text></view>
      <text class="label">需要什么资源 *</text><textarea v-model="form.needs" class="field textarea small" placeholder="例如：寻找长三角渠道合作伙伴" />
      <text class="label">能提供什么资源</text><textarea v-model="form.offers" class="field textarea small" placeholder="例如：具备产品研发和交付能力" />
      <text class="label">当前阶段</text><input v-model="form.stage" class="field" placeholder="例如：产品验证、规模化" />
      <text class="label">交易类型 · 选填</text>
      <view class="chips"><text v-for="item in dealTypeOptions" :key="item.key || 'none'" class="chip" :class="{ chosen: form.deal_type === item.key }" @tap="form.deal_type = item.key">{{ item.label }}</text></view>
      <text class="label">{{ form.deal_type === 'acquire' ? '希望标的年营收' : '年营收区间' }} · 选填</text><picker :range="revenueLabels" :value="optionIndex(revenueOptions, form.revenue_band)" @change="form.revenue_band = revenueOptions[$event.detail.value].key"><view class="field picker">{{ revenueLabels[optionIndex(revenueOptions, form.revenue_band)] }}</view></picker>
      <text class="label">{{ form.deal_type === 'acquire' ? '希望标的净利润' : '净利润区间' }} · 选填</text><picker :range="profitLabels" :value="optionIndex(profitOptions, form.profit_band)" @change="form.profit_band = profitOptions[$event.detail.value].key"><view class="field picker">{{ profitLabels[optionIndex(profitOptions, form.profit_band)] }}</view></picker>
      <text class="hint">按区间自报，不需要精确数字，平台不做核验；公开后会员能看到这些区间，用于互相筛选和后续匹配。</text>
      <view class="switch-row"><view><text class="label">帮我推荐合适的社群</text><text class="hint">仅用行业、方向、城市及经核验的区间匹配</text></view><switch :checked="form.match_opt_in" color="#5A2530" @change="form.match_opt_in = $event.detail.value" /></view>
    </view>

    <view v-if="step === 3" class="panel">
      <text class="panel-title">补充资料 · 可跳过</text>
      <text class="hint">金额和企业信息属于私有资料，不会出现在公开咨询或社群推荐卡片。</text>
      <text class="label">企业 / 项目主体</text><input v-model="form.company_name" class="field" placeholder="不想公开可暂时不填" />
      <text class="label">预计初始入驻资金量</text><picker :range="rangeLabels" :value="rangeIndex(form.invested_range)" @change="form.invested_range = rangeKeys[$event.detail.value]"><view class="field picker">{{ rangeLabel(form.invested_range) }}</view></picker>
      <text class="hint">社群资金门槛以后台核验后的实际入驻区间为准，自填数字不会自动解锁。</text>
      <text class="label">拟融资金额</text><picker :range="rangeLabels" :value="rangeIndex(form.financing_range)" @change="form.financing_range = rangeKeys[$event.detail.value]"><view class="field picker">{{ rangeLabel(form.financing_range) }}</view></picker>
      <text class="label">资金 / 项目补充说明</text><textarea v-model="form.capital_note" class="field textarea small" placeholder="选填，只有自己与授权审核人员可见" />
    </view>

    <view v-if="step === 4" class="panel">
      <text class="panel-title">决定谁能看到什么</text>
      <text class="hint">默认完全私有。公开咨询需你主动选择并确认，提交后还要经过审核。</text>
      <view class="visibility" v-for="item in visibilityOptions" :key="item.key" :class="{ selected: form.visibility === item.key }" @tap="form.visibility = item.key"><text class="visibility-title">{{ item.label }}</text><text class="hint">{{ item.desc }}</text></view>
      <template v-if="form.visibility !== 'private'"><text class="label">谁能看到</text><view class="visibility" v-for="item in audienceOptions" :key="item.key" :class="{ selected: form.audience === item.key }" @tap="form.audience = item.key"><text class="visibility-title">{{ item.label }}</text><text class="hint">{{ item.desc }}</text></view><text class="label">希望获得的公开咨询</text><textarea v-model="form.consultation_question" class="field textarea small" placeholder="例如：怎样找到符合条件的渠道伙伴？" /><view v-if="requiresPublicConsent" class="switch-row"><text class="hint">我确认向{{ form.audience === 'public' ? '所有人' : '登录会员' }}公开项目标题、简介、行业、城市、合作方向、交易区间及上方问题{{ form.visibility === 'named' ? '，并展示企业名称' : '，不展示企业名称' }}。</text><switch :checked="publicConfirmed" color="#5A2530" @change="publicConfirmed = $event.detail.value" /></view><text v-else class="unchanged-note">公开内容未变化，更新私有资料不会重新送审。</text></template>
      <view class="preview"><text class="label">公开预览</text><text class="preview-copy">{{ form.visibility === 'private' ? '无公开内容' : `${form.title || '项目名称'} · ${form.industry || '行业'} · ${form.city || '城市'}${form.visibility === 'named' ? ` · ${form.company_name || '企业名称'}` : ''}${dealSummary(form) ? ` · ${dealSummary(form)}` : ''}（${form.audience === 'public' ? '所有人可见' : '仅登录会员可见'}）` }}</text></view>
    </view>

    <view class="actions"><button v-if="step > 1" class="secondary" @tap="step--">上一步</button><button v-if="step < 4" class="primary" @tap="next">下一步</button><button v-else class="primary" :disabled="busy" @tap="submit">{{ busy ? '提交中…' : '提交项目' }}</button></view>
    <view class="footer-actions"><text @tap="saveDraft(true)">{{ loadedSubmitted ? '撤回公开并存草稿' : '保存草稿' }}</text><text v-if="step === 3" @tap="step = 4">跳过这一步</text><text @tap="showMy = !showMy">{{ showMy ? '收起' : '我的项目' }}</text></view>
    <view v-if="showMy" class="my-list"><view v-for="item in myProjects" :key="item.id" class="my-item" @tap="loadProject(item)"><text>{{ item.title }}</text><text class="hint">{{ item.status === 'submitted' ? '已提交' : '草稿' }} · 继续编辑 ›</text></view><text v-if="!myProjects.length" class="hint">还没有保存过项目</text></view>
    <view v-if="matching" class="recommend"><text class="panel-title">正在寻找合适的交流社群</text><text class="hint">先核对行业、城市和入群条件，再梳理更合适的交流方向。</text><view class="match-track"><view class="match-motion" /></view></view>
    <view v-if="recommendations.length" class="recommend"><text class="panel-title">为你推荐的交流社群</text><text class="hint">{{ matchMethod }}；申请加入前仍需你确认。</text><view v-for="item in recommendations" :key="item.id" class="recommend-item"><text class="recommend-name">{{ item.name }} · {{ item.score }} 分</text><text class="hint">{{ item.reasons.join(' · ') }}</text><button class="link-button" @tap="join(item)">{{ item.requires_review ? '申请加入（需审核）' : '确认加入' }}</button></view></view>
  </view>
</template>
<script setup>
import { ref, reactive, watch, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { bridge } from '@/api/bridge'
import { ENV } from '@/utils/env'
import { hasStoredAccessToken } from '@/utils/session'
import { publicFingerprint, needsPublicConsent, confirmProjectWithdraw } from '@/utils/project-consent'
import { DEAL_TYPE_OPTIONS, REVENUE_OPTIONS, PROFIT_OPTIONS, AUDIENCE_OPTIONS, dealSummary, optionIndex } from '@/utils/project-deal-terms'
import ProjectMatchmaking from '@/components/ProjectMatchmaking.vue'
const step = ref(1), busy = ref(false), organizing = ref(false), showMy = ref(false), publicConfirmed = ref(false)
const projectId = ref(''), statusText = ref('尚未保存'), aiSuggestion = ref(null), recommendations = ref([]), myProjects = ref([]), matching = ref(false), matchMethod = ref('可解释规则匹配')
const goalOptions = [{ key: 'industry', label: '产业协作' }, { key: 'capital', label: '投资融资' }, { key: 'channel', label: '渠道客户' }, { key: 'technology', label: '技术产品' }, { key: 'talent', label: '人才团队' }, { key: 'supply', label: '供应链' }, { key: 'place', label: '城市落地' }]
const rangeKeys = ['withheld', 'lt_100w', '100_500w', '500_2000w', 'ge_2000w']
const rangeLabels = ['暂不披露', '100 万以下', '100–500 万', '500–2000 万', '2000 万以上']
const rangeIndex = (value) => Math.max(0, rangeKeys.indexOf(value))
const rangeLabel = (value) => rangeLabels[rangeIndex(value)]
const dealTypeOptions = DEAL_TYPE_OPTIONS, revenueOptions = REVENUE_OPTIONS, profitOptions = PROFIT_OPTIONS, audienceOptions = AUDIENCE_OPTIONS
const revenueLabels = REVENUE_OPTIONS.map((item) => item.label), profitLabels = PROFIT_OPTIONS.map((item) => item.label)
const visibilityOptions = [{ key: 'private', label: '仅自己可见', desc: '默认选项，不进入公开咨询列表' }, { key: 'anonymous', label: '匿名公开咨询', desc: '展示项目内容，不展示企业名称' }, { key: 'named', label: '实名公开咨询', desc: '展示项目内容及企业名称' }]
const form = reactive({ title: '', summary: '', industry: '', city: '', goals: [], needs: '', offers: '', stage: '', company_name: '', visibility: 'private', match_opt_in: false, consultation_question: '', expected_range: 'withheld', financing_range: 'withheld', invested_range: 'withheld', capital_note: '', audience: 'members', deal_type: '', revenue_band: '', profit_band: '' })
let timer = null, hydrated = false, submitting = false
const loadedSubmitted = ref(false)
const submittedProjects = computed(() => myProjects.value.filter((item) => item.status === 'submitted'))
const savedPublicFingerprint = ref('')
const requiresPublicConsent = computed(() => needsPublicConsent(form, savedPublicFingerprint.value))
const toast = (title) => uni.showToast({ title, icon: 'none' })
function toggleGoal(key) { form.goals = form.goals.includes(key) ? form.goals.filter((x) => x !== key) : [...form.goals, key] }
function fill(item) { hydrated = false; projectId.value = item.id; Object.keys(form).forEach((key) => { const value = key in item ? item[key] : item.private?.[key]; if (value !== undefined) form[key] = value }); savedPublicFingerprint.value = item.status === 'submitted' && item.consultation_review ? publicFingerprint(item) : ''; publicConfirmed.value = false; loadedSubmitted.value = item.status === 'submitted'; statusText.value = loadedSubmitted.value ? '已提交，可继续补充资料' : '草稿已恢复'; setTimeout(() => { hydrated = true }, 0) }
async function refreshMine() { try { myProjects.value = (await bridge.projects.my()).list || [] } catch { myProjects.value = [] } }
onLoad(async () => { if (!ENV.USE_MOCK && !hasStoredAccessToken()) { uni.showToast({ title: '请先登录再录入项目', icon: 'none' }); uni.navigateTo({ url: '/pages/user/login' }); return } await refreshMine(); const draft = myProjects.value.find((x) => x.status === 'draft'); if (draft) fill(draft); else hydrated = true })
watch(form, () => { if (!hydrated || submitting || loadedSubmitted.value || form.title.trim().length < 2) return; clearTimeout(timer); statusText.value = '待保存'; timer = setTimeout(() => saveDraft(false), 1000) }, { deep: true })
watch(() => publicFingerprint(form), () => { if (hydrated) publicConfirmed.value = false })
async function saveDraft(notify = false) { if (form.title.trim().length < 2) { if (notify) toast('先填写项目名称'); return } if (loadedSubmitted.value && notify && !(await confirmProjectWithdraw(uni))) return; clearTimeout(timer); try { const payload = { ...form, status: 'draft' }; const result = projectId.value ? await bridge.projects.update(projectId.value, payload) : await bridge.projects.create(payload); projectId.value = result.id; loadedSubmitted.value = false; savedPublicFingerprint.value = ''; statusText.value = '草稿已保存'; if (notify) toast('草稿已保存'); await refreshMine() } catch (error) { statusText.value = '保存失败'; if (notify) toast(error.message || '保存失败') } }
function next() { if (step.value === 1 && (!form.title.trim() || !form.industry.trim() || !form.city.trim() || form.summary.trim().length < 20)) return toast('请完善项目名称、行业、城市及至少 20 字简介'); if (step.value === 2 && (!form.goals.length || !(form.needs.trim() || form.offers.trim()))) return toast('请选择合作方向并填写需求或资源'); step.value++ }
async function organize() { organizing.value = true; try { aiSuggestion.value = await bridge.agent.organize({ text: form.summary }); } catch (error) { toast(error.message || '梳理失败') } finally { organizing.value = false } }
function applySuggestion() { if (aiSuggestion.value?.summary) form.summary = aiSuggestion.value.summary; if (aiSuggestion.value?.category && !form.industry) form.industry = aiSuggestion.value.category; if (aiSuggestion.value?.region && !form.city) form.city = aiSuggestion.value.region; aiSuggestion.value = null }
async function submit() { if (requiresPublicConsent.value && !publicConfirmed.value) return toast('请确认公开展示范围'); if (form.visibility === 'named' && !form.company_name.trim()) return toast('实名公开请填写企业名称'); busy.value = true; submitting = true; clearTimeout(timer); try { const payload = { ...form, status: 'submitted', public_confirmed: publicConfirmed.value }; const result = projectId.value ? await bridge.projects.update(projectId.value, payload) : await bridge.projects.create(payload); projectId.value = result.id; loadedSubmitted.value = true; savedPublicFingerprint.value = publicFingerprint(form); publicConfirmed.value = false; statusText.value = '已提交'; toast('项目提交成功'); await refreshMine(); if (form.match_opt_in) { matching.value = true; try { const response = await bridge.projects.recommendations(result.id); recommendations.value = response.list || []; matchMethod.value = response.method || '可解释规则匹配' } catch { recommendations.value = []; toast('项目已提交，社群匹配可稍后重试') } finally { matching.value = false } } } catch (error) { toast(error.message || '提交失败') } finally { busy.value = false; submitting = false } }
function loadProject(item) { clearTimeout(timer); fill(item); step.value = 1; showMy.value = false; recommendations.value = [] }
function join(item) { uni.showModal({ title: '确认申请社群', content: `${item.share_preview}\n${item.requires_review ? '入群需要管理员审核。' : '确认后加入社群。'}`, success: async ({ confirm }) => { if (!confirm) return; try { const result = await bridge.network.joinGroup(item.id, { project_id: projectId.value }); toast(result.pending ? '申请已提交，等待审核' : '已加入社群'); recommendations.value = recommendations.value.filter((x) => x.id !== item.id) } catch (error) { toast(error.message || '申请失败') } } }) }
</script>
<style scoped>
.project-page{min-height:100vh;background:var(--page-bg);padding:32rpx 32rpx 100rpx;color:var(--ink)}.hero{display:flex;flex-direction:column;gap:12rpx;padding:40rpx 8rpx 30rpx}.eyebrow{color:var(--brand);font-size:22rpx;letter-spacing:4rpx}.title{font-size:48rpx;font-weight:700;line-height:1.2}.subtitle,.hint{font-size:25rpx;color:var(--ink-subtle);line-height:1.55}.progress{display:flex;gap:8rpx}.progress-segment{height:9rpx;background:var(--surface-muted);border-radius:8rpx;flex:1}.progress-segment.active{background:var(--brand)}.step-line{display:flex;justify-content:space-between;color:var(--ink-subtle);font-size:24rpx;padding:20rpx 4rpx}.panel,.recommend,.my-list{background:#fff;border:1rpx solid var(--surface-muted);border-radius:8rpx;padding:34rpx 28rpx;box-shadow:0 8rpx 30rpx rgba(78,46,34,.04)}.panel-title{display:block;font-size:34rpx;font-weight:700;margin-bottom:12rpx}.label{display:block;font-weight:600;font-size:27rpx;margin:32rpx 0 12rpx}.field{box-sizing:border-box;width:100%;min-height:84rpx;padding:21rpx 22rpx;background:var(--surface);border:1rpx solid var(--surface-muted);border-radius:8rpx;font-size:28rpx;color:var(--ink)}.textarea{height:240rpx}.textarea.small{height:150rpx}.picker{display:flex;align-items:center}.chips{display:flex;flex-wrap:wrap;gap:14rpx;margin-top:28rpx}.chip{padding:16rpx 24rpx;border:1rpx solid var(--surface-muted);border-radius:8rpx;font-size:26rpx;background:var(--surface)}.chip.chosen,.visibility.selected{border-color:var(--brand);background:var(--paper-rose);color:var(--brand)}.switch-row{display:flex;align-items:center;justify-content:space-between;gap:24rpx;margin-top:32rpx;padding-top:24rpx;border-top:1rpx solid var(--surface-muted)}.switch-row .hint{display:block;max-width:530rpx}.visibility{display:flex;flex-direction:column;gap:8rpx;padding:24rpx;margin-top:18rpx;border:1rpx solid var(--surface-muted);border-radius:8rpx}.visibility-title{font-size:29rpx;font-weight:700}.preview,.ai-card{margin-top:30rpx;padding:24rpx;background:var(--paper-warm);border-radius:8rpx}.preview-copy,.suggestion{display:block;font-size:27rpx;line-height:1.6}.actions{display:flex;gap:14rpx;margin-top:28rpx}.actions button{margin:0;border-radius:8rpx;font-size:28rpx}.primary{background:var(--brand);color:white;flex:1}.secondary{background:white;color:var(--brand);border:1rpx solid var(--accent-light)}.footer-actions{display:flex;justify-content:space-around;padding:28rpx;color:var(--brand);font-size:25rpx}.my-list,.recommend{margin-top:24rpx}.my-item,.recommend-item{display:flex;flex-direction:column;gap:8rpx;padding:22rpx 0;border-bottom:1rpx solid var(--surface-muted)}.recommend-name{font-size:29rpx;font-weight:700}.ai-button,.link-button{margin-top:18rpx;background:var(--paper-rose);color:var(--brand);font-size:26rpx;border-radius:14rpx}
.match-track{height:12rpx;background:var(--surface-muted);border-radius:8rpx;overflow:hidden;margin-top:24rpx}.match-motion{height:100%;width:35%;background:var(--brand);border-radius:8rpx;animation:matching 1.3s ease-in-out infinite alternate}@keyframes matching{from{transform:translateX(0)}to{transform:translateX(185%)}}
.unchanged-note{display:block;margin-top:24rpx;font-size:25rpx;color:var(--brand);line-height:1.55}
</style>
