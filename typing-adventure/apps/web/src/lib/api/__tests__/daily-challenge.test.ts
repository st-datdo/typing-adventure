import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getDailyLeaderboard, startDailyChallenge, submitDailyChallenge } from '../index'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockImplementation(async () => new Response('{"success":true,"data":{}}'))
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('daily challenge api', () => {
  it('DCU-03: startDailyChallenge posts to the start route', async () => {
    await startDailyChallenge()
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/daily-challenge/start')
    expect(init?.method).toBe('POST')
    expect(init?.body).toBeUndefined()
  })

  it('DCU-03: submitDailyChallenge posts the ticket and the key log', async () => {
    const run = { ticket: 'a.b', keys: [{ k: 'a', t: 1.5 }] }
    await submitDailyChallenge(run)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/daily-challenge')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual(run)
  })

  it('DCU-03: getDailyLeaderboard sends period and scope and passes the signal', async () => {
    const { signal } = new AbortController()
    await getDailyLeaderboard({ period: 'week', scope: 'friends' }, { signal })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/daily-challenge/leaderboard?period=week&scope=friends')
    expect(init?.method ?? 'GET').toBe('GET')
    expect(init?.signal).toBe(signal)
  })
})
