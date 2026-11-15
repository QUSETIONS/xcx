/** Classify native transport failures without hiding platform configuration errors. */
export function requestFailure(failure = {}) {
  const nativeMessage = String(failure.errMsg || failure.message || '')
  const domain = /url not in domain list|domain.*not.*allowed|合法域名/i.test(nativeMessage)
  const certificate = /ssl|certificate|cert verify|证书/i.test(nativeMessage)
  const error = new Error(domain ? '小程序服务域名尚未生效，请联系平台管理员' : certificate ? '服务证书校验失败，请联系平台管理员' : '网络异常，请检查网络连接')
  error.isNetworkError = true
  error.isConfigurationError = domain || certificate
  error.retryable = !error.isConfigurationError
  error.nativeMessage = nativeMessage
  error.code = domain ? 'DOMAIN_NOT_ALLOWED' : certificate ? 'TLS_VALIDATION_FAILED' : 'NETWORK_ERROR'
  return error
}
