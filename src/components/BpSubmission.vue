<template>
  <view class="bp-panel">
    <text class="bp-title">提交商业计划书</text>
    <text class="bp-help">文件仅你和有权限的审核管理员可见，不会公开到资料库。</text>
    <text class="bp-label">项目名称</text>
    <input v-model="title" class="bp-input" maxlength="80" placeholder="填写项目或公司名称" :disabled="busy" />
    <text class="bp-label">BP 附件</text>
    <button class="bp-button bp-outline" :disabled="busy || choosing" @tap="choose">{{ file ? '更换文件' : '选择 PDF、PPT 或 PPTX' }}</button>
    <text v-if="file" class="bp-filename">{{ file.name }}</text>
    <text v-else class="bp-help">单个文件不超过 15MB</text>
    <text v-if="error" class="bp-error" role="alert">{{ error }}</text>
    <text v-if="success" class="bp-success" role="status">{{ success }}</text>
    <button class="bp-button bp-primary" :disabled="busy || choosing || !file || !title.trim()" @tap="submit">{{ busy ? '提交中…' : '确认提交 BP' }}</button>

    <view class="bp-history">
      <text class="bp-title">我的提交</text>
      <text v-if="historyError" class="bp-error" @tap="loadHistory()">记录读取失败，点击重试</text>
      <text v-else-if="!records.length" class="bp-help">暂无提交记录</text>
      <view v-for="item in records" :key="item.id" class="bp-record">
        <view class="bp-record-copy"><text class="bp-record-title">{{ item.title }}</text><text class="bp-help">{{ item.file_name }} · 已提交</text></view>
        <button class="bp-button bp-outline" @tap="open(item)">查看</button>
      </view>
      <button v-if="records.length < total" class="bp-button bp-outline" @tap="loadHistory(page + 1)">更多记录</button>
    </view>
  </view>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { bpSubmissions, chooseBpFile, validateBpFile } from '@/api/bp-submissions'

const title = ref('')
const file = ref(null)
const busy = ref(false)
const choosing = ref(false)
const error = ref('')
const success = ref('')
const records = ref([])
const total = ref(0)
const page = ref(1)
const historyError = ref(false)
let attachmentId = ''
let historyLoading = false

async function choose() {
  if (busy.value || choosing.value) return
  choosing.value = true
  error.value = ''
  success.value = ''
  try {
    const next = await chooseBpFile()
    if (!next) return
    error.value = validateBpFile(next)
    if (error.value) return
    file.value = next
    attachmentId = ''
  } catch (e) { error.value = e.message }
  finally { choosing.value = false }
}

async function submit() {
  if (busy.value || choosing.value || !title.value.trim() || !file.value) return
  error.value = validateBpFile(file.value)
  if (error.value) return
  success.value = ''
  busy.value = true
  try {
    // Keep the private attachment ID for a submission retry if the file already uploaded.
    if (!attachmentId) attachmentId = (await bpSubmissions.upload(file.value))?.id
    if (!attachmentId) throw new Error('上传未完成，请重试')
    await bpSubmissions.submit(title.value.trim(), attachmentId)
    attachmentId = ''
    file.value = null
    title.value = ''
    success.value = 'BP 已提交，未公开发布。'
    await loadHistory()
  } catch (e) { error.value = e.message || '提交失败，请重试' }
  finally { busy.value = false }
}

async function loadHistory(nextPage = 1) {
  if (historyLoading) return
  historyLoading = true
  historyError.value = false
  try {
    const data = await bpSubmissions.mine(nextPage)
    records.value = nextPage === 1 ? data.list : [...records.value, ...data.list]
    total.value = data.total
    page.value = nextPage
  } catch { historyError.value = true }
  finally { historyLoading = false }
}

async function open(item) {
  try { await bpSubmissions.open(item) }
  catch (e) { uni.showToast({ title: e.message || '文件打开失败', icon: 'none' }) }
}
onMounted(() => loadHistory())
</script>

<style scoped>
.bp-panel { box-sizing: border-box; margin-bottom: 18rpx; padding: 20rpx; border: 1px solid var(--accent-light); border-radius: 10px; background: #FFFFFF; }
.bp-title, .bp-label, .bp-help, .bp-filename, .bp-error, .bp-success, .bp-record-title { display: block; overflow-wrap: anywhere; }
.bp-title { font-size: 30rpx; font-weight: 700; color: var(--ink); }
.bp-label { margin: 16rpx 0 6rpx; font-size: 25rpx; font-weight: 600; color: var(--ink); }
.bp-help, .bp-filename, .bp-error, .bp-success { margin: 6rpx 0; font-size: 24rpx; color: var(--ink-soft); line-height: 1.55; }
.bp-input { box-sizing: border-box; width: 100%; height: 86rpx; padding: 0 14rpx; border: 1px solid var(--accent-light); border-radius: 6rpx; color: var(--ink); background: var(--surface); font-size: 28rpx; }
.bp-button { display: inline-flex; align-items: center; justify-content: center; margin: 0; min-height: 80rpx; padding: 0 16rpx; font-size: 25rpx; font-weight: 650; border-radius: 7rpx; line-height: 1.3; }
.bp-button::after { border: 0; }
.bp-outline { color: var(--brand); border: 1px solid var(--accent-light); background: var(--surface); }
.bp-primary { margin-top: 10rpx; color: var(--surface); background: var(--brand); }
.bp-button[disabled] { opacity: .55; }
.bp-error { color: var(--danger); }
.bp-success { color: var(--olive); font-weight: 600; }
.bp-history { margin-top: 20rpx; padding-top: 15rpx; border-top: 1px solid var(--surface-muted); }
.bp-record { display: flex; align-items: center; gap: 12rpx; padding: 10rpx 0; border-bottom: 1px solid var(--surface-muted); }
.bp-record-copy { min-width: 0; flex: 1; }
.bp-record-title { color: var(--ink); font-size: 25rpx; font-weight: 600; }
</style>
