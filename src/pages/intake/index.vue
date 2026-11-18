<template>
  <scroll-view class="page-scroll" scroll-y :scroll-into-view="scrollIntoView">
    <view v-if="loading" class="page-state"><view class="state-spinner" /><text>正在读取资料…</text></view>
    <view v-else class="page">
      <view id="wizard-top" />
      <view class="hero">
        <text class="eyebrow">MediaMatch · 合作资料</text>
        <text class="title">先认识你，<br />再谈合作</text>
        <text class="desc">只用几步说明身份和方向。金额、材料和联系方式由你决定是否补充，资料不会自动公开。</text>
        <view v-if="wizardStep !== 'summary'" class="wizard-progress"><text>{{ wizardProgress }}</text><view class="wizard-progress-track"><view :style="{ width: wizardProgressWidth }" /></view><text class="wizard-later" @tap="enterPlatform">稍后填写，进入平台</text></view>
        <view v-if="isSkippableStep" class="wizard-top-skip" @tap="skipWizardStep">跳过这页</view>
      </view>

      <view v-if="profile?.status && wizardStep === 'summary'" class="status-banner" :class="`status-${profile.status}`">
        <view class="status-main"><view><text class="status-kicker">资料状态</text><text class="status-title">{{ statusLabel(profile.status) }}</text></view><text class="status-next">下一步</text></view>
        <text class="status-copy">{{ statusCopy(profile.status) }}</text>
        <text v-if="profile.review_note" class="status-note">审核说明：{{ profile.review_note }}</text>
        <view class="status-actions">
          <view class="status-action status-action-primary" @tap="enterPlatform">{{ platformEntryLabel }} <text class="mm-chevron"></text></view>
          <view class="status-action status-action-secondary" @tap="continueEditing">继续补充资料 <text class="mm-chevron"></text></view>
        </view>
      </view>

      <view v-if="wizardStep === 'role'" class="section-block wizard-screen">
          <view class="section-heading"><text class="section-index">01</text><view><text class="section-title">选择适合你的资料类型</text><text class="section-desc">甲方发布需求，乙方提供服务。这里的档案类别只描述机构，不会改变你的甲乙方身份。</text></view></view>
        <view class="role-grid">
          <view v-for="item in roleOptions" :key="item.value" class="role-card" :class="{ active: form.role === item.value }" @tap="selectRole(item.value)">
            <view class="role-mark"><image class="role-icon" :src="item.value === 'project' ? '/static/icons/handshake.svg' : '/static/icons/package.svg'" mode="aspectFit" /></view>
            <text class="role-title">{{ item.label }}</text>
            <text class="role-desc">{{ item.desc }}</text>
            <text v-if="form.role === item.value" class="role-selected">已选择</text>
          </view>
        </view>
      </view>

      <template v-if="form.role">
        <view v-if="wizardStep === 'contact'" class="section-block wizard-screen">
          <view class="section-heading"><text class="section-index">02</text><view><text class="section-title">怎么称呼你和你的机构？</text><text class="section-desc">这三项用于对接与基本核对，不会自动对外展示。</text></view></view>
          <view class="form-card">
            <view class="field"><text class="field-label">对接企业 / 机构 <text class="required">*</text></text><input v-model="form.company_name" class="field-input" maxlength="120" placeholder="请输入企业或机构名称" /></view>
            <view class="field-row">
              <view class="field field-half"><text class="field-label">联系人姓名 <text class="required">*</text></text><input v-model="form.contact_name" class="field-input" maxlength="60" placeholder="怎么称呼" /></view>
              <view class="field field-half"><text class="field-label">职位 / 身份 <text class="required">*</text></text><input v-model="form.contact_title" class="field-input" maxlength="80" placeholder="例如：创始人、投资总监" /></view>
            </view>
          </view>
        </view>

        <view v-if="wizardStep === 'matching'" class="section-block wizard-screen">
          <view class="section-heading"><text class="section-index">03</text><view><text class="section-title">你更关注什么合作？</text><text class="section-desc">这一页可跳过；兴趣可以多选，仅用于推荐；登录主体仍为一家企业或机构，不增加认证权限。</text></view></view>
          <view class="form-card">
            <view class="field"><view class="field-label-row"><text class="field-label">所在城市</text><text class="field-hint">可选</text></view><input v-model="form.city" class="field-input" maxlength="40" placeholder="例如：上海" /></view>
            <view class="field"><view class="field-label-row"><text class="field-label">关注行业 · 可多选</text><text class="field-hint">已选 {{ form.industry_tags.length }} 项</text></view><view class="chip-wrap"><view v-for="item in industryOptions" :key="item.value" class="choice-chip" :class="['industry-choice-' + item.value, { active: form.industry_tags.includes(item.value) }]" role="checkbox" aria-role="checkbox" :aria-label="item.label" :aria-checked="form.industry_tags.includes(item.value)" @tap="selectIndustry(item.value)">{{ item.label }}</view></view></view>
            <view class="field"><view class="field-label-row"><text class="field-label">一句话说明合作方向</text><text class="field-hint">可选</text></view><input v-model="form.business_scope" class="field-input" maxlength="500" placeholder="例如：希望寻找产业渠道或合作项目" /></view>
            <view class="field"><view class="field-label-row"><text class="field-label">期待交流的城市</text><text class="field-hint">可选，可填写多个</text></view><view class="inline-add-row"><input v-model="targetCityDraft" class="field-input inline-input" maxlength="40" placeholder="输入城市后加入" @confirm="addTargetCity" /><view class="inline-add" @tap="addTargetCity">加入</view></view><view v-if="form.target_cities.length" class="tag-wrap"><view v-for="city in form.target_cities" :key="city" class="soft-tag" @tap="removeTargetCity(city)">{{ city }} ×</view></view></view>
            <view class="matching-preview"><text class="matching-preview-title">合作线索预览</text><text class="matching-preview-copy">{{ matchingPreview }}</text><text class="matching-preview-note">这些线索可供后续匹配参考；是否使用及展示由下一页授权决定。</text></view>
          </view>
        </view>

        <template v-if="isDetailStep">
          <view v-if="form.role === 'project' && wizardStep !== 'details-circle'" class="section-block wizard-screen">
            <view class="section-heading"><text class="section-index">{{ wizardStep === 'details-private' ? '06' : '05' }}</text><view><text class="section-title">{{ wizardStep === 'details-private' ? '融资与财务资料' : '企业与项目画像' }}</text><text class="section-desc">{{ wizardStep === 'details-private' ? '只有主动选择披露才会展开；所有字段都可留空。' : '企业性质与上市状态是两项不同标签，可分别选择。' }}</text></view></view>
            <view class="form-card">
              <template v-if="wizardStep === 'details-business'">
                <view class="field"><view class="field-label-row"><text class="field-label">企业性质</text><text class="field-hint">可选</text></view><view class="chip-wrap"><view v-for="item in enterpriseNatureOptions" :key="item.value" class="choice-chip" :class="{ active: form.enterprise_nature === item.value }" @tap="form.enterprise_nature = item.value">{{ item.label }}</view></view></view>
                <view class="field"><view class="field-label-row"><text class="field-label">上市状态</text><text class="field-hint">可选</text></view><view class="chip-wrap"><view v-for="item in listingStatusOptions" :key="item.value" class="choice-chip" :class="{ active: form.listing_status === item.value }" @tap="form.listing_status = item.value">{{ item.label }}</view></view></view>
                <view class="field"><view class="field-label-row"><text class="field-label">企业 / 项目阶段</text><text class="field-hint">可选</text></view><view class="chip-wrap"><view v-for="item in stageOptions" :key="item.value" class="choice-chip" :class="{ active: form.project_stage === item.value }" @tap="form.project_stage = item.value">{{ item.label }}</view></view></view>
                <view class="field"><view class="field-label-row"><text class="field-label">业务 / 项目介绍</text><text class="field-hint">可选</text></view><textarea v-model="form.business_intro" class="field-textarea" maxlength="3000" placeholder="介绍业务、合作目标和需要的资源；以后也能修改。" /></view>
                <view class="field target-field"><view class="field-label-row"><text class="field-label">想交流的企业</text><text class="field-hint">可填写多家并逐条备注</text></view><view v-for="(target, index) in form.target_companies" :key="target.id || index" class="target-card"><view class="target-top"><text class="target-index">企业 {{ index + 1 }}</text><text class="remove-link" @tap="removeTarget(index)">移除</text></view><input v-model="target.company_name" class="field-input" maxlength="120" placeholder="企业名称" /><view class="field-row target-row"><input v-model="target.industry" class="field-input field-half" maxlength="40" placeholder="行业" /><input v-model="target.intent" class="field-input field-half" maxlength="120" placeholder="想交流什么" /></view><textarea v-model="target.note" class="target-note" maxlength="300" placeholder="给这家企业的备注（可选）" /></view><view v-if="form.target_companies.length < 20" class="add-target" @tap="addTarget">＋ 添加一家企业</view></view>
              </template>
              <template v-else>
                <view class="private-choice" @tap="financialExpanded = !financialExpanded"><text>{{ financialExpanded ? '收起融资资料' : '我愿意补充融资 / 财务资料' }}</text><text>{{ financialExpanded ? '−' : '＋' }}</text></view>
                <text v-if="!financialExpanded" class="private-note">暂不融资或不愿披露，可以直接跳过。已填写内容会保留。</text>
                <template v-if="financialExpanded">
                  <view class="field"><view class="field-label-row"><text class="field-label">本轮融资金额</text><text class="field-hint">可选，仅后台使用</text></view><view class="chip-wrap"><view v-for="item in financingOptions" :key="item.value" class="choice-chip" :class="{ active: form.financing_amount_range === item.value }" @tap="form.financing_amount_range = item.value">{{ item.label }}</view></view></view>
                  <view class="field"><view class="field-label-row"><text class="field-label">年流水范围</text><text class="field-hint">可暂不披露</text></view><view class="chip-wrap"><view v-for="item in revenueOptions" :key="item.value" class="choice-chip" :class="{ active: form.annual_revenue_range === item.value }" @tap="form.annual_revenue_range = item.value">{{ item.label }}</view></view></view>
                  <view class="field"><text class="field-label">融资用途</text><textarea v-model="form.financing_purpose" class="field-textarea" maxlength="1000" placeholder="例如：研发、市场拓展或产能建设" /></view>
                  <view class="field"><text class="field-label">可接受条件</text><input v-model="form.acceptable_terms" class="field-input" maxlength="500" placeholder="利率、期限或股权条件（选填）" /></view>
                  <view class="field"><text class="field-label">期望到款时间</text><input v-model="form.expected_funding_time" class="field-input" maxlength="120" placeholder="例如：3 个月内（选填）" /></view>
                  <view class="field"><text class="field-label">财务材料</text><textarea v-model="form.financial_materials" class="field-textarea compact-textarea" maxlength="1000" placeholder="受控链接或材料名称；请勿填写密码" /></view>
                  <view class="field"><text class="field-label">商业计划书</text><textarea v-model="form.business_plan_materials" class="field-textarea compact-textarea" maxlength="1000" placeholder="以后准备好再填写，非入驻门槛" /></view>
                </template>
              </template>
            </view>
          </view>

          <view v-if="form.role === 'capital' && wizardStep !== 'details-circle'" class="section-block wizard-screen">
            <view class="section-heading"><text class="section-index">{{ wizardStep === 'details-private' ? '06' : '05' }}</text><view><text class="section-title">{{ wizardStep === 'details-private' ? '资金计划与材料' : '投资与合作方向' }}</text><text class="section-desc">{{ wizardStep === 'details-private' ? '金额不作为入驻门槛，只有主动展开才填写。' : '先说方向，不必先报机构管理规模。' }}</text></view></view>
            <view class="form-card">
              <template v-if="wizardStep === 'details-business'">
              <view class="field"><view class="field-label-row"><text class="field-label">机构类型</text><text class="field-hint">可选</text></view><view class="chip-wrap"><view v-for="item in institutionTypeOptions" :key="item.value" class="choice-chip" :class="{ active: form.institution_type === item.value }" @tap="form.institution_type = item.value">{{ item.label }}</view></view></view>
              <view class="field"><view class="field-label-row"><text class="field-label">偏好投资阶段</text><text class="field-hint">可多选</text></view><view class="chip-wrap"><view v-for="item in investmentStageOptions" :key="item.value" class="choice-chip" :class="{ active: form.investment_stages.includes(item.value) }" @tap="toggleArray('investment_stages', item.value)">{{ item.label }}</view></view></view>
              <view class="field"><view class="field-label-row"><text class="field-label">投资方向</text><text class="field-hint">可多选，可后补</text></view><view class="chip-wrap"><view v-for="item in directionOptions" :key="item.value" class="choice-chip" :class="{ active: form.investment_directions.includes(item.value) }" @tap="toggleArray('investment_directions', item.value)">{{ item.label }}</view></view></view>
              <view class="field"><text class="field-label">希望寻找的项目 / 标的</text><textarea v-model="form.cooperation_intent" class="field-textarea" maxlength="500" placeholder="例如：关注产业孵化、科技项目或并购整合" /></view>
              <view class="field"><text class="field-label">机构介绍</text><textarea v-model="form.business_intro" class="field-textarea" maxlength="3000" placeholder="可写投资理念、合作资源和擅长领域" /></view>
              </template>
              <template v-else>
              <view class="private-choice" @tap="financialExpanded = !financialExpanded"><text>{{ financialExpanded ? '收起资金资料' : '我愿意补充资金计划 / 机构规模' }}</text><text>{{ financialExpanded ? '−' : '＋' }}</text></view>
              <text v-if="!financialExpanded" class="private-note">不填写不影响使用平台。金额仅用于你授权的匹配范围。</text>
              <template v-if="financialExpanded">
              <view class="field"><text class="field-label">机构资金规模</text><view class="chip-wrap"><view v-for="item in capitalOptions" :key="item.value" class="choice-chip" :class="{ active: form.capital_size_range === item.value }" @tap="form.capital_size_range = item.value">{{ item.label }}</view></view></view>
              <view class="field"><text class="field-label">单笔投资区间</text><view class="chip-wrap"><view v-for="item in ticketOptions" :key="item.value" class="choice-chip" :class="{ active: form.investment_ticket_range === item.value }" @tap="form.investment_ticket_range = item.value">{{ item.label }}</view></view></view>
              <view class="field"><view class="field-label-row"><text class="field-label">计划投入统计口径</text><text class="field-hint">可选</text></view><view class="chip-wrap"><view v-for="item in planPeriodOptions" :key="item.value" class="choice-chip" :class="{ active: form.investment_plan_period === item.value }" @tap="form.investment_plan_period = item.value">{{ item.label }}</view></view></view>
              <view class="field"><text class="field-label">计划投入资金范围</text><view class="chip-wrap"><view v-for="item in planRangeOptions" :key="item.value" class="choice-chip" :class="{ active: form.investment_plan_range === item.value }" @tap="selectPlanRange(item.value)">{{ item.label }}</view></view></view>
              <view class="field"><view class="field-label-row"><text class="field-label">成本 / 利率偏好</text><text class="field-hint">可选</text></view><input v-model="form.cost_preference" class="field-input" maxlength="500" placeholder="例如：股权投资、可转债或目标收益要求" /></view>
              <view class="field"><view class="field-label-row"><text class="field-label">牌照与资质材料</text><text class="field-hint">可填材料名称或受控链接</text></view><textarea v-model="form.qualification_materials" class="field-textarea compact-textarea" maxlength="1000" placeholder="例如：基金备案、牌照或机构资质说明" /></view>
              <view class="field"><view class="field-label-row"><text class="field-label">机构介绍与历史案例</text><text class="field-hint">可选</text></view><textarea v-model="form.case_materials" class="field-textarea compact-textarea" maxlength="1000" placeholder="填写代表案例、已投项目或受控材料地址" /></view>
              </template>
              </template>
            </view>
          </view>

          <view v-if="wizardStep === 'details-circle'" class="section-block wizard-screen">
            <view class="section-heading"><text class="section-index">07</text><view><text class="section-title">圈层与核验补充</text><text class="section-desc">仅在你需要时补充，手机号与核验资料不会公开。</text></view></view>
            <view class="form-card">
              <view class="field"><text class="field-label">希望进入或交流的圈层</text><view class="chip-wrap"><view v-for="item in circleOptions" :key="item.value" class="choice-chip" :class="{ active: form.circle_ids.includes(item.value) }" @tap="toggleCircle(item.value)">{{ item.label }}</view></view></view>
              <template v-for="item in circleOptions" :key="`detail-${item.value}`"><view v-if="form.circle_ids.includes(item.value)" class="circle-detail"><view class="circle-detail-title"><text>{{ item.label }}</text><text class="field-hint">补充一项即可</text></view><view class="field-row"><input v-model="form.circle_details[item.value].city" class="field-input field-half" maxlength="40" placeholder="相关城市" /><input v-model="form.circle_details[item.value].count" class="field-input field-half" maxlength="40" placeholder="资源 / 成员数量" /></view><input v-model="form.circle_details[item.value].note" class="field-input" maxlength="300" placeholder="合作备注（可选）" /></view></template>
              <view class="field"><text class="field-label">联系电话</text><input v-model="form.contact_phone" class="field-input" type="number" maxlength="20" placeholder="选填；仅后台可见" /></view>
              <view class="field"><text class="field-label">联系微信</text><input v-model="form.contact_wechat" class="field-input" maxlength="80" placeholder="选填；仅后台可见" /></view>
              <view class="field"><text class="field-label">注册地 / 经营地</text><input v-model="form.registered_location" class="field-input" maxlength="160" placeholder="选填；用于基础核验" /></view>
              <view class="field"><text class="field-label">统一社会信用代码 / 核验说明</text><input v-model="form.credential_no" class="field-input" maxlength="80" placeholder="选填；仅后台可见" /></view>
            </view>
          </view>
        </template>

        <view v-if="wizardStep === 'consent'" class="section-block wizard-screen">
          <view class="section-heading"><text class="section-index">04</text><view><text class="section-title">由你决定如何使用资料</text><text class="section-desc">核验、智能匹配和对外展示分开授权；默认不公开。</text></view></view>
          <view class="form-card">
            <view class="consent-row" @tap="form.background_consent = !form.background_consent"><view class="check-box" :class="{ checked: form.background_consent }"><text v-if="form.background_consent" class="mm-check"></text></view><view class="consent-copy"><text class="consent-title">我同意平台对本资料做基础背调 <text class="required">*</text></text><text class="consent-desc">仅核对基本身份、企业公开信息及提交内容的一致性，不等同于投资、融资或合作承诺。</text></view></view>
            <view class="consent-row" @tap="form.matching_opt_in = !form.matching_opt_in"><view class="check-box" :class="{ checked: form.matching_opt_in }"><text v-if="form.matching_opt_in" class="mm-check"></text></view><view class="consent-copy"><text class="consent-title">希望平台按已填写资料帮我匹配项目 / 合作方</text><text class="consent-desc">勾选后，运营会根据你提供的方向和城市联系你；不勾选也可以先提交并进入平台。</text></view></view>
            <view class="consent-row" @tap="toggleDisplayConsent"><view class="check-box" :class="{ checked: form.display_consent }"><text v-if="form.display_consent" class="mm-check"></text></view><view class="consent-copy"><text class="consent-title">我授权平台按下方范围展示我的资料摘要</text><text class="consent-desc">不勾选时，仅用于平台内部运营筛选，不对外展示。</text></view></view>
            <view v-if="form.display_consent" class="scope-list"><view v-for="item in scopeOptions" :key="item.value" class="scope-row" :class="{ active: form.display_scope === item.value }" @tap="form.display_scope = item.value"><text class="scope-radio mm-ring" :class="{ 'is-on': form.display_scope === item.value }"></text><view><text class="scope-title">{{ item.label }}</text><text class="scope-desc">{{ item.desc }}</text></view></view></view>
          </view>
        </view>

        <text v-if="validationMessage && wizardStep !== 'summary'" class="validation-message">{{ validationMessage }}</text>
        <text v-if="autoSaveState && wizardStep !== 'summary'" class="autosave-state" :class="`autosave-${autoSaveState}`">{{ autoSaveCopy }}</text>
        <view v-if="wizardStep !== 'summary'" id="intake-actions" class="wizard-actions">
          <view class="wizard-back" @tap="previousWizardStep">{{ wizardStep === 'role' ? '返回平台' : '上一步' }}</view>
          <view v-if="wizardStep !== 'consent' && wizardStep !== 'details-circle'" class="wizard-next" @tap="nextWizardStep">下一页</view>
          <view v-if="wizardStep === 'consent'" class="wizard-next" :class="{ disabled: saving || autoSaving }" @tap="submit">{{ saving ? '提交中…' : '提交资料' }}</view>
          <view v-if="wizardStep === 'details-circle'" class="wizard-next" :class="{ disabled: saving || autoSaving }" @tap="finishDetails">确认授权</view>
        </view>
        <view v-if="isDetailStep" class="wizard-secondary" @tap="saveDraft">{{ saving || autoSaving ? '保存中…' : '保存当前资料，稍后继续' }}</view>
        <text v-if="wizardStep === 'consent'" class="bottom-hint">提交只需三项身份信息和基础核验授权；更多资料可在「我的」中补充。</text>

        <view v-if="invite && wizardStep === 'summary'" class="invite-card">
          <view class="invite-head"><view><text class="invite-kicker">LINKER / INVITE</text><text class="invite-title">邀请朋友一起进入内测</text></view><text class="invite-code">{{ invite.code }}</text></view>
          <text class="invite-desc">把这个入口发给项目方、企业或资金机构。对方可自行选择身份并填写自己的资料。</text>
          <view v-if="invite.reward_options?.length" class="invite-reward-copy">先指定你自己要获得的权益；对方注册时再任选自己的权益，双方可以不同。注册成功即分别到账，不以资料审核通过为前提。</view>
          <view v-if="invite.reward_options?.length" class="invite-owner-reward">
            <view class="invite-owner-reward-title"><text>我收到的权益</text><text class="field-hint">仅影响之后的新注册</text></view>
            <view class="invite-owner-reward-options">
              <view v-for="item in invite.reward_options" :key="item.value" class="invite-owner-reward-option" :class="{ active: inviterRewardType === item.value, disabled: inviteRewardSaving }" @tap="setInviteReward(item.value)">
                <text>{{ item.display || item.label }}</text><text :class="inviterRewardType === item.value ? 'mm-check' : 'mm-ring'"></text>
              </view>
            </view>
            <text v-if="inviteRewardSaving" class="invite-reward-saving">保存中…</text>
          </view>
          <view class="invite-rules"><text class="invite-rules-title">邀请规则</text><text>· 每位新用户只能绑定一个邀请码，不能填写自己的邀请码。</text><text>· 你先指定邀请人权益；对方注册时任选受邀人权益，双方可以不同。</text><text>· 每次注册都会锁定当时的两份选择，之后改选不影响已发放奖励。</text><text>· 对方之后从普通入口填写资料，邀请关系也会自动保留。</text></view>
          <view v-if="invite.qr_url" class="invite-qr-row"><image class="invite-qr" :src="invite.qr_url" mode="aspectFit" @tap="previewInviteQr" /><view class="invite-qr-copy"><text class="invite-qr-title">扫码进入注册页</text><text>也可以复制邀请码手动填写</text></view></view>
           <view class="invite-actions"><view class="copy-button" @tap="copyInvite">复制邀请链接</view><view class="copy-code" @tap="copyInviteCode">复制邀请码</view></view>
        </view>
      </template>
    </view>
  </scroll-view>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { onLoad, onShareAppMessage } from '@dcloudio/uni-app'
