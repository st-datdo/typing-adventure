import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '../client'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function sentInit(): RequestInit {
  const init = fetchMock.mock.calls[0]?.[1]
  if (!init) throw new Error('fetch was not called with init')
  return init
}

function sentHeaders(): Headers {
  return new Headers(sentInit().headers)
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

describe('apiClient', () => {
  it('APC-01: keeps default Content-Type when caller passes plain-object headers', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ success: true, data: 1 }))

    await apiClient('/api/x', {
      method: 'POST',
      body: '{"a":1}',
      headers: { Authorization: 'Bearer t' },
    })

    const headers = sentHeaders()
    expect(headers.get('content-type')).toBe('application/json')
    expect(headers.get('authorization')).toBe('Bearer t')
    expect(sentInit().method).toBe('POST')
    expect(sentInit().body).toBe('{"a":1}')
  })

  it('APC-01: keeps default Content-Type when caller passes a Headers instance', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ success: true, data: 1 }))

    await apiClient('/api/x', { headers: new Headers({ 'X-Trace': 'abc' }) })

    const headers = sentHeaders()
    expect(headers.get('content-type')).toBe('application/json')
    expect(headers.get('x-trace')).toBe('abc')
  })

  it('APC-02: maps a non-ok non-JSON response to a server error with status', async () => {
    fetchMock.mockResolvedValue(
      new Response('<html>Internal Server Error</html>', {
        status: 500,
        headers: { 'content-type': 'text/html' },
      }),
    )

    await expect(apiClient('/api/x')).resolves.toEqual({
      success: false,
      error: 'Server error (500)',
    })
  })

  it('APC-03: maps a non-ok JSON response without envelope to a server error with status', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: 'Bad gateway' }, 502))

    await expect(apiClient('/api/x')).resolves.toEqual({
      success: false,
      error: 'Server error (502)',
    })
  })

  it('APC-04: maps an ok response with a non-JSON body to invalid response', async () => {
    fetchMock.mockResolvedValue(
      new Response('<html>ok</html>', { status: 200, headers: { 'content-type': 'text/html' } }),
    )

    await expect(apiClient('/api/x')).resolves.toEqual({
      success: false,
      error: 'Invalid response',
    })
  })

  it('APC-05: returns an error envelope from a non-ok response unchanged', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ success: false, error: 'Unauthorized' }, 401))

    await expect(apiClient('/api/x')).resolves.toEqual({ success: false, error: 'Unauthorized' })
  })

  it('APC-05: returns an ok JSON body unchanged', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ success: true, data: [1, 2], meta: { total: 2, page: 1, limit: 10 } }),
    )

    await expect(apiClient('/api/x')).resolves.toEqual({
      success: true,
      data: [1, 2],
      meta: { total: 2, page: 1, limit: 10 },
    })
  })

  it('APC-05: maps a rejected fetch to network error', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    await expect(apiClient('/api/x')).resolves.toEqual({
      success: false,
      error: 'Network error',
    })
  })

  it('APC-05: keeps a caller-provided Content-Type', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ success: true, data: 1 }))

    await apiClient('/api/x', { headers: { 'Content-Type': 'text/plain' } })

    expect(sentHeaders().get('content-type')).toBe('text/plain')
  })
})
