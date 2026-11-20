<template>
  <view class="page">
    <view v-if="loading" class="state-page"><view class="spinner" /><text>正在打开协作室…</text></view>
    <view v-else-if="!workspace" class="state-page"><text>项目协作室暂时没打开</text><view class="retry" @tap="loadWorkspace">重新加载</view></view>
    <template v-else>
      <view class="project-header">
        <text class="eyebrow">PROJECT WORKSPACE</text>
        <view class="title-row"><text class="project-title">{{ workspace.demand_title }}</text><text class="project-status" :class="`status-${workspace.status}`">{{ dealStatus }}</text></view>
        <text class="project-meta">{{ workspace.provider_name || '合作团队' }} · {{ money(workspace.amount) }} · {{ workspace.status === 'in_progress' ? '协作进行中' : '项目已归档' }}</text>
        <view class="project-guard"><text>{{ confidentialityLabel(workspace.collaboration_settings?.confidentiality) }}</text><text>·</text><text>{{ visibilityLabel(workspace.collaboration_settings?.visibility) }}</text></view>
      </view>

      <view v-if="workspace.commercial_proposal" class="commercial-strip">
        <view><text class="strip-label">COMMERCIAL BASELINE</text><text class="strip-title">已选方案与合作范围</text></view>
        <view class="strip-value"><text>{{ money(workspace.commercial_proposal.quote_amount || workspace.amount) }}</text><text v-if="workspace.commercial_proposal.estimated_days">{{ workspace.commercial_proposal.estimated_days }} 天周期</text></view>
        <text v-if="workspace.commercial_proposal.provider_message" class="strip-copy">{{ workspace.commercial_proposal.provider_message }}</text>
      </view>

      <view class="summary-row">
        <view class="summary-cell"><text class="summary-value">{{ workspace.workspace_summary?.members || 0 }}</text><text>协作成员</text></view>
        <view class="summary-cell"><text class="summary-value">{{ workspace.workspace_summary?.tasks?.in_progress || 0 }}</text><text>进行中待办</text></view>
        <view class="summary-cell"><text class="summary-value">{{ milestoneProgress }}%</text><text>交付进度</text></view>
      </view>

      <view v-if="focusItems.length" class="focus-strip">
        <view class="focus-head"><view><text class="section-label">NEXT UP</text><text class="focus-title">先处理这些事项</text></view><text class="focus-count">{{ focusItems.length }} 项</text></view>
        <view v-for="item in focusItems.slice(0, 3)" :key="item.key" class="focus-row" :class="`focus-${item.tone}`" @tap="openFocusItem(item)">
          <view class="focus-dot" /><view class="focus-copy"><text>{{ item.title }}</text><text>{{ item.meta }}</text></view><text class="focus-action">查看</text>
        </view>
      </view>

      <view class="tabs">
        <text v-for="item in tabs" :key="item.id" class="tab" :class="{ active: activeTab === item.id }" @tap="activeTab = item.id">{{ item.label }}</text>
      </view>

      <template v-if="activeTab === 'overview'">
        <section class="project-control-section">
          <view class="section-head control-head">
            <view><text class="section-label">PROJECT CONTROL</text><text class="section-title">项目驾驶舱</text></view>
            <view class="control-stage-copy"><text>当前阶段</text><text>{{ currentProjectStage.title }}</text></view>
          </view>

          <view class="project-stage-line">
            <view v-for="stage in projectStages" :key="stage.id" class="stage-step" :class="{ complete: stage.index < projectStageIndex, active: stage.index === projectStageIndex }">
              <view class="stage-mark"><text>{{ stage.index + 1 }}</text></view>
              <view class="stage-copy"><text>{{ stage.title }}</text><text>{{ stage.copy }}</text></view>
            </view>
          </view>

          <view class="control-ledger">
            <view class="control-item" @tap="openWorkspaceTab('schedule')">
              <text class="control-index">01</text>
              <view class="control-copy"><text class="control-label">会议与回访</text><text class="control-value">{{ nextMeeting?.title || '尚未安排会议' }}</text><text class="control-meta">{{ nextMeeting ? `${meetingDate(nextMeeting.starts_at)} · ${meetingTime(nextMeeting.starts_at)}` : '安排一次对齐会，确定下一步节奏' }}</text></view>
              <text class="control-arrow mm-chevron"></text>
            </view>
            <view class="control-item" @tap="openWorkspaceTab('tasks')">
              <text class="control-index">02</text>
              <view class="control-copy"><text class="control-label">推进待办</text><text class="control-value">{{ nextOpenTask?.title || '暂时没有待办' }}</text><text class="control-meta">{{ openTasks.length ? `还有 ${openTasks.length} 项待办需要推进` : '记录关键下一步，让协作持续发生' }}</text></view>
              <text class="control-arrow mm-chevron"></text>
            </view>
            <view class="control-item" @tap="openWorkspaceTab('delivery')">
              <text class="control-index">03</text>
              <view class="control-copy"><text class="control-label">交付与验收</text><text class="control-value">{{ completedMilestones }}/{{ workspace.milestones?.length || 0 }} 个节点完成</text><text class="control-meta">{{ pendingDeliverables.length ? `${pendingDeliverables.length} 条交付记录等待处理` : '交付物与验收记录集中留存' }}</text></view>
              <text class="control-arrow mm-chevron"></text>
            </view>
            <view class="control-item" @tap="openWorkspaceTab('files')">
              <text class="control-index">04</text>
              <view class="control-copy"><text class="control-label">共享文件</text><text class="control-value">{{ workspace.files?.length || 0 }} 份项目文件</text><text class="control-meta">{{ workspace.messages?.length || 0 }} 条项目讨论可追溯</text></view>
              <text class="control-arrow mm-chevron"></text>
            </view>
          </view>

          <view v-if="latestActivity" class="project-signal" @tap="openWorkspaceTab('activity')">
            <view class="signal-copy"><text class="section-label">LATEST RECORD</text><text><text v-if="latestActivity.actor_name && latestActivity.actor_name !== '系统'">{{ latestActivity.actor_name }} · </text>{{ latestActivity.content }}</text></view>
            <text class="signal-action">查看动态</text>
          </view>
        </section>

        <section v-if="workspace.status === 'in_progress' && kickoffChecks.length" class="kickoff-section">
          <view class="section-head kickoff-head">
            <view><text class="section-label">STARTUP CHECKLIST</text><text class="section-title">把第一周推进得有序</text></view>
            <view class="kickoff-progress"><text>{{ kickoffCompletedCount }}/{{ kickoffChecks.length }}</text><text>已就绪</text></view>
          </view>
          <text class="kickoff-copy">协作室会根据真实的成员、会议、待办和交付节点持续更新。未完成的项目，直接从这里开始。</text>
          <view class="kickoff-list">
            <view v-for="item in kickoffChecks" :key="item.id" class="kickoff-row" :class="{ complete: item.complete }" @tap="handleKickoffCheck(item)">
              <view class="kickoff-mark"><text v-if="item.complete" class="mm-check"></text><text v-else>{{ item.index }}</text></view>
              <view class="kickoff-item-copy"><text>{{ item.title }}</text><text>{{ item.copy }}</text></view>
              <text class="kickoff-action">{{ item.complete ? '查看' : item.action }}</text>
            </view>
          </view>
        </section>

        <section class="section">
          <view class="section-head"><view><text class="section-label">PEOPLE</text><text class="section-title">正在协作的人</text></view><view v-if="workspace.permissions?.can_manage && workspace.status === 'in_progress'" class="head-actions"><text class="text-action" @tap="openSettingsSheet">项目权限</text><text class="text-action" @tap="openMemberPicker">添加成员</text></view></view>
          <view class="member-list">
            <view v-for="(member, index) in workspace.members" :key="member._id" class="member-row">
              <view class="member-avatar" :class="`avatar-${index % 4}`"><text>{{ initial(member.display_name) }}</text></view>
              <view class="member-copy"><text class="member-name">{{ member.display_name }}</text><text class="member-meta">{{ collaborationRoleLabel(member.collaboration_role, member.role) }} · {{ accessLabel(member.access_level) }}<text v-if="member.company"> · {{ member.company }}</text></text></view>
              <text v-if="canRemove(member)" class="member-remove" @tap="removeMember(member)">移除</text>
            </view>
          </view>
        </section>

        <section class="section milestone-section">
          <view class="section-head"><view><text class="section-label">MILESTONES</text><text class="section-title">交付节点</text></view><text class="section-note">{{ completedMilestones }}/{{ workspace.milestones?.length || 0 }} 已完成</text></view>
          <view v-if="workspace.milestones?.length" class="milestone-list">
            <view v-for="item in workspace.milestones" :key="item._id" class="milestone-row" :class="`milestone-${item.status}`">
              <view class="milestone-mark" @tap="advanceMilestone(item)"><text :class="item.status === 'completed' ? 'mm-check' : item.status === 'in_progress' ? 'mm-chevron' : 'mm-mark'"></text></view>
              <view class="milestone-copy"><text class="milestone-name">{{ item.title }}</text><text class="milestone-meta">{{ milestoneLabel(item.status) }}<text v-if="item.amount"> · {{ money(item.amount) }}</text></text></view>
              <text v-if="workspace.status === 'in_progress' && item.status !== 'completed'" class="row-action" @tap="advanceMilestone(item)">{{ item.status === 'pending' ? '开始' : '完成' }}</text>
            </view>
          </view>
          <view v-else class="section-empty">还没有交付节点。先在项目进度中补充一个双方认可的阶段。</view>
        </section>
      </template>

      <template v-else-if="activeTab === 'conversation'">
        <section class="section conversation-section">
          <view class="section-head"><view><text class="section-label">PROJECT DISCUSSION</text><text class="section-title">把共识留在项目里</text></view><text class="section-note">{{ workspace.messages?.length || 0 }} 条讨论</text></view>
          <view v-if="workspace.messages?.length" class="message-list">
            <view v-for="message in workspace.messages" :key="message._id" class="message-row" :class="{ mine: message.sender_id === currentUserId }">
              <view class="message-avatar"><text>{{ initial(message.sender_name) }}</text></view>
              <view class="message-body"><text class="message-author">{{ message.sender_id === currentUserId ? '我' : message.sender_name }}</text><text v-if="message.content" class="message-content">{{ message.content }}</text><view v-for="attachment in message.attachments || []" :key="attachment.id" class="message-attachment" @tap="openFile({ attachment })"><text>{{ fileKind(attachment) }}</text><text>{{ attachment.name }}</text></view><text class="message-time">{{ simpleDateTime(message.created_at) }}</text></view>
            </view>
          </view>
          <view v-else class="section-empty">先说清楚目标、决定和下一步，后来加入的人也能快速跟上。</view>
          <view v-if="workspace.permissions?.can_edit && workspace.status === 'in_progress'" class="discussion-composer"><textarea v-model="messageText" maxlength="2000" auto-height placeholder="记录一个决定，或问项目里的伙伴…" placeholder-class="note-placeholder" @input="onMessageInput" /><view class="composer-actions"><text class="attachment-action" @tap="chooseMessageAttachment">添加附件</text><text class="note-send" :class="{ disabled: (!messageText.trim() && !messageAttachments.length) || messageSaving }" @tap="sendMessage">{{ messageSaving ? '发送中…' : '发送' }}</text></view><view v-if="messageAttachments.length" class="pending-attachments"><text v-for="item in messageAttachments" :key="item.id">{{ item.name }}</text></view><text v-if="messageSendFailed" class="message-retry-hint">发送未完成，草稿已保留，点击“发送”重试</text></view>
        </section>
      </template>

      <template v-else-if="activeTab === 'tasks'">
        <section class="section">
          <view class="section-head"><view><text class="section-label">TASKS</text><text class="section-title">把下一步说清楚</text></view><text v-if="workspace.status === 'in_progress'" class="text-action" @tap="openTaskSheet">新增待办</text></view>
          <view v-if="workspace.tasks?.length" class="task-list">
            <view v-for="task in workspace.tasks" :key="task._id" class="task-row" :class="[`task-${task.status}`, `due-${taskReminder(task)}`]">
              <view class="task-check" @tap="advanceTask(task)"><text v-if="task.status === 'done'" class="mm-check"></text></view>
              <view class="task-copy"><text class="task-title">{{ task.title }}</text><text v-if="task.description" class="task-desc">{{ task.description }}</text><text class="task-meta"><text v-if="task.assignee_name">{{ task.assignee_name }}</text><text v-if="task.assignee_name && task.due_at"> · </text><text v-if="task.due_at" :class="`task-due due-${taskReminder(task)}`">{{ taskDueCopy(task) }}</text><text v-if="!task.assignee_name && !task.due_at">待分配</text></text></view>
              <text v-if="task.status !== 'done'" class="row-action" @tap="advanceTask(task)">{{ task.status === 'todo' ? '开始' : '完成' }}</text>
            </view>
          </view>
          <view v-else class="section-empty">暂时没有待办。把最需要推进的一件事先写下来。</view>
        </section>
      </template>

      <template v-else-if="activeTab === 'delivery'">
        <section class="section milestone-section">
          <view class="section-head"><view><text class="section-label">MILESTONES</text><text class="section-title">交付节点</text></view><text class="section-note">{{ completedMilestones }}/{{ workspace.milestones?.length || 0 }} 已完成</text></view>
          <view v-if="workspace.milestones?.length" class="milestone-list"><view v-for="item in workspace.milestones" :key="item._id" class="milestone-row" :class="`milestone-${item.status}`"><view class="milestone-mark" @tap="advanceMilestone(item)"><text :class="item.status === 'completed' ? 'mm-check' : item.status === 'in_progress' ? 'mm-chevron' : 'mm-mark'"></text></view><view class="milestone-copy"><text class="milestone-name">{{ item.title }}</text><text class="milestone-meta">{{ milestoneLabel(item.status) }}<text v-if="item.amount"> · {{ money(item.amount) }}</text></text></view><text v-if="workspace.permissions?.can_edit && workspace.status === 'in_progress' && item.status !== 'completed'" class="row-action" @tap="advanceMilestone(item)">{{ item.status === 'pending' ? '开始' : '完成' }}</text></view></view>
        </section>
        <section class="section">
          <view class="section-head"><view><text class="section-label">DELIVERY RECORD</text><text class="section-title">交付与验收</text></view><text v-if="workspace.permissions?.can_edit && workspace.status === 'in_progress'" class="text-action" @tap="openDeliverableSheet">提交交付</text></view>
          <view v-if="workspace.deliverables?.length" class="deliverable-list"><view v-for="item in workspace.deliverables" :key="item._id" class="deliverable-row"><view class="deliverable-status" :class="`deliverable-${item.status}`"><text v-if="item.status === 'accepted'" class="mm-check"></text><text v-else>{{ deliverableMark(item.status) }}</text></view><view class="deliverable-copy"><text class="deliverable-title">{{ item.title }}</text><text class="deliverable-meta">{{ item.milestone_title || '未关联节点' }} · {{ deliverableStatusLabel(item.status) }} · {{ item.submitter_name }}</text><text v-if="item.description" class="deliverable-desc">{{ item.description }}</text><text v-if="item.attachment" class="deliverable-file" @tap="openFile({ attachment: item.attachment })">查看附件</text></view><text v-if="workspace.permissions?.can_manage && item.status !== 'accepted'" class="row-action" @tap="updateDeliverable(item, item.status === 'submitted' ? 'accepted' : 'submitted')">{{ item.status === 'submitted' ? '确认' : '重开' }}</text></view></view>
          <view v-else class="section-empty">方案、成品和验收说明都可作为一条交付记录留存。</view>
        </section>
      </template>

      <template v-else-if="activeTab === 'schedule'">
        <section class="section meeting-room-section">
          <view class="section-head"><view><text class="section-label">PROJECT CALENDAR</text><text class="section-title">会议与回访</text></view><text v-if="workspace.permissions?.can_edit && workspace.status === 'in_progress'" class="text-action" @tap="openMeetingSheet">安排会议</text></view>

          <view v-if="nextMeeting" class="meeting-brief" :class="`brief-${meetingReminder(nextMeeting)}`">
            <view class="meeting-brief-date"><text>{{ meetingDate(nextMeeting.starts_at) }}</text><text>{{ meetingTime(nextMeeting.starts_at) }}</text></view>
            <view class="meeting-brief-copy"><text class="meeting-brief-label">NEXT SESSION</text><text class="meeting-brief-title">{{ nextMeeting.title }}</text><text class="meeting-brief-meta">{{ meetingTypeLabel(nextMeeting.meeting_type) }} · {{ nextMeeting.location || meetingLocationPlaceholder(nextMeeting) }}</text><text v-if="nextMeeting.agenda" class="meeting-brief-agenda">{{ nextMeeting.agenda }}</text></view>
            <view class="meeting-brief-actions"><text v-if="meetingDueCopy(nextMeeting)" class="meeting-brief-reminder">{{ meetingDueCopy(nextMeeting) }}</text><text v-if="nextMeeting.location" class="meeting-link-action" @tap="copyMeetingLocation(nextMeeting)">{{ meetingLinkActionLabel(nextMeeting) }}</text><text v-if="workspace.permissions?.can_edit" class="meeting-complete-action" @tap="completeMeeting(nextMeeting)">标记完成</text></view>
          </view>

          <view v-if="followUpMeetings.length" class="meeting-ledger">
            <text class="meeting-ledger-label">UPCOMING · {{ followUpMeetings.length }}</text>
            <view v-for="meeting in followUpMeetings" :key="meeting._id" class="meeting-row" :class="`meeting-${meetingReminder(meeting)}`">
              <view class="meeting-date"><text>{{ meetingDate(meeting.starts_at) }}</text><text>{{ meetingTime(meeting.starts_at) }}</text></view>
              <view class="meeting-copy"><text class="meeting-title">{{ meeting.title }}</text><text class="meeting-meta">{{ meetingTypeLabel(meeting.meeting_type) }} · {{ meeting.location || meetingLocationPlaceholder(meeting) }}</text><text v-if="meeting.agenda" class="meeting-agenda">{{ meeting.agenda }}</text></view>
              <text v-if="meeting.location" class="meeting-copy-action" @tap="copyMeetingLocation(meeting)">复制</text>
              <text v-if="workspace.permissions?.can_edit" class="row-action" @tap="completeMeeting(meeting)">完成</text>
            </view>
          </view>

          <view v-if="meetingHistory.length" class="meeting-ledger meeting-history">
            <text class="meeting-ledger-label">PAST &amp; CLOSED · {{ meetingHistory.length }}</text>
            <view v-for="meeting in meetingHistory" :key="meeting._id" class="meeting-row">
              <view class="meeting-date"><text>{{ meetingDate(meeting.starts_at) }}</text><text>{{ meetingTime(meeting.starts_at) }}</text></view>
              <view class="meeting-copy"><text class="meeting-title">{{ meeting.title }}</text><text class="meeting-meta">{{ meetingTypeLabel(meeting.meeting_type) }} · {{ meetingStatusLabel(meeting.status) }}<text v-if="meeting.location"> · {{ meeting.location }}</text></text></view>
              <text class="meeting-status">{{ meetingStatusLabel(meeting.status) }}</text>
            </view>
          </view>

          <view v-if="!workspace.meetings?.length" class="section-empty meeting-empty"><text>先安排一次项目对齐会。</text><text>邀请会同步给项目成员，并出现在站内提醒里。</text></view>
        </section>
      </template>

      <template v-else-if="activeTab === 'files'">
        <section class="section">
          <view class="section-head"><view><text class="section-label">FILES</text><text class="section-title">共享文件</text></view><text v-if="workspace.status === 'in_progress'" class="text-action" @tap="chooseFile">上传文件</text></view>
          <view v-if="fileBusy" class="upload-state"><view class="tiny-spinner" />正在上传并共享…</view>
          <view v-else-if="workspace.files?.length" class="file-list">
            <view v-for="file in workspace.files" :key="file._id" class="file-row" @tap="openFile(file)">
              <view class="file-kind"><text>{{ fileKind(file.attachment) }}</text></view>
              <view class="file-copy"><text class="file-name">{{ file.attachment?.name || '项目文件' }}</text><text class="file-meta">{{ file.uploader_name || '项目成员' }}<text v-if="file.attachment?.size"> · {{ fileSize(file.attachment.size) }}</text><text v-if="file.description"> · {{ file.description }}</text></text><text v-if="file.access_scope === 'restricted'" class="file-restricted">指定成员</text></view>
              <view class="file-actions"><text v-if="file.permissions?.can_manage" class="file-manage" @tap.stop="openFilePermissionSheet(file)">权限</text><text class="file-open">{{ file.permissions?.can_download ? '打开' : '查看' }}</text></view>
            </view>
          </view>
          <view v-else class="section-empty">方案、清单和验收材料会在这里集中保存。</view>
        </section>
      </template>

      <template v-else>
        <section class="section">
          <view class="section-head"><view><text class="section-label">ACTIVITY</text><text class="section-title">项目动态</text></view></view>
          <view class="note-composer"><textarea v-model="activityText" maxlength="600" auto-height placeholder="补充进展、决策或需要协助的事项…" placeholder-class="note-placeholder" /><view class="note-send" :class="{ disabled: !activityText.trim() || activitySaving }" @tap="postActivity"><text>{{ activitySaving ? '发送中…' : '发布动态' }}</text></view></view>
          <view v-if="workspace.activities?.length" class="activity-list">
            <view v-for="activity in workspace.activities" :key="activity._id" class="activity-row">
              <view class="activity-dot" :class="`activity-${activity.type}`" />
              <view class="activity-copy"><text class="activity-content"><text v-if="activity.actor_name && activity.actor_name !== '系统'" class="activity-author">{{ activity.actor_name }} </text>{{ activity.content }}</text><text class="activity-time">{{ simpleDateTime(activity.created_at) }}</text></view>
            </view>
          </view>
          <view v-else class="section-empty">协作过程中的关键决定会在这里留下记录。</view>
        </section>
      </template>
    </template>

    <view v-if="showTaskSheet" class="sheet-mask" @tap="showTaskSheet = false"><view class="sheet" @tap.stop><text class="sheet-label">NEW TASK</text><text class="sheet-title">新增一条待办</text><input v-model="taskForm.title" class="sheet-input" maxlength="120" placeholder="例如：确认首轮方案和预算范围" /><textarea v-model="taskForm.description" class="sheet-textarea" maxlength="500" placeholder="补充交付标准或背景（可选）" /><picker :range="memberChoices" range-key="label" @change="onAssigneeChange"><view class="picker-field"><text>{{ selectedAssigneeLabel }}</text><text class="mm-chevron"></text></view></picker><picker mode="date" @change="onDueDateChange"><view class="picker-field"><text>{{ taskForm.due_at ? `截止 ${taskForm.due_at}` : '设置截止日期（可选）' }}</text><text class="mm-chevron"></text></view></picker><view class="sheet-actions"><text class="sheet-cancel" @tap="showTaskSheet = false">取消</text><text class="sheet-submit" :class="{ disabled: taskSaving }" @tap="submitTask">{{ taskSaving ? '保存中…' : '添加待办' }}</text></view></view></view>

    <view v-if="showMemberSheet" class="sheet-mask" @tap="showMemberSheet = false"><view class="sheet member-sheet" @tap.stop><view class="sheet-head"><view><text class="sheet-label">ADD COLLABORATOR</text><text class="sheet-title">添加协作成员</text></view><text class="sheet-close" @tap="showMemberSheet = false">×</text></view><text class="sheet-field-label">加入后扮演的角色</text><view class="choice-grid member-role-grid"><text v-for="option in memberRoleOptions" :key="option.value" class="choice-item" :class="{ selected: memberInviteForm.collaboration_role === option.value }" @tap="memberInviteForm.collaboration_role = option.value">{{ option.label }}</text></view><view class="choice-grid compact"><text v-for="option in memberAccessOptions" :key="option.value" class="choice-item" :class="{ selected: memberInviteForm.access_level === option.value }" @tap="memberInviteForm.access_level = option.value">{{ option.label }}</text></view><input v-model="memberKeyword" class="sheet-input" placeholder="搜索姓名、公司或业务方向" @confirm="loadPeople" /><view v-if="memberLoading" class="picker-loading">正在查找成员…</view><scroll-view v-else scroll-y class="people-picker"><view v-for="person in memberCandidates" :key="person.id || person._id" class="candidate-row" @tap="addMember(person)"><view class="candidate-avatar"><text>{{ initial(person.nickname) }}</text></view><view class="candidate-copy"><text>{{ person.nickname || '平台成员' }}</text><text>{{ person.company || person.title || '平台成员' }}</text></view><text class="candidate-action">加入</text></view><view v-if="!memberCandidates.length" class="picker-loading">没有找到可添加的成员</view></scroll-view></view></view>

    <view v-if="showMeetingSheet" class="sheet-mask" @tap="showMeetingSheet = false"><view class="sheet meeting-sheet" @tap.stop><view class="sheet-head"><view><text class="sheet-label">SCHEDULE A MEETING</text><text class="sheet-title">安排一次项目对齐会</text></view><text class="sheet-close" @tap="showMeetingSheet = false">×</text></view><text class="sheet-copy">会议会同步给项目成员，并在开始前进入站内提醒。</text><text class="sheet-field-label">会议主题</text><input v-model="meetingForm.title" class="sheet-input" maxlength="120" placeholder="例如：确认交付范围与排期" /><text class="sheet-field-label">会议方式</text><view class="choice-grid meeting-type-grid"><text v-for="option in meetingTypeOptions" :key="option.value" class="choice-item" :class="{ selected: meetingForm.meeting_type === option.value }" @tap="meetingForm.meeting_type = option.value">{{ option.label }}</text></view><text class="sheet-field-label">开始时间</text><view class="meeting-time-grid"><picker mode="date" @change="onMeetingDateChange"><view class="picker-field"><text>{{ meetingForm.date || '选择日期' }}</text><text class="mm-chevron"></text></view></picker><picker mode="time" @change="onMeetingTimeChange"><view class="picker-field"><text>{{ meetingForm.time || '选择时间' }}</text><text class="mm-chevron"></text></view></picker></view><text class="sheet-field-label">{{ meetingForm.meeting_type === 'offline' ? '会议地点' : '会议链接或地点' }} <text>（可选）</text></text><input v-model="meetingForm.location" class="sheet-input" maxlength="160" :placeholder="meetingForm.meeting_type === 'offline' ? '填写会议室、地址或楼层' : '粘贴会议链接或填写会面地点'" /><text class="sheet-field-label">本次议程 <text>（可选）</text></text><textarea v-model="meetingForm.agenda" class="sheet-textarea" maxlength="1000" placeholder="例如：确认范围、负责人和下一步时间点" /><view class="sheet-actions"><text class="sheet-cancel" @tap="showMeetingSheet = false">取消</text><text class="sheet-submit" :class="{ disabled: meetingSaving }" @tap="submitMeeting">{{ meetingSaving ? '保存中…' : '发送会议邀请' }}</text></view></view></view>

    <view v-if="showDeliverableSheet" class="sheet-mask" @tap="showDeliverableSheet = false"><view class="sheet" @tap.stop><text class="sheet-label">DELIVERY RECORD</text><text class="sheet-title">提交一条交付记录</text><input v-model="deliverableForm.title" class="sheet-input" maxlength="120" placeholder="例如：首轮策略方案" /><picker :range="milestoneChoices" range-key="label" @change="onDeliverableMilestoneChange"><view class="picker-field"><text>{{ selectedDeliverableMilestone }}</text><text class="mm-chevron"></text></view></picker><textarea v-model="deliverableForm.description" class="sheet-textarea" maxlength="1000" placeholder="补充版本、验收说明或下一步建议（可选）" /><text class="attachment-action delivery-attachment" @tap="chooseDeliverableAttachment">{{ deliverableAttachment?.name || '添加交付附件（可选）' }}</text><view class="sheet-actions"><text class="sheet-cancel" @tap="showDeliverableSheet = false">取消</text><text class="sheet-submit" :class="{ disabled: deliverableSaving }" @tap="submitDeliverable">{{ deliverableSaving ? '提交中…' : '提交交付物' }}</text></view></view></view>

    <view v-if="showSettingsSheet" class="sheet-mask" @tap="showSettingsSheet = false"><view class="sheet" @tap.stop><text class="sheet-label">PROJECT ACCESS</text><text class="sheet-title">项目权限与保密</text><text class="sheet-copy">可见范围用于项目索引；协作内容仍只向项目成员开放。</text><text class="sheet-field-label">项目可见范围</text><view class="choice-grid"><text v-for="option in visibilityOptions" :key="option.value" class="choice-item" :class="{ selected: settingsForm.visibility === option.value }" @tap="settingsForm.visibility = option.value">{{ option.label }}</text></view><text class="sheet-field-label">保密级别</text><view class="choice-grid"><text v-for="option in confidentialityOptions" :key="option.value" class="choice-item" :class="{ selected: settingsForm.confidentiality === option.value }" @tap="settingsForm.confidentiality = option.value">{{ option.label }}</text></view><text class="sheet-field-label">新文件默认权限</text><view class="choice-grid compact"><text v-for="option in defaultFileOptions" :key="option.value" class="choice-item" :class="{ selected: settingsForm.default_file_permission === option.value }" @tap="settingsForm.default_file_permission = option.value">{{ option.label }}</text></view><view class="sheet-actions"><text class="sheet-cancel" @tap="showSettingsSheet = false">取消</text><text class="sheet-submit" :class="{ disabled: settingsSaving }" @tap="saveSettings">{{ settingsSaving ? '保存中…' : '保存设置' }}</text></view></view></view>

    <view v-if="showFilePermissionSheet" class="sheet-mask" @tap="showFilePermissionSheet = false"><view class="sheet permission-sheet" @tap.stop><text class="sheet-label">FILE ACCESS</text><text class="sheet-title">{{ selectedFile?.attachment?.name || '文件权限' }}</text><text class="sheet-copy">仅被授权的成员能看到“指定成员”文件；上传者和项目管理者始终可管理。</text><view class="choice-grid compact"><text v-for="option in fileScopeOptions" :key="option.value" class="choice-item" :class="{ selected: filePermissionForm.access_scope === option.value }" @tap="filePermissionForm.access_scope = option.value">{{ option.label }}</text></view><view class="permission-toggle" @tap="filePermissionForm.allow_download = !filePermissionForm.allow_download"><text>允许下载</text><text>{{ filePermissionForm.allow_download ? '已开启' : '仅查看' }}</text></view><view v-if="filePermissionForm.access_scope === 'restricted'" class="permission-members"><text class="sheet-field-label">可查看成员</text><scroll-view scroll-y class="permission-member-list"><view v-for="member in grantableMembers" :key="member.user_id || member.id" class="permission-member" :class="{ selected: filePermissionForm.grant_user_ids.includes(member.user_id || member.id) }" @tap="toggleFileGrant(member)"><view><text>{{ member.display_name }}</text><text>{{ collaborationRoleLabel(member.collaboration_role, member.role) }}</text></view><text>{{ filePermissionForm.grant_user_ids.includes(member.user_id || member.id) ? '已授权' : '授权' }}</text></view></scroll-view></view><view class="sheet-actions"><text class="sheet-cancel" @tap="showFilePermissionSheet = false">取消</text><text class="sheet-submit" :class="{ disabled: filePermissionSaving }" @tap="saveFilePermissions">{{ filePermissionSaving ? '保存中…' : '保存权限' }}</text></view></view></view>
  </view>
