import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const KEY = Symbol.for('typing-adventure.active-rooms')

const guard = vi.hoisted(() => ({ error: null as Response | null }))
const db = vi.hoisted(() => ({ userCount: vi.fn() }))

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    user: { count: db.userCount },
    gameSession: {
      count: async () => 0,
      aggregate: async () => ({ _avg: { wpm: null } }),
      groupBy: async () => [],
    },
  },
}))

vi.mock('@/lib/admin-guard', () => ({
  requireAdmin: async () => ({ user: null, error: guard.error }),
}))

vi.mock('@/lib/admin-stats-query', () => ({
  countActiveUsers: async () => ({ dau: 0, wau: 0, mau: 0 }),
  countDailyNewUsers: async () => [],
  findDailySessionStats: async () => [],
}))

type Handler = (data: unknown) => void

async function startGateway() {
  const { setupSocketGateway } = await import('@/lib/multiplayer/socket-gateway')
  let onConnection: ((socket: unknown) => void) | undefined
  setupSocketGateway({
    on: (_event: string, cb: (socket: unknown) => void) => {
      onConnection = cb
    },
    to: () => ({ emit: () => {} }),
    sockets: { sockets: new Map() },
  } as never)

  return function connect(userId: string) {
    const handlers = new Map<string, Handler>()
    const emitted = new Map<string, unknown>()
    onConnection?.({
      id: `sock_${userId}`,
      handshake: { auth: { userId, name: userId } },
      emit: (event: string, data: unknown) => emitted.set(event, data),
      on: (event: string, handler: Handler) => handlers.set(event, handler),
      to: () => ({ emit: () => {} }),
      join: () => {},
      leave: () => {},
      disconnect: () => {},
    })
    return {
      emitted,
      fire: (event: string, data: unknown) => handlers.get(event)?.(data),
    }
  }
}

async function twoPlayerRoom() {
  const connect = await startGateway()
  const host = connect('u1')
  host.fire('create_room', { level: 'easy' })
  const room = host.emitted.get('room_created') as { roomId: string; code: string }
  const guest = connect('u2')
  guest.fire('join_room', { code: room.code })
  vi.resetModules()
  return { ...room, host, guest }
}

async function getStats() {
  const { GET } = await import('../route')
  const res = await GET(new Request('http://localhost/api/admin/stats'))
  return { status: res.status, body: await res.json() }
}

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  guard.error = null
  db.userCount.mockReset().mockResolvedValue(0)
})

afterEach(() => {
  vi.useRealTimers()
  Reflect.deleteProperty(globalThis, KEY)
})

describe('GET /api/admin/stats activeRooms', () => {
  it('AC-01/AC-06: returns the waiting room with its two players', async () => {
    const { roomId, code } = await twoPlayerRoom()
    const { status, body } = await getStats()

    expect(status).toBe(200)
    expect(body.data.activeRooms).toStrictEqual([
      {
        id: roomId,
        code,
        status: 'WAITING',
        level: 'easy',
        maxPlayers: 4,
        playerCount: 2,
        createdAt: expect.any(String),
      },
    ])
    expect(Date.parse(body.data.activeRooms[0].createdAt)).not.toBeNaN()
  })

  it('AC-02: the next call returns COUNTDOWN, then RACING', async () => {
    const { roomId, host, guest } = await twoPlayerRoom()
    host.fire('player_ready', { roomId })
    guest.fire('player_ready', { roomId })
    expect((await getStats()).body.data.activeRooms).toMatchObject([{ status: 'COUNTDOWN' }])

    await vi.advanceTimersByTimeAsync(4000)
    expect((await getStats()).body.data.activeRooms).toMatchObject([{ status: 'RACING' }])
  })

  it('AC-05: returns an empty list when no gateway is running', async () => {
    const { status, body } = await getStats()
    expect(status).toBe(200)
    expect(body.data.activeRooms).toEqual([])
  })

  it('AC-06: a non-admin gets 403 without room data', async () => {
    await twoPlayerRoom()
    guard.error = Response.json({ success: false, error: 'Forbidden' }, { status: 403 })
    const { status, body } = await getStats()
    expect(status).toBe(403)
    expect(JSON.stringify(body)).not.toContain('activeRooms')
    expect(db.userCount).not.toHaveBeenCalled()
  })

  it('AC-07: a database error returns 500 with the generic message', async () => {
    await twoPlayerRoom()
    db.userCount.mockRejectedValue(new Error('secret db detail'))
    const { status, body } = await getStats()
    expect(status).toBe(500)
    expect(body).toEqual({ success: false, error: 'Failed to fetch admin stats' })
  })
})
