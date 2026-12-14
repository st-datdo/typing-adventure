import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as RaceRoom from '../race-room'

type CountdownHandlers = {
  onTick: (seconds: number) => void
  onStart: (room: { status: string; startedAt: number | null }) => void
}
type RunCountdown = (roomId: string, handlers: CountdownHandlers) => boolean

function runCountdown(roomId: string, handlers: CountdownHandlers): boolean {
  return (RaceRoom as unknown as { runCountdown: RunCountdown }).runCountdown(roomId, handlers)
}

let seq = 0
function newRoomId(): string {
  seq += 1
  return RaceRoom.createRoom(`cd_host_${seq}`, 'Host', '🧒', 'easy', 'cat dog').roomId
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('runCountdown', () => {
  it('MP-04 ticks 3, 2, 1, 0 one second apart and starts the race at 4000 ms', () => {
    const roomId = newRoomId()
    const onTick = vi.fn()
    const onStart = vi.fn()

    expect(runCountdown(roomId, { onTick, onStart })).toBe(true)

    vi.advanceTimersByTime(999)
    expect(onTick).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(onTick.mock.calls).toEqual([[3]])

    vi.advanceTimersByTime(1000)
    expect(onTick.mock.calls).toEqual([[3], [2]])

    vi.advanceTimersByTime(1000)
    expect(onTick.mock.calls).toEqual([[3], [2], [1]])

    vi.advanceTimersByTime(999)
    expect(onStart).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(onTick.mock.calls).toEqual([[3], [2], [1], [0]])
    expect(onStart).toHaveBeenCalledTimes(1)
    const room = onStart.mock.calls[0]?.[0] as { status: string; startedAt: number | null }
    expect(room.status).toBe('RACING')
    expect(room.startedAt).not.toBeNull()

    vi.advanceTimersByTime(5000)
    expect(onTick).toHaveBeenCalledTimes(4)
    expect(onStart).toHaveBeenCalledTimes(1)
  })

  it('MP-05 returns false and schedules nothing when the room is not WAITING', () => {
    const roomId = newRoomId()
    expect(RaceRoom.startCountdown(roomId)).toBe(true)
    const onTick = vi.fn()
    const onStart = vi.fn()

    expect(runCountdown(roomId, { onTick, onStart })).toBe(false)

    vi.advanceTimersByTime(5000)
    expect(onTick).not.toHaveBeenCalled()
    expect(onStart).not.toHaveBeenCalled()
    expect(RaceRoom.getRoom(roomId)?.status).toBe('COUNTDOWN')
  })

  it('MP-05 returns false and schedules nothing when the room does not exist', () => {
    const onTick = vi.fn()
    const onStart = vi.fn()

    expect(runCountdown('room_missing', { onTick, onStart })).toBe(false)

    vi.advanceTimersByTime(5000)
    expect(onTick).not.toHaveBeenCalled()
    expect(onStart).not.toHaveBeenCalled()
  })
})
