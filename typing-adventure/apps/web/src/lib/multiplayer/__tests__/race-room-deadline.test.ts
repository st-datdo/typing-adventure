import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as RaceRoom from '../race-room'

let seq = 0

function waitingRoom(): { roomId: string; host: string } {
  seq += 1
  const host = `dl_host_${seq}`
  return { roomId: RaceRoom.createRoom(host, 'Host', '🧒', 'easy', 'cat dog').roomId, host }
}

function racingRoom(): { roomId: string; host: string } {
  const room = waitingRoom()
  RaceRoom.startCountdown(room.roomId)
  RaceRoom.startRace(room.roomId)
  return room
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('race deadline', () => {
  it('AC-03 expires once, exactly MAX_RACE_MS after it starts', () => {
    const { roomId } = racingRoom()
    const onExpire = vi.fn()
    RaceRoom.startRaceDeadline(roomId, onExpire)

    expect(RaceRoom.MAX_RACE_MS).toBe(300_000)
    vi.advanceTimersByTime(RaceRoom.MAX_RACE_MS - 1)
    expect(onExpire).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(onExpire).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('AC-01 the first finish replaces the race deadline and later finishes do not extend it', () => {
    const { roomId } = racingRoom()
    const onRace = vi.fn()
    const onFinish = vi.fn()
    const onLateFinish = vi.fn()
    RaceRoom.startRaceDeadline(roomId, onRace)
    RaceRoom.startFinishDeadline(roomId, onFinish)
    expect(vi.getTimerCount()).toBe(1)

    vi.advanceTimersByTime(30_000)
    RaceRoom.startFinishDeadline(roomId, onLateFinish)
    expect(vi.getTimerCount()).toBe(1)

    vi.advanceTimersByTime(29_999)
    expect(onFinish).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onFinish).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(RaceRoom.MAX_RACE_MS)
    expect(onRace).not.toHaveBeenCalled()
    expect(onLateFinish).not.toHaveBeenCalled()
  })

  it.each([
    ['closeRoom', (roomId: string) => RaceRoom.closeRoom(roomId)],
    ['endRace', (roomId: string) => RaceRoom.endRace(roomId)],
  ])('AC-02 %s during a race cancels exactly one timer', (_name, stop) => {
    const other = racingRoom()
    const { roomId } = racingRoom()
    const onExpire = vi.fn()
    const onOther = vi.fn()
    RaceRoom.startRaceDeadline(other.roomId, onOther)
    RaceRoom.startRaceDeadline(roomId, onExpire)
    const before = vi.getTimerCount()

    stop(roomId)

    expect(vi.getTimerCount()).toBe(before - 1)
    vi.advanceTimersByTime(RaceRoom.MAX_RACE_MS)
    expect(onExpire).not.toHaveBeenCalled()
    expect(onOther).toHaveBeenCalledTimes(1)
  })

  it('AC-02 the last player leaving cancels the timer', () => {
    const { roomId, host } = racingRoom()
    RaceRoom.startRaceDeadline(roomId, vi.fn())

    RaceRoom.leaveRoom(host)

    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not expire a room that is no longer racing', () => {
    const { roomId } = racingRoom()
    const onExpire = vi.fn()
    RaceRoom.startRaceDeadline(roomId, onExpire)
    RaceRoom.getRoom(roomId)!.status = 'FINISHED'

    vi.advanceTimersByTime(RaceRoom.MAX_RACE_MS)

    expect(onExpire).not.toHaveBeenCalled()
  })
})

describe('cleanupStaleRooms', () => {
  it('AC-06 returns only the rooms it closed and leaves racing rooms alone', () => {
    const racing = racingRoom()
    const stale = waitingRoom()
    vi.advanceTimersByTime(RaceRoom.MAX_RACE_MS)
    expect(RaceRoom.cleanupStaleRooms()).not.toContain(stale.roomId)
    vi.advanceTimersByTime(1)
    const fresh = waitingRoom()

    const closed = RaceRoom.cleanupStaleRooms()

    expect(closed).toContain(stale.roomId)
    expect(closed).not.toContain(racing.roomId)
    expect(closed).not.toContain(fresh.roomId)
    expect(RaceRoom.getRoom(stale.roomId)).toBeNull()
    expect(RaceRoom.getRoom(racing.roomId)).not.toBeNull()
    expect(RaceRoom.getRoom(fresh.roomId)).not.toBeNull()
    expect(RaceRoom.cleanupStaleRooms()).toEqual([])
  })

  it('AC-04 endRace counts as activity', () => {
    const { roomId } = racingRoom()
    vi.advanceTimersByTime(RaceRoom.MAX_RACE_MS + 1)

    RaceRoom.endRace(roomId)

    expect(RaceRoom.cleanupStaleRooms()).not.toContain(roomId)
    expect(RaceRoom.getRoom(roomId)).not.toBeNull()
  })
})
