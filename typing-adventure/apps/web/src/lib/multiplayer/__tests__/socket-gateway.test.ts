import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  findMany: vi.fn(),
  transaction: vi.fn(),
  roomUpsert: vi.fn(),
  resultDeleteMany: vi.fn(),
  resultCreateMany: vi.fn(),
}))

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    user: { findMany: db.findMany },
    $transaction: db.transaction,
  },
}))

const tx = {
  raceRoom: { upsert: db.roomUpsert },
  raceResult: { deleteMany: db.resultDeleteMany, createMany: db.resultCreateMany },
}

type Emitted = { event: string; data: unknown }
type RoomEmitted = Emitted & { room: string }
type Handler = (data: unknown) => void

interface FakeSocket {
  id: string
  handshake: { auth: { userId: string; name: string } }
  emitted: Emitted[]
  emit: (event: string, data: unknown) => void
  on: (event: string, handler: Handler) => void
  to: (room: string) => { emit: (event: string, data: unknown) => void }
  join: (room: string) => void
  leave: (room: string) => void
  disconnect: () => void
  fire: (event: string, data: unknown) => void
}

function createIo() {
  const roomEmits: RoomEmitted[] = []
  const sockets = new Map<string, FakeSocket>()
  let onConnection: ((socket: FakeSocket) => void) | null = null

  const io = {
    on: (event: string, cb: (socket: FakeSocket) => void) => {
      if (event === 'connection') onConnection = cb
    },
    to: (room: string) => ({
      emit: (event: string, data: unknown) => roomEmits.push({ room, event, data }),
    }),
    sockets: { sockets },
  }

  function connect(userId: string): FakeSocket {
    const handlers = new Map<string, Handler>()
    const socket: FakeSocket = {
      id: `sock_${userId}`,
      handshake: { auth: { userId, name: userId } },
      emitted: [],
      emit: (event, data) => socket.emitted.push({ event, data }),
      on: (event, handler) => handlers.set(event, handler),
      to: (room) => ({
        emit: (event, data) => roomEmits.push({ room, event, data }),
      }),
      join: () => {},
      leave: () => {},
      disconnect: () => {},
      fire: (event, data) => handlers.get(event)?.(data),
    }
    sockets.set(socket.id, socket)
    onConnection?.(socket)
    return socket
  }

  return { io, roomEmits, connect }
}

async function setup() {
  const { setupSocketGateway } = await import('../socket-gateway')
  const RaceRoom = await import('../race-room')
  const harness = createIo()
  setupSocketGateway(harness.io as never)
  return { ...harness, RaceRoom }
}

async function readyRoom() {
  const ctx = await setup()
  const host = ctx.connect('u1')
  host.fire('create_room', { level: 'easy' })
  const created = host.emitted.find((e) => e.event === 'room_created')?.data as {
    roomId: string
    code: string
  }
  const guest = ctx.connect('u2')
  guest.fire('join_room', { code: created.code })
  host.fire('player_ready', { roomId: created.roomId })
  guest.fire('player_ready', { roomId: created.roomId })
  return { ...ctx, host, guest, roomId: created.roomId }
}

async function finishedRace() {
  const ctx = await readyRoom()
  await vi.advanceTimersByTimeAsync(4000)
  ctx.host.fire('finish', { roomId: ctx.roomId, wpm: 30, accuracy: 95, timeSeconds: 20 })
  ctx.guest.fire('finish', { roomId: ctx.roomId, wpm: 25, accuracy: 90, timeSeconds: 24 })
  await vi.advanceTimersByTimeAsync(0)
  return ctx
}

