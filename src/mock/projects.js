const key = 'mediamatch-project-drafts-v1'
const read = () => { try { return uni.getStorageSync(key) || [] } catch { return [] } }
const write = (list) => uni.setStorageSync(key, list)
const assert = (id) => { const item = read().find((row) => row.id === id); if (!item) throw new Error('项目不存在'); return item }
export const projectMock = {
  my() { return { list: read() } },
  detail(id) { return assert(id) },
  create(data) { const item = { ...data, id: `local_${Date.now()}`, consultation_review: data.visibility === 'private' ? null : 'pending' }; write([item, ...read()]); return item },
  update(id, data) { const current = assert(id); const item = { ...current, ...data }; write(read().map((row) => row.id === id ? item : row)); return item },
  remove(id) { write(read().filter((row) => row.id !== id)); return { deleted: true } },
  recommendations() { return { list: [], method: '预览模式不连接真实社群' } },
  publicList() { return { list: [], total: 0 } },
  publicDetail() { throw new Error('预览模式暂无公开咨询') },
  ask() { throw new Error('预览模式暂不提交咨询') },
  matches() { return { list: [], method: '预览模式不连接真实项目' } },
  decideInferred() { return { ok: true, applied: [] } },
  draftIntro() { return { text: '预览模式：这里会显示 AI 起草的留言，可以修改后再发送。', source: 'template' } },
  introductions() { return { list: [] } },
  requestIntro() { throw new Error('预览模式暂不发起对接') }
}