</template>

<script setup>
/**
 * 项目协作室。页面负责加载协作室、标签页切换和启动清单的跳转；各区块逻辑在
 * hooks/deal-workspace/*（写操作统一经 useWorkspaceAction.runAction），文案与日期计算在 utils/deal-workspace。
 */
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { bridge } from '@/api/bridge'
import { useNavTitle } from '@/hooks/useNavTitle'
import { toastError } from '@/utils/feedback'
import {
  CONFIDENTIALITY_OPTIONS as confidentialityOptions,
  DEFAULT_FILE_OPTIONS as defaultFileOptions,
  FILE_SCOPE_OPTIONS as fileScopeOptions,
  MEETING_TYPE_OPTIONS as meetingTypeOptions,
  MEMBER_ACCESS_OPTIONS as memberAccessOptions,
  MEMBER_ROLE_OPTIONS as memberRoleOptions,
  PROJECT_STAGES as projectStages,
  VISIBILITY_OPTIONS as visibilityOptions,
  WORKSPACE_TABS as tabs,
  accessLabel,
  collaborationRoleLabel,
  confidentialityLabel,
  deliverableMark,
  deliverableStatusLabel,
  fileKind,
  fileSize,
  initial,
  meetingDate,
  meetingDueCopy,
  meetingLinkActionLabel,
  meetingLocationPlaceholder,
  meetingReminder,
  meetingStatusLabel,
  meetingTime,
  meetingTypeLabel,
  milestoneLabel,
  money,
  simpleDateTime,
  taskDueCopy,
  taskReminder,
  visibilityLabel
} from '@/utils/deal-workspace'
import { useWorkspaceAction } from '@/hooks/deal-workspace/useWorkspaceAction'
import { useWorkspaceOverview } from '@/hooks/deal-workspace/useWorkspaceOverview'
import { useWorkspacePlanning } from '@/hooks/deal-workspace/useWorkspacePlanning'
import { useWorkspaceMembers } from '@/hooks/deal-workspace/useWorkspaceMembers'
import { useWorkspaceFiles } from '@/hooks/deal-workspace/useWorkspaceFiles'
import { useWorkspaceDelivery } from '@/hooks/deal-workspace/useWorkspaceDelivery'
import { useWorkspaceDiscussion } from '@/hooks/deal-workspace/useWorkspaceDiscussion'