function eventsFor(roomEmits: RoomEmitted[], roomId: string, event: string): unknown[] {
  return roomEmits.filter((e) => e.room === roomId && e.event === event).map((e) => e.data)
}

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  vi.useFakeTimers()
  db.findMany.mockImplementation(async (args: { where: { id: { in: string[] } } }) =>
    args.where.id.in.map((id) => ({ id })),
  )
  db.transaction.mockImplementation((run: (client: typeof tx) => Promise<unknown>) => run(tx))
  db.roomUpsert.mockResolvedValue({ id: 'db_room' })
  db.resultDeleteMany.mockResolvedValue({ count: 0 })
  db.resultCreateMany.mockResolvedValue({ count: 0 })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('socket gateway', () => {
  it('AC-06 MP-03 logs a failed race save with console.error once and still emits race_end', async () => {
    db.transaction.mockRejectedValue(new Error('db down'))
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    const { roomEmits, roomId } = await finishedRace()

    expect(eventsFor(roomEmits, roomId, 'race_end')).toHaveLength(1)
    expect(db.transaction).toHaveBeenCalledTimes(1)
    expect(errorSpy).toHaveBeenCalledTimes(1)
    const logged = errorSpy.mock.calls[0]?.map((arg) => String(arg)).join(' ') ?? ''
    expect(logged).toContain(roomId)
  })

  it('regression: countdown emits 3, 2, 1, 0 then race_start at 4000 ms', async () => {
    const { roomEmits, roomId } = await readyRoom()

    await vi.advanceTimersByTimeAsync(3999)
    expect(eventsFor(roomEmits, roomId, 'countdown')).toEqual([
      { seconds: 3 },
      { seconds: 2 },
      { seconds: 1 },
    ])
    expect(eventsFor(roomEmits, roomId, 'race_start')).toHaveLength(0)

    await vi.advanceTimersByTimeAsync(1)
    expect(eventsFor(roomEmits, roomId, 'countdown')).toEqual([
      { seconds: 3 },
      { seconds: 2 },
      { seconds: 1 },
      { seconds: 0 },
    ])
    expect(eventsFor(roomEmits, roomId, 'race_start')).toHaveLength(1)
  })

  it('regression: create_room with an unknown level emits INVALID_LEVEL', async () => {
    const { connect } = await setup()
    const host = connect('u1')

    host.fire('create_room', { level: 'expert' })

    expect(host.emitted).toContainEqual({
      event: 'error',
      data: { code: 'INVALID_LEVEL', message: 'Invalid level' },
    })
    expect(host.emitted.some((e) => e.event === 'room_created')).toBe(false)
  })

  it('RR-05 emits race_end exactly RACE_TIMEOUT_MS after the first finish when others have not finished', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { roomEmits, roomId, host, RaceRoom } = await readyRoom()
    await vi.advanceTimersByTimeAsync(4000)
    const timeoutMs = (RaceRoom as unknown as { RACE_TIMEOUT_MS?: number }).RACE_TIMEOUT_MS

    expect(timeoutMs).toBe(60_000)

    host.fire('finish', { roomId, wpm: 30, accuracy: 95, timeSeconds: 20 })
    await vi.advanceTimersByTimeAsync(timeoutMs! - 1)
    expect(eventsFor(roomEmits, roomId, 'race_end')).toHaveLength(0)

    await vi.advanceTimersByTimeAsync(1)
    expect(eventsFor(roomEmits, roomId, 'race_end')).toHaveLength(1)
  })

  it('regression: the only player disconnecting closes the room at once without player_disconnected', async () => {
    const { connect, roomEmits, RaceRoom } = await setup()
    const host = connect('u1')
    host.fire('create_room', { level: 'easy' })
    const created = host.emitted.find((e) => e.event === 'room_created')?.data as {
      roomId: string
    }

    host.fire('disconnect', undefined)

    expect(RaceRoom.getRoom(created.roomId)).toBeNull()
    expect(eventsFor(roomEmits, created.roomId, 'player_disconnected')).toHaveLength(0)
  })

  it('regression: room stays open 29999 ms after race_end and closes at 30000 ms', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { roomEmits, roomId, RaceRoom } = await finishedRace()
    expect(eventsFor(roomEmits, roomId, 'race_end')).toHaveLength(1)

    await vi.advanceTimersByTimeAsync(29_999)
    expect(RaceRoom.getRoom(roomId)).not.toBeNull()

    await vi.advanceTimersByTimeAsync(1)
    expect(RaceRoom.getRoom(roomId)).toBeNull()
    expect(errorSpy).not.toHaveBeenCalled()
  })
})

async function racingRoom(userIds: string[]) {
  const ctx = await setup()
  const players = userIds.map((id) => ctx.connect(id))
  const host = players[0]!
  host.fire('create_room', { level: 'easy' })
  const { roomId, code } = host.emitted.find((e) => e.event === 'room_created')?.data as {
    roomId: string
    code: string
  }
  for (const guest of players.slice(1)) guest.fire('join_room', { code })
  for (const player of players) player.fire('player_ready', { roomId })
  await vi.advanceTimersByTimeAsync(4000)
  expect(eventsFor(ctx.roomEmits, roomId, 'race_start')).toHaveLength(1)
  const finish = (index: number) =>
    players[index]!.fire('finish', { roomId, wpm: 30, accuracy: 95, timeSeconds: 20 })
  return { ...ctx, players, roomId, finish }
}