import { bridge } from '@/api/bridge'
import { useNavTitle } from '@/hooks/useNavTitle'
import { useUserStore } from '@/stores/user'
import { toastError } from '@/utils/feedback'
import { normalizeIndustryInterests, toggleIndustryInterest, cloneIntake, emptyIntakeForm, frontValidate, initialIntakeRole, INTAKE_OPTIONS, pruneRoleSpecificFields, REFERRAL_REWARD_OPTIONS, ROLE_OPTIONS, shouldQueueDraftSave, shouldResetPublicIntakeSession, STATUS_LABELS } from '@/utils/intake'
import { clearPublicIntakeSession, hasStoredAccessToken } from '@/utils/session'

useNavTitle('titles.intake', '甲乙方档案')

const userStore = useUserStore()
const roleOptions = ROLE_OPTIONS
const industryOptions = INTAKE_OPTIONS.industries
const institutionTypeOptions = INTAKE_OPTIONS.institutionTypes
const enterpriseNatureOptions = INTAKE_OPTIONS.enterpriseNatures
const listingStatusOptions = INTAKE_OPTIONS.listingStatuses
const revenueOptions = INTAKE_OPTIONS.revenueRanges
const stageOptions = INTAKE_OPTIONS.projectStages
const financingOptions = INTAKE_OPTIONS.financingAmountRanges
const investmentStageOptions = INTAKE_OPTIONS.investmentStages
const capitalOptions = INTAKE_OPTIONS.capitalRanges.filter((item) => !item.legacy)
const ticketOptions = INTAKE_OPTIONS.ticketRanges.filter((item) => !item.legacy)
const planPeriodOptions = INTAKE_OPTIONS.investmentPlanPeriods
const planRangeOptions = INTAKE_OPTIONS.investmentPlanRanges.filter((item) => !item.legacy)
const directionOptions = INTAKE_OPTIONS.investmentDirections
const circleOptions = INTAKE_OPTIONS.circles
const scopeOptions = INTAKE_OPTIONS.displayScopes
const form = ref(emptyIntakeForm())
const profile = ref(null)
const invite = ref(null)
const loading = ref(true)
const saving = ref(false)
const autoSaving = ref(false)
const autoSaveState = ref('')
const inviteRewardSaving = ref(false)
const validationMessage = ref('')
const targetCityDraft = ref('')
const referralCode = ref('')
const wizardStep = ref('role')
const financialExpanded = ref(false)
const consentFromDetails = ref(false)
const scrollIntoView = ref('')
const hydrating = ref(true)
let autoSaveTimer = null
let lastSavedFingerprint = ''
const inviterRewardType = computed(() => invite.value?.inviter_reward_type || REFERRAL_REWARD_OPTIONS[0].value)
const platformEntryLabel = computed(() => usingPrivateSession() ? '进入平台首页' : '注册 / 登录后进入平台')
const quickSteps = ['role', 'contact', 'matching', 'consent']
const detailSteps = ['details-business', 'details-private', 'details-circle']
const isDetailStep = computed(() => detailSteps.includes(wizardStep.value))
const isSkippableStep = computed(() => wizardStep.value === 'matching' || isDetailStep.value)
const wizardProgress = computed(() => {
  const quickIndex = quickSteps.indexOf(wizardStep.value)
  if (quickIndex >= 0) return `基础档案 ${quickIndex + 1} / ${quickSteps.length}`
  return `自愿补充 ${detailSteps.indexOf(wizardStep.value) + 1} / ${detailSteps.length}`
})
const wizardProgressWidth = computed(() => {
  const steps = isDetailStep.value ? detailSteps : quickSteps
  return `${Math.round((steps.indexOf(wizardStep.value) + 1) / steps.length * 100)}%`
})
const autoSaveCopy = computed(() => ({
  pending: profile.value && profile.value.status !== 'draft' ? '内容有修改，保存后会重新进入草稿状态' : '内容有修改，等待自动保存',
  saving: '正在自动保存…',
  saved: '草稿已自动保存',
  failed: '自动保存失败，请点击“保存草稿”重试'
}[autoSaveState.value] || ''))
const matchingPreview = computed(() => {
  const industry = normalizeIndustryInterests(form.value).map(value => industryOptions.find(item => item.value === value)?.label).filter(Boolean).join('、')
  const cities = form.value.target_cities?.length ? form.value.target_cities.join('、') : form.value.city
  const parts = [industry && `行业：${industry}`, cities && `城市：${cities}`, form.value.business_scope && `方向：${String(form.value.business_scope).trim()}`].filter(Boolean)
  return parts.length ? parts.join(' · ') : '还没有填写线索；可以直接跳过，之后在「我的资料」补充。'
})

