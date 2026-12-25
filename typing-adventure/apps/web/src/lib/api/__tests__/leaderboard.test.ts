import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getFriendsLeaderboard, getLeaderboard } from '../leaderboard'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockImplementation(async () => new Response('{"success":true,"data":[]}'))
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const filters = { mode: 'classic', level: 'medium' }
const globalParams = { ...filters, period: 'all', limit: 20 }
const globalUrl = '/api/leaderboard?mode=classic&level=medium&period=all&limit=20'
const friendsUrl = '/api/leaderboard/friends?mode=classic&level=medium'

describe('leaderboard api', () => {
  it('AC-07: getLeaderboard passes the signal to fetch', async () => {
    const { signal } = new AbortController()
    await getLeaderboard({ ...globalParams, offset: 40 }, { signal })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(`${globalUrl}&offset=40`)
    expect(init?.signal).toBe(signal)
  })

  it('AC-07: getFriendsLeaderboard passes the signal to fetch', async () => {
    const { signal } = new AbortController()
    await getFriendsLeaderboard(filters, { signal })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(friendsUrl)
    expect(init?.signal).toBe(signal)
  })

  it('AC-07: URLs are unchanged without options', async () => {
    await getLeaderboard({ ...globalParams, offset: 0 })
    await getFriendsLeaderboard(filters)
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([globalUrl, friendsUrl])
    expect(fetchMock.mock.calls.map(([, init]) => init?.signal)).toEqual([undefined, undefined])
  })
})
