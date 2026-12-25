import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const KEY = Symbol.for('typing-adventure.active-rooms')

const loadRoom = () => import('../race-room')
const loadBridge = () => import('../active-rooms')

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers({ now: new Date('2026-12-25T08:00:00.000Z') })
})

afterEach(() => {
  vi.useRealTimers()
  Reflect.deleteProperty(globalThis, KEY)
})

describe('listActiveRooms', () => {
  it('AC-01/AC-06: returns only the summary fields of a waiting room', async () => {
    const RaceRoom = await loadRoom()
    const room = RaceRoom.createRoom('u1', 'An', '🧒', 'easy', 'secret text')
    RaceRoom.joinRoom(room.code, 'u2', 'Binh', '🧒')

    expect(RaceRoom.listActiveRooms()).toStrictEqual([
      {
        id: room.roomId,
        code: room.code,
        status: 'WAITING',
        level: 'easy',
        maxPlayers: 4,
        playerCount: 2,
        createdAt: '2026-12-25T08:00:00.000Z',
      },
    ])
  })

  it('AC-02: follows the status of the room', async () => {
    const RaceRoom = await loadRoom()
    const { roomId } = RaceRoom.createRoom('u1', 'An', '🧒', 'easy', 'abc')
    RaceRoom.startCountdown(roomId)
    expect(RaceRoom.listActiveRooms().map((r) => r.status)).toEqual(['COUNTDOWN'])
    RaceRoom.startRace(roomId)
    expect(RaceRoom.listActiveRooms().map((r) => r.status)).toEqual(['RACING'])
  })

  it('AC-03: drops a finished room that is still kept in memory', async () => {
    const RaceRoom = await loadRoom()
    const { roomId } = RaceRoom.createRoom('u1', 'An', '🧒', 'easy', 'abc')
    RaceRoom.startCountdown(roomId)
    RaceRoom.startRace(roomId)
    RaceRoom.endRace(roomId)

    expect(RaceRoom.getRoom(roomId)?.status).toBe('FINISHED')
    expect(RaceRoom.listActiveRooms()).toEqual([])
  })

  it('AC-03: drops a closed room and keeps the others', async () => {
    const RaceRoom = await loadRoom()
    const closed = RaceRoom.createRoom('u1', 'An', '🧒', 'easy', 'abc')
    const open = RaceRoom.createRoom('u2', 'Binh', '🧒', 'easy', 'abc')
    RaceRoom.closeRoom(closed.roomId)

    expect(RaceRoom.listActiveRooms().map((r) => r.id)).toEqual([open.roomId])
  })

  it('AC-04: playerCount follows joins and leaves, and counts disconnected players', async () => {
    const RaceRoom = await loadRoom()
    const count = () => RaceRoom.listActiveRooms().map((r) => r.playerCount)
    const { code } = RaceRoom.createRoom('u1', 'An', '🧒', 'easy', 'abc')
    expect(count()).toEqual([1])
    RaceRoom.joinRoom(code, 'u2', 'Binh', '🧒')
    RaceRoom.joinRoom(code, 'u3', 'Chi', '🧒')
    expect(count()).toEqual([3])
    RaceRoom.markDisconnected('u3')
    expect(count()).toEqual([3])
    RaceRoom.leaveRoom('u2')
    expect(count()).toEqual([2])
    RaceRoom.leaveRoom('u3')
    RaceRoom.leaveRoom('u1')
    expect(count()).toEqual([])
  })

  it('lists every room, newest first', async () => {
    const RaceRoom = await loadRoom()
    const ids: string[] = []
    for (let i = 0; i < 25; i++) {
      ids.push(RaceRoom.createRoom(`u${i}`, 'An', '🧒', 'easy', 'abc').roomId)
      vi.advanceTimersByTime(1000)
    }

    expect(RaceRoom.listActiveRooms().map((r) => r.id)).toEqual(ids.reverse())
  })
})

describe('active rooms bridge', () => {
  it('AC-05: a second copy of the modules reads the rooms of the first copy', async () => {
    const writerRooms = await loadRoom()
    const writer = await loadBridge()
    writer.publishActiveRooms(writerRooms.listActiveRooms)

    vi.resetModules()
    const readerRooms = await loadRoom()
    const reader = await loadBridge()
    expect(reader.readActiveRooms).not.toBe(writer.readActiveRooms)

    const room = writerRooms.createRoom('u1', 'An', '🧒', 'easy', 'abc')
    expect(readerRooms.listActiveRooms()).toEqual([])
    expect(reader.readActiveRooms().map((r) => r.id)).toEqual([room.roomId])
  })

  it('AC-05: returns an empty list when nothing is published', async () => {
    const { readActiveRooms } = await loadBridge()
    expect(readActiveRooms()).toEqual([])
  })
})