const statusLabel = (value) => STATUS_LABELS[value] || value || ''
const statusCopy = (value) => ({
  draft: '可以先提交基础身份信息，行业、城市和合作需求随时回来补充。',
  submitted: '资料已经收到，等待运营完成基础核对。',
  reviewing: '运营正在核对资料，请留意消息中心。',
  needs_more: '请按审核说明补充后重新提交。',
  approved: '资料已通过，后续按你授权的范围参与筛选。',
  rejected: '请查看审核说明，调整后可以重新提交。'
}[value] || '')

function ensureCircleDetails() {
  circleOptions.forEach((item) => {
    if (!form.value.circle_details[item.value]) form.value.circle_details[item.value] = { city: '', count: '', note: '' }
  })
}

function applyProfile(nextProfile, nextInvite) {
  hydrating.value = true
  profile.value = cloneIntake(nextProfile)
  invite.value = cloneIntake(nextInvite || nextProfile?.invite || null)
  syncAccountSnapshot(nextProfile)
  if (!nextProfile) {
    const info = userStore.userInfo || {}
    form.value = {
      ...emptyIntakeForm(),
      contact_name: info.nickname || '',
      contact_title: info.title || '',
      contact_phone: info.phone || '',
      company_name: info.company || '',
      city: info.city || '',
      role: initialIntakeRole(info)
    }
    ensureCircleDetails()
    if (loading.value) wizardStep.value = form.value.role ? 'contact' : 'role'
    finishHydration()
    return
  }
  form.value = { ...emptyIntakeForm(nextProfile.role || ''), ...cloneIntake(nextProfile), industry_tags: normalizeIndustryInterests(nextProfile) }
  ensureCircleDetails()
  if (loading.value) wizardStep.value = nextProfile.status === 'draft' ? 'contact' : 'summary'
  finishHydration()
}

