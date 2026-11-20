<template>
  <view class="network-detail-root">
    <view v-if="loading" class="state-page"
      ><view class="loading-dot" /><text>正在打开…</text></view
    >
    <view v-else-if="!group" class="state-page" @tap="loadDetail"
      ><image src="/static/icons/users.svg" mode="aspectFit" /><text
        >社群暂时不可用</text
      ><text class="state-action">点击重试</text></view
    >
    <view v-else class="page" :style="a11yStyle">
      <view class="cover-hero" :style="coverStyle">
        <view class="cover-decoration decoration-one" /><view
          class="cover-decoration decoration-two"
        />
        <view class="cover-topline"
          ><text class="cover-label">{{
            groupTypeLabel(group.group_type || group.type)
          }}</text
          ><view class="cover-top-actions"
            ><text
              v-if="group.joined"
              class="cover-manage"
              @tap.stop="goGroupChat"
              >群聊</text
            ><text
              v-if="group.can_manage"
              class="cover-manage"
              @tap.stop="goManageCenter"
              >运营台</text
            ><text
              v-if="group.can_manage"
              class="cover-manage"
              @tap.stop="openManage"
              >成员</text
            ><text class="cover-code">{{ groupShortName(group) }}</text></view
          ></view
        >
        <image
          class="hero-icon"
          src="/static/icons/users.svg"
          mode="aspectFit"
        />
        <text class="hero-title">{{ group.name }}</text>
        <text class="hero-desc">{{ group.description }}</text>
        <view class="hero-meta"
          ><text
            >{{ group.city || "全国" }} ·
            {{ group.industry || "行业交流" }}</text
          ><text
            >{{
              formatCount(
                group.active_member_count ??
                  group.member_count ??
                  group.memberCount,
              )
            }}
            位成员</text
          ></view
        >
      </view>

      <view class="summary-card">
        <view class="summary-stats"
          ><view
            ><text class="summary-num">{{
              formatCount(
                group.active_member_count ??
                  group.member_count ??
                  group.memberCount,
              )
            }}</text
            ><text class="summary-label">社群成员</text></view
          ><view class="summary-divider" /><view
            ><text class="summary-num">{{
              group.activity_count ?? group.activityCount ?? 0
            }}</text
            ><text class="summary-label">近期动态</text></view
          ><view class="summary-divider" /><view
            ><text class="summary-num">{{
              group.branch_count ?? group.branchCount ?? 0
            }}</text
            ><text class="summary-label">分会</text></view
          ></view
        >
        <view class="join-row"
          ><text class="join-hint">{{
            group.joined
              ? `你在${joinedBranchName || "社群"}，可以开始发动态`
              : group.join_pending
                ? "申请已提交，等待社群管理员确认"
                : group.join_mode === "approval"
                  ? "提交申请后，管理员会先了解你的参与方向"
                  : "加入后能发动态，也能参加分会活动"
          }}</text
          ><view
            class="join-button"
            :class="{ joined: group.joined, pending: group.join_pending }"
            @tap="handleJoinAction"
            ><text>{{
              group.joined
                ? "已加入"
                : group.join_pending
                  ? "申请中"
                  : "加入社群"
            }}</text></view
          ></view
        >
      </view>

      <view
        v-if="group.branches && group.branches.length"
        class="branch-section"
      >
        <view class="section-heading"
          ><view
            ><text class="section-eyebrow">分会</text
            ><text class="section-title">分会网络</text></view
          ><text class="section-link"
            >{{ group.branches.length }} 个分会</text
          ></view
        >
        <scroll-view class="branch-scroll" scroll-x show-scrollbar="false"
          ><view class="branch-row"
            ><view
              class="branch-card"
              :class="{
                selected:
                  group.joined_branch_id === branch.id ||
                  group.joinedBranchId === branch.id,
              }"
              v-for="branch in group.branches"
              :key="branch.id"
              @tap="selectBranch(branch)"
              ><view class="branch-mark">＋</view
              ><view class="branch-copy"
                ><text class="branch-name">{{ branch.name }}</text
                ><text class="branch-meta"
                  >{{ branch.city }} ·
                  {{ formatCount(branch.member_count) }} 人</text
                ></view
              ><text
                v-if="
                  group.joined_branch_id === branch.id ||
                  group.joinedBranchId === branch.id
                "
                class="branch-selected"
                >我的分会</text
              ><text v-else class="branch-arrow mm-chevron"></text></view
            ></view
          ></scroll-view
        >
      </view>

      <view v-if="group.events && group.events.length" class="events-section">
        <view class="section-heading"
          ><view
            ><text class="section-eyebrow">活动</text
            ><text class="section-title">接下来见</text></view
          ><text class="section-link">{{ group.events.length }} 场</text></view
        >
        <view class="event-list"
          ><view
            v-for="event in group.events"
            :key="event.id || event._id"
            :id="'event-' + (event.id || event._id)"
            class="event-card"
            ><view class="event-date"
              ><text>{{ eventMonth(event.starts_at) }}</text
              ><text>{{ eventDay(event.starts_at) }}</text></view
            ><view class="event-copy"
              ><text class="event-title">{{ event.title }}</text
              ><text v-if="event.intro" class="event-intro">{{
                event.intro
              }}</text
              ><text class="event-meta"
                >{{ eventTime(event.starts_at) }} ·
                {{ event.location || "线上" }}</text
              ><text class="event-capacity"
                >{{ event.signup_count || 0 }} 人已报名<text
                  v-if="event.capacity"
                >
                  · 限 {{ event.capacity }} 人</text
                ><text v-if="event.waitlist_count">
                  · 候补 {{ event.waitlist_count }} 人</text
                ><text v-if="event.checkin_count">
                  · 已签到 {{ event.checkin_count }} 人</text
                ></text
              ><text v-if="event.waitlisted" class="event-waiting"
                >你在候补第 {{ event.waitlist_position || 1 }} 位</text
              ><text
                v-if="event.status === 'finished' && event.recap"
                class="event-recap"
                >复盘：{{ event.recap }}</text
              ></view
            ><view
              v-if="group.joined"
              class="event-action"
              :class="{
                signed: event.signed_up,
                waiting: event.waitlisted,
                pending: eventBusy(event),
                disabled:
                  event.status !== 'upcoming' ||
                  (!event.can_signup &&
                    !event.can_waitlist &&
                    !event.signed_up &&
                    !event.waitlisted),
              }"
              @tap.stop="toggleEventSignup(event)"
              ><text>{{
                eventBusy(event)
                  ? "处理中…"
                  : event.signed_up
                    ? "已报名"
                    : event.waitlisted
                      ? "候补中"
                      : event.status !== "upcoming"
                        ? "已结束"
                        : event.can_signup
                          ? "报名"
                          : event.can_waitlist
                            ? "加入候补"
                            : "名额已满"
              }}</text></view
            ><view v-else class="event-action disabled"><text>加入后报名</text></view
            ></view
          ></view
        >
      </view>

      <view v-if="group.opportunities && group.opportunities.length" class="opportunity-section">
        <view class="section-heading"><view><text class="section-eyebrow">机会板</text><text class="section-title">正在寻找的合作</text></view><text v-if="group.joined" class="section-link" @tap="openOpportunitySheet">发布机会</text></view>
        <view class="opportunity-list"><view v-for="item in group.opportunities.slice(0, 3)" :key="item.id || item._id" class="opportunity-card"><view class="opportunity-top"><text class="opportunity-type">{{ opportunityTypeLabel(item.opportunity_type) }}</text><text class="opportunity-status" :class="{ closed: item.status !== 'open' }">{{ item.status === 'open' ? '开放中' : '已结束' }}</text></view><text class="opportunity-title">{{ item.title }}</text><text v-if="item.content" class="opportunity-copy">{{ item.content }}</text><view class="opportunity-meta"><text>{{ item.author?.nickname || '社群成员' }}</text><text v-if="item.deadline_at">截至 {{ simpleDate(item.deadline_at) }}</text><text v-if="item.can_manage && item.status === 'open'" class="opportunity-close" @tap="closeOpportunity(item)">结束征集</text></view></view></view>
      </view>

      <view class="content-tabs"
        ><text
          :class="{ active: activeTab === 'activity' }"
          @tap="activeTab = 'activity'"
          >群内动态</text
        ><text
          :class="{ active: activeTab === 'members' }"
          @tap="activeTab = 'members'"
          >成员
          {{
            group.active_member_count ??
            group.member_count ??
            group.memberCount ??
            group.members?.length ??
            0
          }}</text
        ></view
      >

      <view v-if="activeTab === 'activity'" class="activity-section">
        <view class="feed-toolbar"
          ><scroll-view
            class="feed-filter-scroll"
            scroll-x
            show-scrollbar="false"
            ><view class="feed-filter-row"
              ><text
                v-for="filter in postFilters"
                :key="filter.value"
                class="feed-filter"
                :class="{ active: postFilter === filter.value }"
                @tap="postFilter = filter.value"
                >{{ filter.label }}</text
              ></view
            ></scroll-view
          ><view class="feed-sort" @tap="toggleFeedSort"
            ><text>{{ feedSort === "latest" ? "最新" : "最热" }}</text><text class="mm-caret"></text></view
          ></view
        >
        <view v-if="group.joined" class="post-composer"
          ><view class="composer-avatar">我</view
          ><view class="composer-main">
            <textarea
              v-model="postContent"
              class="composer-input"
              maxlength="500"
              auto-height
              placeholder="说说你想找的合作、资源或活动…"
              placeholder-class="composer-placeholder"
            /><view class="composer-footer"
              ><scroll-view
                class="post-type-scroll"
                scroll-x
                show-scrollbar="false"
                ><view class="post-type-row"
                  ><text
                    v-for="type in postTypes"
                    :key="type.value"
                    class="post-type-chip"
                    :class="{ active: postType === type.value }"
                    @tap="postType = type.value"
                    >{{ type.label }}</text
                  ></view
                ></scroll-view
              ><text class="composer-counter">{{ postContent.length }}/500</text
              ><view
                class="composer-send"
                :class="{ disabled: !postContent.trim() || posting }"
                @tap="createPost"
                ><text>{{ posting ? "…" : "发布" }}</text></view
              ></view
            ></view
          ></view
        >
        <view v-else class="join-prompt"
          ><view class="prompt-icon"
            ><image src="/static/icons/chat.svg" mode="aspectFit" /></view
          ><view class="prompt-copy"
            ><text>加入社群，和大家聊起来</text
            ><text>发布项目、分享经验，或找合作伙伴</text></view
          ><text class="prompt-action" @tap="openJoinSheet">加入</text></view
        >
        <view v-if="!group.posts || !group.posts.length" class="empty-card"
          ><image src="/static/icons/chat.svg" mode="aspectFit" /><text
            >这里还没有动态</text
          ><text v-if="group.joined" class="empty-hint"
            >先发一条动态，让大家认识你</text
          ></view
        >
        <view v-else class="post-list"
          ><view class="post-card" v-for="post in visiblePosts" :key="post._id"
            ><view class="post-author"
              ><view
                class="post-avatar"
                :style="{ background: avatarColor(post.author?.id) }"
                ><text>{{ getInitial(post.author?.nickname) }}</text></view
              ><view class="post-author-copy"
                ><view class="post-name-line"
                  ><text class="post-name">{{
                    post.author?.nickname || "社群成员"
                  }}</text
                  ><text
                    class="post-type-tag"
                    :class="`type-${post.post_type || post.postType || 'general'}`"
                    >{{ postTypeLabel(post.post_type || post.postType) }}</text
                  ></view
                ><text class="post-meta"
                  >{{ post.author?.company || "平台成员" }} ·
                  {{ formatTime(post.created_at) }}</text
                ></view
              ><text class="post-more" @tap.stop="showPostMenu(post)"
                >···</text
              ></view
            ><text class="post-content">{{ post.content }}</text
            ><view v-if="post.accepted_answer" class="accepted-answer"><text class="accepted-label">已采纳</text><text>{{ post.accepted_answer.author?.nickname || '社群成员' }}：{{ post.accepted_answer.content }}</text></view
            ><view class="post-actions"
              ><view
                class="post-action"
                :class="{ liked: post.liked, disabled: postBusy(post) }"
                @tap="likePost(post)"
                ><image
                  src="/static/icons/heart.svg"
                  mode="aspectFit"
                /><text>{{ post.like_count || 0 }}</text></view
              ><view
                class="post-action"
                :class="{ active: activeCommentPostId === post._id }"
                @tap="toggleComments(post)"
                ><image src="/static/icons/chat.svg" mode="aspectFit" /><text>{{
                  post.comment_count || 0
                }}</text></view
              ><text class="post-action-hint">{{
                postTypeHint(post.post_type || post.postType)
              }}</text></view
            ><view
              v-if="activeCommentPostId === post._id"
              class="comment-thread"
              ><view v-if="commentsLoading" class="comment-loading"
                >正在打开评论…</view
              ><view v-else-if="!comments.length" class="comment-empty"
                >还没有评论，来做第一个回应</view
              ><view v-else class="comment-list"
                ><view
                  class="comment-item"
                  v-for="comment in comments"
                  :key="comment._id"
                  ><view
                    class="comment-avatar"
                    :style="{ background: avatarColor(comment.author?.id) }"
                    >{{ getInitial(comment.author?.nickname) }}</view
                  ><view class="comment-copy"
                    ><text class="comment-author">{{
                      comment.author?.nickname || "社群成员"
                    }}</text
                    ><text class="comment-content">{{
                      comment.content
                    }}</text><text v-if="post.can_accept_answer && (post.post_type || post.postType) === 'question' && post.accepted_comment_id !== comment._id" class="accept-answer" @tap="acceptAnswer(post, comment)">采纳答案</text></view
                  ><text class="comment-time">{{
                    formatTime(comment.created_at)
                  }}</text></view
                ></view
              ><view v-if="group.joined" class="comment-compose"
                ><input
                  v-model="commentDraft"
                  class="comment-input"
                  placeholder="回复这条动态…"
                  confirm-type="send"
                  @confirm="submitComment(post)"
                /><view class="comment-send" @tap="submitComment(post)"
                  >发送</view
                ></view
              ></view
            ></view
          ><view
            v-if="group.posts.length && !visiblePosts.length"
            class="empty-card compact-empty"
            ><text>这个分类还没有动态</text
            ><text class="empty-hint" @tap="postFilter = 'all'"
              >查看全部动态</text
            ></view
          ></view
        >
      </view>

      <view v-else class="members-section"
        ><view class="member-toolbar"
          ><view
            ><text class="member-toolbar-title">社群成员</text
            ><text class="member-toolbar-desc"
              >先看看大家最近在聊什么</text
            ></view
          ><text class="member-toolbar-count"
            >{{
              group.active_member_count ??
              group.member_count ??
              group.memberCount ??
              0
            }}
            人</text
          ></view
        ><view class="member-grid"
          ><view
            class="member-card"
            v-for="member in group.members || []"
            :key="member.id"
            @tap="goProfile(member.id)"
            @longpress="showMemberMenu(member)"
            ><view
              class="member-avatar"
              :style="{ background: avatarColor(member.id) }"
              ><text>{{ getInitial(member.nickname) }}</text></view
            ><text class="member-name">{{ member.nickname }}</text
            ><text class="member-company">{{
              member.company || member.title || "社群成员"
            }}</text
            ><view
              v-if="member.role === 'admin' || member.role === 'owner'"
              class="member-role"
              >管理员</view
            ><view
              class="member-connect"
              :class="{ disabled: memberBusy(member) }"
              @tap.stop="toggleMemberFollow(member)"
              ><text>{{
                memberBusy(member)
                  ? "处理中…"
                  : member.followed
                    ? "已关注"
                    : "+ 关注"
              }}</text></view
            ></view
          ></view
        ><view v-if="!group.members?.length" class="empty-card"
          ><image src="/static/icons/users.svg" mode="aspectFit" /><text
            >成员信息暂不可见</text
          ></view
        ></view
      >

      <view v-if="group.joined" class="leave-link" @tap="leaveGroup"
        >退出社群</view
      >
      <view style="height: 44rpx" />
    </view>

    <view v-if="showJoinSheet" class="sheet-mask" @tap="closeJoinSheet"
      ><view class="join-sheet" @tap.stop
        ><view class="sheet-handle" /><text class="sheet-kicker">加入社群</text
        ><text class="sheet-title">先选你想参与的方向</text
        ><text class="sheet-desc"
          >申请发送给群主审核，通过前不会开放成员私有资料或社群对话。</text
        ><text class="sheet-label"
          >选择分会 <text class="sheet-optional">可选</text></text
        ><scroll-view
          class="sheet-branch-scroll"
          scroll-x
          show-scrollbar="false"
          ><view class="sheet-branch-row"
            ><view
              v-for="branch in group?.branches || []"
              :key="branch.id"
              class="sheet-branch"
              :class="{ active: selectedBranchId === branch.id }"
              @tap="selectedBranchId = branch.id"
              ><text>{{ branch.name }}</text
              ><text
                >{{ branch.city }} ·
                {{ formatCount(branch.member_count) }}人</text
              ></view
            ></view
          ></scroll-view
        ><text class="sheet-label">你希望在这里获得什么</text
        ><view class="intent-grid"
          ><text
            v-for="intent in joinIntents"
            :key="intent"
            class="intent-chip"
            :class="{ active: joinIntent === intent }"
            @tap="joinIntent = intent"
            >{{ intent }}</text
          ></view
        ><textarea v-model="joinDescription" maxlength="400" placeholder="请说说你能提供什么、希望开展什么合作，可直接粘贴介绍" style="width:100%;min-height:120px;font-size:16px;line-height:1.7;padding:12px;box-sizing:border-box;border:1px solid #A39E94" /><button role="checkbox" :aria-checked="joinConsent" @tap="joinConsent=!joinConsent" style="font-size:14px;white-space:normal;line-height:1.7;margin:12px 0">{{joinConsent?'☑':'□'}} 同意向本社群群主发送本次申请必要信息</button><view
          class="sheet-confirm"
          :class="{ disabled: joining }"
          @tap="confirmJoin"
          ><text>{{ joining ? "加入中…" : "提交加入申请" }}</text></view
        ><text class="sheet-cancel" @tap="closeJoinSheet">先看看</text></view
      ></view
    >
    <view
      v-if="showBranchSheet && selectedBranch"
      class="sheet-mask"
      @tap="showBranchSheet = false"
      ><view class="branch-sheet" @tap.stop
        ><view class="sheet-handle" /><text class="sheet-kicker">分会</text
        ><text class="sheet-title">{{ selectedBranch.name }}</text
        ><text class="sheet-desc">{{
          selectedBranch.intro || "在这里认识同城伙伴，参加线下交流。"
        }}</text
        ><view class="branch-sheet-stats"
          ><text>{{ selectedBranch.city }}</text
          ><text
            >{{ formatCount(selectedBranch.member_count) }} 位成员</text
          ></view
        ><view
          v-if="!group.joined"
          class="sheet-confirm"
          @tap="openJoinFromBranch"
          >加入并选择此分会</view
        ><text class="sheet-cancel" @tap="showBranchSheet = false"
          >关闭</text
        ></view
      ></view
    >
    <view v-if="showManageSheet" class="sheet-mask" @tap="closeManage"
      ><view class="manage-sheet" @tap.stop
        ><view class="sheet-handle" /><view class="manage-header"
          ><view
            ><text class="sheet-kicker">COMMUNITY MANAGEMENT</text
            ><text class="sheet-title">成员管理</text></view
          ><text class="manage-count"
            >{{ managedMembers.length }} 人</text
          ></view
        ><text class="sheet-desc"
          >管理员可以调整成员身份，也可以移出不再参与的成员。</text
        ><view v-if="manageLoading" class="manage-loading"
          ><view class="loading-dot" /><text>正在加载成员…</text></view
        ><view v-else-if="!managedMembers.length" class="manage-empty"
          >暂时没有可管理的成员</view
        ><scroll-view v-else class="manage-list" scroll-y
          ><view
            v-for="member in managedMembers"
            :key="member.id"
            class="manage-member"
            ><view
              class="manage-avatar"
              :style="{ background: avatarColor(member.id) }"
              ><text>{{ getInitial(member.nickname) }}</text></view
            ><view class="manage-member-copy"
              ><view class="manage-name-line"
                ><text class="manage-name">{{ member.nickname }}</text
                ><text v-if="member.role === 'owner'" class="role-badge owner"
                  >群主</text
                ><text v-else-if="member.role === 'admin'" class="role-badge"
                  >管理员</text
                ></view
              ><text class="manage-meta">{{
                member.company || member.title || "社群成员"
              }}</text></view
            ><view
              v-if="member.role !== 'owner' && member.id !== group.created_by"
              class="manage-actions"
              ><text class="manage-action" @tap="toggleMemberRole(member)">{{
                member.role === "admin" ? "撤销管理员" : "设为管理员"
              }}</text
              ><text class="manage-action danger" @tap="removeMember(member)"
                >移出</text
              ></view
            ></view
          ></scroll-view
        ><text class="sheet-cancel" @tap="closeManage">完成</text></view
      ></view
    >
    <view v-if="showOpportunitySheet" class="sheet-mask" @tap="showOpportunitySheet = false"><view class="join-sheet" @tap.stop><view class="sheet-handle" /><text class="sheet-kicker">OPPORTUNITY BOARD</text><text class="sheet-title">发布一条合作机会</text><input v-model="opportunityForm.title" class="opportunity-input" maxlength="100" placeholder="例如：寻找首批联合验证伙伴" /><textarea v-model="opportunityForm.content" class="opportunity-textarea" maxlength="1000" auto-height placeholder="说明项目阶段、希望对方提供什么，以及下一步如何开始。" /><view class="intent-grid"><text v-for="item in opportunityTypes" :key="item.value" class="intent-chip" :class="{ active: opportunityForm.opportunity_type === item.value }" @tap="opportunityForm.opportunity_type = item.value">{{ item.label }}</text></view><view class="sheet-confirm" :class="{ disabled: opportunitySaving }" @tap="submitOpportunity"><text>{{ opportunitySaving ? '发布中…' : '发布到机会板' }}</text></view><text class="sheet-cancel" @tap="showOpportunitySheet = false">取消</text></view></view>
  </view>