useNavTitle('项目协作室')

const dealId = ref('')
const workspace = ref(null)
const loading = ref(true)
const activeTab = ref('overview')

const { runAction } = useWorkspaceAction({ dealId, workspace })
const {
  dealStatus,
  completedMilestones,
  milestoneProgress,
  memberChoices,
  milestoneChoices,
  currentUserId,
  grantableMembers,
  focusItems,
  nextMeeting,
  followUpMeetings,
  meetingHistory,
  openTasks,
  nextOpenTask,
  pendingDeliverables,
  latestActivity,
  kickoffChecks,
  kickoffCompletedCount,
  projectStageIndex,
  currentProjectStage
} = useWorkspaceOverview(workspace)
const {
  showTaskSheet,
  taskSaving,
  taskForm,
  selectedAssigneeLabel,
  openTaskSheet,
  onAssigneeChange,
  onDueDateChange,
  submitTask,
  advanceTask,
  advanceMilestone,
  showMeetingSheet,
  meetingSaving,
  meetingForm,
  openMeetingSheet,
  onMeetingDateChange,
  onMeetingTimeChange,
  submitMeeting,
  completeMeeting,
  copyMeetingLocation
} = useWorkspacePlanning({ workspace, runAction, memberChoices })
const {
  showMemberSheet,
  memberKeyword,
  memberCandidates,
  memberLoading,
  memberInviteForm,
  canRemove,
  openMemberPicker,
  loadPeople,
  addMember,
  removeMember
} = useWorkspaceMembers({ workspace, runAction })
const {
  fileBusy,
  chooseFile,
  openFile,
  showFilePermissionSheet,
  filePermissionSaving,
  selectedFile,
  filePermissionForm,
  openFilePermissionSheet,
  toggleFileGrant,
  saveFilePermissions,
  showSettingsSheet,
  settingsSaving,
  settingsForm,
  openSettingsSheet,
  saveSettings
} = useWorkspaceFiles({ workspace, runAction })
const {
  showDeliverableSheet,
  deliverableSaving,
  deliverableForm,
  deliverableAttachment,
  selectedDeliverableMilestone,
  openDeliverableSheet,
  onDeliverableMilestoneChange,
  chooseDeliverableAttachment,
  submitDeliverable,
  updateDeliverable
} = useWorkspaceDelivery({ runAction, milestoneChoices })
const {
  messageText,
  messageAttachments,
  messageSaving,
  messageSendFailed,
  chooseMessageAttachment,
  onMessageInput,
  sendMessage,
  activityText,
  activitySaving,
  postActivity
} = useWorkspaceDiscussion({ workspace, dealId, runAction })

