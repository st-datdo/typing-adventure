import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createWordPack,
  deleteWordPack,
  listAdminWordPacks,
  updateWordPack,
  type WordPackInput,
} from '@/lib/api'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockImplementation(async () => new Response('{"success":true,"data":{"id":"p1"}}'))
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const input: WordPackInput = {
  name: 'Animals',
  description: null,
  language: 'en',
  level: 'easy',
  category: null,
  words: ['cat', 'dog'],
  isDefault: false,
}

const lastCall = () => {
  const [url, init] = fetchMock.mock.calls[0]
  return {
    url,
    method: init?.method ?? 'GET',
    body: init?.body ? JSON.parse(init.body as string) : undefined,
  }
}

describe('admin word pack api', () => {
  it('AC-06 lists packs with their full words', async () => {
    await listAdminWordPacks(2, 20)
    expect(lastCall()).toEqual({
      url: '/api/wordpacks?view=full&page=2&limit=20',
      method: 'GET',
      body: undefined,
    })
  })

  it('AC-06 creates a pack with POST', async () => {
    await createWordPack(input)
    expect(lastCall()).toEqual({ url: '/api/wordpacks', method: 'POST', body: input })
  })

  it('AC-06 updates a pack with PUT', async () => {
    await updateWordPack('a/b', input)
    expect(lastCall()).toEqual({ url: '/api/wordpacks/a%2Fb', method: 'PUT', body: input })
  })

  it('AC-06 deletes a pack with DELETE', async () => {
    await deleteWordPack('p1')
    expect(lastCall()).toEqual({ url: '/api/wordpacks/p1', method: 'DELETE', body: undefined })
  })

  it('AC-06 returns the API error', async () => {
    fetchMock.mockResolvedValue(
      new Response('{"success":false,"error":"Failed to delete word pack"}', { status: 500 }),
    )
    expect(await deleteWordPack('p1')).toEqual({
      success: false,
      error: 'Failed to delete word pack',
    })
  })
})