function formFingerprint() { return JSON.stringify(pruneRoleSpecificFields(form.value)) }

function finishHydration() {
  lastSavedFingerprint = formFingerprint()
  nextTick(() => { hydrating.value = false })
}

function hasDraftContent() {
  return Boolean(form.value.role && (
    String(form.value.company_name || '').trim() || String(form.value.contact_name || '').trim() ||
    String(form.value.contact_title || '').trim() || String(form.value.business_intro || '').trim()
  ))
}

function clearAutoSaveTimer() {
  if (autoSaveTimer) clearTimeout(autoSaveTimer)
  autoSaveTimer = null
}

function applyAutoSaveResponse(result, fingerprint) {
  profile.value = cloneIntake(result?.profile || profile.value)
  invite.value = cloneIntake(result?.invite || result?.profile?.invite || invite.value)
  syncAccountSnapshot(result?.profile)
  lastSavedFingerprint = fingerprint
  validationMessage.value = ''
}

function syncAccountSnapshot(nextProfile) {
  if (!nextProfile || !userStore.userInfo || !usingPrivateSession()) return
  userStore.mergeProfileSnapshot({
    company: nextProfile.company_name || '',
    title: nextProfile.contact_title || '',
    city: nextProfile.city || ''
  })
}

function queueFollowupSave(sentFingerprint) {
  const currentFingerprint = formFingerprint()
  const status = profile.value?.status || ''
  if (!shouldQueueDraftSave({ sentFingerprint, currentFingerprint, lastSavedFingerprint, status })) {
    if (currentFingerprint !== lastSavedFingerprint && status && status !== 'draft') autoSaveState.value = 'pending'
    return
  }
  clearAutoSaveTimer()
  autoSaveState.value = 'pending'
  if (hasDraftContent()) autoSaveTimer = setTimeout(autoSaveDraft, 1200)
}

