import { describe, it, expect } from 'vitest'
import {
  NEWS_STATUS_TABS,
  countDraftNews,
  isAutoNews,
  newsItemKey,
  newsStatusLabel,
  selectNewsRows
} from '@/utils/news-review'

const row = (over) => ({ status: 'draft', published_at: '2026-09-01', ...over })

describe('news review console', () => {
  it('tells machine-written drafts apart from hand-written ones', () => {
    // 流水线写入的 id 形如 news_auto_<sha1 前 20 位>
    expect(isAutoNews({ id: 'news_auto_9f2c1ab4d7e0c3f81b6a' })).toBe(true)
    expect(isAutoNews({ _id: 'news_auto_9f2c1ab4d7e0c3f81b6a' })).toBe(true)
    expect(isAutoNews({ id: 'news_20260928120000' })).toBe(false)
    // 前缀相似但不是自动来源的，不能被误标
    expect(isAutoNews({ id: 'news_automatic_1' })).toBe(false)
    expect(isAutoNews({ id: 'news_auto' })).toBe(false)
    expect(isAutoNews(null)).toBe(false)
  })

  it('reads the key from either id shape without producing "undefined"', () => {
    expect(newsItemKey({ _id: 'a', id: 'b' })).toBe('a')
    expect(newsItemKey({ id: 'b' })).toBe('b')
    expect(newsItemKey({})).toBe('')
    expect(newsItemKey(null)).toBe('')
  })

  it('counts only drafts, so the badge reflects the review backlog', () => {
    expect(countDraftNews([row(), row({ status: 'published' }), row(), row({ status: 'disabled' })])).toBe(2)
    expect(countDraftNews([])).toBe(0)
    expect(countDraftNews(null)).toBe(0)
  })

  it('offers the pending tab first and defaults to it', () => {
    expect(NEWS_STATUS_TABS[0]).toEqual({ key: 'draft', label: '待审' })
    expect(NEWS_STATUS_TABS.map(t => t.key)).toEqual(['draft', 'published', 'all', 'disabled'])
  })

  it('filters to the requested status, and "all" keeps every status', () => {
    const list = [row(), row({ status: 'published' }), row({ status: 'disabled' })]
    expect(selectNewsRows(list, 'draft')).toHaveLength(1)
    expect(selectNewsRows(list, 'published')).toHaveLength(1)
    expect(selectNewsRows(list, 'disabled')).toHaveLength(1)
    expect(selectNewsRows(list, 'all')).toHaveLength(3)
  })

  it('keeps pending rows above published ones so drafts are not buried', () => {
    // 已发布的内容发布时间更新，若不置顶，默认「待审」tab 反而会被旧的已发布内容挤下去
    const list = [
      row({ id: 'p1', status: 'published', published_at: '2026-09-28' }),
      row({ id: 'd1', status: 'draft', published_at: '2026-09-20' })
    ]
    expect(selectNewsRows(list, 'all').map(i => i.id)).toEqual(['d1', 'p1'])
  })

  it('orders rows of the same status newest first', () => {
    const list = [
      row({ id: 'old', published_at: '2026-09-01' }),
      row({ id: 'new', published_at: '2026-09-27' }),
      row({ id: 'mid', published_at: '2026-09-14' })
    ]
    expect(selectNewsRows(list, 'draft').map(i => i.id)).toEqual(['new', 'mid', 'old'])
  })

  it('survives rows with no publication date instead of throwing', () => {
    const list = [row({ id: 'a', published_at: undefined }), row({ id: 'b', published_at: '2026-09-27' })]
    expect(selectNewsRows(list, 'draft').map(i => i.id)).toEqual(['b', 'a'])
  })

  it('does not mutate the list it was given', () => {
    const list = [row({ id: 'a', published_at: '2026-09-01' }), row({ id: 'b', published_at: '2026-09-27' })]
    selectNewsRows(list, 'draft')
    expect(list.map(i => i.id)).toEqual(['a', 'b'])
  })

  it('labels every status the server can return', () => {
    expect(newsStatusLabel('draft')).toBe('待审')
    expect(newsStatusLabel('published')).toBe('已发布')
    expect(newsStatusLabel('disabled')).toBe('已下线')
    // 未知状态原样显示，不要渲染成空标签
    expect(newsStatusLabel('archived')).toBe('archived')
    expect(newsStatusLabel(undefined)).toBe('')
  })
})