onLoad((query) => {
  dealId.value = String(query?.id || '').trim()
  const tab = String(query?.tab || '').trim()
  if (tabs.some((item) => item.id === tab)) activeTab.value = tab
  loadWorkspace()
})

async function loadWorkspace() {
  if (!dealId.value) { loading.value = false; return }
  loading.value = true
  try {
    workspace.value = await bridge.deal.workspace(dealId.value)
  } catch (error) {
    toastError(error?.message || '项目协作室没打开，请稍后重试')
  } finally { loading.value = false }
}

function openFocusItem(item) { activeTab.value = item?.kind === 'meeting' ? 'schedule' : 'tasks' }
function openWorkspaceTab(tab) { if (tabs.some((item) => item.id === tab)) activeTab.value = tab }

/** 启动清单：已完成或「交付节点」只跳到对应标签；其余直接打开对应的新建面板。 */
function handleKickoffCheck(item) {
  if (!item) return
  if (item.complete || item.trigger === 'milestone') return openWorkspaceTab(item.tab)
  if (item.trigger === 'member') return openMemberPicker()
  if (item.trigger === 'meeting') return openMeetingSheet()
  if (item.trigger === 'task') return openTaskSheet()
  openWorkspaceTab(item.tab)
}
</script>

<style scoped>
.page { min-height: 100vh; padding: 26rpx 24rpx calc(100rpx + env(safe-area-inset-bottom)); color: var(--ink); background: var(--page-bg); box-sizing: border-box; }
.state-page { display: flex; min-height: 72vh; flex-direction: column; align-items: center; justify-content: center; gap: 18rpx; color: var(--ink-soft); font-size: 23rpx; }.spinner,.tiny-spinner { width: 32rpx; height: 32rpx; border: 2rpx solid var(--surface-muted); border-top-color: var(--ink-soft); border-radius: 50%; animation: spin .8s linear infinite; }.tiny-spinner { width: 22rpx; height: 22rpx; }.retry { padding: 12rpx 18rpx; border: 1rpx solid var(--surface-muted); border-radius: 5rpx; color: var(--brand); }
.project-header { padding: 4rpx 4rpx 28rpx; }.eyebrow,.section-label,.sheet-label { display: block; color: var(--ink-soft); font: 600 17rpx/1.2 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .12em; }.title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 18rpx; margin-top: 13rpx; }.project-title { max-width: 510rpx; color: var(--ink); font-family: Georgia, 'Times New Roman', serif; font-size: 43rpx; font-weight: 500; line-height: 1.14; }.project-status { flex: 0 0 auto; margin-top: 5rpx; padding: 6rpx 9rpx; border-radius: 4rpx; color: var(--ink-soft); background: var(--paper-rose); font-size: 18rpx; }.status-completed { color: var(--olive); background: var(--paper-rose); }.status-cancelled { color: var(--ink-soft); background: var(--paper-rose); }.project-meta { display: block; margin-top: 12rpx; color: var(--ink-soft); font-size: 21rpx; }
.summary-row { display: grid; grid-template-columns: repeat(3, 1fr); margin-bottom: 28rpx; border-top: 1rpx solid rgba(22, 25, 27, .12); border-bottom: 1rpx solid rgba(22, 25, 27, .12); background: var(--page-bg); }.summary-cell { display: flex; min-width: 0; flex-direction: column; gap: 5rpx; padding: 19rpx 14rpx; color: var(--ink-soft); font-size: 18rpx; text-align: center; }.summary-cell + .summary-cell { border-left: 1rpx solid rgba(22, 25, 27, .1); }.summary-value { color: var(--ink); font-family: Georgia, 'Times New Roman', serif; font-size: 31rpx; font-variant-numeric: tabular-nums; }
.focus-strip { margin: -8rpx 0 28rpx; padding: 18rpx 18rpx 7rpx; border-top: 1rpx solid var(--accent-light); border-bottom: 1rpx solid var(--surface-muted); background: var(--paper-rose); }.focus-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 18rpx; padding-bottom: 8rpx; }.focus-title { display: block; margin-top: 7rpx; color: var(--ink); font-size: 26rpx; font-weight: 600; }.focus-count { color: var(--ink-soft); font: 500 25rpx/1 Georgia, 'Times New Roman', serif; }.focus-row { display: flex; align-items: center; gap: 12rpx; padding: 14rpx 0; border-top: 1rpx solid rgba(22, 25, 27, .09); }.focus-dot { width: 8rpx; height: 8rpx; flex: 0 0 auto; border-radius: 50%; background: var(--accent); }.focus-overdue .focus-dot { background: var(--danger); }.focus-soon .focus-dot { background: var(--ink-soft); }.focus-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 3rpx; }.focus-copy text:first-child { overflow: hidden; color: var(--ink); font-size: 21rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }.focus-copy text:last-child { overflow: hidden; color: var(--ink-soft); font-size: 17rpx; text-overflow: ellipsis; white-space: nowrap; }.focus-action { color: var(--brand); font-size: 18rpx; }
.tabs { display: flex; margin: 0 -2rpx 22rpx; border-bottom: 1rpx solid rgba(22, 25, 27, .12); }.tab { flex: 1; padding: 12rpx 4rpx 14rpx; color: var(--ink-soft); font-size: 22rpx; text-align: center; }.tab.active { position: relative; color: var(--brand); font-weight: 600; }.tab.active::after { position: absolute; right: 22rpx; bottom: -1rpx; left: 22rpx; height: 2rpx; background: var(--brand); content: ''; }
.section { margin-bottom: 18rpx; padding: 24rpx; border: 1rpx solid rgba(22, 25, 27, .11); border-radius: 8rpx; background: var(--surface); }.section-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; }.section-title { display: block; margin-top: 7rpx; color: var(--ink); font-size: 29rpx; font-weight: 600; }.head-actions { display: flex; align-items: center; gap: 18rpx; }.text-action,.row-action { flex: 0 0 auto; color: var(--brand); font-size: 20rpx; }.section-note { padding-top: 21rpx; color: var(--ink-soft); font-size: 18rpx; }.section-empty { padding: 40rpx 12rpx 18rpx; color: var(--ink-soft); font-size: 21rpx; line-height: 1.6; text-align: center; }
.member-list,.milestone-list,.task-list,.file-list,.activity-list { margin-top: 18rpx; }.member-row,.milestone-row,.task-row,.file-row { display: flex; align-items: center; gap: 13rpx; padding: 15rpx 0; border-top: 1rpx solid rgba(22, 25, 27, .08); }.member-avatar,.candidate-avatar { display: flex; width: 50rpx; height: 50rpx; align-items: center; justify-content: center; flex: 0 0 auto; border-radius: 50%; color: var(--surface); background: var(--ink-soft); font-size: 23rpx; }.avatar-1 { background: var(--brand); }.avatar-2 { background: var(--olive); }.avatar-3 { background: var(--accent); }.member-copy,.milestone-copy,.task-copy,.file-copy,.activity-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; }.member-name,.milestone-name,.task-title,.file-name { overflow: hidden; color: var(--ink); font-size: 23rpx; font-weight: 550; text-overflow: ellipsis; white-space: nowrap; }.member-meta,.milestone-meta,.task-meta,.file-meta,.activity-time { display: block; overflow: hidden; margin-top: 4rpx; color: var(--ink-subtle); font-size: 18rpx; text-overflow: ellipsis; white-space: nowrap; }.member-remove { color: var(--danger); font-size: 18rpx; }
.milestone-section { padding-bottom: 12rpx; }.milestone-mark,.task-check { display: flex; width: 34rpx; height: 34rpx; align-items: center; justify-content: center; flex: 0 0 34rpx; border: 1rpx solid var(--surface-muted); color: var(--ink-soft); font-size: 18rpx; }.milestone-in_progress .milestone-mark { border-color: var(--accent); color: var(--warning); background: var(--paper-warm); }.milestone-completed .milestone-mark,.task-done .task-check { border-color: var(--olive); color: var(--paper-warm); background: var(--olive); }.milestone-completed .milestone-name,.task-done .task-title { color: var(--ink-subtle); text-decoration: line-through; }
.task-desc { display: -webkit-box; overflow: hidden; margin-top: 5rpx; color: var(--ink-soft); font-size: 19rpx; line-height: 1.45; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }.task-check { border-radius: 50%; }.task-in_progress .task-check { border-color: var(--accent); background: var(--paper-warm); }.task-due.due-overdue { color: var(--danger); }.task-due.due-today { color: var(--ink-soft); }.task-due.due-tomorrow { color: var(--warning); }.task-row.due-overdue { background: transparent; }
.upload-state { display: flex; align-items: center; justify-content: center; gap: 10rpx; padding: 45rpx 0 26rpx; color: var(--ink-soft); font-size: 20rpx; }.file-kind { display: flex; width: 52rpx; height: 52rpx; align-items: center; justify-content: center; flex: 0 0 auto; color: var(--brand); background: var(--paper-rose); font: 600 16rpx/1 Georgia, serif; }.file-actions { display: flex; align-items: center; gap: 14rpx; }.file-manage { padding: 5rpx 8rpx; border: 1rpx solid var(--surface-muted); color: var(--ink-soft); font-size: 17rpx; }.file-open { color: var(--brand); font-size: 19rpx; }
.note-composer { margin-top: 20rpx; padding: 14rpx; border: 1rpx solid var(--surface-muted); background: var(--surface); }.note-composer textarea { width: 100%; min-height: 96rpx; color: var(--ink); font-size: 22rpx; line-height: 1.55; box-sizing: border-box; }.note-placeholder { color: var(--ink-faint); }.note-send { display: inline-flex; float: right; margin-top: 9rpx; padding: 10rpx 15rpx; color: var(--surface); background: var(--ink); font-size: 19rpx; }.note-send.disabled { opacity: .45; }.note-composer::after { display: block; clear: both; content: ''; }.activity-row { display: flex; gap: 13rpx; padding: 16rpx 0; border-top: 1rpx solid rgba(22, 25, 27, .08); }.activity-dot { width: 9rpx; height: 9rpx; flex: 0 0 auto; margin-top: 8rpx; border-radius: 50%; background: var(--accent); }.activity-task_completed,.activity-deal_status_updated { background: var(--olive); }.activity-file_shared { background: var(--brand); }.activity-content { color: var(--ink-soft); font-size: 21rpx; line-height: 1.55; }.activity-author { color: var(--ink); font-weight: 600; }
.project-guard { display: flex; gap: 8rpx; margin-top: 11rpx; color: var(--ink-soft); font-size: 18rpx; }.project-guard text:first-child { color: var(--brand); }.commercial-strip { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10rpx 20rpx; margin: 0 0 26rpx; padding: 20rpx 18rpx; border-top: 1rpx solid rgba(22, 25, 27, .13); border-bottom: 1rpx solid rgba(22, 25, 27, .13); background: var(--surface-muted); }.strip-label { display: block; color: var(--ink-soft); font: 600 15rpx/1.2 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .12em; }.strip-title { display: block; margin-top: 7rpx; color: var(--ink); font-size: 24rpx; font-weight: 600; }.strip-value { display: flex; align-items: flex-end; flex-direction: column; gap: 5rpx; color: var(--brand); font: 500 29rpx/1.1 Georgia, 'Times New Roman', serif; }.strip-value text + text { color: var(--ink-soft); font: 400 17rpx/1.2 system-ui, sans-serif; }.strip-copy { grid-column: 1 / -1; overflow: hidden; color: var(--ink-soft); font-size: 19rpx; line-height: 1.55; text-overflow: ellipsis; white-space: nowrap; }
.message-list { display: flex; flex-direction: column; gap: 18rpx; margin-top: 24rpx; }.message-row { display: flex; align-items: flex-start; gap: 12rpx; }.message-row.mine { flex-direction: row-reverse; }.message-avatar { display: flex; width: 42rpx; height: 42rpx; align-items: center; justify-content: center; flex: 0 0 auto; border-radius: 50%; color: var(--surface); background: var(--ink-soft); font-size: 19rpx; }.mine .message-avatar { background: var(--brand); }.message-body { display: flex; max-width: 78%; align-items: flex-start; flex-direction: column; gap: 5rpx; }.mine .message-body { align-items: flex-end; }.message-author,.message-time { color: var(--ink-subtle); font-size: 17rpx; }.message-content { padding: 13rpx 15rpx; border: 1rpx solid rgba(22, 25, 27, .08); color: var(--ink-soft); background: var(--page-bg); font-size: 21rpx; line-height: 1.55; }.mine .message-content { border-color: var(--ink-subtle); color: var(--surface); background: var(--ink); }.message-attachment { display: flex; max-width: 100%; align-items: center; gap: 8rpx; padding: 9rpx 11rpx; border: 1rpx solid var(--surface-muted); color: var(--brand); background: var(--surface); font-size: 18rpx; }.discussion-composer { margin-top: 24rpx; padding: 14rpx; border-top: 1rpx solid rgba(22, 25, 27, .12); background: var(--surface); }.discussion-composer textarea { width: 100%; min-height: 78rpx; color: var(--ink); font-size: 22rpx; line-height: 1.55; box-sizing: border-box; }.composer-actions { display: flex; align-items: center; justify-content: space-between; margin-top: 9rpx; }.composer-actions .note-send { float: none; margin-top: 0; }.attachment-action { display: inline-flex; padding: 8rpx 0; color: var(--ink-soft); font-size: 19rpx; }.pending-attachments { display: flex; flex-wrap: wrap; gap: 7rpx; margin-top: 8rpx; }.pending-attachments text { max-width: 220rpx; overflow: hidden; padding: 5rpx 7rpx; color: var(--ink-soft); background: var(--surface-muted); font-size: 17rpx; text-overflow: ellipsis; white-space: nowrap; }.message-retry-hint { display: block; margin-top: 9rpx; color: var(--danger); font-size: 17rpx; line-height: 1.4; }
.deliverable-list,.meeting-list { margin-top: 18rpx; }.deliverable-row,.meeting-row { display: flex; align-items: flex-start; gap: 13rpx; padding: 16rpx 0; border-top: 1rpx solid rgba(22, 25, 27, .08); }.meeting-soon { background: transparent; }.deliverable-status { display: flex; width: 36rpx; height: 36rpx; align-items: center; justify-content: center; flex: 0 0 auto; border: 1rpx solid var(--surface-muted); color: var(--ink-soft); font-size: 19rpx; }.deliverable-accepted { border-color: var(--olive); color: var(--surface); background: var(--olive); }.deliverable-revision_requested { border-color: var(--danger); color: var(--danger); background: var(--paper-warm); }.deliverable-copy,.meeting-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; }.deliverable-title,.meeting-title { color: var(--ink); font-size: 23rpx; font-weight: 550; }.deliverable-meta,.meeting-meta,.deliverable-desc { display: block; overflow: hidden; margin-top: 4rpx; color: var(--ink-subtle); font-size: 18rpx; line-height: 1.45; text-overflow: ellipsis; }.meeting-reminder { display: block; margin-top: 6rpx; color: var(--ink-soft); font-size: 17rpx; }.deliverable-file { margin-top: 7rpx; color: var(--brand); font-size: 18rpx; }.meeting-date { display: flex; width: 72rpx; align-items: flex-end; flex-direction: column; flex: 0 0 72rpx; color: var(--brand); font-family: Georgia, 'Times New Roman', serif; font-size: 21rpx; }.meeting-date text + text { margin-top: 3rpx; color: var(--ink-subtle); font-family: system-ui, sans-serif; font-size: 16rpx; }.meeting-status { flex: 0 0 auto; color: var(--ink-soft); font-size: 18rpx; }.file-restricted { display: inline-block; margin-top: 5rpx; color: var(--danger); font-size: 17rpx; }.delivery-attachment { width: 100%; margin-top: 10rpx; padding: 13rpx 14rpx; border: 1rpx dashed var(--surface-muted); box-sizing: border-box; }
.sheet-mask { position: fixed; z-index: 20; inset: 0; display: flex; align-items: flex-end; background: rgba(22, 25, 27, .44); }.sheet { width: 100%; max-height: 84vh; padding: 28rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius: 12rpx 12rpx 0 0; background: var(--surface); box-sizing: border-box; }.sheet-title { display: block; margin-top: 8rpx; color: var(--ink); font-family: Georgia, 'Times New Roman', serif; font-size: 34rpx; font-weight: 500; }.sheet-copy { display: block; margin-top: 12rpx; color: var(--ink-soft); font-size: 19rpx; line-height: 1.55; }.sheet-field-label { display: block; margin-top: 22rpx; color: var(--ink-soft); font-size: 18rpx; }.choice-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10rpx; margin-top: 10rpx; }.choice-grid.compact { grid-template-columns: repeat(2, minmax(0, 1fr)); }.choice-item { padding: 14rpx 10rpx; border: 1rpx solid var(--surface-muted); color: var(--ink-soft); background: var(--surface); font-size: 20rpx; text-align: center; }.choice-item.selected { border-color: var(--brand); color: var(--brand); background: var(--paper-warm); }.permission-toggle { display: flex; justify-content: space-between; margin-top: 18rpx; padding: 16rpx 0; border-top: 1rpx solid rgba(22, 25, 27, .1); border-bottom: 1rpx solid rgba(22, 25, 27, .1); color: var(--ink-soft); font-size: 21rpx; }.permission-toggle text + text { color: var(--ink-soft); font-size: 19rpx; }.permission-member-list { max-height: 310rpx; margin-top: 8rpx; }.permission-member { display: flex; align-items: center; justify-content: space-between; padding: 14rpx 0; border-bottom: 1rpx solid rgba(22, 25, 27, .08); color: var(--ink-soft); font-size: 21rpx; }.permission-member view { display: flex; flex-direction: column; gap: 3rpx; }.permission-member view text + text { color: var(--ink-subtle); font-size: 17rpx; }.permission-member > text { color: var(--ink-soft); font-size: 18rpx; }.permission-member.selected > text { color: var(--brand); }.sheet-input,.sheet-textarea,.picker-field { width: 100%; margin-top: 20rpx; padding: 15rpx; border: 1rpx solid var(--surface-muted); border-radius: 5rpx; color: var(--ink); background: var(--surface); font-size: 22rpx; box-sizing: border-box; }.sheet-textarea { height: 130rpx; }.picker-field { display: flex; justify-content: space-between; margin-top: 12rpx; color: var(--ink-soft); }.sheet-actions { display: flex; gap: 12rpx; margin-top: 24rpx; }.sheet-cancel,.sheet-submit { flex: 1; padding: 15rpx; border: 1rpx solid var(--surface-muted); color: var(--ink-soft); font-size: 22rpx; text-align: center; }.sheet-submit { border-color: var(--ink); color: var(--surface); background: var(--ink); }.sheet-submit.disabled { opacity: .55; }.member-sheet { min-height: 580rpx; }.sheet-head { display: flex; justify-content: space-between; }.sheet-close { padding: 0 8rpx; color: var(--ink-subtle); font-size: 38rpx; }.picker-loading { padding: 45rpx 0; color: var(--ink-soft); font-size: 21rpx; text-align: center; }.people-picker { height: 460rpx; margin-top: 10rpx; }.candidate-row { display: flex; align-items: center; gap: 12rpx; padding: 15rpx 0; border-bottom: 1rpx solid rgba(22, 25, 27, .08); }.candidate-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 3rpx; color: var(--ink); font-size: 22rpx; }.candidate-copy text + text { color: var(--ink-subtle); font-size: 18rpx; }.candidate-action { color: var(--brand); font-size: 19rpx; }
.member-role-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }.member-role-grid .choice-item { padding: 12rpx 5rpx; font-size: 18rpx; }