async function autoSaveDraft() {
  autoSaveTimer = null
  if (hydrating.value || loading.value || saving.value || autoSaving.value || !hasDraftContent()) return
  const fingerprint = formFingerprint()
  if (fingerprint === lastSavedFingerprint) return
  // 已提交或已进入审核的资料不会被后台自动降回草稿，用户可明确点击“保存草稿”再修改。
  if (profile.value && profile.value.status !== 'draft') { autoSaveState.value = 'pending'; return }
  autoSaving.value = true
  autoSaveState.value = 'saving'
  const sentFingerprint = fingerprint
  try {
    const result = usingPrivateSession() ? await bridge.intake.save(payload()) : await bridge.intake.publicSave(payload())
    applyAutoSaveResponse(result, fingerprint)
    autoSaveState.value = 'saved'
  } catch {
    autoSaveState.value = 'failed'
  } finally {
    autoSaving.value = false
    queueFollowupSave(sentFingerprint)
  }
}

function usingPrivateSession() {
  return Boolean(userStore.isLoggedIn || hasStoredAccessToken())
}

async function load() {
  loading.value = true
  try {
    const privateSession = usingPrivateSession()
    let result = privateSession ? await bridge.intake.mine() : await bridge.intake.publicMine()
    // 同一设备打开自己的邀请码时，不能把邀请人的公开会话误当成新填写人的资料。
    if (!privateSession && shouldResetPublicIntakeSession(referralCode.value, result?.profile, result?.invite)) {
      clearPublicIntakeSession()
      result = await bridge.intake.publicMine()
    }
    applyProfile(result?.profile, result?.invite)
    if (referralCode.value && !result?.profile) form.value.role = ''
  } catch (error) {
    toastError(error?.message || '内测资料加载失败')
  } finally {
    loading.value = false
  }
}

onLoad((query) => { referralCode.value = String(query?.inviteCode || query?.invite_code || '').trim().toUpperCase() })
onMounted(load)
onUnmounted(clearAutoSaveTimer)
onShareAppMessage(() => ({ title: '注册 MediaMatch，领取内测权益', path: invite.value?.register_path || invite.value?.path || '/pages/user/login' }))

watch(form, () => {
  if (hydrating.value || loading.value || saving.value || autoSaving.value) return
  const fingerprint = formFingerprint()
  if (fingerprint === lastSavedFingerprint) return
  clearAutoSaveTimer()
  if (!hasDraftContent()) { autoSaveState.value = ''; return }
  autoSaveState.value = 'pending'
  if (!profile.value || profile.value.status === 'draft') autoSaveTimer = setTimeout(autoSaveDraft, 1200)
}, { deep: true })

function selectRole(value) {
  if (form.value.role === value) return
  form.value = pruneRoleSpecificFields({ ...form.value, role: value })
  ensureCircleDetails()
  validationMessage.value = ''
}

function selectIndustry(value) { form.value = toggleIndustryInterest(form.value, value) }

function toggleArray(field, value) {
  const values = Array.isArray(form.value[field]) ? [...form.value[field]] : []
  const index = values.indexOf(value)
  if (index > -1) values.splice(index, 1)
  else values.push(value)
  form.value[field] = values
}

function toggleCircle(value) {
  toggleArray('circle_ids', value)
  ensureCircleDetails()
}

function toggleDisplayConsent() {
  form.value.display_consent = !form.value.display_consent
  if (!form.value.display_consent) form.value.display_scope = 'operations'
}

function showWizardStep(value) {
  validationMessage.value = ''
  wizardStep.value = value
  scrollIntoView.value = ''
  nextTick(() => { scrollIntoView.value = 'wizard-top' })
}

function nextWizardStep() {
  if (wizardStep.value === 'role' && !form.value.role) { validationMessage.value = '请先选择资料类型'; return }
  if (wizardStep.value === 'contact' && (!String(form.value.company_name || '').trim() || !String(form.value.contact_name || '').trim() || !String(form.value.contact_title || '').trim())) {
    validationMessage.value = '请填写企业 / 机构、姓名和职位'; return
  }
  const steps = isDetailStep.value ? detailSteps : quickSteps
  const next = steps[steps.indexOf(wizardStep.value) + 1]
  if (next === 'consent') consentFromDetails.value = false
  if (next) showWizardStep(next)
}

function previousWizardStep() {
  if (wizardStep.value === 'role') { enterPlatform(); return }
  if (wizardStep.value === 'consent' && consentFromDetails.value) { showWizardStep('details-circle'); return }
  const steps = isDetailStep.value ? detailSteps : quickSteps
  const previous = steps[steps.indexOf(wizardStep.value) - 1]
  showWizardStep(previous || 'summary')
}

async function skipWizardStep() {
  if (wizardStep.value === 'matching') { showWizardStep('consent'); return }
  if (wizardStep.value === 'details-circle') { await finishDetails(); return }
  nextWizardStep()
}

async function finishDetails() {
  if (formFingerprint() !== lastSavedFingerprint && !(await saveDraft())) return
  consentFromDetails.value = true
  showWizardStep('consent')
}

function enterPlatform() {
  if (usingPrivateSession()) {
    uni.switchTab({ url: '/pages/index/index' })
    return
  }
  uni.reLaunch({ url: '/pages/user/login' })
}

function continueEditing() {
  consentFromDetails.value = false
  showWizardStep('details-business')
}

function selectPlanRange(value) {
  form.value.investment_plan_range = value
  if (value && !form.value.investment_plan_period) form.value.investment_plan_period = 'year'
}

function addTarget() {
  if (form.value.target_companies.length >= 20) return
  form.value.target_companies.push({ company_name: '', industry: '', intent: '', note: '' })
}

function removeTarget(index) { form.value.target_companies.splice(index, 1) }

function addTargetCity() {
  const city = targetCityDraft.value.trim()
  if (!city || form.value.target_cities.includes(city)) return
  form.value.target_cities.push(city.slice(0, 40))
  targetCityDraft.value = ''
}

function removeTargetCity(city) { form.value.target_cities = form.value.target_cities.filter((item) => item !== city) }

function payload() {
  const value = cloneIntake(form.value)
  value.industry_tags = normalizeIndustryInterests(value)
  if (referralCode.value) value.invite_code = referralCode.value
  return value
}

function applyResponse(result) { applyProfile(result?.profile, result?.invite); validationMessage.value = '' }

async function setInviteReward(value) {
  if (inviteRewardSaving.value || !invite.value?.code || value === inviterRewardType.value) return
  inviteRewardSaving.value = true
  validationMessage.value = ''
  try {
    const result = await bridge.intake.setInviteReward(value)
    applyResponse(result)
    uni.showToast({ title: '邀请权益已保存', icon: 'success' })
  } catch (error) {
    validationMessage.value = error?.message || '邀请权益保存失败，请重试'
  } finally {
    inviteRewardSaving.value = false
  }
}

async function saveDraft() {
  if (saving.value || autoSaving.value) return false
  if (!form.value.role) { validationMessage.value = '请选择你的身份后再保存'; return false }
  clearAutoSaveTimer()
  saving.value = true
  const sentFingerprint = formFingerprint()
  let hasNewerLocalEdit = false
  try {
    const result = usingPrivateSession() ? await bridge.intake.save(payload()) : await bridge.intake.publicSave(payload())
    hasNewerLocalEdit = formFingerprint() !== sentFingerprint
    if (hasNewerLocalEdit) applyAutoSaveResponse(result, sentFingerprint)
    else applyResponse(result)
    autoSaveState.value = 'saved'
    uni.showToast({ title: '草稿已保存', icon: 'success' })
    return true
  } catch (error) {
    validationMessage.value = error?.message || '草稿保存失败，请重试'
    return false
  } finally {
    saving.value = false
    if (formFingerprint() !== sentFingerprint) queueFollowupSave(sentFingerprint)
  }
}