</template>

<script setup>
/**
 * 社群详情页。页面只负责加载数据、定位分享链接里的活动和页面跳转；
 * 各块业务逻辑在 hooks/network-detail/*，展示用的纯函数在 utils/network-detail。
 */
import { onLoad, onReady, onShareAppMessage, onShareTimeline } from "@dcloudio/uni-app";
import { computed, nextTick, ref } from "vue";
import { bridge } from "@/api/bridge";
import { a11yStyle } from "@/utils/accessibility";
import { useNavTitle } from "@/hooks/useNavTitle";
import { toastError } from "@/utils/feedback";
import { useUserStore } from "@/stores/user";
import { requirePageLogin } from "@/utils/require-login";
import {
  JOIN_INTENTS as joinIntents,
  OPPORTUNITY_TYPES as opportunityTypes,
  POST_FILTERS as postFilters,
  POST_TYPES as postTypes,
  avatarColor,
  coverColor,
  eventDay,
  eventKey,
  eventMonth,
  eventTime,
  formatCount,
  formatTime,
  getInitial,
  groupShortName,
  groupTypeLabel,
  opportunityTypeLabel,
  postTypeHint,
  postTypeLabel,
  simpleDate,
} from "@/utils/network-detail";
import { useGroupMembership } from "@/hooks/network-detail/useGroupMembership";
import { useGroupFeed } from "@/hooks/network-detail/useGroupFeed";
import { useGroupEvents } from "@/hooks/network-detail/useGroupEvents";
import { useGroupOpportunities } from "@/hooks/network-detail/useGroupOpportunities";
import { useGroupMembers } from "@/hooks/network-detail/useGroupMembers";
useNavTitle("titles.networkDetail");

