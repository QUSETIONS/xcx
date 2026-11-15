import { nextTick, onMounted, onUnmounted, ref } from 'vue'

// Every flush changes the target even when the newest message ID is unchanged.
export function useChatTail(prefix) {
  const scrollAnchor = ref('')
  let timer, closed = false
  function scrollToBottom() {
    if (closed || timer) return
    timer = setTimeout(async () => {
      await nextTick()
      timer = null
      if (!closed) scrollAnchor.value = scrollAnchor.value === prefix + '-tail-a' ? prefix + '-tail-b' : prefix + '-tail-a'
    }, 32)
  }
  onUnmounted(() => { closed = true; clearTimeout(timer) })
  return { scrollAnchor, scrollToBottom }
}

export function enterToSend(event, send) {
  if (event?.key !== 'Enter' || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey ||
      event.isComposing || event.keyCode === 229 || event.defaultPrevented) return false
  event.preventDefault?.()
  if (!event.repeat) send()
  return true
}


// H5's uni-input/textarea emits a normalized event that can lose modifier
// fields. Read the original browser event before the framework normalizes it.
export function useBrowserComposer(field, send) {
  // #ifdef H5
  const belongs = event => {
    const root = field.value?.$el || field.value
    return !!root?.contains?.(event.target)
  }
  const keydown = event => {
    if (belongs(event) && enterToSend(event, send)) event.stopPropagation()
  }
  const keyup = event => {
    if (belongs(event) && event.key === 'Enter') event.stopPropagation()
  }
  onMounted(() => {
    if (typeof document === 'undefined') return
    document.addEventListener('keydown', keydown, true)
    document.addEventListener('keyup', keyup, true)
  })
  onUnmounted(() => {
    if (typeof document === 'undefined') return
    document.removeEventListener('keydown', keydown, true)
    document.removeEventListener('keyup', keyup, true)
  })
  // #endif
}