async function submit() {
  if (saving.value || autoSaving.value) return
  const message = frontValidate(form.value)
  if (message) { validationMessage.value = message; return }
  clearAutoSaveTimer()
  saving.value = true
  const sentFingerprint = formFingerprint()
  let hasNewerLocalEdit = false
  try {
    const result = usingPrivateSession() ? await bridge.intake.submit(payload()) : await bridge.intake.publicSubmit(payload())
    hasNewerLocalEdit = formFingerprint() !== sentFingerprint
    if (hasNewerLocalEdit) applyAutoSaveResponse(result, sentFingerprint)
    else applyResponse(result)
    autoSaveState.value = hasNewerLocalEdit ? 'pending' : ''
    uni.showToast({ title: '资料已提交，等待审核', icon: 'success' })
    consentFromDetails.value = false
    showWizardStep('summary')
  } catch (error) {
    validationMessage.value = error?.message || '资料提交失败，请重试'
  } finally {
    saving.value = false
    if (formFingerprint() !== sentFingerprint) queueFollowupSave(sentFingerprint)
  }
}

function copyInvite() {
  const code = invite.value?.code || ''
  const path = invite.value?.register_path || `/pages/user/login?invite_code=${encodeURIComponent(code)}`
  const value = invite.value?.share_url || invite.value?.register_url || (typeof window !== 'undefined' && window.location?.origin
    ? `${window.location.origin}/#${path}`
    : path)
  uni.setClipboardData({ data: value, success: () => uni.showToast({ title: '邀请链接已复制', icon: 'success' }) })
}

function copyInviteCode() {
  if (!invite.value?.code) return
  uni.setClipboardData({ data: invite.value.code, success: () => uni.showToast({ title: '邀请码已复制', icon: 'success' }) })
}

function previewInviteQr() {
  if (!invite.value?.qr_url || typeof uni.previewImage !== 'function') return
  uni.previewImage({ urls: [invite.value.qr_url] })
}

</script>

