import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

const network = vi.hoisted(() => ({
  signupEvent: vi.fn(),
  cancelEventSignup: vi.fn(),
  leaveGroup: vi.fn(),
  removeMember: vi.fn(),
  likePost: vi.fn()
}))
vi.mock('@/api/bridge', () => ({ bridge: { network } }))

const helpers = await import('@/utils/network-detail')
const { useGroupEvents } = await import('@/hooks/network-detail/useGroupEvents')
const { useGroupMembership } = await import('@/hooks/network-detail/useGroupMembership')
const { useGroupMembers } = await import('@/hooks/network-detail/useGroupMembers')
const { useGroupFeed } = await import('@/hooks/network-detail/useGroupFeed')

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('社群详情展示函数', () => {
  it('计数按万/千缩写，接受千分位字符串', () => {
    expect(helpers.formatCount('12,345')).toBe('1.2万')
    expect(helpers.formatCount(1500)).toBe('1.5千')
    expect(helpers.formatCount(2000)).toBe('2千')
    expect(helpers.formatCount(-3)).toBe('0')
    expect(helpers.formatCount('abc')).toBe('0')
  })

  it('活动日期非法时显示待定', () => {
    const value = new Date(2026, 10, 9, 8, 5).toISOString()
    expect(helpers.eventMonth(value)).toBe('11月')
    expect(helpers.eventDay(value)).toBe('09')
    expect(helpers.eventTime(value)).toBe('11月9日 08:05')
    expect(helpers.eventMonth('bad')).toBe('待定')
    expect(helpers.eventDay('not a date')).toBe('--')
    expect(helpers.eventTime(undefined)).toBe('时间待定')
  })

  it('标签有兜底，封面色对同一社群稳定', () => {
    expect(helpers.groupShortName({ short_name: 'FOUNDER CIRCLE' })).toBe('创始人圈')
    expect(helpers.groupShortName({ short_name: '自定义' })).toBe('自定义')
    expect(helpers.groupShortName(null)).toBe('社群')
    expect(helpers.postTypeLabel('unknown')).toBe('动态')
    expect(helpers.opportunityTypeLabel('talent')).toBe('人才协作')
    expect(helpers.coverColor({ id: 'g1' })).toBe(helpers.coverColor({ id: 'g1' }))
    expect(helpers.COVER_PALETTES).toContain(helpers.coverColor(null))
    expect(helpers.getInitial('  ')).toBe('人')
  })

  it('成员数兼容三种字段名，并同步写回四个字段', () => {
    const group = { member_count: 5 }
    expect(helpers.memberCountOf(group)).toBe(5)
    helpers.setMemberCount(group, helpers.memberCountOf(group) - 6)
    expect(group).toEqual({ member_count: 0, memberCount: 0, active_member_count: 0, activeMemberCount: 0 })
  })
})

describe('社群详情业务逻辑', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('取消报名时补齐接口没返回的计数，并清掉忙碌状态', async () => {
    const group = ref({ joined: true })
    const { toggleEventSignup, eventBusy } = useGroupEvents({ group, groupId: ref('g1'), openJoinSheet: vi.fn() })
    const event = { id: 'e1', status: 'upcoming', signed_up: true, signup_count: 3 }
    network.cancelEventSignup.mockResolvedValue({ signed_up: false })
    const pending = toggleEventSignup(event)
    expect(eventBusy(event)).toBe(true)
    await pending
    expect(network.cancelEventSignup).toHaveBeenCalledWith('g1', 'e1')
    expect(event).toMatchObject({ signed_up: false, waitlisted: false, signup_count: 2 })
    expect(eventBusy(event)).toBe(false)
    expect(uni.showToast).toHaveBeenCalledWith({ title: '已取消报名', icon: 'none' })
  })

  it('未入群时报名活动先打开入群面板，不调用接口', async () => {
    const openJoinSheet = vi.fn()
    const { toggleEventSignup } = useGroupEvents({ group: ref({ joined: false }), groupId: ref('g1'), openJoinSheet })
    await toggleEventSignup({ id: 'e1', status: 'upcoming' })
    expect(openJoinSheet).toHaveBeenCalled()
    expect(network.signupEvent).not.toHaveBeenCalled()
  })

  it('入群面板预选有效分会，无效时退回第一个分会', () => {
    const group = ref({ joined: false, branches: [{ id: 'b1' }, { id: 'b2' }] })
    const membership = useGroupMembership({ group, groupId: ref('g1') })
    membership.openJoinSheet('b2')
    expect(membership.selectedBranchId.value).toBe('b2')
    membership.openJoinSheet('missing')
    expect(membership.selectedBranchId.value).toBe('b2')
    group.value.branches = [{ id: 'b3' }]
    membership.openJoinSheet('missing')
    expect(membership.selectedBranchId.value).toBe('b3')
    expect(membership.showJoinSheet.value).toBe(true)
  })

  it('退出社群和移出成员在接口未返回社群时本地减少成员数', async () => {
    const group = ref({ joined: true, joined_branch_id: 'b1', active_member_count: 10 })
    network.leaveGroup.mockResolvedValue({})
    useGroupMembership({ group, groupId: ref('g1') }).leaveGroup()
    await flush()
    expect(group.value).toMatchObject({ joined: false, joined_branch_id: '', member_count: 9 })

    network.removeMember.mockResolvedValue(null)
    const members = useGroupMembers({ group, groupId: ref('g1') })
    members.managedMembers.value = [{ id: 'u1' }, { id: 'u2' }]
    members.removeMember({ id: 'u1', role: 'member' })
    await flush()
    expect(members.managedMembers.value).toEqual([{ id: 'u2' }])
    expect(group.value.member_count).toBe(8)
  })

  it('动态按类型筛选、按热度排序，点赞写回计数', async () => {
    const group = ref({
      posts: [
        { _id: 'p1', post_type: 'collab', like_count: 1, created_at: '2026-01-02' },
        { _id: 'p2', post_type: 'question', like_count: 5, created_at: '2026-01-01' },
        { _id: 'p3', like_count: 3, created_at: '2026-01-03' }
      ]
    })
    const feed = useGroupFeed({ group, groupId: ref('g1') })
    expect(feed.visiblePosts.value.map((post) => post._id)).toEqual(['p3', 'p1', 'p2'])
    feed.toggleFeedSort()
    expect(feed.visiblePosts.value.map((post) => post._id)).toEqual(['p2', 'p3', 'p1'])
    feed.postFilter.value = 'general'
    expect(feed.visiblePosts.value.map((post) => post._id)).toEqual(['p3'])

    network.likePost.mockResolvedValue({ count: 4, liked: true })
    await feed.likePost(group.value.posts[2])
    expect(group.value.posts[2]).toMatchObject({ like_count: 4, liked: true })
    expect(feed.postBusy(group.value.posts[2])).toBe(false)
  })
})
