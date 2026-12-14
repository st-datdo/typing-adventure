export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  meta?: { total: number; page: number; limit: number }
}

function isEnvelope(body: unknown): body is ApiResponse<unknown> {
  return (
    typeof body === 'object' &&
    body !== null &&
    typeof (body as { success?: unknown }).success === 'boolean'
  )
}

export async function apiClient<T>(
  endpoint: string,
  options?: RequestInit,
): Promise<ApiResponse<T>> {
  const headers = new Headers(options?.headers)
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

  let res: Response
  let text: string
  try {
    res = await fetch(endpoint, { ...options, headers })
    text = await res.text()
  } catch {
    return { success: false, error: 'Network error' }
  }

  let body: unknown
  let parsed = true
  try {
    body = JSON.parse(text)
  } catch {
    parsed = false
  }

  if (parsed && isEnvelope(body)) return body as ApiResponse<T>
  if (!res.ok) return { success: false, error: `Server error (${res.status})` }
  if (!parsed) return { success: false, error: 'Invalid response' }
  return body as ApiResponse<T>
}