<style lang="scss" scoped>
.page-scroll { height: 100vh; background: var(--page-bg); }
/* #ifdef H5 */
.page-scroll { height: calc(100vh - 44px); }
/* #endif */
.page { min-height: 100%; padding: 0 36rpx calc(160rpx + env(safe-area-inset-bottom)); box-sizing: border-box; color: var(--ink); background: var(--page-bg); }
.page-state { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16rpx; color: var(--ink-soft); font-size: 22rpx; }
.state-spinner { width: 38rpx; height: 38rpx; border: 3rpx solid var(--surface-muted); border-top-color: var(--brand); border-radius: 50%; animation: spin .9s linear infinite; }
.hero { padding: 34rpx 0 40rpx; border-bottom: 1rpx solid rgba(22, 25, 27, .11); }
.eyebrow, .section-index, .invite-kicker { display: block; color: var(--ink-subtle); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14rpx; letter-spacing: .13em; }
.title { display: block; margin-top: 22rpx; color: var(--ink); font-family: 'Songti SC', 'Noto Serif CJK SC', 'STSong', serif; font-size: 48rpx; font-weight: 400; line-height: 1.22; letter-spacing: -.04em; }
.desc { display: block; max-width: 660rpx; margin-top: 20rpx; color: var(--ink-subtle); font-size: 22rpx; line-height: 1.65; }.hero-note { display: flex; gap: 13rpx; align-items: baseline; max-width: 660rpx; margin-top: 22rpx; padding: 13rpx 15rpx; border-left: 4rpx solid var(--accent); background: var(--paper-rose); }.hero-note-label { flex: 0 0 auto; color: var(--warning); font-size: 18rpx; }.hero-note-copy { color: var(--ink-subtle); font-size: 18rpx; line-height: 1.45; }
.status-banner { margin: 26rpx 0 4rpx; padding: 20rpx; border-left: 5rpx solid var(--brand); background: var(--paper-rose-deep); }.status-banner.status-approved { border-color: var(--olive); background: var(--paper-warm); }.status-banner.status-needs_more, .status-banner.status-rejected { border-color: var(--warning); background: var(--paper-rose); }.status-main { display: flex; align-items: baseline; justify-content: space-between; gap: 14rpx; }.status-main > view { min-width: 0; }.status-kicker { display: block; color: var(--ink-soft); font-size: 17rpx; }.status-title { display: block; margin-top: 4rpx; color: var(--brand); font-size: 27rpx; font-weight: 600; }.status-approved .status-title { color: var(--olive); }.status-next { flex: 0 0 auto; color: var(--ink-soft); font-size: 17rpx; }.status-copy, .status-note { display: block; margin-top: 7rpx; color: var(--ink-soft); font-size: 19rpx; line-height: 1.5; }.status-note { color: var(--warning); }.status-actions { display: flex; gap: 10rpx; margin-top: 17rpx; }.status-action { flex: 1; min-height: 64rpx; padding: 15rpx 12rpx; border: 1rpx solid rgba(90, 37, 48, .25); border-radius: 5rpx; box-sizing: border-box; color: var(--brand); font-size: 19rpx; line-height: 34rpx; text-align: center; }.status-action-primary { border-color: var(--brand); color: var(--surface); background: var(--brand); }.status-action-secondary { background: rgba(252, 251, 248, .46); }
.section-block { padding-top: 44rpx; }.section-heading { display: flex; align-items: flex-start; gap: 16rpx; margin-bottom: 20rpx; }.section-index { flex: 0 0 38rpx; padding-top: 7rpx; color: var(--accent); }.section-title { display: block; color: var(--ink); font-family: 'Songti SC', 'STSong', serif; font-size: 31rpx; font-weight: 400; }.section-desc { display: block; margin-top: 7rpx; color: var(--ink-subtle); font-size: 19rpx; line-height: 1.45; }.supplement-entry { padding-top: 28rpx; }.supplement-toggle { display: flex; align-items: center; justify-content: space-between; gap: 18rpx; padding: 18rpx 20rpx; border: 1rpx solid var(--surface-muted); background: var(--surface); }.supplement-toggle > view { flex: 1; min-width: 0; }.supplement-action { flex: 0 0 auto; color: var(--brand); font-size: 19rpx; }
.role-grid { display: flex; gap: 14rpx; }.role-card { position: relative; flex: 1; min-width: 0; min-height: 204rpx; padding: 20rpx; border: 1rpx solid rgba(22, 25, 27, .13); background: var(--surface); box-sizing: border-box; }.role-card.active { border-color: var(--brand); box-shadow: inset 0 0 0 1rpx var(--brand); }.role-mark { display: flex; align-items: center; justify-content: center; width: 48rpx; height: 48rpx; background: var(--paper-rose-deep); }.role-icon { display: block; width: 28rpx; height: 28rpx; opacity: .72; }.role-title { display: block; margin-top: 20rpx; color: var(--ink); font-size: 25rpx; font-weight: 600; }.role-desc { display: block; margin-top: 9rpx; color: var(--ink-subtle); font-size: 18rpx; line-height: 1.55; }.role-selected { position: absolute; right: 16rpx; top: 20rpx; color: var(--brand); font-size: 17rpx; }
.form-card { padding: 22rpx 20rpx; border-top: 1rpx solid rgba(22, 25, 27, .12); border-bottom: 1rpx solid rgba(22, 25, 27, .12); background: var(--surface); }.field { margin-bottom: 24rpx; }.field:last-child { margin-bottom: 0; }.field-row { display: flex; gap: 14rpx; }.field-half { flex: 1; min-width: 0; }.field-label, .field-hint { display: block; color: var(--ink-soft); font-size: 19rpx; }.field-hint { color: var(--ink-faint); font-size: 17rpx; }.required { color: var(--danger); }.field-input, .field-textarea, .target-note { display: block; width: 100%; margin-top: 8rpx; padding: 15rpx 0; border-bottom: 1rpx solid rgba(22, 25, 27, .14); box-sizing: border-box; color: var(--ink); background: transparent; font-size: 23rpx; }.field-textarea { min-height: 140rpx; line-height: 1.6; }.field-input::placeholder, .field-textarea::placeholder, .target-note::placeholder { color: var(--ink-faint); }.field-label-row, .target-top, .circle-detail-title { display: flex; align-items: center; justify-content: space-between; }.chip-wrap { display: flex; flex-wrap: wrap; gap: 10rpx; margin-top: 12rpx; }.choice-chip { padding: 10rpx 14rpx; border: 1rpx solid var(--surface-muted); color: var(--ink-subtle); background: var(--page-bg); font-size: 19rpx; }.choice-chip.active { border-color: var(--brand); color: var(--brand); background: var(--paper-rose-deep); }.choice-list { margin-top: 10rpx; border-top: 1rpx solid rgba(22, 25, 27, .1); }.choice-row { display: flex; align-items: center; justify-content: space-between; padding: 17rpx 4rpx; border-bottom: 1rpx solid rgba(22, 25, 27, .08); color: var(--ink-soft); font-size: 21rpx; }.choice-row.active { color: var(--brand); }.choice-mark { color: var(--brand); font-family: Georgia, serif; font-size: 24rpx; }.inline-add-row { display: flex; align-items: center; gap: 14rpx; }.inline-input { flex: 1; min-width: 0; }.inline-add { flex: 0 0 auto; padding: 9rpx 13rpx; border-bottom: 1rpx solid var(--brand); color: var(--brand); font-size: 19rpx; }.tag-wrap { display: flex; flex-wrap: wrap; gap: 9rpx; margin-top: 11rpx; }.soft-tag { padding: 7rpx 11rpx; color: var(--ink-soft); background: var(--paper-rose); font-size: 18rpx; }
.target-field { margin-top: 6rpx; }.target-card { margin-top: 14rpx; padding: 16rpx; border: 1rpx solid var(--surface-muted); background: var(--page-bg); }.target-index { color: var(--brand); font-size: 19rpx; }.remove-link { color: var(--warning); font-size: 18rpx; }.target-row { margin-top: 2rpx; }.target-note { min-height: 76rpx; padding-top: 12rpx; border-bottom: 0; font-size: 20rpx; }.add-target { display: block; margin-top: 16rpx; padding: 14rpx; border: 1rpx dashed var(--surface-muted); color: var(--brand); font-size: 20rpx; text-align: center; }.circle-detail { margin: -4rpx 0 18rpx; padding: 16rpx; background: var(--page-bg); }.circle-detail-title { color: var(--brand); font-size: 20rpx; }.circle-detail .field-input { font-size: 20rpx; }
.consent-row { display: flex; align-items: flex-start; gap: 13rpx; padding: 17rpx 0; border-bottom: 1rpx solid rgba(22, 25, 27, .08); }.consent-row:last-of-type { border-bottom: 0; }.check-box { flex: 0 0 34rpx; width: 34rpx; height: 34rpx; border: 1rpx solid var(--surface-muted); color: #fff; background: transparent; font-size: 24rpx; line-height: 34rpx; text-align: center; }.check-box.checked { border-color: var(--brand); background: var(--brand); }.consent-copy { flex: 1; min-width: 0; }.consent-title, .consent-desc { display: block; }.consent-title { color: var(--ink); font-size: 20rpx; line-height: 1.45; }.consent-desc { margin-top: 6rpx; color: var(--ink-subtle); font-size: 17rpx; line-height: 1.5; }.scope-list { margin-top: 9rpx; padding-left: 47rpx; }.scope-row { display: flex; gap: 10rpx; padding: 11rpx 0; color: var(--ink-subtle); }.scope-radio { flex: 0 0 25rpx; color: var(--ink-faint); font-family: Georgia, serif; font-size: 22rpx; }.scope-row.active, .scope-row.active .scope-radio { color: var(--brand); }.scope-title, .scope-desc { display: block; }.scope-title { font-size: 19rpx; }.scope-desc { margin-top: 4rpx; font-size: 16rpx; }
.validation-message { display: block; margin-top: 26rpx; padding: 13rpx 15rpx; border-left: 4rpx solid var(--warning); color: var(--warning); background: var(--paper-rose); font-size: 19rpx; line-height: 1.45; }.autosave-state { display: block; margin-top: 22rpx; color: var(--ink-subtle); font-size: 17rpx; text-align: right; }.autosave-saved { color: var(--olive); }.autosave-failed { color: var(--danger); }.intake-action-bar { display: flex; gap: 12rpx; margin-top: 10rpx; }.save-button, .submit-button { flex: 1; padding: 18rpx 12rpx; border: 1rpx solid var(--surface-muted); color: var(--ink-soft); font-size: 21rpx; text-align: center; }.submit-button { border-color: var(--brand); color: #fff; background: var(--brand); }.save-button.disabled, .submit-button.disabled { opacity: .55; }.bottom-hint { display: block; margin-top: 14rpx; color: var(--ink-faint); font-size: 17rpx; line-height: 1.5; text-align: center; }
.invite-card { margin-top: 48rpx; padding: 22rpx 20rpx; border: 1rpx solid rgba(90, 37, 48, .18); background: var(--paper-rose-deep); }.invite-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16rpx; }.invite-title { display: block; margin-top: 10rpx; color: var(--ink); font-family: 'Songti SC', serif; font-size: 27rpx; }.invite-code { color: var(--brand); font-family: Georgia, serif; font-size: 25rpx; letter-spacing: .08em; }.invite-desc { display: block; margin-top: 13rpx; color: var(--ink-soft); font-size: 18rpx; line-height: 1.55; }.invite-reward-copy { display: block; margin-top: 10rpx; color: var(--warning); font-size: 18rpx; line-height: 1.5; }.invite-owner-reward { margin-top: 14rpx; padding: 14rpx; background: rgba(252, 251, 248, .68); }.invite-owner-reward-title { display: flex; align-items: baseline; justify-content: space-between; gap: 12rpx; color: var(--brand); font-size: 19rpx; }.invite-owner-reward-options { display: flex; flex-wrap: wrap; gap: 9rpx; margin-top: 11rpx; }.invite-owner-reward-option { display: flex; align-items: center; gap: 8rpx; padding: 10rpx 12rpx; border: 1rpx solid var(--surface-muted); color: var(--ink-soft); background: var(--surface); font-size: 17rpx; }.invite-owner-reward-option.active { border-color: var(--brand); color: var(--brand); background: var(--paper-rose-deep); }.invite-owner-reward-option.disabled { opacity: .58; }.invite-reward-saving { display: block; margin-top: 8rpx; color: var(--ink-subtle); font-size: 16rpx; }.invite-rules { display: flex; flex-direction: column; gap: 6rpx; margin-top: 13rpx; padding: 12rpx; color: var(--ink-soft); background: rgba(252, 251, 248, .52); font-size: 17rpx; line-height: 1.5; }.invite-rules-title { color: var(--brand); font-size: 18rpx; }.invite-qr-row { display: flex; align-items: center; gap: 16rpx; margin-top: 18rpx; padding: 12rpx; background: rgba(252, 251, 248, .62); }.invite-qr { flex: 0 0 168rpx; width: 168rpx; height: 168rpx; background: var(--surface); }.invite-qr-copy { display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 8rpx; color: var(--ink-subtle); font-size: 17rpx; line-height: 1.45; }.invite-qr-title { color: var(--brand); font-size: 20rpx; }.invite-actions { display: flex; gap: 10rpx; margin-top: 18rpx; }.copy-button, .copy-code { flex: 1; padding: 12rpx; border: 1rpx solid var(--ink-subtle); color: var(--brand); font-size: 18rpx; text-align: center; }.copy-button { color: #fff; background: var(--brand); }
.circle-detail .field-input { min-height: 40rpx; padding-top: 10rpx; padding-bottom: 10rpx; }

/* 档案页的输入区域需要一眼可辨、也要适合手指点击，避免只剩一条低对比度底线。 */
.form-card { padding: 26rpx 24rpx; border: 1rpx solid rgba(22, 25, 27, .13); border-radius: 6rpx; background: var(--surface); }
.field { margin-bottom: 26rpx; }
.field-label { color: var(--ink-soft); font-size: 20rpx; }
.field-hint { color: var(--ink-subtle); font-size: 17rpx; }
.field-input, .field-textarea, .target-note { margin-top: 9rpx; padding: 13rpx 14rpx; border: 1rpx solid var(--surface-muted); border-radius: 5rpx; color: var(--ink); background: var(--surface); font-size: 23rpx; line-height: 1.45; }
.field-input { min-height: 72rpx; }
.field-textarea { min-height: 160rpx; }
.field-input:focus, .field-textarea:focus, .target-note:focus { border-color: var(--danger); background: var(--surface); }
.field-input::placeholder, .field-textarea::placeholder, .target-note::placeholder { color: var(--ink-muted); }
.choice-list { border: 1rpx solid rgba(22, 25, 27, .12); }
.choice-row { padding-right: 14rpx; padding-left: 14rpx; }
.choice-row:last-child { border-bottom: 0; }
.choice-row.active { background: var(--paper-warm); }
.inline-add { min-height: 72rpx; padding: 13rpx 18rpx; border: 1rpx solid var(--danger); border-radius: 5rpx; background: var(--paper-rose); line-height: 44rpx; }
.target-card, .circle-detail { border: 1rpx solid var(--surface-muted); border-radius: 5rpx; }
.add-target { min-height: 72rpx; border-color: var(--surface-muted); border-radius: 5rpx; background: var(--surface); line-height: 42rpx; }
.intake-action-bar { gap: 14rpx; margin-top: 14rpx; }
.save-button, .submit-button { min-height: 76rpx; padding-top: 19rpx; padding-bottom: 19rpx; border-radius: 5rpx; line-height: 36rpx; }
.bottom-hint { color: var(--ink-subtle); }
.wizard-progress { display: flex; align-items: center; gap: 16rpx; margin-top: 26rpx; color: var(--brand); font-size: 25rpx; }
.wizard-progress-track { flex: 1; height: 7rpx; border-radius: 8rpx; background: var(--surface-muted); overflow: hidden; }
.wizard-progress-track > view { height: 100%; border-radius: 8rpx; background: var(--brand); transition: width .25s ease; }
.wizard-later { color: var(--ink-soft); font-size: 24rpx; text-decoration: underline; white-space: nowrap; }
.wizard-screen { min-height: 350rpx; }
.wizard-actions { display: flex; align-items: center; gap: 12rpx; margin-top: 30rpx; }
.wizard-back, .wizard-next { display: flex; align-items: center; justify-content: center; min-height: 84rpx; padding: 12rpx 18rpx; border-radius: 8rpx; box-sizing: border-box; font-size: 26rpx; white-space: nowrap; }
.wizard-back { color: var(--ink-soft); background: var(--page-bg); }
.wizard-top-skip { margin-top: 16rpx; padding: 10rpx 0; color: var(--brand); font-size: 24rpx; text-align: right; text-decoration: underline; }
.wizard-next { flex: 1; color: var(--surface); background: var(--brand); font-weight: 600; }
.wizard-next.disabled { opacity: .55; }
.wizard-secondary { margin-top: 20rpx; padding: 15rpx; color: var(--brand); font-size: 24rpx; text-align: center; text-decoration: underline; }
.private-choice { display: flex; justify-content: space-between; align-items: center; min-height: 88rpx; padding: 14rpx 18rpx; border: 1rpx solid var(--ink-subtle); border-radius: 8rpx; color: var(--brand); background: var(--paper-warm); font-size: 27rpx; font-weight: 600; }
.private-note { display: block; margin-top: 15rpx; color: var(--ink-soft); font-size: 25rpx; line-height: 1.6; }
.matching-preview { padding: 20rpx; border-radius: 8rpx; background: var(--page-bg); }
.matching-preview-title { display: block; color: var(--olive); font-size: 27rpx; font-weight: 600; }
.matching-preview-copy { display: block; margin-top: 10rpx; color: var(--ink); font-size: 25rpx; line-height: 1.55; overflow-wrap: anywhere; }
.matching-preview-note { display: block; margin-top: 9rpx; color: var(--ink-soft); font-size: 22rpx; line-height: 1.5; }
.section-title { font-size: 36rpx; font-weight: 600; }
.section-desc, .field-hint, .consent-desc { font-size: 24rpx; }
.field-label, .consent-title, .choice-chip { font-size: 27rpx; }
.role-desc, .status-copy { font-size: 25rpx; }
.choice-chip { min-height: 58rpx; padding: 13rpx 17rpx; box-sizing: border-box; }
.field-input, .field-textarea, .target-note { font-size: 28rpx; }
.hero { padding-bottom: 28rpx; }
.desc { font-size: 26rpx; }
.invite-card { margin-top: 30rpx; }
@media (max-width: 420px) { .wizard-progress { flex-wrap: wrap; }.wizard-progress-track { flex-basis: 42%; }.wizard-later { margin-left: auto; }.wizard-actions { flex-wrap: wrap; }.wizard-next { min-width: 38%; } }
@keyframes spin { to { transform: rotate(360deg); } }
@media (max-width: 420px) { .page { padding-right: 24rpx; padding-left: 24rpx; }.title { font-size: 42rpx; }.role-card { padding: 15rpx; }.role-title { font-size: 22rpx; }.role-desc { font-size: 17rpx; }.field-row { gap: 10rpx; } }
@media (min-width: 760px) { .page-scroll { background: var(--paper-rose); }.page { width: 100%; max-width: 760px; margin: 0 auto; padding-right: 52px; padding-left: 52px; box-shadow: none; }.hero, .section-block, .validation-message, .intake-action-bar, .invite-card { max-width: none; margin-right: auto; margin-left: auto; }.role-card { min-height: 180rpx; } }
@media (orientation: landscape) and (min-width: 760px) { .page { max-width: 880px; }.hero { padding-top: 24rpx; padding-bottom: 28rpx; }.section-block { padding-top: 30rpx; } }
@media (max-width: 520px) { .field-row { flex-direction: column; gap: 14rpx; } }
@media (min-width: 760px) { .page { max-width: 960px; padding-right: 64px; padding-left: 64px; } }
@media (orientation: landscape) and (min-width: 760px) { .page { max-width: 1000px; } }

/* Native input height is explicit: padding must not consume its default 1.4rem content area. */
.field-input { height: 104rpx; min-height: 104rpx; padding: 0 22rpx; font-size: 32rpx; color: var(--ink); background: #fff; line-height: normal; }
.field-textarea, .target-note { padding: 22rpx; min-height: 220rpx; font-size: 32rpx; color: var(--ink); line-height: 1.65; background: #fff; }
.field-label, .consent-title { color: var(--ink); font-size: 30rpx; font-weight: 650; }
.field-hint, .section-desc, .desc, .matching-preview-note, .consent-desc { color: var(--ink-soft); font-size: 28rpx; line-height: 1.65; }
.field-label-row { flex-wrap: wrap; gap: 8rpx; }
.choice-chip { display: flex; align-items: center; min-height: 88rpx; padding: 18rpx 20rpx; color: var(--ink-soft); background: #fff; border-color: var(--ink-faint); font-size: 28rpx; line-height: 1.4; }
.choice-chip.active { color: var(--brand); background: var(--paper-rose); border-color: var(--brand); font-weight: 700; }
.role-title { font-size: 32rpx; }.role-desc { font-size: 28rpx; color: var(--ink-soft); line-height: 1.6; }
.inline-add { display:flex; align-items:center; justify-content:center; min-width: 104rpx; min-height: 104rpx; font-size: 30rpx; }
.wizard-next, .wizard-back, .wizard-secondary, .wizard-top-skip, .wizard-later { min-height: 88rpx; font-size: 28rpx; line-height: 1.5; }
@media (max-width: 520px) { .role-grid { grid-template-columns: 1fr; }.field-row { flex-direction: column; }.field-half { width: 100%; }.hero .title { font-size: 44rpx; }.role-title { font-size: 32rpx; }.role-desc { font-size: 28rpx; } }

</style>
