import { mount } from '@vue/test-utils'
import { defineComponent, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { enterToSend, useChatTail } from '@/utils/chat-composer'
import { MAX_BP_BYTES, validateBpFile } from '@/api/bp-submissions'
import BpSubmission from '@/components/BpSubmission.vue'

const api = vi.hoisted(() => ({ choose: vi.fn(), upload: vi.fn(), submit: vi.fn(), mine: vi.fn(), open: vi.fn() }))
vi.mock('@/api/bp-submissions', async (importOriginal) => ({
  ...await importOriginal(), chooseBpFile: api.choose,
  bpSubmissions: { upload: api.upload, submit: api.submit, mine: api.mine, open: api.open }
}))
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); await nextTick() }
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks() })

describe('对话键盘与滚动', () => {
  it('Enter 发送一次，长按不连发；Shift、中文组合输入和其他按键不发送', () => {
    const send = vi.fn()
    const preventDefault = vi.fn()
    expect(enterToSend({ key: 'Enter', preventDefault }, send)).toBe(true)
    expect(enterToSend({ key: 'Enter', repeat: true, preventDefault }, send)).toBe(true)
    for (const extra of [{ shiftKey: true }, { isComposing: true }, { keyCode: 229 }, { key: 'a' }, { defaultPrevented: true }]) {
      expect(enterToSend({ key: 'Enter', preventDefault, ...extra }, send)).toBe(false)
    }
    expect(send).toHaveBeenCalledTimes(1)
    expect(preventDefault).toHaveBeenCalledTimes(2)
  })
  it('连续流式片段仍重新触发尾部定位，卸载后取消', async () => {
    vi.useFakeTimers()
    let tail
    const wrapper = mount(defineComponent({ setup() { tail = useChatTail('fixture'); return () => null } }))
    tail.scrollToBottom()
    tail.scrollToBottom()
    await vi.advanceTimersByTimeAsync(33)
    expect(tail.scrollAnchor.value).toBe('fixture-tail-a')
    tail.scrollToBottom()
    await vi.advanceTimersByTimeAsync(33)
    expect(tail.scrollAnchor.value).toBe('fixture-tail-b')
    tail.scrollToBottom()
    wrapper.unmount()
    await vi.advanceTimersByTimeAsync(33)
    expect(tail.scrollAnchor.value).toBe('fixture-tail-b')
  })
})

describe('私有 BP 提交', () => {
  it('选择前限制文件类型和大小', () => {
    expect(validateBpFile({ path: '/tmp/a', name: 'A.pdf', size: 50 })).toBe('')
    expect(validateBpFile({ path: '/tmp/a', name: 'A.PPTX', size: 50 })).toBe('')
    expect(validateBpFile({ path: '/tmp/a', name: 'A.exe', size: 50 })).toContain('PDF')
    expect(validateBpFile({ path: '/tmp/a', name: 'A.pdf', size: MAX_BP_BYTES + 1 })).toContain('15MB')
    expect(validateBpFile({ path: '/tmp/a', name: 'A.pdf', size: 0 })).toContain('非空')
  })
  it('失败重试复用已上传附件，成功后刷新我的提交', async () => {
    const file = { path: '/tmp/test.pdf', name: '测试BP.pdf', size: 40 }
    api.choose.mockResolvedValue(file)
    api.upload.mockResolvedValue({ id: 'fixture-attachment' })
    api.submit.mockRejectedValueOnce(new Error('暂时失败')).mockResolvedValueOnce({ id: 'fixture-bp' })
    api.mine.mockResolvedValueOnce({ list: [], total: 0 }).mockResolvedValue({ list: [{ id: 'fixture-bp', title: '示例项目', file_name: file.name }], total: 1 })
    const wrapper = mount(BpSubmission)
    await flush()
    await wrapper.find('input').setValue('示例项目')
    await wrapper.find('.bp-outline').trigger('tap')
    await flush()
    await wrapper.find('.bp-primary').trigger('tap')
    await flush()
    expect(wrapper.text()).toContain('暂时失败')
    await wrapper.find('.bp-primary').trigger('tap')
    await flush()
    expect(api.upload).toHaveBeenCalledTimes(1)
    expect(api.submit).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('未公开发布')
    expect(wrapper.text()).toContain('示例项目')
    wrapper.unmount()
  })
})