/* Project cockpit: a precise index to the work already happening in this room. */
.project-control-section { margin: 0 0 36rpx; padding: 3rpx 4rpx 0; border-top: 1rpx solid rgba(22, 25, 27, .13); border-bottom: 1rpx solid rgba(22, 25, 27, .13); }
.control-head { align-items: flex-end; padding: 26rpx 0 24rpx; }
.control-head .section-title { font-family: Georgia, 'Times New Roman', serif; font-size: 35rpx; font-weight: 500; }
.control-stage-copy { display: flex; align-items: flex-end; flex-direction: column; gap: 5rpx; color: var(--ink-soft); font-size: 17rpx; }
.control-stage-copy text + text { color: var(--brand); font: 500 23rpx/1.1 Georgia, 'Times New Roman', serif; }
.project-stage-line { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 0 -4rpx; border-top: 1rpx solid rgba(22, 25, 27, .10); border-bottom: 1rpx solid rgba(22, 25, 27, .10); }
.stage-step { position: relative; display: flex; min-width: 0; flex-direction: column; gap: 10rpx; padding: 18rpx 13rpx 19rpx; color: var(--ink-muted); }
.stage-step + .stage-step { border-left: 1rpx solid rgba(22, 25, 27, .08); }
.stage-mark { display: flex; width: 25rpx; height: 25rpx; align-items: center; justify-content: center; border: 1rpx solid var(--surface-muted); border-radius: 50%; color: var(--ink-subtle); font: 500 15rpx/1 Georgia, 'Times New Roman', serif; }
.stage-copy { display: flex; min-width: 0; flex-direction: column; gap: 5rpx; }.stage-copy text:first-child { overflow: hidden; color: inherit; font-size: 20rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }.stage-copy text + text { min-height: 30rpx; color: var(--ink-faint); font-size: 15rpx; line-height: 1.4; }
.stage-step.complete .stage-mark { border-color: var(--olive); color: var(--surface); background: var(--olive); }.stage-step.complete .stage-copy text:first-child { color: var(--olive); }.stage-step.active { background: var(--paper-rose); }.stage-step.active .stage-mark { border-color: var(--brand); color: var(--surface); background: var(--brand); }.stage-step.active .stage-copy text:first-child { color: var(--brand); }.stage-step.active .stage-copy text + text { color: var(--ink-soft); }
.control-ledger { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }.control-item { display: grid; grid-template-columns: 34rpx minmax(0, 1fr) 22rpx; gap: 10rpx; min-width: 0; align-items: flex-start; padding: 22rpx 13rpx 23rpx; border-bottom: 1rpx solid rgba(22, 25, 27, .09); }.control-item:nth-child(odd) { border-right: 1rpx solid rgba(22, 25, 27, .09); }.control-item:nth-last-child(-n + 2) { border-bottom: 0; }
.control-index { padding-top: 2rpx; color: var(--accent); font: 500 16rpx/1 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .04em; }.control-copy { display: flex; min-width: 0; flex-direction: column; }.control-label { color: var(--ink-soft); font: 600 15rpx/1.2 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .09em; }.control-value { display: block; overflow: hidden; margin-top: 9rpx; color: var(--ink); font: 500 24rpx/1.3 Georgia, 'Times New Roman', serif; text-overflow: ellipsis; white-space: nowrap; }.control-meta { display: block; overflow: hidden; margin-top: 7rpx; color: var(--ink-subtle); font-size: 17rpx; line-height: 1.4; text-overflow: ellipsis; white-space: nowrap; }.control-arrow { padding-top: 25rpx; color: var(--warning); font-size: 20rpx; text-align: right; }
.project-signal { display: flex; align-items: center; justify-content: space-between; gap: 18rpx; padding: 18rpx 13rpx 20rpx; border-top: 1rpx solid rgba(22, 25, 27, .09); background: var(--page-bg); }.signal-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 8rpx; }.signal-copy text + text { display: -webkit-box; overflow: hidden; color: var(--ink-soft); font-size: 19rpx; line-height: 1.45; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }.signal-action { flex: 0 0 auto; color: var(--brand); font-size: 18rpx; }

