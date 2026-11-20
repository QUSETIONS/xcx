import { describe, it, expect } from 'vitest'
import {
  actionRank,
  buildActionableMessages,
  buildReminderItems,
  resolveMessageTargetUrl
} from '@/hooks/message/helpers'

describe('message inbox helpers', () => {
  it('builds and sorts overdue tasks and upcoming meetings within 24h', () => {
    const now = new Date('2026-11-20T10:00:00Z').getTime()
    const reminders = buildReminderItems(
      [
        { _id: 't1', deal_id: 'd1', title: '确认排期', reminder: 'tomorrow' },
        { _id: 't2', deal_id: 'd2', title: '提交报价', reminder: 'overdue' },
        { _id: 't3', deal_id: 'd3', title: '无关项', reminder: 'later' }
      ],
      [
        { _id: 'm1', deal_id: 'd4', title: '30分钟后例会', status: 'scheduled', starts_at: '2026-11-20T10:30:00Z' },
        { _id: 'm2', deal_id: 'd5', title: '已取消会议', status: 'cancelled', starts_at: '2026-11-20T11:00:00Z' },
        { _id: 'm3', deal_id: 'd6', title: '后天会议', status: 'scheduled', starts_at: '2026-11-22T10:00:00Z' }
      ],
      now
    )
    expect(reminders.map((item) => item.key)).toEqual(['task-t2', 'meeting-m1', 'task-t1'])
    expect(reminders[0].tone).toBe('urgent')
    expect(reminders[1].meta).toBe('一小时内开始')
  })

  it('extracts unread actionable messages while excluding read and task/meeting duplicates', () => {
    const items = buildActionableMessages([
      { _id: '1', read: false, type: 'proposal', link_type: 'proposal', title: '新提案' },
      { _id: '2', read: true, type: 'proposal', link_type: 'proposal', title: '已读提案' },
      { _id: '3', read: false, type: 'deal', link_type: 'deal_task', title: '任务提醒' },
      { _id: '4', read: false, type: 'system', link_type: '', title: '普通公告' }
    ])
    expect(items).toHaveLength(1)
    expect(items[0].action).toBe('处理提案')
    expect(items[0].tone).toBe('urgent')
    expect(actionRank({ tone: 'urgent', source: 'agenda' })).toBeLessThan(actionRank(items[0]))
  })

  it('resolves message target urls across link types and legacy types', () => {
    expect(resolveMessageTargetUrl({ link_type: 'deal_task', link_id: 'd_9::task_1' }))
      .toBe('/pages/deals/workspace?id=d_9&tab=tasks')
    expect(resolveMessageTargetUrl({ link_type: 'appeal', link_id: 'post::p1' }))
      .toBe('/pages/governance/index?target_type=post&target_id=p1')
    expect(resolveMessageTargetUrl({ link_type: 'proposal' })).toBe('/pages/proposal/inbox')
    expect(resolveMessageTargetUrl({ type: 'interact', link_id: 'g_1' })).toBe('/pages/network/detail?id=g_1')
  })
})
