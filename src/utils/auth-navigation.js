/** Re-enter the preceding business page so its onLoad data hydration runs after login. */
const authPages = new Set(['pages/user/login', 'pages/user/register-a', 'pages/user/register-b', 'pages/legal/index'])
export function resumeAfterLogin() {
  const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
  for (let index = pages.length - 2; index >= 0; index--) {
    const page = pages[index]
    const route = String(page?.route || '').replace(/^\//, '').split('?')[0]
    if (/^pages\/[a-zA-Z0-9_/-]+$/.test(route) && !authPages.has(route)) {
      // Only reconstruct a real page from the existing native stack, never an external next URL.
      const query = Object.entries(page.options || {}).filter(([, value]) => value !== undefined && value !== null)
        .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`).join('&')
      uni.reLaunch({ url: `/${route}${query ? '?' + query : ''}`, fail: () => uni.switchTab({ url: '/pages/index/index' }) })
      return
    }
  }
  uni.switchTab({ url: '/pages/index/index' })
}