/* Startup is a live operational checklist, not a decorative onboarding card. */
.kickoff-section { margin: 0 0 36rpx; padding: 3rpx 4rpx 0; border-top: 1rpx solid rgba(22, 25, 27, .13); border-bottom: 1rpx solid rgba(22, 25, 27, .13); }
.kickoff-head { align-items: flex-end; padding: 25rpx 0 13rpx; }.kickoff-head .section-title { font-family: Georgia, 'Times New Roman', serif; font-size: 34rpx; font-weight: 500; }.kickoff-progress { display: flex; align-items: flex-end; flex-direction: column; gap: 4rpx; color: var(--ink-soft); font-size: 16rpx; }.kickoff-progress text:first-child { color: var(--brand); font: 500 26rpx/1 Georgia, 'Times New Roman', serif; }.kickoff-copy { display: block; max-width: 580rpx; padding-bottom: 20rpx; color: var(--ink-soft); font-size: 18rpx; line-height: 1.55; }
.kickoff-list { border-top: 1rpx solid rgba(22, 25, 27, .10); }.kickoff-row { display: grid; grid-template-columns: 42rpx minmax(0, 1fr) auto; gap: 13rpx; align-items: center; padding: 17rpx 8rpx 17rpx 0; border-bottom: 1rpx solid rgba(22, 25, 27, .08); }.kickoff-row:last-child { border-bottom: 0; }.kickoff-mark { display: flex; width: 30rpx; height: 30rpx; align-items: center; justify-content: center; border: 1rpx solid var(--surface-muted); color: var(--ink-subtle); font: 500 16rpx/1 ui-monospace, SFMono-Regular, Menlo, monospace; }.kickoff-item-copy { display: flex; min-width: 0; flex-direction: column; gap: 5rpx; }.kickoff-item-copy text:first-child { overflow: hidden; color: var(--ink); font-size: 22rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }.kickoff-item-copy text + text { overflow: hidden; color: var(--ink-subtle); font-size: 17rpx; line-height: 1.35; text-overflow: ellipsis; white-space: nowrap; }.kickoff-action { padding-left: 9rpx; color: var(--brand); font-size: 18rpx; }.kickoff-row.complete .kickoff-mark { border-color: var(--olive); color: var(--surface); background: var(--olive); }.kickoff-row.complete .kickoff-item-copy text:first-child { color: var(--olive); }.kickoff-row.complete .kickoff-action { color: var(--ink-soft); }