const groupId = ref("");
const requestedEventId = ref("");
const pageReady = ref(false);
const userStore = useUserStore();
const group = ref(null);
const loading = ref(true);
const activeTab = ref("activity");

const {
  joining,
  showJoinSheet,
  showBranchSheet,
  selectedBranch,
  selectedBranchId,
  joinIntent,
  joinDescription,
  joinConsent,
  openJoinSheet,
  closeJoinSheet,
  selectBranch,
  openJoinFromBranch,
  confirmJoin,
  leaveGroup,
  handleJoinAction,
} = useGroupMembership({ group, groupId });
const {
  postContent,
  postType,
  postFilter,
  feedSort,
  posting,
  visiblePosts,
  activeCommentPostId,
  comments,
  commentsLoading,
  commentDraft,
  toggleFeedSort,
  postBusy,
  createPost,
  likePost,
  toggleComments,
  submitComment,
  acceptAnswer,
  showPostMenu,
} = useGroupFeed({ group, groupId });
const { eventBusy, toggleEventSignup } = useGroupEvents({ group, groupId, openJoinSheet });
const {
  showOpportunitySheet,
  opportunitySaving,
  opportunityForm,
  openOpportunitySheet,
  submitOpportunity,
  closeOpportunity,
} = useGroupOpportunities({ group, groupId, openJoinSheet });
const {
  showManageSheet,
  manageLoading,
  managedMembers,
  memberBusy,
  toggleMemberFollow,
  showMemberMenu,
  openManage,
  closeManage,
  toggleMemberRole,
  removeMember,
} = useGroupMembers({ group, groupId });

