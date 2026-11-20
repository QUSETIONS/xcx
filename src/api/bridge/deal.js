export function createDealAndAccountBridges({ adapt, http, mock }) {
  return {
    // 成交
    deal: {
      myDeals: adapt(() => mock.dealService.myDeals(), () => http.get('/deal/my')),
      agenda: adapt(() => mock.dealService.agenda(), () => http.get('/deal/agenda')),
      detail: adapt(
        (id) => mock.dealService.detail ? mock.dealService.detail(id) : null,
        (id) => http.get(`/deal/${id}`)
      ),
      workspace: adapt(
        (id) => mock.dealService.workspace ? mock.dealService.workspace(id) : null,
        (id) => http.get(`/deal/${id}/workspace`)
      ),
      updateSettings: adapt(
        (id, data) => mock.dealService.updateSettings ? mock.dealService.updateSettings(id, data) : null,
        (id, data) => http.put(`/deal/${id}/settings`, data)
      ),
      messages: adapt(
        (id, params) => mock.dealService.messages ? mock.dealService.messages(id, params) : { list: [] },
        (id, params) => http.get(`/deal/${id}/messages`, params)
      ),
      sendMessage: adapt(
        (id, data) => mock.dealService.sendMessage ? mock.dealService.sendMessage(id, data) : null,
        (id, data) => http.post(`/deal/${id}/messages`, data)
      ),
      addMember: adapt(
        (id, data) => mock.dealService.addMember ? mock.dealService.addMember(id, data) : null,
        (id, data) => http.post(`/deal/${id}/members`, data)
      ),
      removeMember: adapt(
        (id, memberId) => mock.dealService.removeMember ? mock.dealService.removeMember(id, memberId) : null,
        (id, memberId) => http.delete(`/deal/${id}/members/${memberId}`)
      ),
      addTask: adapt(
        (id, data) => mock.dealService.addTask ? mock.dealService.addTask(id, data) : null,
        (id, data) => http.post(`/deal/${id}/tasks`, data)
      ),
      updateTask: adapt(
        (id, taskId, data) => mock.dealService.updateTask ? mock.dealService.updateTask(id, taskId, data) : null,
        (id, taskId, data) => http.put(`/deal/${id}/tasks/${taskId}`, data)
      ),
      addFile: adapt(
        (id, data) => mock.dealService.addFile ? mock.dealService.addFile(id, data) : null,
        (id, data) => http.post(`/deal/${id}/files`, data)
      ),
      updateFilePermissions: adapt(
        (id, fileId, data) => mock.dealService.updateFilePermissions ? mock.dealService.updateFilePermissions(id, fileId, data) : null,
        (id, fileId, data) => http.put(`/deal/${id}/files/${fileId}/permissions`, data)
      ),
      addMeeting: adapt(
        (id, data) => mock.dealService.addMeeting ? mock.dealService.addMeeting(id, data) : null,
        (id, data) => http.post(`/deal/${id}/meetings`, data)
      ),
      updateMeeting: adapt(
        (id, meetingId, data) => mock.dealService.updateMeeting ? mock.dealService.updateMeeting(id, meetingId, data) : null,
        (id, meetingId, data) => http.put(`/deal/${id}/meetings/${meetingId}`, data)
      ),
      addDeliverable: adapt(
        (id, data) => mock.dealService.addDeliverable ? mock.dealService.addDeliverable(id, data) : null,
        (id, data) => http.post(`/deal/${id}/deliverables`, data)
      ),
      updateDeliverable: adapt(
        (id, deliverableId, data) => mock.dealService.updateDeliverable ? mock.dealService.updateDeliverable(id, deliverableId, data) : null,
        (id, deliverableId, data) => http.put(`/deal/${id}/deliverables/${deliverableId}`, data)
      ),
      addActivity: adapt(
        (id, data) => mock.dealService.addActivity ? mock.dealService.addActivity(id, data) : null,
        (id, data) => http.post(`/deal/${id}/activities`, data)
      ),
      addMilestone: adapt(
        (id, data) => mock.dealService.addMilestone ? mock.dealService.addMilestone(id, data) : null,
        (id, data) => http.post(`/deal/${id}/milestones`, data)
      ),
      updateMilestone: adapt(
        (id, milestoneId, status) => mock.dealService.updateMilestone ? mock.dealService.updateMilestone(id, milestoneId, status) : null,
        (id, milestoneId, status) => http.put(`/deal/${id}/milestones/${milestoneId}`, { status })
      ),
      updateStatus: adapt((id, s) => mock.dealService.updateStatus(id, s), (id, s) => http.put(`/deal/${id}/status`, { status: s })),
      addReview: adapt((id, d) => mock.dealService.addReview(id, d), (id, d) => http.post(`/deal/${id}/review`, d))
    },

    // 搜索
    search: {
      hotKeywords: adapt(() => mock.searchService.hotKeywords(), () => http.get('/search/hot')),
      history: adapt(() => mock.searchService.history(), () => http.get('/search/history')),
      addHistory: adapt((keyword) => mock.searchService.addHistory(keyword), (keyword) => http.post('/search/history', { keyword })),
      clearHistory: adapt(() => mock.searchService.clearHistory(), () => http.delete('/search/history')),
      search: adapt((keyword) => mock.searchService.search(keyword), (keyword) => http.get('/search', { keyword })),
      saved: adapt(() => mock.searchService.saved(), () => http.get('/search/saved')),
      save: adapt((data) => mock.searchService.save(data), (data) => http.post('/search/saved', data)),
      checkSaved: adapt((id) => mock.searchService.checkSaved(id), (id) => http.post(`/search/saved/${id}/check`)),
      removeSaved: adapt((id) => mock.searchService.removeSaved(id), (id) => http.delete(`/search/saved/${id}`))
    },

    // 企业认证（存储态）
    verify: {
      getInfo: adapt(() => mock.verifyService.getInfo(), () => http.get('/verify/info')),
      status: adapt(() => mock.verifyService.status(), () => http.get('/verify/status')),
      submit: adapt((d) => mock.verifyService.submit(d), (d) => http.post('/verify/submit', d)),
      approve: adapt(() => mock.verifyService.approve(), () => http.post('/verify/approve'))
    },

    // 会员（存储态）
    member: {
      tiers: adapt(() => mock.memberService.tiers(), () => http.get('/member/tiers')),
      current: adapt(() => mock.memberService.current(), () => http.get('/member/current')),
      subscribe: adapt((tierId) => mock.memberService.subscribe(tierId), (tierId) => http.post('/member/subscribe', { tierId }))
    },

    // 积分（存储态）
    points: {
      getInfo: adapt(() => mock.pointsService.getInfo(), () => http.get('/points/info')),
      checkin: adapt(() => mock.pointsService.checkin(), () => http.post('/points/checkin')),
      history: adapt(() => mock.pointsService.history(), () => http.get('/points/history')),
      rules: adapt(() => mock.pointsService.rules(), () => http.get('/points/rules'))
    },

    // 优惠券
    coupon: {
      list: adapt(() => mock.couponService.list(), () => http.get('/coupon/list')),
      claim: adapt((id) => mock.couponService.claim(id), (id) => http.post(`/coupon/${id}/claim`)),
      available: adapt(() => mock.couponService.available(), () => http.get('/coupon/available'))
    },

    // 关注
    follow: {
      list: adapt(() => mock.followService.list(), () => http.get('/follow/list')),
      count: adapt(() => mock.followService.count(), () => http.get('/follow/count')),
      check: adapt((userId) => mock.followService.check(userId), (userId) => http.get('/follow/check', { userId })),
      toggle: adapt((userId) => mock.followService.toggle(userId), (userId) => http.post('/follow/toggle', { userId }))
    },

    // 活动中心
    campaign: {
      list: adapt(() => mock.campaignService.list(), () => http.get('/campaign/list')),
      detail: adapt((id) => mock.campaignService.detail(id), (id) => http.get(`/campaign/${id}`))
    }
  }
}