/* Meeting room: a calm run-of-show, not another generic settings list. */
.meeting-room-section { padding: 0; border: 0; border-radius: 0; background: transparent; }
.meeting-room-section > .section-head { padding: 4rpx 4rpx 22rpx; border-bottom: 1rpx solid rgba(22, 25, 27, .12); }
.meeting-room-section .section-title { font-family: Georgia, 'Times New Roman', serif; font-size: 33rpx; font-weight: 500; }
.meeting-brief { display: grid; grid-template-columns: 86rpx minmax(0,1fr); column-gap: 18rpx; margin-top: 22rpx; padding: 22rpx 20rpx 19rpx; border: 1rpx solid rgba(90, 37, 48, .19); background: var(--surface); }
.meeting-brief.brief-soon { border-color: rgba(90, 37, 48, .38); background: var(--paper-warm); }
.meeting-brief-date { display: flex; align-items: flex-end; flex-direction: column; padding: 4rpx 16rpx 0 0; border-right: 1rpx solid rgba(22, 25, 27, .10); color: var(--brand); font-family: Georgia, 'Times New Roman', serif; font-size: 25rpx; line-height: 1.1; }
.meeting-brief-date text + text { margin-top: 8rpx; color: var(--ink-soft); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 16rpx; letter-spacing: .04em; }
.meeting-brief-copy { display: flex; min-width: 0; flex-direction: column; }
.meeting-brief-label,.meeting-ledger-label { display: block; color: var(--warning); font: 600 15rpx/1.2 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .12em; }
.meeting-brief-title { display: block; overflow: hidden; margin-top: 9rpx; color: var(--ink); font-family: Georgia, 'Times New Roman', serif; font-size: 29rpx; font-weight: 500; line-height: 1.28; text-overflow: ellipsis; white-space: nowrap; }
.meeting-brief-meta,.meeting-brief-agenda { display: block; overflow: hidden; margin-top: 7rpx; color: var(--ink-soft); font-size: 18rpx; line-height: 1.45; text-overflow: ellipsis; white-space: nowrap; }
.meeting-brief-agenda { color: var(--ink-soft); white-space: normal; }
.meeting-brief-actions { display: flex; grid-column: 2; flex-wrap: wrap; gap: 12rpx; align-items: center; margin-top: 14rpx; }
.meeting-brief-reminder { color: var(--warning); font-size: 17rpx; }
.meeting-link-action,.meeting-copy-action { color: var(--brand); font-size: 18rpx; }
.meeting-link-action { padding-bottom: 1rpx; border-bottom: 1rpx solid rgba(90, 37, 48, .32); }
.meeting-complete-action { margin-left: auto; padding: 7rpx 10rpx; border: 1rpx solid var(--ink); color: var(--surface); background: var(--ink); font-size: 17rpx; }
.meeting-ledger { margin-top: 44rpx; border-top: 1rpx solid rgba(22, 25, 27, .11); }
.meeting-ledger-label { padding: 18rpx 4rpx 9rpx; color: var(--ink-soft); }
.meeting-room-section .meeting-row { gap: 16rpx; padding: 19rpx 4rpx; border-top: 1rpx solid rgba(22, 25, 27, .08); background: transparent; }
.meeting-room-section .meeting-row.meeting-soon { background: transparent; }
.meeting-room-section .meeting-date { width: 74rpx; flex-basis: 74rpx; padding-right: 13rpx; border-right: 1rpx solid rgba(22, 25, 27, .08); color: var(--brand); font-size: 21rpx; }
.meeting-room-section .meeting-title { font-family: Georgia, 'Times New Roman', serif; font-size: 24rpx; font-weight: 500; }
.meeting-room-section .meeting-meta { margin-top: 6rpx; color: var(--ink-subtle); }
.meeting-agenda { display: -webkit-box; overflow: hidden; margin-top: 5rpx; color: var(--ink-soft); font-size: 18rpx; line-height: 1.45; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.meeting-copy-action { align-self: center; padding: 6rpx 0; }
.meeting-history { opacity: .72; }
.meeting-history .meeting-title { color: var(--ink-soft); }
.meeting-empty { display: flex; align-items: center; flex-direction: column; gap: 5rpx; margin-top: 22rpx; padding: 52rpx 20rpx; border-top: 1rpx solid rgba(22, 25, 27, .10); border-bottom: 1rpx solid rgba(22, 25, 27, .10); }
.meeting-empty text:first-child { color: var(--ink); font-family: Georgia, 'Times New Roman', serif; font-size: 27rpx; }.meeting-empty text + text { color: var(--ink-soft); font-size: 19rpx; }
.meeting-sheet { overflow-y: auto; padding-top: 30rpx; }.meeting-sheet .sheet-copy { max-width: 560rpx; }.meeting-sheet .sheet-field-label { margin-top: 20rpx; color: var(--ink-soft); font: 600 17rpx/1.2 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .08em; }.meeting-sheet .sheet-field-label text { color: var(--ink-muted); font-family: system-ui, sans-serif; font-weight: 400; letter-spacing: 0; }.meeting-sheet .sheet-input,.meeting-sheet .sheet-textarea { margin-top: 10rpx; }.meeting-type-grid { grid-template-columns: repeat(3, minmax(0,1fr)); }.meeting-type-grid .choice-item { padding: 13rpx 6rpx; font-size: 18rpx; }.meeting-time-grid { display: grid; grid-template-columns: 1.2fr .8fr; gap: 10rpx; }.meeting-time-grid .picker-field { margin-top: 10rpx; }.meeting-sheet .sheet-actions { margin-top: 28rpx; }
@media (max-width: 360px) { .project-stage-line { grid-template-columns: repeat(2, minmax(0, 1fr)); }.stage-step:nth-child(3) { border-left: 0; }.stage-step:nth-child(-n + 2) { border-bottom: 1rpx solid rgba(22, 25, 27, .08); }.control-item { grid-template-columns: 28rpx minmax(0, 1fr) 16rpx; padding-right: 9rpx; padding-left: 9rpx; }.control-item:nth-child(odd) { border-right: 1rpx solid rgba(22, 25, 27, .09); }.control-value { font-size: 21rpx; }.control-meta { font-size: 15rpx; }.kickoff-row { grid-template-columns: 36rpx minmax(0, 1fr) auto; gap: 8rpx; }.kickoff-mark { width: 27rpx; height: 27rpx; font-size: 14rpx; }.kickoff-item-copy text:first-child { font-size: 20rpx; }.kickoff-item-copy text + text { font-size: 15rpx; }.kickoff-action { padding-left: 3rpx; font-size: 16rpx; }.meeting-brief { grid-template-columns: 76rpx minmax(0,1fr); column-gap: 12rpx; padding-right: 14rpx; padding-left: 14rpx; }.meeting-brief-title { font-size: 26rpx; }.meeting-brief-actions { gap: 8rpx; }.meeting-complete-action { margin-left: 0; }.meeting-type-grid .choice-item { font-size: 16rpx; } }
@keyframes spin { to { transform: rotate(360deg); } }

/* 项目工作台是信息密度最高的页面：标题、动作和长文本必须各自守住列宽。 */
.page {
  width: 100%;
  min-width: 0;
  overflow-x: hidden;
}
.project-header,
.title-row,
.project-title,
.section-head,
.section-head > view:first-child,
.focus-head,
.focus-head > view:first-child,
.summary-row,
.message-row,
.message-body,
.meeting-brief,
.meeting-brief-copy,
.meeting-brief-actions,
.file-row,
.activity-row {
  min-width: 0;
}
.project-header,
.section-head > view:first-child,
.focus-head > view:first-child,
.message-body,
.meeting-brief-copy { overflow: hidden; }
.title-row { gap: 12rpx; }
.project-title {
  display: block;
  flex: 1;
  max-width: none;
  overflow: hidden;
  text-overflow: ellipsis;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.project-status,
.focus-count,
.section-note,
.text-action,
.row-action,
.meeting-status { flex: 0 0 auto; white-space: nowrap; }
.project-meta,
.project-guard { max-width: 100%; overflow-wrap: anywhere; word-break: break-word; }
.section-head { gap: 12rpx; }
.summary-cell { overflow: hidden; }
.summary-value { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.focus-copy,
.member-copy,
.milestone-copy,
.task-copy,
.file-copy,
.activity-copy,
.signal-copy,
.strip-copy,
.kickoff-item-copy,
.deliverable-copy,
.meeting-copy,
.candidate-copy { min-width: 0; }
.focus-action,
.signal-action,
.kickoff-action,
.member-remove,
.file-actions,
.candidate-action { flex: 0 0 auto; }
.strip-copy,
.message-content,
.message-attachment,
.activity-content,
.deliverable-desc,
.meeting-agenda { overflow-wrap: anywhere; word-break: break-word; }
.message-body { max-width: 78%; }
.message-content,
.message-attachment { max-width: 100%; box-sizing: border-box; }
.message-attachment { min-width: 0; overflow: hidden; }
.meeting-brief-date,
.meeting-date { flex: 0 0 auto; }
.meeting-brief-actions { flex-wrap: wrap; }
.meeting-complete-action { margin-left: auto; white-space: nowrap; }
.sheet { max-width: 100%; overflow-y: auto; box-sizing: border-box; }
.choice-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.permission-toggle,
.permission-member { min-width: 0; }
.permission-toggle > text:first-child,
.permission-member > view { min-width: 0; flex: 1; overflow: hidden; }
.permission-member > text { flex: 0 0 auto; white-space: nowrap; }

@media (max-width: 360px) {
  .page { padding-right: 18rpx; padding-left: 18rpx; }
  .project-title { font-size: 37rpx; }
  .summary-cell { padding-right: 7rpx; padding-left: 7rpx; font-size: 16rpx; }
  .focus-strip { padding-right: 12rpx; padding-left: 12rpx; }
  .section { padding-right: 16rpx; padding-left: 16rpx; }
  .meeting-brief { grid-template-columns: 70rpx minmax(0, 1fr); column-gap: 10rpx; padding-right: 12rpx; padding-left: 12rpx; }
  .meeting-complete-action { margin-left: 0; }
}
</style>