const joinedBranchName = computed(() => {
  const branchId = group.value?.joined_branch_id || group.value?.joinedBranchId;
  return group.value?.branches?.find((branch) => branch.id === branchId)?.name || "";
});
const coverStyle = computed(() => ({ background: coverColor(group.value) }));

async function loadDetail() {
  if (!(await requirePageLogin(userStore, "登录后才能查看社群详情"))) return;
  if (!groupId.value) return;
  loading.value = true;
  try {
    group.value = await bridge.network.groupDetail(groupId.value);
  } catch {
    toastError("社群加载失败，请稍后重试");
  } finally {
    loading.value = false;
    void focusRequestedEvent();
  }
}
onLoad((query) => {
  groupId.value = query?.id || "";
  requestedEventId.value = /^[a-zA-Z0-9_-]+$/.test(String(query?.event_id || "")) ? query.event_id : "";
  loadDetail();
});
onReady(() => {
  pageReady.value = true;
  void focusRequestedEvent();
});

/** 从活动分享链接（?event_id=）进入时，数据和页面都就绪后滚动到对应活动，只滚一次。 */
async function focusRequestedEvent() {
  if (
    !pageReady.value ||
    loading.value ||
    !requestedEventId.value ||
    !group.value?.events?.some((event) => eventKey(event) === requestedEventId.value)
  )
    return;
  const eventId = requestedEventId.value;
  requestedEventId.value = "";
  await nextTick();
  // #ifdef H5
  document.getElementById("event-" + eventId)?.scrollIntoView({ block: "center", behavior: "smooth" });
  // #endif
  // #ifndef H5
  const query = uni.createSelectorQuery();
  query.select("#event-" + eventId).boundingClientRect();
  query.selectViewport().scrollOffset();
  query.exec(([rect, viewport]) => {
    if (rect) uni.pageScrollTo({ scrollTop: Math.max(0, rect.top + (viewport?.scrollTop || 0) - 64), duration: 250 });
  });
  // #endif
}

onShareAppMessage(() => ({
  title: group.value?.name ? `加入${group.value.name}，认识更多合作伙伴` : "加入一个真实活跃的社群",
  path: `/pages/network/detail?id=${encodeURIComponent(groupId.value)}`,
}));
onShareTimeline(() => ({
  title: group.value?.name ? `${group.value.name}｜社群` : "加入一个真实活跃的社群",
  query: `id=${encodeURIComponent(groupId.value)}`,
}));

function goGroupChat() {
  if (group.value?.joined)
    uni.navigateTo({
      url: `/pages/network/group-chat?id=${encodeURIComponent(groupId.value)}&name=${encodeURIComponent(group.value?.name || "")}`,
    });
}
function goManageCenter() {
  if (group.value?.can_manage) uni.navigateTo({ url: `/pages/network/manage?id=${encodeURIComponent(groupId.value)}` });
}
function goProfile(id) {
  uni.navigateTo({ url: `/pages/profile/index?id=${id}` });
}
</script>

