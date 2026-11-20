import { baseURL, isH5 } from '@/config/env'
import { normalizeAgentResult } from '@/api/contracts'
import { getStoredSession } from '@/utils/session'

function consumeSseFrame(frame, callbacks, normalizeResult, onResult) {
  let eventName = 'message'
  const dataLines = []
  for (const line of String(frame || '').split(/\r?\n/)) {
    if (line.startsWith('event:')) eventName = line.slice(6).trim()
    if (line.startsWith('data:')) dataLines.push(line.slice(5).trim())
  }
  if (!dataLines.length) return
  let payloadValue = {}
  try { payloadValue = JSON.parse(dataLines.join('\n')) } catch { return }
  if (eventName === 'status') {
    if (payloadValue.status === 'retrying') callbacks.onRetry?.()
    callbacks.onStatus?.(payloadValue.status || '')
  }
  if (eventName === 'delta' && payloadValue.text) callbacks.onDelta?.(String(payloadValue.text))
  if (eventName === 'result') {
    const raw = payloadValue?.data && payloadValue.code !== undefined ? payloadValue.data : payloadValue
    const normalized = normalizeResult(raw)
    onResult(normalized)
    callbacks.onResult?.(normalized)
  }
  if (eventName === 'error') {
    const error = new Error(payloadValue.message || '流式回复失败')
    error.statusCode = Number(payloadValue.status || 500)
    throw error
  }
}

export async function streamEventsByFetch(path, payload, callbacks = {}, normalizeResult = (value) => value) {
  const token = getStoredSession()?.token || ''
  const response = await fetch(`${baseURL}${path}`, {
    method: 'POST',
    headers: {
      Accept: 'text/event-stream',
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(payload || {})
  }).catch((error) => {
    // 网络中断不等于“流式端点不存在”。请求可能已经在服务端落库，
    // 此时再发一次普通 POST 会把用户消息/客服问题写入两遍。
    const next = error instanceof Error ? error : new Error('流式连接中断')
    next.streamInterrupted = true
    throw next
  })

  if (!response?.ok) {
    const error = new Error(`HTTP ${response?.status || 0}`)
    error.statusCode = Number(response?.status || 0)
    // 旧服务器或未部署流式路由时，回退到普通接口，避免用户卡死在发送状态。
    error.streamUnavailable = error.statusCode === 404 || error.statusCode === 405
    throw error
  }
  if (!response.body || typeof response.body.getReader !== 'function') {
    const error = new Error('当前浏览器不支持流式回复')
    // 服务器已经返回 2xx，不能再用普通 POST 重放同一条写请求。
    error.streamInterrupted = true
    throw error
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''
  let result = null
  const setResult = (value) => { result = value }

  try {
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      buffer += decoder.decode(chunk.value, { stream: true })
      const frames = buffer.split(/\r?\n\r?\n/)
      buffer = frames.pop() || ''
      frames.forEach((frame) => consumeSseFrame(frame, callbacks, normalizeResult, setResult))
    }
    buffer += decoder.decode()
    if (buffer.trim()) consumeSseFrame(buffer, callbacks, normalizeResult, setResult)
  } finally {
    reader.releaseLock?.()
  }

  if (!result) throw new Error('流式回复未返回完整结果')
  return result
}

// 微信小程序没有 Fetch ReadableStream，使用 enableChunked + onChunkReceived
// 读取同一条 SSE；这样编译成小程序后也不会退回“等整段 JSON 返回”。
export function streamEventsByUniRequest(path, payload, callbacks = {}, normalizeResult = (value) => value) {
  if (typeof uni === 'undefined' || typeof uni.request !== 'function') return null
  return new Promise((resolve, reject) => {
    const token = getStoredSession()?.token || ''
    const decoder = typeof TextDecoder === 'function' ? new TextDecoder('utf-8') : null
    let buffer = ''
    let result = null
    let settled = false
    let requestTask = null
    let receivedChunkData = false
    const setResult = (value) => { result = value }

    const fail = (error) => {
      if (settled) return
      settled = true
      requestTask?.abort?.()
      reject(error)
    }
    const consumeChunk = (value, fromChunkEvent = false) => {
      if (settled) return
      try {
        let text = typeof value === 'string' ? value : ''
        if (!text && decoder && value instanceof ArrayBuffer) text = decoder.decode(new Uint8Array(value), { stream: true })
        if (!text && decoder && value?.buffer instanceof ArrayBuffer) {
          const bytes = new Uint8Array(value.buffer, value.byteOffset || 0, value.byteLength || value.buffer.byteLength)
          text = decoder.decode(bytes, { stream: true })
        }
        if (!text) return
        if (fromChunkEvent) receivedChunkData = true
        buffer += text
        const frames = buffer.split(/\r?\n\r?\n/)
        buffer = frames.pop() || ''
        frames.forEach((frame) => consumeSseFrame(frame, callbacks, normalizeResult, setResult))
      } catch (error) {
        fail(error)
      }
    }

    requestTask = uni.request({
      url: `${baseURL}${path}`,
      method: 'POST',
      data: payload || {},
      header: {
        Accept: 'text/event-stream',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      timeout: 70000,
      enableChunked: true,
      success: (response) => {
        if (settled) return
        const status = Number(response?.statusCode || 0)
        if (status < 200 || status >= 300) {
          const error = new Error(`HTTP ${status}`)
          error.statusCode = status
          error.streamUnavailable = status === 404 || status === 405
          return fail(error)
        }
        // enableChunked 下 success.data 通常是完整响应，而 onChunkReceived 已经
        // 逐块消费过同一份 SSE。重复消费会让前端看到两次回复、两条 result。
        if (!receivedChunkData && typeof response?.data === 'string') consumeChunk(response.data)
        if (buffer.trim()) {
          try { consumeSseFrame(buffer, callbacks, normalizeResult, setResult) } catch (error) { return fail(error) }
        }
        if (!result) {
          const error = new Error('流式回复未返回完整结果')
          error.streamInterrupted = true
          return fail(error)
        }
        settled = true
        resolve(result)
      },
      fail: (error) => {
        const next = error instanceof Error ? error : new Error(error?.errMsg || '流式连接中断')
        next.streamInterrupted = true
        fail(next)
      }
    })
    requestTask?.onChunkReceived?.((event) => consumeChunk(event?.data, true))
  })
}

export async function streamEvents(path, payload, callbacks = {}, normalizeResult = (value) => value) {
  if (!isH5 || typeof fetch !== 'function') {
    return streamEventsByUniRequest(path, payload, callbacks, normalizeResult)
  }
  return streamEventsByFetch(path, payload, callbacks, normalizeResult)
}

export async function streamAgentChat(payload, callbacks = {}) {
  return streamEvents('/agent/chat/stream', payload, callbacks, normalizeAgentResult)
}

export async function streamCustomerServiceChat(payload, callbacks = {}) {
  return streamEvents('/chat/send/stream', payload, callbacks)
}

export async function streamDirectMessage(userId, payload, callbacks = {}) {
  return streamEvents(`/network/direct/${encodeURIComponent(userId)}/messages/stream`, payload, callbacks)
}

export async function streamMockText(text, callbacks = {}, wait = (ms) => new Promise((r) => setTimeout(r, ms))) {
  callbacks.onStatus?.('thinking')
  const value = String(text || '')
  for (let index = 0; index < value.length; index += 12) {
    callbacks.onDelta?.(value.slice(index, index + 12))
    await wait(8)
  }
}