describe('race deadline', () => {
  it('AC-01 keeps one timer per room and ends the race 60 s after the first of three finishes', async () => {
    const { roomEmits, roomId, finish } = await racingRoom(['u1', 'u2', 'u3', 'u4'])
    const timers = vi.getTimerCount()

    finish(0)
    expect(vi.getTimerCount()).toBe(timers)
    await vi.advanceTimersByTimeAsync(20_000)
    finish(1)
    expect(vi.getTimerCount()).toBe(timers)
    await vi.advanceTimersByTimeAsync(20_000)
    finish(2)
    expect(vi.getTimerCount()).toBe(timers)

    await vi.advanceTimersByTimeAsync(19_999)
    expect(eventsFor(roomEmits, roomId, 'race_end')).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(eventsFor(roomEmits, roomId, 'race_end')).toHaveLength(1)

    await vi.advanceTimersByTimeAsync(120_000)
    expect(eventsFor(roomEmits, roomId, 'race_end')).toHaveLength(1)
  })

  it('AC-01 does not extend the deadline when the first finisher left before the second finish', async () => {
    const { roomEmits, roomId, players, finish } = await racingRoom(['u1', 'u2', 'u3'])

    finish(0)
    await vi.advanceTimersByTimeAsync(10_000)
    players[0]!.fire('leave_room', { roomId })
    await vi.advanceTimersByTimeAsync(20_000)
    finish(1)

    await vi.advanceTimersByTimeAsync(29_999)
    expect(eventsFor(roomEmits, roomId, 'race_end')).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(eventsFor(roomEmits, roomId, 'race_end')).toHaveLength(1)
  })

  it('AC-02 emits a single race_end when everyone finishes early', async () => {
    const { roomEmits, roomId, finish, RaceRoom } = await racingRoom(['u1', 'u2'])
    finish(0)
    finish(1)
    expect(eventsFor(roomEmits, roomId, 'race_end')).toHaveLength(1)

    await vi.advanceTimersByTimeAsync(RaceRoom.MAX_RACE_MS + 60_000)

    expect(eventsFor(roomEmits, roomId, 'race_end')).toHaveLength(1)
    expect(eventsFor(roomEmits, roomId, 'room_closed')).toHaveLength(0)
  })

  it('AC-03 ends a race nobody finished at MAX_RACE_MS without room_closed', async () => {
    const { roomEmits, roomId, RaceRoom } = await racingRoom(['u1', 'u2'])

    await vi.advanceTimersByTimeAsync(RaceRoom.MAX_RACE_MS - 1)
    expect(eventsFor(roomEmits, roomId, 'race_end')).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(eventsFor(roomEmits, roomId, 'race_end')).toHaveLength(1)

    await vi.advanceTimersByTimeAsync(120_000)
    expect(eventsFor(roomEmits, roomId, 'race_end')).toHaveLength(1)
    expect(eventsFor(roomEmits, roomId, 'room_closed')).toHaveLength(0)
  })

  it.each([0, 45_000])(
    'AC-04 keeps the room 30 s after the deadline when the race starts %i ms later in the cleanup cycle',
    async (offset) => {
      const ctx = await setup()
      await vi.advanceTimersByTimeAsync(offset)
      const host = ctx.connect('u1')
      host.fire('create_room', { level: 'easy' })
      const { roomId, code } = host.emitted.find((e) => e.event === 'room_created')?.data as {
        roomId: string
        code: string
      }
      const guest = ctx.connect('u2')
      guest.fire('join_room', { code })
      host.fire('player_ready', { roomId })
      guest.fire('player_ready', { roomId })
      await vi.advanceTimersByTimeAsync(4000 + ctx.RaceRoom.MAX_RACE_MS)
      expect(eventsFor(ctx.roomEmits, roomId, 'race_end')).toHaveLength(1)

      await vi.advanceTimersByTimeAsync(29_999)
      expect(ctx.RaceRoom.getRoom(roomId)).not.toBeNull()
      await vi.advanceTimersByTimeAsync(1)
      expect(ctx.RaceRoom.getRoom(roomId)).toBeNull()
    },
  )
})

describe('stale room cleanup', () => {
  it('AC-06 tells only the inactive waiting room that it was closed', async () => {
    const { connect, roomEmits, RaceRoom } = await setup()
    const open = (userId: string) => {
      const host = connect(userId)
      host.fire('create_room', { level: 'easy' })
      return host.emitted.find((e) => e.event === 'room_created')?.data as {
        roomId: string
        code: string
      }
    }
    const idle = open('u1')
    const active = open('u2')
    await vi.advanceTimersByTimeAsync(240_000)
    connect('u3').fire('join_room', { code: active.code })

    await vi.advanceTimersByTimeAsync(179_999)

    expect(eventsFor(roomEmits, idle.roomId, 'room_closed')).toEqual([
      { roomId: idle.roomId, reason: 'inactive' },
    ])
    expect(RaceRoom.getRoom(idle.roomId)).toBeNull()
    expect(eventsFor(roomEmits, active.roomId, 'room_closed')).toHaveLength(0)
    expect(RaceRoom.getRoom(active.roomId)).not.toBeNull()
  })
})