<style scoped lang="scss">
.network-detail-root {
  min-height: 100vh;
}
.page {
  min-height: 100vh;
  padding-bottom: 120rpx;
  color: var(--ink);
  background: var(--page-bg);
}
.cover-hero {
  position: relative;
  overflow: hidden;
  min-height: 300rpx;
  padding: 25rpx 24rpx 28rpx;
  color: #fff;
  box-sizing: border-box;
}
.cover-hero::after {
  position: absolute;
  right: -100rpx;
  bottom: -170rpx;
  width: 430rpx;
  height: 430rpx;
  border: 1rpx solid rgba(255, 255, 255, 0.2);
  border-radius: 50%;
  content: "";
  box-shadow:
    0 0 0 40rpx rgba(255, 255, 255, 0.04),
    0 0 0 80rpx rgba(255, 255, 255, 0.03);
}
.cover-decoration {
  position: absolute;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
}
.decoration-one {
  top: -80rpx;
  right: 80rpx;
  width: 210rpx;
  height: 210rpx;
}
.decoration-two {
  bottom: 38rpx;
  right: 330rpx;
  width: 56rpx;
  height: 56rpx;
  background: rgba(213, 189, 138, 0.18);
}
.cover-topline {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: rgba(255, 255, 255, 0.74);
  font-size: 17rpx;
}
.cover-top-actions {
  display: flex;
  align-items: center;
  gap: 14rpx;
}
.cover-manage {
  padding: 7rpx 10rpx;
  border: 1rpx solid rgba(255, 255, 255, 0.28);
  border-radius: 10rpx;
  color: #fff;
  background: rgba(255, 255, 255, 0.1);
  font-size: 17rpx;
}
.cover-code {
  font-family: monospace;
  letter-spacing: 0.06em;
}
.hero-icon {
  position: relative;
  z-index: 1;
  width: 48rpx;
  height: 48rpx;
  margin-top: 30rpx;
  filter: brightness(0) invert(1);
  opacity: 0.9;
}
.hero-title {
  position: relative;
  z-index: 1;
  display: block;
  margin-top: 10rpx;
  color: #fff;
  font-size: 42rpx;
  font-weight: 600;
  letter-spacing: -0.05em;
}
.hero-desc {
  position: relative;
  z-index: 1;
  display: block;
  max-width: 650rpx;
  margin-top: 10rpx;
  color: rgba(255, 255, 255, 0.7);
  font-size: 22rpx;
  line-height: 1.5;
}
.hero-meta {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-top: 18rpx;
  color: rgba(255, 255, 255, 0.68);
  font-size: 18rpx;
}
.summary-card {
  position: relative;
  z-index: 2;
  margin: -24rpx 24rpx 22rpx;
  padding: 22rpx 20rpx 18rpx;
  border: 1rpx solid var(--surface-muted);
  border-radius: 8rpx;
  background: var(--surface);
  box-shadow: none;
}
.summary-stats {
  display: flex;
  align-items: center;
  justify-content: space-around;
  text-align: center;
}
.summary-stats > view {
  display: flex;
  flex: 1;
  flex-direction: column;
}
.summary-num {
  color: var(--ink-soft);
  font-size: 32rpx;
  font-weight: 600;
}
.summary-label {
  margin-top: 5rpx;
  color: var(--ink-muted);
  font-size: 19rpx;
}
.summary-stats > .summary-divider {
  display: block;
  width: 1rpx;
  height: 42rpx;
  flex: 0 0 auto;
  background: var(--surface-muted);
}
.join-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-top: 18rpx;
  padding-top: 16rpx;
  border-top: 1rpx solid var(--surface-muted);
}
.join-hint {
  min-width: 0;
  color: var(--ink-muted);
  font-size: 19rpx;
}
.join-button {
  min-width: 126rpx;
  padding: 13rpx 20rpx;
  border-radius: 8rpx;
  color: #fff;
  background: var(--brand);
  font-size: 21rpx;
  font-weight: 700;
  text-align: center;
}
.join-button.joined {
  color: var(--olive);
  background: rgba(82,97,83,.10);
}
.branch-section,
.activity-section,
.members-section {
  margin: 0 24rpx;
}
.section-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 14rpx;
}
.section-eyebrow {
  display: block;
  color: var(--ink-muted);
  font-family: monospace;
  font-size: 17rpx;
  font-weight: 700;
  letter-spacing: 0.1em;
}
.section-title {
  display: block;
  margin-top: 7rpx;
  color: var(--ink);
  font-size: 30rpx;
  font-weight: 600;
}
.section-link {
  color: var(--ink-subtle);
  font-size: 20rpx;
}
.branch-scroll {
  margin: 0 -24rpx;
  padding: 0 24rpx 3rpx;
  white-space: nowrap;
}
.branch-row {
  display: inline-flex;
  gap: 10rpx;
}
.branch-card {
  display: flex;
  align-items: center;
  width: 315rpx;
  padding: 14rpx;
  border: 1rpx solid var(--surface-muted);
  border-radius: 6rpx;
  background: var(--surface);
  box-shadow: none;
  box-sizing: border-box;
}
.branch-card.selected {
  border-color: var(--ink-subtle);
  background: var(--surface);
}
.branch-mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44rpx;
  height: 44rpx;
  margin-right: 11rpx;
  border-radius: 6rpx;
  color: var(--brand);
  background: var(--paper-warm);
  font-size: 27rpx;
}
.branch-copy {
  min-width: 0;
  flex: 1;
}
.branch-name,
.branch-meta {
  display: block;
}
.branch-name {
  overflow: hidden;
  color: var(--ink-soft);
  font-size: 21rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.branch-meta {
  margin-top: 5rpx;
  color: var(--ink-muted);
  font-size: 17rpx;
}
.branch-arrow {
  color: var(--ink-faint);
  font-size: 23rpx;
}
.branch-selected {
  padding: 5rpx 8rpx;
  border-radius: 7rpx;
  color: var(--brand);
  background: var(--page-bg);
  font-size: 15rpx;
  white-space: nowrap;
}
.events-section {
  margin: 25rpx 24rpx 0;
}
.opportunity-section { margin: 25rpx 24rpx 0; }.opportunity-list { display: flex; flex-direction: column; gap: 10rpx; }.opportunity-card { padding: 16rpx; border: 1rpx solid var(--surface-muted); border-radius: 6rpx; background: var(--surface); }.opportunity-top,.opportunity-meta { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }.opportunity-type { padding: 4rpx 8rpx; border-radius: 5rpx; color: var(--brand); background: var(--paper-warm); font-size: 16rpx; }.opportunity-status { color: var(--olive); font-size: 17rpx; }.opportunity-status.closed { color: var(--ink-muted); }.opportunity-title { display: block; margin-top: 10rpx; color: var(--ink); font-size: 22rpx; font-weight: 600; }.opportunity-copy { display: -webkit-box; overflow: hidden; margin-top: 7rpx; color: var(--ink-muted); font-size: 18rpx; line-height: 1.5; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }.opportunity-meta { margin-top: 11rpx; color: var(--ink-muted); font-size: 16rpx; }.opportunity-close { margin-left: auto; color: var(--brand); }
.event-list {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}
.event-card {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 14rpx;
  border: 1rpx solid var(--surface-muted);
  border-radius: 6rpx;
  background: var(--surface);
  box-shadow: none;
}
.event-date {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 67rpx;
  height: 67rpx;
  flex: 0 0 auto;
  border-radius: 6rpx;
  color: var(--brand);
  background: var(--paper-warm);
}
.event-date text:first-child {
  font-size: 15rpx;
}
.event-date text:last-child {
  margin-top: 2rpx;
  font-size: 27rpx;
  font-weight: 600;
}
.event-copy {
  min-width: 0;
  flex: 1;
}
.event-title,
.event-intro,
.event-meta,
.event-capacity {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.event-title {
  color: var(--ink-soft);
  font-size: 21rpx;
  font-weight: 600;
}
.event-intro {
  margin-top: 5rpx;
  color: var(--ink-faint);
  font-size: 17rpx;
}
.event-meta {
  margin-top: 6rpx;
  color: var(--brand);
  font-size: 16rpx;
}
.event-capacity {
  margin-top: 4rpx;
  color: var(--ink-muted);
  font-size: 15rpx;
}
.event-action {
  flex: 0 0 auto;
  padding: 9rpx 12rpx;
  border-radius: 6rpx;
  color: #fff;
  background: var(--brand);
  font-size: 17rpx;
  font-weight: 700;
}
.event-action.signed {
  color: var(--olive);
  background: rgba(82,97,83,.10);
}
.event-action.disabled {
  color: var(--ink-faint);
  background: var(--page-bg);
}
.event-action.pending {
  opacity: 0.55;
  pointer-events: none;
}
.event-waiting {
  display: block;
  margin-top: 5rpx;
  color: var(--warning);
  font-size: 16rpx;
}
.event-action.waiting {
  color: var(--warning);
  background: rgba(164,123,66,.12);
}
.content-tabs {
  display: flex;
  gap: 26rpx;
  margin: 25rpx 24rpx 14rpx;
  border-bottom: 1rpx solid var(--surface-muted);
}
.content-tabs text {
  position: relative;
  padding-bottom: 12rpx;
  color: var(--ink-muted);
  font-size: 23rpx;
}
.content-tabs text.active {
  color: var(--brand);
  font-weight: 600;
}
.content-tabs text.active::after {
  position: absolute;
  right: 0;
  bottom: -1rpx;
  left: 0;
  height: 4rpx;
  border-radius: 3rpx;
  background: var(--brand);
  content: "";
}
.post-composer {
  display: flex;
  align-items: flex-end;
  gap: 10rpx;
  margin-bottom: 13rpx;
  padding: 14rpx;
  border: 1rpx solid var(--surface-muted);
  border-radius: 6rpx;
  background: var(--surface);
}
.composer-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 50rpx;
  height: 50rpx;
  flex: 0 0 auto;
  border-radius: 6rpx;
  color: #fff;
  background: var(--brand);
  font-size: 19rpx;
  font-weight: 700;
}
.composer-input {
  min-height: 50rpx;
  flex: 1;
  color: var(--ink-soft);
  font-size: 21rpx;
  line-height: 1.5;
}
.composer-placeholder {
  color: var(--ink-muted);
}
.composer-send {
  padding: 10rpx 15rpx;
  border-radius: 6rpx;
  color: #fff;
  background: var(--brand);
  font-size: 20rpx;
  font-weight: 700;
}
.composer-send.disabled {
  opacity: 0.4;
}
.join-prompt {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 13rpx;
  padding: 16rpx;
  border: 1rpx solid var(--surface-muted);
  border-radius: 6rpx;
  background: var(--surface);
}
.prompt-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 47rpx;
  height: 47rpx;
  border-radius: 6rpx;
  background: var(--page-bg);
}
.prompt-icon image {
  width: 25rpx;
  height: 25rpx;
  opacity: 0.7;
}
.prompt-copy {
  min-width: 0;
  flex: 1;
}
.prompt-copy text {
  display: block;
}
.prompt-copy text:first-child {
  color: var(--ink-subtle);
  font-size: 21rpx;
  font-weight: 700;
}
.prompt-copy text:last-child {
  margin-top: 5rpx;
  color: var(--ink-faint);
  font-size: 18rpx;
}
.prompt-action {
  color: var(--brand);
  font-size: 20rpx;
  font-weight: 700;
}
.post-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}
.post-card {
  padding: 19rpx;
  border: 1rpx solid var(--surface-muted);
  border-radius: 8rpx;
  background: var(--surface);
  box-shadow: none;
}
.post-author {
  display: flex;
  align-items: center;
}
.post-avatar,
.member-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6rpx;
  color: #fff;
}
.post-avatar {
  width: 56rpx;
  height: 56rpx;
  margin-right: 11rpx;
}
.post-avatar text,
.member-avatar text {
  font-size: 23rpx;
  font-weight: 600;
}
.post-author-copy {
  min-width: 0;
  flex: 1;
}
.post-name,
.post-meta {
  display: block;
}
.post-name {
  color: var(--ink-soft);
  font-size: 23rpx;
  font-weight: 700;
}
.post-meta {
  margin-top: 5rpx;
  overflow: hidden;
  color: var(--ink-muted);
  font-size: 17rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.post-more {
  color: var(--ink-faint);
  font-size: 22rpx;
}
.post-content {
  display: block;
  margin: 15rpx 0 14rpx;
  color: var(--ink-soft);
  font-size: 24rpx;
  line-height: 1.6;
}
.post-actions {
  display: flex;
  align-items: center;
  gap: 22rpx;
  padding-top: 12rpx;
  border-top: 1rpx solid var(--surface-muted);
}
.accepted-answer { display: flex; gap: 8rpx; margin-top: 14rpx; padding: 11rpx 12rpx; border-left: 3rpx solid var(--olive); color: var(--ink-soft); background: var(--page-bg); font-size: 18rpx; line-height: 1.45; }.accepted-label { flex: 0 0 auto; color: var(--olive); font-weight: 700; }.accept-answer { display: inline-block; margin-top: 7rpx; color: var(--brand); font-size: 17rpx; }
.post-action {
  display: flex;
  align-items: center;
  gap: 5rpx;
  color: var(--ink-faint);
  font-size: 18rpx;
}
.post-action.disabled,
.member-connect.disabled {
  opacity: 0.5;
  pointer-events: none;
}
.post-action image {
  width: 24rpx;
  height: 24rpx;
  opacity: 0.55;
}
.post-action-hint {
  margin-left: auto;
  color: var(--ink-faint);
  font-size: 17rpx;
}
.member-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12rpx;
}
.member-card {
  position: relative;
  padding: 20rpx 16rpx;
  border: 1rpx solid var(--surface-muted);
  border-radius: 6rpx;
  background: var(--surface);
  text-align: center;
}
.member-avatar {
  width: 68rpx;
  height: 68rpx;
  margin: 0 auto 10rpx;
}
.member-name,
.member-company {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.member-name {
  color: var(--ink-soft);
  font-size: 23rpx;
  font-weight: 700;
}
.member-company {
  margin-top: 5rpx;
  color: var(--ink-muted);
  font-size: 17rpx;
}
.member-role {
  position: absolute;
  top: 10rpx;
  right: 10rpx;
  padding: 4rpx 7rpx;
  border-radius: 6rpx;
  color: var(--warning);
  background: rgba(164,123,66,.12);
  font-size: 14rpx;
}
.empty-card,
.state-page {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--ink-subtle);
}
.empty-card {
  min-height: 200rpx;
  border: 1rpx solid var(--surface-muted);
  border-radius: 8rpx;
  background: var(--surface);
  font-size: 21rpx;
}
.empty-card image,
.state-page image {
  width: 48rpx;
  height: 48rpx;
  margin-bottom: 13rpx;
  opacity: 0.35;
}
.empty-hint {
  margin-top: 8rpx;
  color: var(--ink-faint);
  font-size: 18rpx;
}
.leave-link {
  margin: 24rpx auto 0;
  color: var(--ink-muted);
  font-size: 19rpx;
  text-align: center;
}
.state-page {
  min-height: 100vh;
  gap: 8rpx;
  font-size: 22rpx;
}
.state-action {
  color: var(--brand);
  font-size: 20rpx;
}
.loading-dot {
  width: 38rpx;
  height: 38rpx;
  margin-bottom: 13rpx;
  border: 4rpx solid var(--surface-muted);
  border-top-color: var(--brand);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.feed-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
  margin-bottom: 12rpx;
}
.feed-filter-scroll {
  min-width: 0;
  flex: 1;
  white-space: nowrap;
}
.feed-filter-row {
  display: inline-flex;
  gap: 8rpx;
}
.feed-filter {
  padding: 8rpx 14rpx;
  border: 1rpx solid var(--surface-muted);
  border-radius: 6rpx;
  color: var(--ink-subtle);
  background: var(--surface);
  font-size: 18rpx;
  white-space: nowrap;
}
.feed-filter.active {
  border-color: var(--brand);
  color: var(--brand);
  background: var(--paper-warm);
  font-weight: 700;
}
.feed-sort {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  color: var(--brand);
  font-size: 18rpx;
}
.feed-sort .mm-caret { margin-left: 8rpx; }
.composer-main {
  min-width: 0;
  flex: 1;
}
.composer-footer {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-top: 10rpx;
}
.post-type-scroll {
  min-width: 0;
  flex: 1;
  white-space: nowrap;
}
.post-type-row {
  display: inline-flex;
  gap: 7rpx;
}
.post-type-chip {
  padding: 6rpx 10rpx;
  border-radius: 8rpx;
  color: var(--ink-subtle);
  background: var(--paper-warm);
  font-size: 16rpx;
  white-space: nowrap;
}
.post-type-chip.active {
  color: var(--brand);
  background: var(--paper-warm);
}
.composer-counter {
  flex: 0 0 auto;
  color: var(--ink-muted);
  font-size: 15rpx;
}
.post-name-line {
  display: flex;
  align-items: center;
  gap: 8rpx;
}
.post-type-tag {
  padding: 4rpx 7rpx;
  border-radius: 6rpx;
  color: var(--brand);
  background: var(--paper-warm);
  font-size: 14rpx;
  white-space: nowrap;
}
.post-type-tag.type-experience {
  color: var(--olive);
  background: rgba(82,97,83,.10);
}
.post-type-tag.type-event {
  color: var(--warning);
  background: rgba(164,123,66,.12);
}
.post-type-tag.type-question {
  color: var(--danger);
  background: rgba(158,59,59,.08);
}
.post-action.liked,
.post-action.active {
  color: var(--brand);
}
.post-action.liked image,
.post-action.active image {
  opacity: 1;
}
.compact-empty {
  min-height: 120rpx;
  margin-top: 12rpx;
}
.compact-empty .empty-hint {
  color: var(--brand);
}
.comment-thread {
  margin-top: 14rpx;
  padding: 13rpx;
  border-radius: 6rpx;
  background: var(--page-bg);
}
.comment-loading,
.comment-empty {
  color: var(--ink-muted);
  font-size: 17rpx;
  text-align: center;
}
.comment-list {
  display: flex;
  flex-direction: column;
  gap: 11rpx;
}
.comment-item {
  display: flex;
  align-items: flex-start;
  gap: 8rpx;
}
.comment-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34rpx;
  height: 34rpx;
  flex: 0 0 auto;
  border-radius: 11rpx;
  color: #fff;
  font-size: 15rpx;
  font-weight: 700;
}
.comment-copy {
  min-width: 0;
  flex: 1;
}
.comment-author {
  display: block;
  color: var(--ink-soft);
  font-size: 17rpx;
  font-weight: 700;
}
.comment-content {
  display: block;
  margin-top: 3rpx;
  color: var(--ink-soft);
  font-size: 18rpx;
  line-height: 1.4;
}
.comment-time {
  color: var(--ink-muted);
  font-size: 15rpx;
}
.comment-compose {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-top: 12rpx;
  padding-top: 10rpx;
  border-top: 1rpx solid var(--surface-muted);
}
.comment-input {
  min-width: 0;
  flex: 1;
  height: 54rpx;
  padding: 0 12rpx;
  border: 1rpx solid var(--surface-muted);
  border-radius: 6rpx;
  color: var(--ink-soft);
  background: var(--surface);
  font-size: 18rpx;
  box-sizing: border-box;
}
.comment-send {
  padding: 9rpx 13rpx;
  border-radius: 6rpx;
  color: #fff;
  background: var(--brand);
  font-size: 17rpx;
}
.member-toolbar {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 14rpx;
}
.member-toolbar-title,
.member-toolbar-desc {
  display: block;
}
.member-toolbar-title {
  color: var(--ink-soft);
  font-size: 24rpx;
  font-weight: 600;
}
.member-toolbar-desc {
  margin-top: 5rpx;
  color: var(--ink-muted);
  font-size: 17rpx;
}
.member-toolbar-count {
  color: var(--brand);
  font-size: 19rpx;
}
.member-connect {
  display: inline-block;
  margin-top: 12rpx;
  padding: 6rpx 12rpx;
  border-radius: 6rpx;
  color: var(--brand);
  background: var(--paper-warm);
  font-size: 17rpx;
}
.sheet-mask {
  position: fixed;
  z-index: 20;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: flex-end;
  background: rgba(22, 25, 27, 0.38);
}
.join-sheet,
.branch-sheet,
.manage-sheet {
  width: 100%;
  padding: 17rpx 24rpx 26rpx;
  border-radius: 8rpx 8rpx 0 0;
  background: var(--surface);
  box-sizing: border-box;
}
.sheet-handle {
  width: 68rpx;
  height: 7rpx;
  margin: 0 auto 20rpx;
  border-radius: 5rpx;
  background: var(--paper-rose);
}
.sheet-kicker {
  display: block;
  color: var(--ink-muted);
  font-family: monospace;
  font-size: 16rpx;
  font-weight: 700;
  letter-spacing: 0.1em;
}
.sheet-title {
  display: block;
  margin-top: 8rpx;
  color: var(--ink);
  font-size: 29rpx;
  font-weight: 600;
}
.sheet-desc {
  display: block;
  margin-top: 8rpx;
  color: var(--ink-muted);
  font-size: 19rpx;
  line-height: 1.5;
}
.sheet-label {
  display: block;
  margin-top: 19rpx;
  color: var(--ink-soft);
  font-size: 20rpx;
  font-weight: 700;
}
.sheet-optional {
  color: var(--ink-muted);
  font-size: 16rpx;
  font-weight: 400;
}
.sheet-branch-scroll {
  margin: 10rpx -24rpx 0;
  padding: 0 24rpx;
  white-space: nowrap;
}
.sheet-branch-row {
  display: inline-flex;
  gap: 9rpx;
}
.sheet-branch {
  display: flex;
  flex-direction: column;
  min-width: 190rpx;
  padding: 12rpx;
  border: 1rpx solid var(--surface-muted);
  border-radius: 6rpx;
  color: var(--brand);
  background: var(--surface);
  box-sizing: border-box;
}
.sheet-branch text:first-child {
  font-size: 19rpx;
  font-weight: 700;
}
.sheet-branch text:last-child {
  margin-top: 5rpx;
  color: var(--ink-muted);
  font-size: 16rpx;
}
.sheet-branch.active {
  border-color: var(--brand);
  background: var(--paper-warm);
}
.intent-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 9rpx;
  margin-top: 10rpx;
}
.intent-chip {
  padding: 9rpx 15rpx;
  border: 1rpx solid var(--surface-muted);
  border-radius: 6rpx;
  color: var(--ink-subtle);
  background: var(--surface);
  font-size: 18rpx;
}
.intent-chip.active {
  border-color: var(--brand);
  color: var(--brand);
  background: var(--paper-warm);
}
.sheet-confirm {
  margin-top: 22rpx;
  padding: 14rpx;
  border-radius: 6rpx;
  color: #fff;
  background: var(--brand);
  font-size: 21rpx;
  font-weight: 700;
  text-align: center;
}
.sheet-confirm.disabled {
  opacity: 0.45;
  pointer-events: none;
}
.sheet-cancel {
  display: block;
  margin-top: 15rpx;
  color: var(--ink-muted);
  font-size: 18rpx;
  text-align: center;
}
.opportunity-input,.opportunity-textarea { display: block; width: 100%; margin-top: 16rpx; padding: 13rpx 0; border-bottom: 1rpx solid var(--surface-muted); color: var(--ink-soft); font-size: 21rpx; box-sizing: border-box; }.opportunity-textarea { min-height: 150rpx; line-height: 1.55; }
.branch-sheet-stats {
  display: flex;
  gap: 20rpx;
  margin-top: 17rpx;
  color: var(--brand);
  font-size: 19rpx;
}
.manage-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
}
.manage-count {
  color: var(--brand);
  font-size: 20rpx;
}
.manage-list {
  max-height: 620rpx;
  margin: 16rpx -24rpx 0;
  padding: 0 24rpx;
  box-sizing: border-box;
}
.manage-member {
  display: flex;
  align-items: center;
  gap: 11rpx;
  padding: 14rpx 0;
  border-bottom: 1rpx solid var(--surface-muted);
}
.manage-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 57rpx;
  height: 57rpx;
  flex: 0 0 auto;
  border-radius: 6rpx;
  color: #fff;
}
.manage-avatar text {
  font-size: 22rpx;
  font-weight: 700;
}
.manage-member-copy {
  min-width: 0;
  flex: 1;
}
.manage-name-line {
  display: flex;
  align-items: center;
  gap: 7rpx;
}
.manage-name {
  overflow: hidden;
  color: var(--ink-soft);
  font-size: 21rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.manage-meta {
  display: block;
  margin-top: 5rpx;
  overflow: hidden;
  color: var(--ink-muted);
  font-size: 17rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.role-badge {
  padding: 4rpx 7rpx;
  border-radius: 6rpx;
  color: var(--brand);
  background: var(--paper-warm);
  font-size: 14rpx;
  white-space: nowrap;
}
.role-badge.owner {
  color: var(--warning);
  background: rgba(164,123,66,.12);
}
.manage-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8rpx;
  flex: 0 0 auto;
}
.manage-action {
  color: var(--brand);
  font-size: 16rpx;
  white-space: nowrap;
}
.manage-action.danger {
  color: var(--danger);
}
.manage-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  min-height: 200rpx;
  color: var(--ink-muted);
  font-size: 18rpx;
}
.manage-loading .loading-dot {
  width: 28rpx;
  height: 28rpx;
  margin: 0;
}
.manage-empty {
  padding: 70rpx 0;
  color: var(--ink-muted);
  font-size: 19rpx;
  text-align: center;
}
.hero-icon {
  display: block;
  object-fit: contain;
}
.prompt-icon image,
.empty-card image,
.state-page image,
.post-action image {
  display: block;
  object-fit: contain;
}
.event-recap {
  display: block;
  margin-top: 6rpx;
  overflow: hidden;
  color: var(--ink-subtle);
  font-size: 16rpx;
  line-height: 1.45;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 视觉收口：社群页用分组强调色，不让蓝色承担所有状态。 */
.network-detail-root,
.page {
  color: var(--ink);
  background: var(--page-bg);
}
.cover-topline,
.cover-manage {
  color: rgba(255, 255, 255, 0.92);
}
.summary-card,
.branch-card,
.event-card,
.post-composer,
.post-card,
.member-card,
.empty-card {
  border-color: var(--surface-muted);
  box-shadow: none;
}
.branch-card.selected {
  border-color: rgba(82,97,83,.10);
  background: var(--page-bg);
}
.branch-mark,
.prompt-icon,
.composer-avatar {
  color: var(--olive);
  background: rgba(82,97,83,.10);
}
.branch-selected,
.section-link,
.feed-sort,
.member-toolbar-count,
.manage-count,
.state-action {
  color: var(--olive);
}
.event-date {
  color: var(--warning);
  background: var(--paper-warm);
}
.event-action,
.composer-send,
.comment-send,
.sheet-confirm {
  color: #fff;
  background: var(--olive);
  border-radius: 8rpx;
}
.event-action.signed,
.event-action.waiting {
  color: var(--olive);
  background: rgba(82,97,83,.10);
}
.content-tabs text.active {
  color: var(--olive);
}
.content-tabs text.active::after {
  background: var(--olive);
}
.post-type-chip.active,
.post-type-tag,
.feed-filter.active,
.member-connect {
  color: var(--olive);
  background: rgba(82,97,83,.10);
  border-color: rgba(82,97,83,.10);
}
.post-type-tag.type-experience {
  color: var(--olive);
  background: rgba(82,97,83,.10);
}
.post-type-tag.type-event {
  color: var(--warning);
  background: var(--paper-warm);
}
.post-type-tag.type-question {
  color: var(--brand);
  background: var(--page-bg);
}
.post-action.liked,
.post-action.active {
  color: var(--olive);
}
.loading-dot {
  border-color: var(--surface-muted);
  border-top-color: var(--olive);
}
.join-sheet,
.branch-sheet,
.manage-sheet {
  border-radius: 8rpx 8rpx 0 0;
}
.sheet-branch.active,
.intent-chip.active {
  border-color: rgba(82,97,83,.10);
  color: var(--olive);
  background: rgba(82,97,83,.10);
}
.role-badge {
  color: var(--olive);
  background: rgba(82,97,83,.10);
}
.role-badge.owner,
.member-role {
  color: var(--warning);
  background: var(--paper-warm);
}
.comment-send {
  padding: 9rpx 13rpx;
}

/* 社群详情包含多个横向滚动区和动态内容，所有非滚动列都要能收缩。 */
.network-detail-root,
.page {
  width: 100%;
  min-width: 0;
  overflow-x: hidden;
  box-sizing: border-box;
}
.cover-topline,
.cover-top-actions,
.hero-meta,
.section-heading,
.event-card,
.opportunity-top,
.opportunity-meta,
.post-author,
.post-name-line,
.member-toolbar,
.manage-header {
  min-width: 0;
}
.cover-label,
.hero-title,
.hero-desc,
.hero-meta > text,
.section-heading > view:first-child,
.opportunity-title,
.opportunity-copy,
.post-name,
.post-content,
.member-toolbar > view:first-child {
  min-width: 0;
  max-width: 100%;
}
.cover-label,
.hero-title,
.hero-desc,
.opportunity-title,
.opportunity-copy,
.post-content {
  overflow-wrap: anywhere;
  word-break: break-word;
}
.cover-label,
.hero-meta > text:first-child,
.section-heading > view:first-child,
.post-author-copy,
.member-toolbar > view:first-child {
  flex: 1;
  overflow: hidden;
}
.cover-top-actions {
  max-width: 72%;
  flex: 0 1 auto;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.hero-meta > text:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hero-meta > text:last-child,
.section-link,
.event-action,
.branch-selected,
.post-more,
.member-toolbar-count { flex: 0 0 auto; }
.section-heading { gap: 14rpx; }
.branch-card { flex: 0 0 315rpx; }
.event-copy,
.opportunity-card,
.post-author-copy,
.comment-copy { min-width: 0; }
.event-copy,
.opportunity-card,
.post-author-copy { overflow: hidden; }
.opportunity-meta { flex-wrap: wrap; }
.opportunity-meta > text:first-child { min-width: 0; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.post-name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.post-more { margin-left: 8rpx; }
.accepted-answer,
.comment-content { min-width: 0; overflow-wrap: anywhere; word-break: break-word; }
.content-tabs { min-width: 0; }
.join-sheet,
.branch-sheet,
.manage-sheet { max-width: 100%; max-height: 84vh; overflow-y: auto; }
.manage-member-copy,
.manage-name-line { min-width: 0; }
.manage-name { flex: 1; min-width: 0; }
.manage-actions { flex: 0 0 auto; }

@media (max-width: 360px) {
  .member-grid { grid-template-columns: minmax(0, 1fr); }
  .content-tabs { gap: 17rpx; }
  .cover-top-actions { max-width: 78%; gap: 8rpx; }
  .cover-manage { padding-right: 7rpx; padding-left: 7rpx; }
}
</style>
