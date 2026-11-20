import { streamCustomerServiceChat, streamDirectMessage, streamMockText } from './streaming'

export function createNetworkBridges({ adapt, useMock, delay, ensureLogin, createClientMessageId, http, mock }) {
  return {
    // 社区
    community: {
      topics: adapt(() => mock.communityService.topics(), () => http.get('/community/topics')),
      posts: adapt((p) => mock.communityService.posts(p), (p) => http.get('/community/posts', p)),
      postDetail: adapt((id) => mock.communityService.postDetail(id), (id) => http.get(`/community/posts/${id}`)),
      createPost: adapt((d) => mock.communityService.createPost(d), (d) => http.post('/community/posts', d)),
      comments: adapt((postId) => mock.communityService.comments(postId), (postId) => http.get(`/community/posts/${postId}/comments`)),
      createComment: adapt((postId, content) => mock.communityService.createComment(postId, content), (postId, content) => http.post(`/community/posts/${postId}/comments`, { content })),
      like: adapt((postId) => mock.communityService.like(postId), (postId) => http.post(`/community/posts/${postId}/like`)),
      userInfo: adapt((userId) => mock.communityService.userInfo(userId), (userId) => http.get(`/users/${userId}`))
    },

    // 人脉圈 / 社群 / 分会
    network: {
      overview: adapt(() => mock.networkService.overview(), () => http.get('/network/overview')),
      people: adapt((p) => mock.networkService.people(p), (p) => http.get('/network/people', p)),
      person: adapt((id) => mock.networkService.person(id), (id) => http.get(`/network/people/${id}`)),
      groups: adapt((p) => mock.networkService.groups(p), (p) => http.get('/network/groups', p)),
      groupDetail: adapt((id) => mock.networkService.groupDetail(id), (id) => http.get(`/network/groups/${id}`)),
      joinGroup: adapt((id, options) => mock.networkService.joinGroup(id, options), (id, options) => http.post(`/network/groups/${id}/join`, options || {})),
      leaveGroup: adapt((id) => mock.networkService.leaveGroup(id), (id) => http.post(`/network/groups/${id}/leave`)),
      createPost: adapt((id, content, postType) => mock.networkService.createPost(id, content, postType), (id, content, postType) => http.post(`/network/groups/${id}/posts`, { content, post_type: postType })),
      likePost: adapt((groupId, postId) => mock.networkService.likePost(groupId, postId), (groupId, postId) => http.post(`/network/groups/${groupId}/posts/${postId}/like`)),
      comments: adapt((groupId, postId) => mock.networkService.comments(groupId, postId), (groupId, postId) => http.get(`/network/groups/${groupId}/posts/${postId}/comments`)),
      createComment: adapt((groupId, postId, content) => mock.networkService.createComment(groupId, postId, content), (groupId, postId, content) => http.post(`/network/groups/${groupId}/posts/${postId}/comments`, { content })),
      acceptAnswer: adapt((groupId, postId, commentId) => mock.networkService.acceptAnswer(groupId, postId, commentId), (groupId, postId, commentId) => http.put(`/network/groups/${groupId}/posts/${postId}/accepted-answer`, { comment_id: commentId })),
      opportunities: adapt((groupId) => mock.networkService.opportunities(groupId), (groupId) => http.get(`/network/groups/${groupId}/opportunities`)),
      createOpportunity: adapt((groupId, data) => mock.networkService.createOpportunity(groupId, data), (groupId, data) => http.post(`/network/groups/${groupId}/opportunities`, data)),
      updateOpportunity: adapt((groupId, opportunityId, data) => mock.networkService.updateOpportunity(groupId, opportunityId, data), (groupId, opportunityId, data) => http.put(`/network/groups/${groupId}/opportunities/${opportunityId}`, data)),
      friends: adapt(() => mock.networkService.friends(), () => http.get('/network/friends')),
      friendRequests: adapt((p) => mock.networkService.friendRequests(p), (p) => http.get('/network/friend-requests', p)),
      sendFriendRequest: adapt((data) => mock.networkService.sendFriendRequest(data), (data) => http.post('/network/friend-requests', data)),
      updateFriendRequest: adapt((id, status) => mock.networkService.updateFriendRequest(id, status), (id, status) => http.put(`/network/friend-requests/${id}`, { status })),
      referralOptions: adapt((targetUserId) => mock.networkService.referralOptions(targetUserId), (targetUserId) => http.get(`/network/referral-options/${targetUserId}`)),
      referrals: adapt((params) => mock.networkService.referrals(params), (params) => http.get('/network/referrals', params)),
      requestReferral: adapt((data) => mock.networkService.requestReferral(data), (data) => http.post('/network/referrals', data)),
      updateReferral: adapt((id, data) => mock.networkService.updateReferral(id, data), (id, data) => http.put(`/network/referrals/${id}`, data)),
      conversations: adapt(() => mock.networkService.conversations(), () => http.get('/network/conversations')),
      directMessages: adapt((userId) => mock.networkService.directMessages(userId), (userId) => http.get(`/network/direct/${userId}/messages`)),
      // AI 团队回复走真实模型，给模型网关预留足够时间，同时关闭普通请求重试，避免重复发送消息。
      sendDirectMessage: adapt(
        (userId, content, attachments = [], clientMessageId = '') => mock.networkService.sendDirectMessage(userId, content, attachments, clientMessageId),
        (userId, content, attachments = [], clientMessageId = '') => http.post(`/network/direct/${userId}/messages`, {
          content,
          attachments,
          client_message_id: clientMessageId || createClientMessageId('direct')
        }, { timeout: 70000, retry: 0 })
      ),
      sendDirectMessageStream: async (userId, content, attachments = [], callbacks = {}, clientMessageId = '') => {
        const requestPayload = {
          content,
          attachments,
          client_message_id: clientMessageId || createClientMessageId('direct')
        }
        if (useMock()) {
          await delay()
          const result = await mock.networkService.sendDirectMessage(userId, content, attachments, requestPayload.client_message_id)
          if (result?.ai_reply?.content) await streamMockText(result.ai_reply.content, callbacks, delay)
          callbacks.onResult?.(result)
          return result
        }
        await ensureLogin()
        try {
          const streamed = await streamDirectMessage(userId, requestPayload, callbacks)
          if (streamed) return streamed
        } catch (error) {
          if (!error?.streamUnavailable) throw error
          console.info('[network] stream endpoint unavailable, using regular response')
        }
        return http.post(`/network/direct/${userId}/messages`, requestPayload, { timeout: 70000, retry: 0 })
      },
      groupMessages: adapt((id) => mock.networkService.groupMessages(id), (id) => http.get(`/network/groups/${id}/messages`)),
      groupMessagesPoll: adapt((id, after, afterId, timeout) => mock.networkService.groupMessagesPoll(id, after, afterId, timeout), (id, after, afterId, timeout) => http.get(`/network/groups/${id}/messages/poll`, { after, after_id: afterId, timeout })),
      sendGroupMessage: adapt(
        (id, content, clientMessageId = '') => mock.networkService.sendGroupMessage(id, content, clientMessageId),
        (id, content, clientMessageId = '') => http.post(`/network/groups/${id}/messages`, {
          content,
          client_message_id: clientMessageId
        }, { retry: 0 })
      ),
      applyGroup: (data) => http.post('/network/group-applications', data, { retry: 0 }),
      myGroupApplications: () => http.get('/network/group-applications/mine'),
      myGroupDraft: () => http.get('/network/group-draft'),
      saveGroupDraft: (payload, revision) => http.put('/network/group-draft', { payload, revision }, { retry: 0 }),
      resubmitGroupApplication: (id, data) => http.put(`/network/group-applications/${encodeURIComponent(id)}/resubmit`, data, { retry: 0 }),
      legacyGroupReviews: () => http.get('/network/group-applications/legacy-review'),
      reviewLegacyGroup: (id, data) => http.put(`/network/group-applications/legacy-review/${encodeURIComponent(id)}`, data, { retry: 0 }),
      reviewGroupApplications: (status = 'pending') => http.get('/network/group-applications/review', { status }),
      reviewGroupApplication: (id, data) => http.put(`/network/group-applications/${encodeURIComponent(id)}/review`, data, { retry: 0 }),
      createGroup: adapt((data) => mock.networkService.createGroup(data), (data) => http.post('/network/groups', data)),
      updateGroup: adapt((id, data) => mock.networkService.updateGroup(id, data), (id, data) => http.put(`/network/groups/${id}`, data)),
      createBranch: adapt((id, data) => mock.networkService.createBranch(id, data), (id, data) => http.post(`/network/groups/${id}/branches`, data)),
      updateBranch: adapt((groupId, branchId, data) => mock.networkService.updateBranch(groupId, branchId, data), (groupId, branchId, data) => http.put(`/network/groups/${groupId}/branches/${branchId}`, data)),
      deleteBranch: adapt((groupId, branchId) => mock.networkService.deleteBranch(groupId, branchId), (groupId, branchId) => http.delete(`/network/groups/${groupId}/branches/${branchId}`)),
      events: adapt((id) => mock.networkService.events(id), (id) => http.get(`/network/groups/${id}/events`)),
      createEvent: adapt((groupId, data) => mock.networkService.createEvent(groupId, data), (groupId, data) => http.post(`/network/groups/${groupId}/events`, data)),
      updateEvent: adapt((groupId, eventId, data) => mock.networkService.updateEvent(groupId, eventId, data), (groupId, eventId, data) => http.put(`/network/groups/${groupId}/events/${eventId}`, data)),
      signupEvent: adapt((groupId, eventId) => mock.networkService.signupEvent(groupId, eventId), (groupId, eventId) => http.post(`/network/groups/${groupId}/events/${eventId}/signup`)),
      cancelEventSignup: adapt((groupId, eventId) => mock.networkService.cancelEventSignup(groupId, eventId), (groupId, eventId) => http.delete(`/network/groups/${groupId}/events/${eventId}/signup`)),
      eventSignups: adapt((groupId, eventId) => mock.networkService.eventSignups(groupId, eventId), (groupId, eventId) => http.get(`/network/groups/${groupId}/events/${eventId}/signups`)),
      updateEventCheckin: adapt((groupId, eventId, userId, checkedIn, note) => mock.networkService.updateEventCheckin(groupId, eventId, userId, checkedIn, note), (groupId, eventId, userId, checkedIn, note) => http.put(`/network/groups/${groupId}/events/${eventId}/checkins/${userId}`, { checked_in: checkedIn, note })),
      updateEventRecap: adapt((groupId, eventId, recap) => mock.networkService.updateEventRecap(groupId, eventId, recap), (groupId, eventId, recap) => http.put(`/network/groups/${groupId}/events/${eventId}/recap`, { recap })),
      manageGroup: adapt((id) => mock.networkService.manageGroup(id), (id) => http.get(`/network/groups/${id}/manage`)),
      applications: adapt((id) => mock.networkService.applications(id), (id) => http.get(`/network/groups/${id}/applications`)),
      reviewApplication: adapt((groupId, memberId, status, reviewNote) => mock.networkService.reviewApplication(groupId, memberId, status, reviewNote), (groupId, memberId, status, reviewNote) => http.put(`/network/groups/${groupId}/applications/${memberId}`, { status, review_note: reviewNote })),
      updateMemberRole: adapt((groupId, userId, role) => mock.networkService.updateMemberRole(groupId, userId, role), (groupId, userId, role) => http.put(`/network/groups/${groupId}/members/${userId}/role`, { role })),
      removeMember: adapt((groupId, userId) => mock.networkService.removeMember(groupId, userId), (groupId, userId) => http.delete(`/network/groups/${groupId}/members/${userId}`)),
      transferOwnership: adapt((groupId, userId) => mock.networkService.transferOwnership(groupId, userId), (groupId, userId) => http.post(`/network/groups/${groupId}/transfer-ownership`, { user_id: userId })),
      dissolveGroup: adapt((groupId, reason) => mock.networkService.dissolveGroup(groupId, reason), (groupId, reason) => http.post(`/network/groups/${groupId}/dissolve`, { reason }))
    },

    // 合作生态目录：公开可浏览，点击招募后再进入登录/发布链路。
    cooperation: {
      catalog: adapt(
        (params) => mock.cooperationService.catalog(params),
        (params) => http.get('/cooperation/catalog', params),
        { skipEnsureLogin: true }
      )
    },

    // 消息通知
    notify: {
      list: adapt((p) => mock.notifyService.list(p), (p) => http.get('/notify/list', p)),
      preferences: adapt(() => mock.notifyService.preferences(), () => http.get('/notify/preferences')),
      updatePreferences: adapt((data) => mock.notifyService.updatePreferences(data), (data) => http.put('/notify/preferences', data)),
      subscriptions: adapt((data) => ({ accepted: data?.length || 0, saved: data?.length || 0 }), (data) => http.post('/notify/subscriptions', { subscriptions: data })),
      poll: adapt((since, timeout) => mock.notifyService.poll(since, timeout), (since, timeout) => http.get('/notify/poll', { since, timeout })),
      read: adapt((id) => mock.notifyService.read(id), (id) => http.put(`/notify/${id}/read`)),
      readAll: adapt(() => mock.notifyService.readAll(), () => http.put('/notify/read-all')),
      unreadCount: adapt(() => mock.notifyService.unreadCount(), () => http.get('/notify/unread-count'))
    },

    // 内容治理与用户安全
    governance: {
      reports: adapt(() => mock.governanceService.reports(), () => http.get('/governance/reports')),
      report: adapt((data) => mock.governanceService.report(data), (data) => http.post('/governance/reports', data)),
      appeals: adapt(() => mock.governanceService.appeals(), () => http.get('/governance/appeals')),
      appeal: adapt((data) => mock.governanceService.appeal(data), (data) => http.post('/governance/appeals', data)),
      blocks: adapt(() => mock.governanceService.blocks(), () => http.get('/governance/blocks')),
      block: adapt((userId, reason) => mock.governanceService.block(userId, reason), (userId, reason) => http.post(`/governance/blocks/${userId}`, { reason })),
      unblock: adapt((userId) => mock.governanceService.unblock(userId), (userId) => http.delete(`/governance/blocks/${userId}`)),
      mute: adapt((data) => mock.governanceService.mute(data), (data) => http.post('/governance/mutes', data)),
      unmute: adapt((targetType, targetId) => mock.governanceService.unmute(targetType, targetId), (targetType, targetId) => http.delete(`/governance/mutes/${targetType}/${targetId}`))
    },

    // 在线客服（存储态）
    chat: {
      list: adapt(() => mock.chatService.list(), () => http.get('/chat/list')),
      send: adapt((content, history, attachments = [], _clientMessageId = '') => mock.chatService.send(content, history, attachments), (content, history, attachments = [], clientMessageId = '') => http.post('/chat/send', {
        content,
        history,
        attachments,
        client_message_id: clientMessageId || createClientMessageId('chat')
      })),
      sendStream: async (content, history, attachments = [], callbacks = {}, clientMessageId = '') => {
        const requestPayload = {
          content,
          history,
          attachments,
          client_message_id: clientMessageId || createClientMessageId('chat')
        }
        if (useMock()) {
          await delay()
          const result = await mock.chatService.send(content, history, attachments)
          await streamMockText(result?.reply, callbacks, delay)
          callbacks.onResult?.(result)
          return result
        }
        await ensureLogin()
        try {
          const streamed = await streamCustomerServiceChat(requestPayload, callbacks)
          if (streamed) return streamed
        } catch (error) {
          if (!error?.streamUnavailable) throw error
          console.info('[chat] stream endpoint unavailable, using regular response')
        }
        return http.post('/chat/send', requestPayload, { timeout: 70000, retry: 0 })
      },
      reply: adapt(() => mock.chatService.reply(), () => http.post('/chat/reply'))
    }
  }
}
