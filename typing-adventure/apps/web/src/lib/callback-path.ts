const BASE = 'http://internal.invalid'

export function safeCallbackPath(value: string | null | undefined): string {
  if (!value) return '/'
  try {
    const url = new URL(value, BASE)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '/'
    return `/${url.pathname.replace(/^[/\\]+/, '')}${url.search}${url.hash}`
  } catch {
    return '/'
  }
}

export function withCallback(page: '/login' | '/register', callbackPath: string): string {
  if (callbackPath === '/') return page
  return `${page}?callbackUrl=${encodeURIComponent(callbackPath)}`
}
